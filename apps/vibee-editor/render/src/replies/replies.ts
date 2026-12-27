/**
 * ANSWERS THAT ARE READY BEFORE THEY ARE ASKED FOR (automation/reply-desk.t27).
 *
 *   GET  /api/replies            on or off, the drafts that wait, the last that went and who opened them
 *   POST /api/replies {do}       start | stop | look | text | again | skip | send
 *   GET  /api/replies/go/:token  the presentation of a letter: counted, opened
 *
 * The clock looks into the owner's Telegram only after their own "start". A
 * draft goes to nobody by itself: "send" is a press on one draft, and it is
 * refused when the talk has moved on since the draft was made.
 */
import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  AT_ONCE,
  DAY_MAX,
  EVERY_S,
  REPLY_MAX,
  SIZE,
  askDraft,
  readDraft,
  type Line,
  type ReplySlide,
  type ReplyState,
} from '../../../packages/vibee-atoms/src/reply-desk'
import type { ReplyTelegram } from './telegram'

interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export interface ReplyDeps {
  db: Db
  who: (req: IncomingMessage) => string | null
  /** The desk is open to the owner and to those who work for him. */
  may?: (who: string) => Promise<boolean>
  telegram: ReplyTelegram
  /** A free model of the server's own ladder. */
  think: (
    text: string
  ) => Promise<{ ok: boolean; text?: string; error?: string }>
  tell?: (who: string, text: string) => Promise<unknown>
  /** The code of the person's own link, so that a guest of the presentation is counted to them. */
  code?: (who: string) => Promise<string>
}

const APP = 'https://app.t27.ai'
const TABLES = [
  `CREATE TABLE IF NOT EXISTS reply_desks (
     owner TEXT PRIMARY KEY, is_on BOOLEAN NOT NULL DEFAULT false, looked_at TIMESTAMPTZ, error TEXT)`,
  `CREATE TABLE IF NOT EXISTS reply_drafts (
     id BIGSERIAL PRIMARY KEY, owner TEXT NOT NULL, peer TEXT NOT NULL, name TEXT NOT NULL, username TEXT NOT NULL DEFAULT '',
     last BIGINT NOT NULL, lines JSONB NOT NULL, state TEXT NOT NULL, reply TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '',
     slides JSONB NOT NULL DEFAULT '[]', deck TEXT, token TEXT UNIQUE, opens INTEGER NOT NULL DEFAULT 0, sent BIGINT, note TEXT,
     made_at TIMESTAMPTZ NOT NULL DEFAULT now(), went_at TIMESTAMPTZ, UNIQUE (owner, peer, last))`,
]
let ready: Promise<unknown> | null = null
const tables = (db: Db) =>
  (ready ??= (async () => {
    for (const t of TABLES) await db.query(t)
    // A letter whose fate is not known is not sent again by a machine.
    await db.query(
      `UPDATE reply_drafts SET state = 'failed', note = 'unknown' WHERE state = 'sending'`
    )
  })().catch(e => {
    ready = null
    throw e
  }))
export const forgetReplyTables = () => {
  ready = null
}

const FIELDS = `id::int AS id, peer, name, username, lines, state, reply, title, slides, opens, note,
  (extract(epoch FROM made_at) * 1000)::bigint::text AS made, (extract(epoch FROM went_at) * 1000)::bigint::text AS went`

export interface ReplyDraft {
  id: number
  name: string
  username: string
  lines: Line[]
  state: ReplyState
  reply: string
  title: string
  slides: ReplySlide[]
  opens: number
  note: string | null
  made: string
  went: string | null
}

async function view(db: Db, owner: string) {
  const [desk] = (
    await db.query(`SELECT is_on, error FROM reply_desks WHERE owner = $1`, [
      owner,
    ])
  ).rows
  const drafts = (
    await db.query(
      `SELECT ${FIELDS} FROM reply_drafts WHERE owner = $1 AND state IN ('ready', 'failed') ORDER BY made_at DESC LIMIT 20`,
      [owner]
    )
  ).rows
  const went = (
    await db.query(
      `SELECT ${FIELDS} FROM reply_drafts WHERE owner = $1 AND state = 'sent' ORDER BY went_at DESC LIMIT 10`,
      [owner]
    )
  ).rows
  return {
    ok: true,
    on: Boolean(desk?.is_on),
    error: desk?.error ?? null,
    drafts,
    went,
  }
}

const draftFor = async (
  d: ReplyDeps,
  name: string,
  lines: Line[],
  wish = ''
) => {
  const said = await d.think(askDraft(name, lines, wish))
  return said.ok && said.text ? readDraft(said.text) : null
}

/** One look: whoever waits and has no draft for their last word gets one. */
export async function lookOnce(d: ReplyDeps, owner: string): Promise<number> {
  const { db } = d
  const day = (
    await db.query(
      `SELECT count(*)::int AS n FROM reply_drafts WHERE owner = $1 AND made_at > now() - interval '1 day'`,
      [owner]
    )
  ).rows[0].n
  const room = Math.min(AT_ONCE, DAY_MAX - Number(day))
  if (room <= 0) return 0
  const seen = new Set(
    (
      await db.query(
        `SELECT peer, last::text AS last FROM reply_drafts WHERE owner = $1`,
        [owner]
      )
    ).rows.map(r => `${r.peer} ${r.last}`)
  )
  let made = 0
  let error: string | null = null
  try {
    for (const w of await d.telegram.waiting(
      owner,
      x => seen.has(`${x.peer} ${x.last}`),
      room
    )) {
      const got = await draftFor(d, w.name, w.lines)
      // No model answered: nothing is written, the next look tries again.
      if (!got) continue
      // Their newer word makes the older draft of the same talk useless.
      await db.query(
        `UPDATE reply_drafts SET state = 'moved' WHERE owner = $1 AND peer = $2 AND state = 'ready'`,
        [owner, w.peer]
      )
      await db.query(
        `INSERT INTO reply_drafts (owner, peer, name, username, last, lines, state, reply, title, slides, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT DO NOTHING`,
        [
          owner,
          w.peer,
          w.name,
          w.username,
          w.last,
          JSON.stringify(w.lines),
          got.answer ? 'ready' : 'skipped',
          got.answer ? got.reply : '',
          got.answer ? got.title : '',
          JSON.stringify(got.answer ? got.slides : []),
          got.answer ? null : got.why,
        ]
      )
      if (got.answer) made++
    }
  } catch (e) {
    error = String((e as Error).message).slice(0, 200)
  }
  await db.query(
    `UPDATE reply_desks SET looked_at = now(), error = $2 WHERE owner = $1`,
    [owner, error]
  )
  if (made)
    await d.tell?.(
      owner,
      `Ответы готовы: ${made}. В каждом текст и презентация по теме переписки. Проверь и отправь: https://t.me/t27ai_bot?start=app_chat` // cyrillic-ok
    )
  return made
}

/** The clock: every desk that is on, no more often than the law says. */
export async function replyTick(d: ReplyDeps): Promise<void> {
  await tables(d.db)
  const { rows } = await d.db.query(
    `SELECT owner FROM reply_desks WHERE is_on AND (looked_at IS NULL OR looked_at < now() - interval '${EVERY_S} seconds')`
  )
  for (const r of rows) await lookOnce(d, String(r.owner))
}

const BODY_MAX = 6_000_000 // t27-plumbing: a transport bound, one picture in base64 and words
async function bodyOf(req: IncomingMessage): Promise<Record<string, any>> {
  const parts: Buffer[] = []
  let n = 0
  for await (const p of req) {
    n += p.length
    if (n > BODY_MAX) return {}
    parts.push(p as Buffer)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8')) ?? {}
  } catch {
    return {}
  }
}

export async function handleReplies(
  req: IncomingMessage,
  res: ServerResponse,
  d: ReplyDeps
): Promise<boolean> {
  const { db } = d
  const json = (code: number, body: unknown) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(body))
    return true
  }
  await tables(db)
  const path = (req.url ?? '/').split('?')[0]

  // ---- open: the presentation behind a letter
  const go = /^\/api\/replies\/go\/([\w-]{8,40})$/.exec(path)?.[1]
  if (go) {
    const row = (
      await db.query(
        `SELECT owner, deck FROM reply_drafts WHERE token = $1 AND deck IS NOT NULL`,
        [go]
      )
    ).rows[0]
    if (
      row &&
      req.method === 'GET' &&
      !/bot|preview|crawl|spider/i.test(
        String(req.headers['user-agent'] ?? 'bot')
      )
    )
      await db.query(
        `UPDATE reply_drafts SET opens = opens + 1 WHERE token = $1`,
        [go]
      )
    const code =
      row && d.code ? await d.code(String(row.owner)).catch(() => '') : ''
    res.writeHead(302, {
      Location: row
        ? `${APP}/gift.html?size=${SIZE}${code ? `&ref=${code}` : ''}#${row.deck}`
        : APP,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    })
    res.end()
    return true
  }

  const who = d.who(req)
  if (!who) return json(401, { ok: false, error: 'unauthorized' })
  if (d.may && !(await d.may(who)))
    return json(403, { ok: false, error: 'closed' })
  if (path !== '/api/replies')
    return json(404, { ok: false, error: 'not_found' })
  if (req.method === 'GET') return json(200, await view(db, who))
  if (req.method !== 'POST') return json(405, { ok: false, error: 'method' })
  const b = await bodyOf(req)
  const id = Number(b.id)
  const mine = async () =>
    Number.isSafeInteger(id)
      ? (
          await db.query(
            `SELECT id::int AS id, peer, name, last::text AS last, lines, state FROM reply_drafts WHERE id = $1 AND owner = $2`,
            [id, who]
          )
        ).rows[0]
      : null

  switch (b.do) {
    case 'start':
    case 'stop':
      await db.query(
        `INSERT INTO reply_desks (owner, is_on) VALUES ($1, $2) ON CONFLICT (owner) DO UPDATE SET is_on = $2, error = NULL`,
        [who, b.do === 'start']
      )
      if (b.do === 'start') void lookOnce(d, who).catch(() => undefined)
      return json(200, await view(db, who))
    case 'look':
      await lookOnce(d, who)
      return json(200, await view(db, who))
    case 'text':
      await db.query(
        `UPDATE reply_drafts SET reply = $3 WHERE id = $1 AND owner = $2 AND state IN ('ready', 'failed')`,
        [
          id,
          who,
          String(b.text ?? '')
            .trim()
            .slice(0, REPLY_MAX),
        ]
      )
      return json(200, await view(db, who))
    case 'skip':
      await db.query(
        `UPDATE reply_drafts SET state = 'skipped' WHERE id = $1 AND owner = $2 AND state IN ('ready', 'failed')`,
        [id, who]
      )
      return json(200, await view(db, who))
    case 'again': {
      const x = await mine()
      if (!x || (x.state !== 'ready' && x.state !== 'failed'))
        return json(404, { ok: false, error: 'no_draft' })
      const got = await draftFor(
        d,
        x.name,
        x.lines,
        String(b.wish ?? '').slice(0, 500)
      )
      if (!got?.answer) return json(502, { ok: false, error: 'no_model' })
      await db.query(
        `UPDATE reply_drafts SET reply = $2, title = $3, slides = $4, note = NULL, state = 'ready' WHERE id = $1`,
        [id, got.reply, got.title, JSON.stringify(got.slides)]
      )
      return json(200, await view(db, who))
    }
    case 'send': {
      const text = String(b.text ?? '')
        .trim()
        .slice(0, REPLY_MAX)
      const deck = String(b.deck ?? '')
      if (!text) return json(400, { ok: false, error: 'text' })
      if (!/^[\w~.-]{20,60000}$/.test(deck))
        return json(400, { ok: false, error: 'deck' })
      const picture = b.picture
        ? Buffer.from(String(b.picture), 'base64')
        : null
      if (picture && !(picture[0] === 0xff && picture[1] === 0xd8))
        return json(400, { ok: false, error: 'picture' })
      const token = randomBytes(9).toString('base64url')
      // Taken before it goes, so that two presses send one letter.
      const x = (
        await db.query(
          `UPDATE reply_drafts SET state = 'sending', reply = $3, deck = $4, token = $5, note = NULL
            WHERE id = $1 AND owner = $2 AND state IN ('ready', 'failed') RETURNING peer, last::text AS last`,
          [id, who, text, deck, token]
        )
      ).rows[0]
      if (!x) return json(409, { ok: false, error: 'gone' })
      try {
        const sent = await d.telegram.send(who, x.peer, Number(x.last), {
          text: `${text}\n\n${APP}/api/replies/go/${token}`,
          picture,
        })
        await db.query(
          `UPDATE reply_drafts SET state = $2, sent = $3, went_at = now() WHERE id = $1`,
          [id, sent === null ? 'moved' : 'sent', sent]
        )
        return json(200, {
          ...(await view(db, who)),
          ...(sent === null ? { ok: false, error: 'moved' } : {}),
        })
      } catch (e) {
        const note = String((e as Error).message).slice(0, 200)
        await db.query(
          `UPDATE reply_drafts SET state = 'failed', note = $2 WHERE id = $1`,
          [id, note]
        )
        return json(200, { ...(await view(db, who)), ok: false, error: note })
      }
    }
    default:
      return json(400, { ok: false, error: 'do' })
  }
}
