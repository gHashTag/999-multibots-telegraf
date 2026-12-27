/**
 * WHAT WAS MADE IN A CHAT, KEPT (automation/chat-keep.t27).
 *
 *   GET  /api/chats                     my chats that hold such items, the latest first
 *   GET  /api/chats?thread=<key>        the items of one of them
 *   POST /api/chats {thread, items}     items new or changed on a device
 *   POST /api/chats {thread, do:"hide"} the person cleared this chat
 *
 * The owner of a row is the id of a verified session or signature, never a
 * field of the body, and every statement names it.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import * as SPEC from '../../../packages/vibee-atoms/src/chat-keep'

interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export interface ChatDeps {
  db: Db
  who: (req: IncomingMessage) => string | null
}
interface Item {
  id: string
  kind: string
  at: number
  rev: number
  [k: string]: unknown
}

const MAX_BODY = 4_000_000 // t27-plumbing: a transport bound; the spec bounds an item
/** The key of agent-conversations.t27: a base thread, and '~' + id for the rest. */
const THREAD = /^(?:self|agent:[a-z0-9_-]{1,64})(?:~[a-z0-9]{4,24})?$/
const ITEM_ID = /^[\w-]{1,64}$/

let table: Promise<unknown> | null = null
const ready = (db: Db) =>
  (table ??= db
    .query(
      `CREATE TABLE IF NOT EXISTS chat_items (
         owner TEXT NOT NULL, thread TEXT NOT NULL, id TEXT NOT NULL,
         kind TEXT NOT NULL, at BIGINT NOT NULL, rev BIGINT NOT NULL,
         item JSONB NOT NULL, hidden BOOLEAN NOT NULL DEFAULT false,
         PRIMARY KEY (owner, thread, id))`
    )
    .catch(e => {
      table = null
      throw e
    }))
/** For tests, where a case has a database of its own. */
export const forgetChatTable = () => {
  table = null
}

export function itemOf(raw: unknown): Item | null {
  const x = raw as Item
  if (!x || typeof x !== 'object') return null
  if (!ITEM_ID.test(String(x.id))) return null
  if (!SPEC.isKept(x.kind)) return null
  if (!Number.isSafeInteger(x.at) || !Number.isSafeInteger(x.rev)) return null
  return JSON.stringify(x).length <= SPEC.ITEM_BYTES_MAX ? x : null
}

async function put(db: Db, owner: string, thread: string, items: Item[]) {
  let kept = 0
  for (const x of items) {
    const { rows } = await db.query(
      `INSERT INTO chat_items (owner, thread, id, kind, at, rev, item)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (owner, thread, id) DO UPDATE
         SET kind = EXCLUDED.kind, rev = EXCLUDED.rev, item = EXCLUDED.item
         WHERE chat_items.rev < EXCLUDED.rev
       RETURNING id`,
      [owner, thread, x.id, x.kind, x.at, x.rev, JSON.stringify(x)]
    )
    kept += rows.length
  }
  return kept
}

/** A run that no chat shows gets a chat of its own (RUN_ALWAYS_HAS_A_CARD). */
async function adoptRuns(db: Db, owner: string): Promise<void> {
  const { rows } = await db
    .query(
      `SELECT r.id, r.run->>'goal' AS goal, r.run->>'lead' AS lead,
              (EXTRACT(EPOCH FROM r.updated_at) * 1000)::bigint::text AS at
         FROM agent_runs r
        WHERE r.owner = $1 AND NOT EXISTS (
          SELECT 1 FROM chat_items c
           WHERE c.owner = $1 AND c.kind = 'run' AND c.item->>'run' = r.id)`,
      [owner]
    )
    // No run was ever started on this server: there is no table yet.
    .catch(() => ({ rows: [] as any[] }))
  // The device that started the run came later with the card it already had:
  // the one made here steps aside.
  await db.query(
    `UPDATE chat_items a SET hidden = true
      WHERE a.owner = $1 AND a.id = 'run-' || (a.item->>'run') AND NOT a.hidden
        AND EXISTS (SELECT 1 FROM chat_items b
                     WHERE b.owner = $1 AND b.kind = 'run' AND b.id <> a.id
                       AND b.item->>'run' = a.item->>'run')`,
    [owner]
  )
  for (const r of rows) {
    const at = Number(r.at)
    await put(
      db,
      owner,
      `self~${SPEC.RUN_CHAT}${String(r.id).slice(0, SPEC.RUN_CHAT_ID_LEN)}`,
      [
        {
          id: `run-${r.id}`,
          kind: 'run',
          at,
          rev: 1,
          run: r.id,
          crew: r.lead,
          said: r.goal,
          after: 0,
        },
      ]
    )
  }
}

export async function handleChats(
  req: IncomingMessage,
  res: ServerResponse,
  deps: ChatDeps
): Promise<boolean> {
  const json = (code: number, body: unknown) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(body))
    return true
  }
  const { db } = deps
  const owner = deps.who(req)
  if (!owner) return json(401, { ok: false, error: 'unauthorized' })
  await ready(db)

  if (req.method === 'GET') {
    const thread = new URL(req.url ?? '/', 'http://x').searchParams.get(
      'thread'
    )
    if (thread === null) {
      await adoptRuns(db, owner)
      const { rows } = await db.query(
        `SELECT thread, count(*)::int AS items, max(at)::text AS last,
                (array_agg(left(item->>'said', 200) ORDER BY at))[1] AS first,
                (array_agg(left(coalesce(item->>'text', item->>'said'), 200) ORDER BY at DESC))[1] AS latest
           FROM chat_items WHERE owner = $1 AND NOT hidden
          GROUP BY thread ORDER BY max(at) DESC LIMIT ${SPEC.CHATS_MAX}`,
        [owner]
      )
      return json(200, {
        ok: true,
        chats: rows.map(r => ({
          thread: r.thread,
          items: r.items,
          lastAt: new Date(Number(r.last)).toISOString(),
          title: r.first ?? '',
          preview: r.latest ?? '',
        })),
      })
    }
    if (!THREAD.test(thread)) return json(400, { ok: false, error: 'thread' })
    const { rows } = await db.query(
      `SELECT item FROM (
         SELECT item, at FROM chat_items
          WHERE owner = $1 AND thread = $2 AND NOT hidden
          ORDER BY at DESC LIMIT ${SPEC.PER_CHAT_MAX}) t ORDER BY at`,
      [owner, thread]
    )
    return json(200, { ok: true, items: rows.map(r => r.item) })
  }
  if (req.method !== 'POST')
    return json(405, { ok: false, error: 'GET or POST' })

  let raw = ''
  for await (const part of req) {
    raw += part
    if (raw.length > MAX_BODY) return json(413, { ok: false, error: 'long' })
  }
  let body: Record<string, unknown> = {}
  try {
    body = Object(JSON.parse(raw))
  } catch {
    // Nothing readable has no thread, and is answered below.
  }
  const thread = String(body.thread ?? '')
  if (!THREAD.test(thread)) return json(400, { ok: false, error: 'thread' })
  if (body.do === 'hide') {
    await db.query(
      `UPDATE chat_items SET hidden = true WHERE owner = $1 AND thread = $2`,
      [owner, thread]
    )
    return json(200, { ok: true })
  }
  const items = Array.isArray(body.items)
    ? body.items.slice(0, SPEC.ITEMS_AT_ONCE).map(itemOf)
    : []
  const good = items.filter((x): x is Item => x !== null)
  const kept = await put(db, owner, thread, good)
  return json(200, { ok: true, kept, refused: items.length - good.length })
}
