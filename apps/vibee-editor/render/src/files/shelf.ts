/**
 * THE SHELF OF FILES ON OUR OWN SERVER (automation/file-shelf.t27).
 *
 *   POST   /api/files              a file as the body, its name in X-Filename
 *   PUT    /api/files/up/:token    the same by a link for one file (curl, a phone)
 *   GET    /api/files              my files
 *   GET    /api/files/:id/:name    a file, by an address nobody can guess
 *   DELETE /api/files/:id          my file, by my press
 *   GET|POST|DELETE /api/files/keys   keys that may only put and list
 *
 * A body goes to the disk as it comes, never into memory. What a file is, is
 * said by its first bytes; a page, a script and a program are refused.
 */
import { createHash, randomBytes } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import {
  mkdir,
  open,
  readFile,
  rename,
  rm,
  stat,
  statfs,
} from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import {
  FILE_MAX,
  FREE_MIN_PC,
  KEYS_MAX,
  KEY_DAYS,
  KEY_DAYS_MAX,
  KEY_PREFIX,
  LINK_LIFE_S,
  PARTS_MAX,
  PART_LIFE_S,
  PART_MAX,
  PERSON_MAX,
  mimeOf,
  type ShelfType,
} from '../../../packages/vibee-atoms/src/file-shelf'

interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export interface ShelfDeps {
  db: Db
  who: (req: IncomingMessage) => string | null
  dir?: string
  /** Brings an outside address to a side file, never one of our own network. */
  reach?: (url: string, to: string) => Promise<unknown>
}
export interface Kept {
  id: string
  name: string
  type: string
  size: number
  url: string
}
export class Refused extends Error {
  constructor(
    public code: number,
    message: string
  ) {
    super(message)
  }
}

const APP = 'https://app.t27.ai'
const dirOf = (d: ShelfDeps) => d.dir ?? process.env.FILES_DIR ?? '/files'
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const newId = () => randomBytes(12).toString('hex')

const TABLES = [
  `CREATE TABLE IF NOT EXISTS shelf_files (
     id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL,
     size BIGINT NOT NULL, made_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS shelf_files_owner ON shelf_files (owner, made_at DESC)`,
  `CREATE TABLE IF NOT EXISTS shelf_doors (
     hash TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, label TEXT NOT NULL DEFAULT '',
     until TIMESTAMPTZ NOT NULL, closed BOOLEAN NOT NULL DEFAULT false, made_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
]
let ready: Promise<unknown> | null = null
const tables = (db: Db) =>
  (ready ??= (async () => {
    for (const t of TABLES) await db.query(t)
  })().catch(e => {
    ready = null
    throw e
  }))
export const forgetShelfTables = () => {
  ready = null
}

/** What the bytes are; null for what is not taken. Pure. */
export function typeOf(b: Buffer): ShelfType | null {
  const at = (n: number, s: string) =>
    b.subarray(n, n + s.length).toString('latin1') === s
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (at(0, '\x89PNG')) return 'png'
  if (at(0, 'GIF8')) return 'gif'
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'webp'
  if (at(0, 'RIFF') && at(8, 'WAVE')) return 'wav'
  if (at(4, 'ftyp')) {
    if (at(8, 'qt')) return 'mov'
    return /^(hei|mif1|msf1)/.test(b.subarray(8, 12).toString('latin1'))
      ? 'heic'
      : 'mp4'
  }
  if (b.readUInt32BE && b.length > 3 && b.readUInt32BE(0) === 0x1a45dfa3)
    return 'webm'
  if (at(0, 'OggS')) return 'ogg'
  if (at(0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3'
  if (at(0, '%PDF-')) return 'pdf'
  if (at(0, 'PK\x03\x04')) return 'zip'
  // Words: no zero bytes, right UTF-8, and not a page or a script by its opening.
  if (b.includes(0)) return null
  const text = b.toString('utf8').replace(/\uFFFD$/, '')
  if (text.includes('\uFFFD')) return null
  return /^\s*(<|#!)/.test(text) ? null : 'txt'
}

/** A name for the address: letters and digits, with the ending of what it is. Pure. */
export const safeName = (raw: string, type: string): string => {
  const base = raw
    .normalize('NFC')
    .replace(/^.*[\\/]/, '')
    .replace(/\.[A-Za-z0-9]{1,5}$/, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${base || 'file'}.${type}`
}
const urlOf = (id: string, name: string) =>
  `${APP}/api/files/${id}/${encodeURIComponent(name)}`

async function room(d: ShelfDeps, owner: string, more: number) {
  const { rows } = await d.db.query(
    `SELECT coalesce(sum(size), 0)::text AS n FROM shelf_files WHERE owner = $1`,
    [owner]
  )
  if (Number(rows[0]?.n) + more > PERSON_MAX) throw new Refused(413, 'quota')
  const s = await statfs(dirOf(d))
  if ((Number(s.bavail) * 100) / Number(s.blocks) < FREE_MIN_PC)
    throw new Refused(507, 'disk')
}

/** Everything that comes in goes this way: to a side file, looked at, then to its place. */
export async function keep(
  d: ShelfDeps,
  owner: string,
  name: string,
  body: AsyncIterable<Uint8Array>
): Promise<Kept> {
  await tables(d.db)
  await room(d, owner, 0)
  const dir = dirOf(d)
  await mkdir(join(dir, 'in'), { recursive: true })
  const id = newId()
  const side = join(dir, 'in', id)
  const out = createWriteStream(side, { mode: 0o600 })
  let size = 0
  try {
    for await (const part of body) {
      size += part.length
      if (size > FILE_MAX) throw new Refused(413, 'too large')
      if (!out.write(part))
        await new Promise<void>(ok => out.once('drain', () => ok()))
    }
    await new Promise<void>((ok, no) => {
      out.on('error', no)
      out.end(() => ok())
    })
    if (!size) throw new Refused(400, 'empty')
    const head = Buffer.alloc(Math.min(size, 65536))
    const f = await open(side)
    await f.read(head, 0, head.length, 0)
    await f.close()
    const type = typeOf(head)
    if (!type) throw new Refused(415, 'type')
    await room(d, owner, size)
    const kept = safeName(name, type)
    await mkdir(join(dir, id.slice(0, 2)), { recursive: true })
    await rename(side, join(dir, id.slice(0, 2), id))
    await d.db.query(
      `INSERT INTO shelf_files (id, owner, name, type, size) VALUES ($1, $2, $3, $4, $5)`,
      [id, owner, kept, type, size]
    )
    return { id, name: kept, type: mimeOf(type), size, url: urlOf(id, kept) }
  } catch (e) {
    out.destroy()
    await rm(side, { force: true })
    throw e
  }
}
/** Where the voice service leaves a film it has made, before it is kept. */
export const sidePath = (d: ShelfDeps, id: string) =>
  join(dirOf(d), 'in', `voice-${id}`)
export const pathOf = (d: ShelfDeps, id: string) =>
  join(dirOf(d), id.slice(0, 2), id)

/** A link that takes one file within an hour. */
export async function oneTimeLink(d: ShelfDeps, owner: string) {
  await tables(d.db)
  const token = randomBytes(24).toString('base64url')
  await d.db.query(
    `INSERT INTO shelf_doors (hash, owner, kind, until) VALUES ($1, $2, 'link', now() + interval '${LINK_LIFE_S} seconds')`,
    [hash(token), owner]
  )
  // For a program that sends the file, not for a person to open.
  const url = `${APP}/api/files/up/${token}`
  return { url, minutes: LINK_LIFE_S / 60 }
}

export async function listFiles(d: ShelfDeps, owner: string): Promise<Kept[]> {
  await tables(d.db)
  const { rows } = await d.db.query(
    `SELECT id, name, type, size::text AS size FROM shelf_files WHERE owner = $1 ORDER BY made_at DESC LIMIT 100`,
    [owner]
  )
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    type: mimeOf(r.type),
    size: Number(r.size),
    url: urlOf(r.id, r.name),
  }))
}

/** A file in parts, for a caller that has only the messages of MCP. */
export async function putPart(
  d: ShelfDeps,
  owner: string,
  x: { upload?: string; name?: string; n: number; data: string; last: boolean }
): Promise<{ upload: string; got: number } | Kept> {
  const upload = x.upload || newId()
  if (!/^[a-f0-9]{24}$/.test(upload)) throw new Refused(400, 'upload')
  if (!Number.isInteger(x.n) || x.n < 0 || x.n >= PARTS_MAX)
    throw new Refused(400, 'n')
  const bytes = Buffer.from(x.data, 'base64')
  if (!bytes.length || bytes.length > PART_MAX) throw new Refused(413, 'part')
  // The owner is in the path, so nobody goes on with the file of another.
  const at = join(dirOf(d), 'parts', hash(`${owner} ${upload}`))
  if (x.n > 0) {
    const s = await stat(at).catch(() => null)
    if (!s || Date.now() - s.birthtimeMs > PART_LIFE_S * 1000)
      throw new Refused(404, 'no such upload')
  }
  await mkdir(at, { recursive: true })
  const f = await open(join(at, String(x.n)), 'w', 0o600)
  await f.write(bytes)
  await f.close()
  if (!x.last) return { upload, got: x.n }
  try {
    return await keep(
      d,
      owner,
      x.name || 'file',
      (async function* () {
        for (let i = 0; i <= x.n; i++)
          yield await readFile(join(at, String(i))).catch(() => {
            throw new Refused(400, `part ${i} is missing`)
          })
      })()
    )
  } finally {
    await rm(at, { recursive: true, force: true })
  }
}

/** A file from an outside address, read by the server itself. */
export async function putFromUrl(
  d: ShelfDeps,
  owner: string,
  url: string,
  name?: string
): Promise<Kept> {
  if (!d.reach) throw new Refused(501, 'no way out')
  await tables(d.db)
  await room(d, owner, 0)
  const dir = join(dirOf(d), 'in')
  await mkdir(dir, { recursive: true })
  const side = join(dir, `far-${newId()}`)
  try {
    await d.reach(url, side)
    const last = new URL(url).pathname.split('/').pop() ?? ''
    return await keep(d, owner, name || last, createReadStream(side))
  } catch (e) {
    if (e instanceof Refused) throw e
    throw new Refused(502, String((e as Error).message).slice(0, 160))
  } finally {
    await rm(side, { force: true })
  }
}

export async function handleFiles(
  req: IncomingMessage,
  res: ServerResponse,
  d: ShelfDeps
): Promise<boolean> {
  const json = (code: number, body: unknown) => {
    // A refused body is not waited for.
    if (code >= 400) res.setHeader('Connection', 'close')
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(body))
    return true
  }
  const url = new URL(req.url ?? '/', 'http://x')
  const [, , , a, b] = url.pathname.split('/')
  await tables(d.db)
  const named = () => {
    try {
      return decodeURIComponent(
        String(req.headers['x-filename'] ?? b ?? 'file')
      )
    } catch {
      return 'file'
    }
  }
  try {
    // ---- a file by its address
    if (
      /^[a-f0-9]{24}$/.test(a ?? '') &&
      (req.method === 'GET' || req.method === 'HEAD')
    ) {
      const f = (
        await d.db.query(`SELECT name, type FROM shelf_files WHERE id = $1`, [
          a,
        ])
      ).rows[0]
      const at = pathOf(d, a)
      const s = f && (await stat(at).catch(() => null))
      if (!s) return json(404, { ok: false, error: 'no file' })
      const mime = mimeOf(f.type)
      // ?download=1: Telegram saves a file only when it comes as an attachment.
      const show =
        /^(image|video|audio)\/|pdf$/.test(mime) &&
        !/[?&]download=1(&|$)/.test(req.url ?? '')
      const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''))
      let from = 0
      let to = s.size - 1
      if (range && (range[1] || range[2])) {
        from = range[1]
          ? Number(range[1])
          : Math.max(0, s.size - Number(range[2]))
        if (range[1] && range[2]) to = Math.min(to, Number(range[2]))
        if (from > to) {
          res.writeHead(416, { 'Content-Range': `bytes */${s.size}` })
          res.end()
          return true
        }
      }
      const part = from > 0 || to < s.size - 1 || Boolean(range)
      res.writeHead(part ? 206 : 200, {
        'Content-Type': mime.startsWith('text/')
          ? `${mime}; charset=utf-8`
          : mime,
        'Content-Length': to - from + 1,
        'Accept-Ranges': 'bytes',
        ...(part ? { 'Content-Range': `bytes ${from}-${to}/${s.size}` } : {}),
        'Content-Disposition': `${show ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
        // The address itself is the key; Telegram on the web reads the file from its own page.
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'public, max-age=31536000, immutable',
      })
      if (req.method === 'HEAD') res.end()
      else
        createReadStream(at, { start: from, end: to })
          .on('error', () => res.destroy())
          .pipe(res)
      return true
    }

    // ---- by a link for one file
    if (a === 'up') {
      if (req.method !== 'PUT' && req.method !== 'POST')
        return json(405, { ok: false, error: 'PUT the file here' })
      // Taken before the file is read: a second file finds a closed door.
      const door = (
        await d.db.query(
          `UPDATE shelf_doors SET closed = true WHERE hash = $1 AND kind = 'link' AND NOT closed AND until > now() RETURNING owner`,
          [hash(b ?? '')]
        )
      ).rows[0]
      if (!door)
        return json(403, { ok: false, error: 'this link is used or over' })
      return json(200, {
        ok: true,
        ...(await keep(
          d,
          door.owner,
          String(req.headers['x-filename'] ?? 'file'),
          req
        )),
      })
    }

    // ---- whose
    const key = String(req.headers['x-upload-key'] ?? '')
    const byKey = key.startsWith(KEY_PREFIX)
      ? (
          await d.db.query(
            `SELECT owner FROM shelf_doors WHERE hash = $1 AND kind = 'key' AND NOT closed AND until > now()`,
            [hash(key)]
          )
        ).rows[0]?.owner
      : null
    const person = key ? null : d.who(req)
    const owner = byKey ?? person
    if (!owner) return json(401, { ok: false, error: 'unauthorized' })

    if (a === 'keys') {
      // A key opens no other key: only the person does.
      if (!person) return json(403, { ok: false, error: 'sign in' })
      if (req.method === 'POST') {
        const days = Math.min(
          KEY_DAYS_MAX,
          Math.max(1, Number(url.searchParams.get('days')) || KEY_DAYS)
        )
        const live = await d.db.query(
          `SELECT count(*)::int AS n FROM shelf_doors WHERE owner = $1 AND kind = 'key' AND NOT closed AND until > now()`,
          [person]
        )
        if (live.rows[0].n >= KEYS_MAX)
          return json(409, { ok: false, error: 'enough keys' })
        const made = KEY_PREFIX + randomBytes(24).toString('base64url')
        await d.db.query(
          `INSERT INTO shelf_doors (hash, owner, kind, label, until) VALUES ($1, $2, 'key', $3, now() + make_interval(days => $4))`,
          [
            hash(made),
            person,
            String(url.searchParams.get('label') ?? '').slice(0, 40),
            days,
          ]
        )
        return json(200, { ok: true, key: made, days })
      }
      if (req.method === 'DELETE')
        await d.db.query(
          `UPDATE shelf_doors SET closed = true WHERE owner = $1 AND kind = 'key' AND left(hash, 12) = $2`,
          [person, String(url.searchParams.get('id') ?? '')]
        )
      const { rows } = await d.db.query(
        `SELECT left(hash, 12) AS id, label, until FROM shelf_doors WHERE owner = $1 AND kind = 'key' AND NOT closed AND until > now() ORDER BY made_at`,
        [person]
      )
      return json(200, { ok: true, keys: rows })
    }
    if (req.method === 'GET' && !a)
      return json(200, { ok: true, files: await listFiles(d, owner) })
    if (req.method === 'POST' && !a)
      return json(200, {
        ok: true,
        success: true,
        ...(await keep(d, owner, named(), req)),
      })
    if (req.method === 'DELETE' && a && person) {
      const { rows } = await d.db.query(
        `DELETE FROM shelf_files WHERE id = $1 AND owner = $2 RETURNING id`,
        [a, person]
      )
      if (!rows.length) return json(404, { ok: false, error: 'no file' })
      await rm(pathOf(d, a), { force: true })
      return json(200, { ok: true })
    }
    return json(405, { ok: false, error: 'method' })
  } catch (e) {
    if (e instanceof Refused)
      return json(e.code, { ok: false, error: e.message })
    throw e
  }
}
