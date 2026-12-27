/**
 * The address of a person's picture. A picture they uploaded stays theirs; a
 * link to Telegram dies by itself, so it is asked of our own server, which
 * reads it anew (render src/faces/faces.ts).
 */
import { API_BASE } from '@/config'

const DEAD = /t\.me|telegram|railway\.app|fly\.dev/i
export function faceOf(
  raw: string | null | undefined,
  ...who: (string | number | null | undefined)[]
): string | null {
  const own = raw && raw !== 'null' && raw !== 'undefined' ? raw : null
  if (own && !DEAD.test(own)) return own
  const known = who
    .map(x => String(x ?? '').replace(/^@/, ''))
    .find(x => /^([A-Za-z]\w{3,31}|\d{4,15})$/.test(x))
  return known ? `${API_BASE}/api/face/${known}` : null
}
