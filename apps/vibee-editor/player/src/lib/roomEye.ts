/**
 * THE EYE OF BUILDER, IN THE BROWSER OF A MEMBER (automation/room-eye.t27).
 *
 * The page is opened once more in a sealed frame of each width: no network, no
 * access to this app, the same seal as the preview. A probe that runs before the
 * page's own code collects its errors, measures it, draws it into a picture and
 * posts all of it out. The picture is compared with the one before here.
 */
import type {
  EyeLook,
  EyeShot,
} from '../../../packages/vibee-atoms/src/room-eye'
import * as SPEC from '../../../packages/vibee-atoms/src/spec/room-eye.gen'
import { documentFor, type RoomProject } from './roomProject'
import { ask, at } from './rooms'

/** Runs inside the frame, so it is text: it may use nothing of this module. */
function probe(
  key: string,
  law: { settle: number; touch: number; list: number; words: number }
) {
  const errors: string[] = []
  addEventListener('error', e =>
    errors.push(e.message || 'a file did not load')
  )
  addEventListener('unhandledrejection', e => errors.push(String(e.reason)))
  const loud = console.error
  console.error = (...a: unknown[]) => {
    errors.push(a.map(String).join(' '))
    loud(...a)
  }
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return (
      r.width > 0 &&
      r.height > 0 &&
      s.visibility !== 'hidden' &&
      s.opacity !== '0'
    )
  }
  /** The page as a picture: its own markup inside an svg, with every canvas already drawn. */
  const picture = async () => {
    const w = innerWidth
    const h = innerHeight
    const copy = document.documentElement.cloneNode(true) as HTMLElement
    const drawn = copy.querySelectorAll('canvas')
    document.querySelectorAll('canvas').forEach((c, i) => {
      const img = document.createElement('img')
      img.src = c.toDataURL()
      img.className = c.className
      img.id = c.id
      img.style.cssText = `${c.style.cssText};width:${c.clientWidth}px;height:${c.clientHeight}px`
      drawn[i].replaceWith(img)
    })
    copy.querySelectorAll('script,meta,link,iframe').forEach(x => x.remove())
    copy.querySelectorAll('style').forEach(x => {
      // Inside the svg the root is the svg itself.
      x.textContent = (x.textContent ?? '').replace(/:root/g, 'html')
    })
    const text = new XMLSerializer().serializeToString(copy)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${text}</foreignObject></svg>`
    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    await img.decode()
    const c = document.createElement('canvas')
    const scale = Math.min(1, 800 / w)
    c.width = Math.round(w * scale)
    c.height = Math.round(h * scale)
    const ctx = c.getContext('2d')!
    ctx.fillStyle = getComputedStyle(document.body).backgroundColor
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.75)
  }
  addEventListener('load', () =>
    setTimeout(async () => {
      const press = [
        ...document.querySelectorAll(
          'button,a[href],input,select,textarea,[role="button"]'
        ),
      ].filter(
        el =>
          shown(el) &&
          // A link inside a sentence is as high as its line; a tick is pressed by its label.
          !(el.tagName === 'A' && getComputedStyle(el).display === 'inline') &&
          !(el.matches('[type=checkbox],[type=radio]') && el.closest('label'))
      )
      const words = (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim()
      const view = {
        errors: errors.slice(0, law.list),
        over: document.documentElement.scrollWidth - innerWidth,
        small: press
          .map(el => ({ el, r: el.getBoundingClientRect() }))
          .filter(
            ({ r }) =>
              Math.round(r.width) < law.touch ||
              Math.round(r.height) < law.touch
          )
          .slice(0, law.list)
          .map(
            ({ el, r }) =>
              `${(el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40)} ${Math.round(r.width)}x${Math.round(r.height)}`
          ),
        empty: !words && !document.querySelector('canvas,img,svg,video'),
        words: words.slice(0, law.words),
      }
      const shot = await picture().catch(() => null)
      parent.postMessage({ key, view, shot }, '*')
    }, law.settle)
  )
}

const first = (key: string) =>
  `<script>(${probe.toString()})(${JSON.stringify(key)},${JSON.stringify({
    settle: SPEC.SETTLE_MS,
    touch: SPEC.TOUCH_PX,
    list: SPEC.LIST_MAX,
    words: SPEC.WORDS_MAX,
  })})</script>`

const open = (
  html: (key: string) => string,
  width: EyeShot['width'],
  height: number
) =>
  new Promise<EyeShot | null>(done => {
    const key = crypto.randomUUID()
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    // In view and too small to see: a frame out of view is not drawn by the browser at all.
    frame.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px;border:0;transform:scale(.01);transform-origin:0 0;opacity:.01;pointer-events:none`
    const end = (got: EyeShot | null) => {
      clearTimeout(timer)
      removeEventListener('message', hear)
      frame.remove()
      done(got)
    }
    const hear = (e: MessageEvent) => {
      if (e.source !== frame.contentWindow || e.data?.key !== key) return
      end({ ...e.data.view, width, changed: null, shot: e.data.shot ?? null })
    }
    // A page that never finishes loading is a fact too.
    const timer = setTimeout(
      () =>
        end({
          width,
          errors: ['the page did not finish loading'],
          over: 0,
          small: [],
          empty: false,
          words: '',
          changed: null,
          shot: null,
        }),
      SPEC.WAIT_MS
    )
    addEventListener('message', hear)
    frame.srcdoc = html(key)
    document.body.append(frame)
  })

const pixels = async (shot: string) => {
  const img = new Image()
  img.src = shot
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  return ctx.getImageData(0, 0, c.width, c.height).data
}
/** How many pixels of two pictures differ by more than the noise of a JPEG. */
export function differ(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) return Math.max(a.length, b.length) / 4
  let n = 0
  for (let i = 0; i < a.length; i += 4)
    if (
      Math.abs(a[i] - b[i]) +
        Math.abs(a[i + 1] - b[i + 1]) +
        Math.abs(a[i + 2] - b[i + 2]) >
      48 // t27-plumbing: the noise of a JPEG between two equal pages
    )
      n++
  return n
}

/** Look at the page at every width; `before` are the pictures of the look before. */
export async function lookAt(
  project: RoomProject,
  before: readonly EyeShot[]
): Promise<EyeShot[]> {
  const got = await Promise.all(
    SPEC.WIDTHS.map((w, i) =>
      open(
        key => documentFor(project, project.entry, first(key)),
        w,
        SPEC.HEIGHTS[i]
      )
    )
  )
  const views = got.filter(v => v !== null)
  for (const v of views) {
    const old = before.find(b => b.width === v.width)?.shot
    if (old && v.shot)
      v.changed = await Promise.all([pixels(old), pixels(v.shot)])
        .then(([a, b]) => differ(a, b))
        .catch(() => null)
  }
  return views
}

export const sendLook = (room: string, rev: number, views: EyeShot[]) =>
  ask<{ look: EyeLook | null; again: boolean }>(`${at(room)}/${SPEC.ROUTE}`, {
    rev,
    views,
  })
