/**
 * WHO BROUGHT WHOM (automation/invite-links.t27).
 *
 *   GET  /i/:code            the link of a person: counted, sent on into the app
 *   GET  /api/invite         my link and my count: visits, people, who of them paid and how much
 *   POST /api/invite/claim   {code} a person who has just come says whose link it was
 *
 * One person is brought once and by one; whoever was here before is nobody's.
 * Money is token_ledger, purchases only: nothing is counted twice and nothing
 * is written there. A reward is not paid here, the owner has not named it.
 */
import { randomInt } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  CODE_FROM,
  CODE_LEN,
  KEEP_DAYS,
  LAST_SHOWN,
  NEW_WITHIN_H,
  REWARD_PC,
  inviteCode,
  inviteLink,
} from '../../../packages/vibee-atoms/src/invite-links'

interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export interface InviteDeps {
  db: Db
  who: (req: IncomingMessage) => string | null
}
export interface InviteView {
  code: string
  link: string
  visits: number
  people: number
  paid: number
  tokens: number
  /** Brought earlier by the link of the bot (users.inviter); not in the count above. */
  before: number
  /** Percent of a payment; 0 while the owner has not named one. */
  reward: number
  last: { at: number; tokens: number }[]
}

/** Straight to our own address: the main app of the bot is an address kept in BotFather, and it stayed on a host that is gone
 *  (the owner's QR opened Railway, 2026-12-27). */
const APP = 'https://app.t27.ai'
const TABLES = [
  `CREATE TABLE IF NOT EXISTS invite_codes (
     owner TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, made_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS invite_visits (
     code TEXT NOT NULL, day DATE NOT NULL DEFAULT current_date, n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (code, day))`,
  `CREATE TABLE IF NOT EXISTS invite_people (
     person TEXT PRIMARY KEY, owner TEXT NOT NULL, came_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS invite_people_owner ON invite_people (owner, came_at DESC)`,
]
let ready: Promise<unknown> | null = null
const tables = (db: Db) =>
  (ready ??= (async () => {
    for (const t of TABLES) await db.query(t)
  })().catch(e => {
    ready = null
    throw e
  }))
export const forgetInviteTables = () => {
  ready = null
}

const newCode = () =>
  Array.from(
    { length: CODE_LEN },
    () => CODE_FROM[randomInt(CODE_FROM.length)]
  ).join('')

async function codeOf(db: Db, owner: string): Promise<string> {
  const read = async () =>
    (await db.query(`SELECT code FROM invite_codes WHERE owner = $1`, [owner]))
      .rows[0]?.code as string | undefined
  const had = await read()
  if (had) return had
  await db.query(
    `INSERT INTO invite_codes (owner, code) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [owner, newCode()]
  )
  const made = await read()
  if (!made) throw new Error('no code')
  return made
}

/** A table of another module may not be here yet: then nothing is known. */
const soft = async (db: Db, sql: string, params: unknown[]) => {
  try {
    return (await db.query(sql, params)).rows
  } catch {
    return []
  }
}

export async function inviteView(db: Db, owner: string): Promise<InviteView> {
  await tables(db)
  const code = await codeOf(db, owner)
  const [visits] = (
    await db.query(
      `SELECT COALESCE(sum(n), 0)::int AS n FROM invite_visits WHERE code = $1`,
      [code]
    )
  ).rows
  const people = (
    await db.query(
      `SELECT person, (extract(epoch FROM came_at) * 1000)::bigint::text AS at FROM invite_people WHERE owner = $1 ORDER BY came_at DESC`,
      [owner]
    )
  ).rows
  const bought = await soft(
    db,
    `SELECT p.person, sum(l.delta)::int AS tokens FROM invite_people p
       JOIN token_ledger l ON l.telegram_id = p.person AND l.kind = 'purchase' AND l.created_at >= p.came_at
      WHERE p.owner = $1 GROUP BY p.person`,
    [owner]
  )
  const tokens = new Map(bought.map(x => [x.person, Number(x.tokens)]))
  const [before] = await soft(
    db,
    `SELECT count(*)::int AS n FROM users u JOIN users me ON u.inviter::text = me.user_id::text
      WHERE me.telegram_id::text = $1 AND u.telegram_id::text NOT IN (SELECT person FROM invite_people)`,
    [owner]
  )
  return {
    code,
    link: inviteLink(code),
    visits: Number(visits.n),
    people: people.length,
    paid: tokens.size,
    tokens: [...tokens.values()].reduce((a, b) => a + b, 0),
    before: Number(before?.n ?? 0),
    reward: REWARD_PC,
    last: people
      .slice(0, LAST_SHOWN)
      .map(p => ({ at: Number(p.at), tokens: tokens.get(p.person) ?? 0 })),
  }
}

export type Claim = 'counted' | 'already' | 'own' | 'not_new' | 'unknown'
export async function claimInvite(
  db: Db,
  person: string,
  raw: unknown
): Promise<Claim> {
  await tables(db)
  const code = inviteCode(raw)
  const owner = code
    ? (await db.query(`SELECT owner FROM invite_codes WHERE code = $1`, [code]))
        .rows[0]?.owner
    : null
  if (!owner) return 'unknown'
  if (owner === person) return 'own'
  const was = await db.query(`SELECT 1 FROM invite_people WHERE person = $1`, [
    person,
  ])
  if (was.rows.length) return 'already'
  const old = `now() - interval '${NEW_WITHIN_H} hours'`
  for (const sql of [
    `SELECT 1 FROM users WHERE telegram_id::text = $1 AND created_at < ${old} LIMIT 1`,
    `SELECT 1 FROM app_sessions WHERE telegram_id = $1 AND created_at < ${old} LIMIT 1`,
    `SELECT 1 FROM token_ledger WHERE telegram_id = $1 AND created_at < ${old} LIMIT 1`,
  ])
    if ((await soft(db, sql, [person])).length) return 'not_new'
  const put = await db.query(
    `INSERT INTO invite_people (person, owner) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING person`,
    [person, owner]
  )
  return put.rows.length ? 'counted' : 'already'
}

/** A messenger that draws a preview and a search engine are not people. */
const MACHINE =
  /bot|crawl|spider|preview|facebookexternalhit|whatsapp|curl|wget|python|headless/i

async function visit(req: IncomingMessage, res: ServerResponse, db: Db) {
  const code = inviteCode((req.url ?? '').split('?')[0].slice('/i/'.length))
  const known = code
    ? (await db.query(`SELECT 1 FROM invite_codes WHERE code = $1`, [code]))
        .rows.length > 0
    : false
  if (
    code &&
    known &&
    req.method === 'GET' &&
    !MACHINE.test(String(req.headers['user-agent'] ?? 'bot'))
  )
    await db.query(
      `INSERT INTO invite_visits (code) VALUES ($1) ON CONFLICT (code, day) DO UPDATE SET n = invite_visits.n + 1`,
      [code]
    )
  res.writeHead(302, {
    Location: code && known ? `${APP}/welcome?ref=${code}` : APP,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  })
  res.end()
}

const CLAIM_MAX = 400 // t27-plumbing: a body with one code
async function codeIn(req: IncomingMessage): Promise<unknown> {
  let s = ''
  for await (const part of req) {
    s += part
    if (s.length > CLAIM_MAX) return null
  }
  try {
    return JSON.parse(s)?.code
  } catch {
    return null
  }
}

export async function handleInvite(
  req: IncomingMessage,
  res: ServerResponse,
  d: InviteDeps
): Promise<boolean> {
  const path = (req.url ?? '/').split('?')[0]
  await tables(d.db)
  if (path.startsWith('/i/')) {
    await visit(req, res, d.db)
    return true
  }
  const json = (code: number, body: unknown) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(body))
    return true
  }
  const who = d.who(req)
  if (!who) return json(401, { ok: false, error: 'unauthorized' })
  if (path === '/api/invite' && req.method === 'GET')
    return json(200, await inviteView(d.db, who))
  if (path === '/api/invite/claim' && req.method === 'POST')
    return json(200, {
      ok: true,
      claim: await claimInvite(d.db, who, await codeIn(req)),
      keep_days: KEEP_DAYS,
    })
  return json(404, { ok: false, error: 'not_found' })
}
