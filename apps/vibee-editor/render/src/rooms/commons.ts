/**
 * THE COMMON LIBRARY (automation/room-commons.t27): screens, functions, crons
 * and logic that one person made and everybody may take.
 *
 * A work is one text file with the name of its author. Taking it puts a copy
 * into the project of a room under its own number, so the page of the room is
 * never overwritten and the credit is never lost: a work made from a copy names
 * the one it came from. A job of the server is opened by an admin and has no
 * text, only its name and its time.
 */
import * as SPEC from '../../../packages/vibee-atoms/src/spec/room-commons.gen'
import {
  counts,
  mayOpenJob,
  mayShare,
  mayTake,
  mayWithdraw,
  sharesLeft,
  sizeFits,
} from '../../../packages/vibee-atoms/src/spec/room-commons.logic'
import type {
  CommonRow,
  CommonWork,
} from '../../../packages/vibee-atoms/src/room-commons'
import { PartError } from './parts'

interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
/** The files of a room as this module needs them: read, and written as a new revision. */
export interface ProjectDoor {
  read: () => Promise<{ files: Record<string, string>; entry: string }>
  write: (next: {
    files: Record<string, string>
    entry: string
  }) => Promise<object | null>
}

export async function ensureCommonsTable(db: Db) {
  await db.query(
    `CREATE TABLE IF NOT EXISTS team_commons (
       n BIGSERIAL PRIMARY KEY, kind TEXT NOT NULL, ref TEXT, name TEXT NOT NULL, note TEXT NOT NULL,
       text TEXT NOT NULL, by_id TEXT NOT NULL, by_name TEXT NOT NULL, parent BIGINT,
       gone BOOLEAN NOT NULL DEFAULT FALSE, at TIMESTAMPTZ NOT NULL DEFAULT now())`
  )
  await db.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS team_commons_ref ON team_commons (kind, ref)`
  )
  await db.query(
    `CREATE TABLE IF NOT EXISTS team_commons_taken (
       n BIGINT NOT NULL, person TEXT NOT NULL, PRIMARY KEY (n, person))`
  )
}

const kindOf = (raw: unknown) =>
  (SPEC.KINDS as readonly string[]).indexOf(String(raw))
const line = (raw: unknown, max: number) =>
  String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

/** A key in a shared text would be everybody's key. */
const KEYS =
  /\b(sk-[A-Za-z0-9_-]{20,}|nvapi-[\w-]{20,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA[A-Z0-9]{16}|AIza[\w-]{30,}|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}|\d{8,10}:[\w-]{35})\b|PRIVATE KEY-----|\b\w+:\/\/[^\s:@/]+:[^\s@/]{4,}@/

const ROWS = `SELECT c.n::int, c.name, c.note, c.by_name AS by, c.by_id, length(c.text)::int AS size,
    p.name AS parent, p.by_name AS parent_by,
    (SELECT count(*)::int FROM team_commons_taken t WHERE t.n = c.n) AS taken
  FROM team_commons c LEFT JOIN team_commons p ON p.n = c.parent`
const asRow = (r: any, me: string, admin: boolean): CommonRow => ({
  n: r.n,
  name: r.name,
  note: r.note,
  by: r.by,
  size: r.size,
  taken: r.taken,
  from: r.parent ? { name: r.parent, by: r.parent_by } : null,
  mine: mayWithdraw(r.by_id === me, admin),
})

export async function listCommons(
  db: Db,
  rawKind: unknown,
  me: string,
  admin: boolean
): Promise<CommonRow[]> {
  if (kindOf(rawKind) < 0) throw new PartError(400, 'kind')
  const { rows } = await db.query(
    `${ROWS} WHERE c.kind = $1 AND c.ref IS NULL AND NOT c.gone ORDER BY taken DESC, c.n DESC LIMIT ${SPEC.PAGE}`,
    [String(rawKind)]
  )
  return rows.map(r => asRow(r, me, admin))
}

const workOf = async (db: Db, rawKind: unknown, n: unknown) =>
  (
    await db.query(
      `SELECT n::int, kind, name, text, by_id FROM team_commons
        WHERE n = $1 AND kind = $2 AND ref IS NULL AND NOT gone`,
      [Number.isSafeInteger(Number(n)) ? Number(n) : 0, String(rawKind)]
    )
  ).rows[0]

export async function oneCommon(
  db: Db,
  rawKind: unknown,
  n: unknown
): Promise<CommonWork> {
  const row = await workOf(db, rawKind, n)
  if (!row) throw new PartError(404, 'no_work')
  return { n: row.n, name: row.name, text: row.text }
}

/** The jobs of the server an admin opened to everybody. */
export const openedJobs = async (
  db: Db,
  kind: string
): Promise<{ id: string; name: string; note: string }[]> =>
  (
    await db.query(
      `SELECT ref AS id, name, note FROM team_commons WHERE kind = $1 AND ref IS NOT NULL AND NOT gone ORDER BY name`,
      [kind]
    )
  ).rows

const pathOf = (kind: number, n: number) =>
  `${SPEC.WORDS[kind]}-${n}.${SPEC.ENDS[kind]}`
/** `screen-12.html` came from work 12. */
const parentOf = (kind: number, path: unknown) => {
  const m = /^([a-z]+)-(\d+)\.[a-z0-9]+$/.exec(String(path ?? ''))
  return m && m[1] === SPEC.WORDS[kind] ? Number(m[2]) : null
}

/** share, take, withdraw or open a job: one press in a room. */
export async function pressCommons(
  db: Db,
  at: {
    id: string
    name: string
    member: boolean
    owner: boolean
    admin: boolean
  },
  body: Record<string, unknown>,
  project: ProjectDoor,
  job: (kind: string, id: string) => Promise<{ name: string; note: string }>
): Promise<object> {
  const kind = kindOf(body.kind)
  if (kind < 0) throw new PartError(400, 'kind')
  const word = SPEC.KINDS[kind]
  if (body.do === 'share') {
    if (!mayShare(at.owner, at.admin)) throw new PartError(403, 'owner_shares')
    const name = line(body.name, SPEC.NAME_MAX)
    const text = typeof body.text === 'string' ? body.text : ''
    if (!name || !sizeFits(text.length)) throw new PartError(400, 'work')
    if (KEYS.test(text)) throw new PartError(409, 'has_key')
    const day = await db.query(
      `SELECT count(*)::int AS n FROM team_commons WHERE by_id = $1 AND at > now() - interval '1 day'`,
      [at.id]
    )
    if (!sharesLeft(day.rows[0].n)) throw new PartError(429, 'limit')
    const from = parentOf(kind, body.path)
    const parent = from ? await workOf(db, word, from) : null
    const { rows } = await db.query(
      `INSERT INTO team_commons (kind, name, note, text, by_id, by_name, parent)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING n::int`,
      [
        word,
        name,
        line(body.note, SPEC.NOTE_MAX),
        text,
        at.id,
        at.name || '?',
        parent?.n ?? null,
      ]
    )
    return { n: rows[0].n }
  }
  if (body.do === 'take') {
    if (!mayTake(at.member)) throw new PartError(403, 'members_only')
    const row = await workOf(db, word, body.n)
    if (!row) throw new PartError(404, 'no_work')
    const path = pathOf(kind, row.n)
    const now = await project.read()
    // A copy that is there already may hold somebody's changes: it is opened and not written again.
    if (now.files[path] === undefined) {
      const wrote = await project.write({
        entry: now.entry,
        files: { ...now.files, [path]: row.text },
      })
      if (!wrote) throw new PartError(409, 'no_room_for_it')
    }
    if (counts(row.by_id === at.id, false))
      await db.query(
        `INSERT INTO team_commons_taken (n, person) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [row.n, at.id]
      )
    return { path }
  }
  if (body.do === 'withdraw') {
    const row = await workOf(db, word, body.n)
    if (!row) throw new PartError(404, 'no_work')
    if (!mayWithdraw(row.by_id === at.id, at.admin))
      throw new PartError(403, 'not_yours')
    await db.query(`UPDATE team_commons SET gone = TRUE WHERE n = $1`, [row.n])
    return {}
  }
  if (body.do === 'job') {
    if (!mayOpenJob(at.admin)) throw new PartError(403, 'admins_only')
    const id = String(body.id ?? '').slice(0, 200)
    if (body.on !== true) {
      await db.query(
        `UPDATE team_commons SET gone = TRUE WHERE kind = $1 AND ref = $2`,
        [word, id]
      )
      return {}
    }
    const real = await job(word, id)
    await db.query(
      `INSERT INTO team_commons (kind, ref, name, note, text, by_id, by_name) VALUES ($1, $2, $3, $4, '', $5, $6)
       ON CONFLICT (kind, ref) DO UPDATE SET gone = FALSE, name = EXCLUDED.name, note = EXCLUDED.note`,
      [word, id, real.name, real.note, at.id, at.name || '?']
    )
    return {}
  }
  throw new PartError(400, 'bad_request')
}
