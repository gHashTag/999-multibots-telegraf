/** Answers that wait for a press (render src/replies/replies.ts, reply-desk.t27). */
import { API_BASE } from '@/config'
import { apiFetch } from '@/lib/apiFetch'
import { asJpeg, filmDeck } from '@/lib/film'
import { readDrawings, run } from '@/vendor/t27-chat/lib/homeAgent'
import { deckFromPlan, pack, type Deck } from '@/vendor/t27-chat/lib/homeDeck'
import type { Lang } from '@/lib/studio'
import {
  SIZE,
  type Line,
  type ReplySlide,
  type ReplyState,
} from '../../../packages/vibee-atoms/src/reply-desk'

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
export interface ReplyView {
  ok: boolean
  on: boolean
  error: string | null
  drafts: ReplyDraft[]
  went: ReplyDraft[]
}
const AT = `${API_BASE}/api/replies`
export const seeReplies = () => apiFetch<ReplyView>(AT)
export const doReply = (body: Record<string, unknown>) =>
  apiFetch<ReplyView>(AT, { method: 'POST', body: JSON.stringify(body) })

/** The language of the slides is that of the person who will read them. */
const langOf = (x: ReplyDraft): Lang =>
  /\p{Script=Cyrillic}/u.test(x.title + x.reply) ? 'ru' : 'en'

export interface Shown {
  deck: Deck
  code: string
}
/** The presentation at once with simple pictures, then with drawn ones. */
export async function deckOf(
  x: ReplyDraft,
  show: (s: Shown) => void
): Promise<void> {
  const lang = langOf(x)
  const deck = deckFromPlan(
    x.title,
    { title: x.title, slides: x.slides },
    [],
    lang
  )
  show({ deck, code: await pack(deck) })
  const r = await run(
    {
      task: 'draw',
      lang,
      topic: x.title,
      n: deck.slides.length,
      deck: JSON.stringify(
        deck.slides.map((s, i) => ({ head: s.h || s.t, text: i ? s.t : '' }))
      ),
    },
    'auto'
  )
  const list = r ? readDrawings(r.text) : []
  if (!list.some(Boolean)) return
  const drawn = {
    ...deck,
    slides: deck.slides.map((s, i) => ({ ...s, p: list[i] || s.p })),
  }
  show({ deck: drawn, code: await pack(drawn) })
}

/** The cover as a picture; without WebGL the letter goes with the link alone. */
export async function coverOf(
  s: Shown,
  tell: (p: number) => void
): Promise<string | null> {
  const [w, h] = SIZE.split('x').map(Number)
  // One slide is a film of one picture: the cover is all that is needed.
  const cover = await pack({ ...s.deck, slides: s.deck.slides.slice(0, 1) })
  const r = await filmDeck(cover, { w, h }, 'images', tell)
  const file = r.files?.[0]
  if (!file) return null
  const bytes = new Uint8Array(await (await asJpeg(file.blob)).arrayBuffer())
  let out = ''
  for (const b of bytes) out += String.fromCharCode(b)
  return btoa(out)
}
