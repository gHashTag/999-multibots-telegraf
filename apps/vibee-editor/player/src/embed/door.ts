/**
 * THE ENTRANCE AS ONE FILE FOR A CLIENT'S OWN MINI APP. The apps of client bots
 * are not ours in build or language (one is Rust, one is plain pages), so what
 * they get is a page that needs nothing: scripts/build-door.mjs folds this, the
 * factory's host and the door's words into public/door/<door>.html, and the
 * client's app serves that file from its own address.
 *
 * "Start" hands the person to @t27ai_bot with the door's name; "back" returns
 * to the app the page was opened from.
 */
import { STAGE_TRACK_PCT } from '../../../packages/vibee-atoms/src/spec/welcome-doors.gen'
import { draw, rest, type Slide } from '../components/Welcome/stageDraw'

interface DoorData {
  start: string
  say: Record<
    'en' | 'ru',
    { title: string; start: string; back: string; slides: Slide[] }
  >
}
interface TelegramApp {
  initDataUnsafe?: { user?: { language_code?: string } }
  ready?: () => void
  expand?: () => void
  disableVerticalSwipes?: () => void
  openTelegramLink?: (url: string) => void
  platform?: string
}

const data = (window as unknown as { T27_DOOR: DoorData }).T27_DOOR
const app = (window as unknown as { Telegram?: { WebApp?: TelegramApp } })
  .Telegram?.WebApp
const asked = new URLSearchParams(location.search).get('lang')
const code =
  asked ?? app?.initDataUnsafe?.user?.language_code ?? navigator.language
const l = /^(ru|uk|be|kk)/.test(code) ? 'ru' : 'en'
const { title, start, back, slides } = data.say[l]
const count = slides.length

document.documentElement.lang = l
document.title = title
try {
  app?.ready?.()
  app?.expand?.()
  app?.disableVerticalSwipes?.()
} catch {
  // An old Telegram client knows fewer calls; the page does not need them.
}

const el = <T extends Element>(q: string) => document.querySelector<T>(q)!
const track = el<HTMLElement>('.cosmic')
const plate = el<HTMLElement>('.cosmic__plate')
const words = el<HTMLElement>('.cosmic__words')
el('h1').textContent = title
track.style.height = `${100 + (count - 1) * STAGE_TRACK_PCT}vh`

const lines = slides.map(s => {
  const p = document.createElement('p')
  p.textContent = s.text
  words.append(p)
  return p
})

const go = el<HTMLAnchorElement>('.cosmic__go')
go.textContent = `${start} \u2192`
go.href = data.start
go.addEventListener('click', e => {
  if (!app?.openTelegramLink || (app.platform ?? 'unknown') === 'unknown')
    return
  e.preventDefault()
  app.openTelegramLink(data.start)
})
const home = el<HTMLAnchorElement>('.cosmic__back')
home.textContent = back
/**
 * Opened by the app itself on its first start (`?back=/path`): the redirect took
 * the app's place in the history, so the way back is written, with the launch
 * data of Telegram that came after the #. A path of this address and nothing else.
 */
const from = new URLSearchParams(location.search).get('back')
const inside = from && /^\/(?![/\\])/.test(from) ? from : null
if (inside) home.href = inside + location.hash
home.addEventListener('click', e => {
  if (inside || history.length < 2) return
  e.preventDefault()
  history.back()
})

const place = () => {
  const r = track.getBoundingClientRect()
  const way = r.height - innerHeight
  return way > 0
    ? Math.min(count - 1, Math.max(0, (-r.top / way) * (count - 1)))
    : 0
}
const show = () => {
  const now = Math.round(place())
  lines.forEach((p, i) => p.classList.toggle('is-now', i === now))
  window.T27Dust?.at(rest(place()))
}
const still = () => {
  // The figure of the price is only drawn in particles, so here it is written.
  const price = slides[count - 1]
  lines[count - 1].textContent = `${price.word} ${price.text}`
  document.body.classList.add('is-still')
}
addEventListener('scroll', show, { passive: true })
show()

const scenes = () =>
  draw(slides, plate.clientWidth, plate.clientHeight, words.offsetTop - 12)

void (async () => {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return still()
    for (let i = 0; i < 100 && !window.T27Dust; i++)
      await new Promise(r => setTimeout(r, 20))
    if (!window.T27Dust) return still()
    await window.T27Dust.mount(plate)
    await window.T27Dust.deck(scenes, rest(place()), show)
  } catch (e) {
    console.error('[door] particles', e)
    still()
  }
})()
