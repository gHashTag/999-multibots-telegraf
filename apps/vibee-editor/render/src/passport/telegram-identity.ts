/**
 * WHO THE PASSPORT IS FOR, FROM TELEGRAM'S OWN SIGNATURE.
 *
 * The name, the @username and the photo on a passport come from two places
 * only: the signed launch string of this request, or the Login Widget payload
 * verified at sign-in (session-routes.ts calls `rememberTelegramIdentity`).
 * `profiles` is not one of them: its owner edits it, avatar link included.
 *
 * The photo link is copied to our own store. The copy is fetched from
 * Telegram's hosts and nowhere else, redirects included, so a signed-in person
 * cannot aim this server at an address of their choosing.
 */
import type { IncomingMessage } from 'node:http'
import {
  FACE_MAX_BYTES,
  TELEGRAM_PHOTO_HOPS,
  TELEGRAM_PHOTO_WAIT_MS,
} from '../../../packages/vibee-atoms/src/spec/digital-passport.gen'
import { verifyTelegramInitData } from '../../auth'
import { imageTypeOf } from './bytes'

export interface TelegramIdentity {
  id: string
  name: string
  username: string | null
  photoUrl: string | null
}

type TelegramUser = {
  id?: unknown
  first_name?: unknown
  last_name?: unknown
  username?: unknown
  photo_url?: unknown
}

const text = (v: unknown, max: number) =>
  typeof v === 'string' ? v.trim().slice(0, max) : ''

export function identityFromTelegramUser(u: TelegramUser): TelegramIdentity {
  return {
    id: String(u.id),
    name: [text(u.first_name, 128), text(u.last_name, 128)]
      .filter(Boolean)
      .join(' '),
    username: text(u.username, 64) || null,
    photoUrl: text(u.photo_url, 512) || null,
  }
}

/** The person of this request's launch string, when it is `owner`'s. */
export function identityOfRequest(
  req: IncomingMessage,
  owner: string
): TelegramIdentity | null {
  const raw = req.headers['x-telegram-init-data']
  if (typeof raw !== 'string' || !verifyTelegramInitData(raw).ok) return null
  try {
    const user = JSON.parse(new URLSearchParams(raw).get('user') ?? 'null')
    return user && String(user.id) === owner
      ? identityFromTelegramUser(user)
      : null
  } catch {
    return null
  }
}

const telegramHosts = ['t.me', 'telegram.org', 'telegram-cdn.org', 'telesco.pe']

function telegramUrl(raw: string, base?: string): URL | null {
  try {
    const u = new URL(raw, base)
    const known = telegramHosts.some(
      h => u.hostname === h || u.hostname.endsWith(`.${h}`)
    )
    return u.protocol === 'https:' && !u.port && known ? u : null
  } catch {
    return null
  }
}

/** The picture's bytes, or null: not Telegram's, not a picture, too slow. */
export async function fetchTelegramPhoto(
  link: string,
  fetchImpl: typeof fetch = fetch
): Promise<Buffer | null> {
  const signal = AbortSignal.timeout(TELEGRAM_PHOTO_WAIT_MS)
  let url = telegramUrl(link)
  try {
    for (let hop = 0; url && hop <= TELEGRAM_PHOTO_HOPS; hop += 1) {
      const res: Response = await fetchImpl(url, { redirect: 'manual', signal })
      const next = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && next) {
        url = telegramUrl(next, url.href)
        continue
      }
      if (!res.ok || !res.body) return null
      const parts: Buffer[] = []
      let size = 0
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
        size += chunk.length
        if (size > FACE_MAX_BYTES) return null
        parts.push(Buffer.from(chunk))
      }
      const bytes = Buffer.concat(parts)
      return imageTypeOf(bytes) ? bytes : null
    }
  } catch {
    // A passport without a photo shows a monogram; the next visit asks again.
  }
  return null
}
