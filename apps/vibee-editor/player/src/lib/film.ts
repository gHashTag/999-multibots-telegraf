/**
 * A FILM OR THE PICTURES OF A DECK, taken by an unseen frame of the slide
 * player on this device. The chat saves them, the factory of promotion sends
 * them to its server.
 */
import { SHORT_SIDE } from '@/vendor/t27-chat/lib/homeChat.gen'

export const PLAYER = '/kit/deck/deck.html'
export interface Taken {
  name: string
  blob: Blob
}
interface Sides {
  w: number
  h: number
}
export const board = (s: Sides) => {
  const k = SHORT_SIDE / Math.min(s.w, s.h)
  return { w: s.w * k, h: s.h * k }
}

/** Empty when it was stopped; `held` is given the way to stop, then null. */
export const filmDeck = (
  code: string,
  s: Sides,
  kind: 'video' | 'images',
  tell: (p: number) => void,
  held: (stop: (() => void) | null) => void = () => undefined
): Promise<{ files?: Taken[]; error?: string }> =>
  new Promise(done => {
    const el = document.createElement('iframe')
    const l = board(s)
    const end = (r: { files?: Taken[]; error?: string }) => {
      window.removeEventListener('message', on)
      el.remove()
      held(null)
      done(r)
    }
    const on = (e: MessageEvent) => {
      if (e.source !== el.contentWindow) return
      if (e.data?.type !== 't27-deck:film') return
      if (e.data.files || e.data.error) end(e.data)
      else tell(Number(e.data.p) || 0)
    }
    window.addEventListener('message', on)
    held(() => end({}))
    el.className = 'studio-film'
    el.tabIndex = -1
    el.setAttribute('aria-hidden', 'true')
    el.style.cssText = `width:${l.w}px;height:${l.h}px;transform:scale(.02)`
    el.src = `${PLAYER}?film=${kind}&size=${s.w}x${s.h}#${code}`
    document.body.append(el)
  })

/** A picture as Telegram and Instagram take it. */
export async function asJpeg(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob)
  const board = document.createElement('canvas')
  board.width = bitmap.width
  board.height = bitmap.height
  const x = board.getContext('2d')
  if (!x) throw new Error('canvas')
  x.fillStyle = '#000000'
  x.fillRect(0, 0, board.width, board.height)
  x.drawImage(bitmap, 0, 0)
  bitmap.close()
  return new Promise((ok, no) =>
    board.toBlob(b => (b ? ok(b) : no(new Error('jpeg'))), 'image/jpeg', 0.92)
  )
}
