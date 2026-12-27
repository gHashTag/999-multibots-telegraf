/**
 * THE PICTURE OF A PERSON FROM TELEGRAM, under one address of our own:
 *   GET /api/face/:who   a username or a numeric id
 *
 * Owner, 2026-12-27: "why are the avatars of Telegram not loaded anywhere".
 * The profiles kept a link of the sign-in day behind a host that is gone, and
 * Telegram lets such a link die by itself. Here the picture is asked for anew
 * once a day: of the public page of the username, then of a bot that has met
 * the person. Whoever hides the picture from strangers has none here.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { telegramBotTokens } from '../onboarding/bot-tokens'
import { telegramApiFor } from '../telegram-api'

interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
const FRESH_H = 24 // t27-plumbing: a cache of somebody else's picture
const SMALLEST = 200 // t27-plumbing: Telegram answers a missing picture with one dot of 42 bytes
const LARGEST = 2_000_000 // t27-plumbing: a transport bound
const WAIT_MS = 8000 // t27-plumbing: a network timeout

const imageOf = (b: Buffer): string | null =>
  b[0] === 0xff && b[1] === 0xd8
    ? 'image/jpeg'
    : b[0] === 0x89 && b[1] === 0x50
      ? 'image/png'
      : b.toString('latin1', 8, 12) === 'WEBP'
        ? 'image/webp'
        : null

async function read(url: string, get: typeof fetch): Promise<Buffer | null> {
  try {
    const r = await get(url, { signal: AbortSignal.timeout(WAIT_MS) })
    if (!r.ok) return null
    const b = Buffer.from(await r.arrayBuffer())
    return b.length > SMALLEST && b.length < LARGEST && imageOf(b) ? b : null
  } catch {
    return null
  }
}

async function ofBot(id: string, get: typeof fetch): Promise<Buffer | null> {
  for (const token of telegramBotTokens()) {
    try {
      const api = telegramApiFor(token)
      const ask = async (path: string) =>
        (
          (await (
            await get(`${api}/${path}`, {
              signal: AbortSignal.timeout(WAIT_MS),
            })
          ).json()) as { result?: any }
        ).result
      const photo = (await ask(`getUserProfilePhotos?user_id=${id}&limit=1`))
        ?.photos?.[0]?.[1]
      const path =
        photo && (await ask(`getFile?file_id=${photo.file_id}`))?.file_path
      const b =
        path && (await read(api.replace('/bot', '/file/bot') + `/${path}`, get))
      if (b) return b
    } catch {
      // The next bot may know the person.
    }
  }
  return null
}

let ready: Promise<unknown> | null = null
export const forgetFaceTables = () => {
  ready = null
}
export async function handleFace(
  req: IncomingMessage,
  res: ServerResponse,
  d: { db: Db; get?: typeof fetch }
): Promise<boolean> {
  const { db, get = fetch } = d
  const who = /^\/api\/face\/@?([A-Za-z]\w{3,31}|\d{4,15})$/
    .exec((req.url ?? '').split('?')[0])?.[1]
    ?.toLowerCase()
  const none = () => {
    res.writeHead(404, { 'Cache-Control': 'public, max-age=600' })
    res.end()
    return true
  }
  if (!who || (req.method !== 'GET' && req.method !== 'HEAD')) return none()
  await (ready ??= db
    .query(
      `CREATE TABLE IF NOT EXISTS tg_faces (who TEXT PRIMARY KEY, bytes BYTEA, at TIMESTAMPTZ NOT NULL DEFAULT now())`
    )
    .catch(e => {
      ready = null
      throw e
    }))
  let row = (
    await db.query(
      `SELECT bytes, at < now() - interval '${FRESH_H} hours' AS old FROM tg_faces WHERE who = $1`,
      [who]
    )
  ).rows[0]
  if (!row || row.old) {
    const person = (
      await db
        .query(
          `SELECT telegram_id::text AS id, username FROM users WHERE telegram_id::text = $1 OR lower(username) = $1 LIMIT 1`,
          [who]
        )
        .catch(() => ({ rows: [] as any[] }))
    ).rows[0]
    const name = person?.username ?? (/^\d/.test(who) ? null : who)
    const id = person?.id ?? (/^\d/.test(who) ? who : null)
    const b =
      (name && (await read(`https://t.me/i/userpic/320/${name}.jpg`, get))) ||
      (id && (await ofBot(id, get))) ||
      // Telegram is silent today: yesterday's picture is better than none.
      row?.bytes ||
      null
    await db.query(
      `INSERT INTO tg_faces (who, bytes) VALUES ($1, $2) ON CONFLICT (who) DO UPDATE SET bytes = $2, at = now()`,
      [who, b]
    )
    row = { bytes: b }
  }
  if (!row.bytes) return none()
  res.writeHead(200, {
    'Content-Type': imageOf(row.bytes) ?? 'image/jpeg',
    'Content-Length': row.bytes.length,
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(req.method === 'HEAD' ? undefined : row.bytes)
  return true
}
