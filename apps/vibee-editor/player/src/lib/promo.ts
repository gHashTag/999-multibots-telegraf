/** The factory of promotion as the app sees it (render src/promo/promo.ts, promo-factory.t27). */
import { API_BASE } from '@/config'
import { apiFetch, authHeaders } from '@/lib/apiFetch'
import { ensureFreshSession } from '@/lib/appSession'
import { asJpeg, filmDeck } from '@/lib/film'
import { pack } from '@/vendor/t27-chat/lib/homeDeck'
import {
  POST_SIZE,
  STORY_SIZE,
  type PromoKind,
  type PromoSlide,
  type PromoTopic,
} from '../../../packages/vibee-atoms/src/promo-factory'

export interface PromoItem {
  id: number
  at: number
  kind: PromoKind
  subject: string
  topic: PromoTopic
  slides: PromoSlide[]
  text: string
  state: string
  went: { title: string; error?: string }[]
  clicks: number
  filmed: boolean
}
export interface PromoPlace {
  id: string
  title: string
  kind: 'channel' | 'group'
  people: number
}
export interface PromoView {
  running: boolean
  places: PromoPlace[]
  stories: boolean
  instagram: { on: boolean; account: string | null }
  admin: boolean
  managers: string[]
  links: Record<string, string>
  plan: PromoItem[]
}

const AT = `${API_BASE}/api/promo`
export const seePromo = () => apiFetch<PromoView>(AT)
export const promoPlaces = () =>
  apiFetch<{ ok: boolean; places?: PromoPlace[]; error?: string }>(
    `${AT}?places=1`
  )
export const doPromo = (body: Record<string, unknown>) =>
  apiFetch<PromoView & { ok: boolean; error?: string }>(AT, {
    method: 'POST',
    body: JSON.stringify(body),
  })
export const mediaAt = (x: PromoItem, n = 0) =>
  `${AT}/media?s=${encodeURIComponent(x.subject)}&k=${x.kind}&n=${n}`

const sides = (size: string) => {
  const [w, h] = size.split('x').map(Number)
  return { w, h }
}

/** A drawing kept by the browser from before an update would be filmed again. */
let drawn: Promise<unknown> | null = null
const drawings = () =>
  (drawn ??= fetch('/kit/deck/plates.json', { cache: 'reload' })
    .then(r => r.arrayBuffer())
    .catch(() => (drawn = null)))

/** Films one item here and hands it to the server; false when it was stopped. */
export async function filmItem(
  x: PromoItem,
  tell: (p: number) => void,
  held: (stop: (() => void) | null) => void
): Promise<boolean> {
  await drawings()
  const code = await pack({
    v: 1,
    lang: 'ru',
    from: 'text',
    src: [],
    slides: x.slides,
  })
  const story = x.kind === 'story'
  const r = await filmDeck(
    code,
    sides(story ? STORY_SIZE : POST_SIZE),
    story ? 'video' : 'images',
    tell,
    held
  )
  if (r.error) throw new Error(r.error)
  if (!r.files) return false
  for (const [n, f] of r.files.entries()) {
    await ensureFreshSession()
    const headers = authHeaders()
    headers.set('Content-Type', 'application/octet-stream')
    const a = await fetch(mediaAt(x, n), {
      method: 'PUT',
      headers,
      body: story ? f.blob : await asJpeg(f.blob),
    })
    if (!a.ok) throw new Error(`HTTP ${a.status}`)
  }
  return true
}
