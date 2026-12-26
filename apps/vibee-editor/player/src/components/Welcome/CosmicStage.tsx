import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Bot,
  Building2,
  CalendarDays,
  Clapperboard,
  Inbox,
  MessageCircle,
  PenLine,
  Star,
  type LucideIcon,
} from 'lucide-react'
import {
  STAGE_HOLD_PCT,
  STAGE_LETTER_MAX,
  STAGE_LETTER_MIN,
  STAGE_TRACK_PCT,
} from '../../../../packages/vibee-atoms/src/spec/welcome-doors.gen'
import type { Door } from '../../../../packages/vibee-atoms/src/welcome-doors'
import type { Language } from '@/hooks/useLanguage'
import { rosette } from '@/components/Kit/guilloche'
import letterPaths from '@/components/Kit/letterPaths.json'
import { dustHost, type DustSlide } from '@/components/Kit/dustDeck'
import './DoorStage.css'
import './CosmicStage.css'

const ICONS: Record<string, LucideIcon> = {
  bot: Bot,
  building: Building2,
  calendar: CalendarDays,
  message: MessageCircle,
  film: Clapperboard,
  pen: PenLine,
  inbox: Inbox,
  star: Star,
}
/**
 * The Kit's letters as outlines, 1000 units to the em: Outfit 700 for Latin and
 * figures, JetBrains Mono 700 for Cyrillic, which Outfit does not have. Drawn
 * from outlines because a font inside an SVG image may not be ready when the
 * factory bakes it, and the word then comes out blank.
 */
const LETTERS = letterPaths as unknown as Record<string, [number, string]>
const SPACE = 300
const wideOf = (row: string): number =>
  [...row].reduce((sum, ch) => sum + (LETTERS[ch]?.[0] ?? SPACE), 0)

/** One row of letters, centred on x, standing on y. */
function rowOf(row: string, x: number, y: number, size: number): string {
  const k = size / 1000
  let pen = -wideOf(row) / 2
  const marks = [...row].map(ch => {
    const glyph = LETTERS[ch]
    const mark = glyph
      ? `<path transform="translate(${pen} 0)" d="${glyph[1]}"/>`
      : ''
    pen += glyph?.[0] ?? SPACE
    return mark
  })
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="#f8f8f8">${marks.join('')}</g>`
}

interface Slide {
  /** Written in particles. */
  word: string
  /** Read under it. */
  text: string
  icon: string
  /** The drawing of the icon, 24 units square, read from the page. */
  mark?: string
  /** The first slide carries the engraving of the door around its icon. */
  rings?: string[]
}

/** Breaks a word into lines and finds the largest letters that fit the box. */
function setWord(
  word: string,
  wide: number,
  high: number
): { rows: string[]; size: number } {
  const parts = word.split(' ')
  let best = { rows: [word], size: STAGE_LETTER_MIN as number }
  const splits: string[][] = [[word]]
  for (let i = 1; i < parts.length; i++) {
    splits.push([parts.slice(0, i).join(' '), parts.slice(i).join(' ')])
    for (let k = i + 1; k < parts.length; k++)
      splits.push([
        parts.slice(0, i).join(' '),
        parts.slice(i, k).join(' '),
        parts.slice(k).join(' '),
      ])
  }
  let top = 0
  for (const rows of splits) {
    const widest = Math.max(...rows.map(r => wideOf(r)))
    const size = Math.min(
      STAGE_LETTER_MAX,
      (wide / widest) * 1000,
      high / (rows.length * 1.12)
    )
    if (size > top + 0.5) {
      top = size
      best = { rows, size: Math.max(size, STAGE_LETTER_MIN) }
    }
  }
  return best
}

/** The slides as drawings for the factory, in the pixels of this screen. */
function draw(
  slides: Slide[],
  W: number,
  H: number,
  /** Where the readable words begin. */
  floor: number
): DustSlide[] {
  const ceiling = 84
  const room = floor - ceiling
  const art = Math.min(room * 0.56, W * 0.62, 420)
  const viewBox = `0 0 ${W} ${H}`
  return slides.map(slide => {
    const { rows, size } = setWord(slide.word, W * 0.82, room - art - 24)
    const block = rows.length * size * 1.12
    const top = ceiling + (room - art - 24 - block) / 2
    const cx = W / 2
    const cy = top + art / 2
    const k = art / 2 / 100
    const icon = slide.rings ? art * 0.24 : art * 0.62
    const rings = (slide.rings ?? [])
      .filter((_, i) => i % 2 === 0)
      .map(d => `<path d="${d}"/>`)
      .join('')
    return {
      viewBox,
      figure:
        (rings
          ? `<g transform="translate(${cx} ${cy}) scale(${k})" fill="none" stroke="#b0b0b0" stroke-width="${0.9 / k}">${rings}</g>`
          : '') +
        `<g transform="translate(${cx - icon / 2} ${cy - icon / 2}) scale(${icon / 24})" fill="none" stroke="#f8f8f8" stroke-width="${slide.rings ? 1.6 : 1.1}" stroke-linecap="round" stroke-linejoin="round">${slide.mark ?? ''}</g>`,
      letters: rows
        .map((row, i) =>
          rowOf(row, cx, top + art + 24 + size * (0.86 + i * 1.12), size)
        )
        .join(''),
    }
  })
}

/** Stands still around every slide, eases between two. */
function rest(x: number): number {
  const base = Math.floor(x)
  const hold = STAGE_HOLD_PCT / 100
  const t = Math.min(1, Math.max(0, (x - base - hold) / (1 - 2 * hold)))
  return base + t * t * (3 - 2 * t)
}

export function CosmicStage({
  door,
  lang,
  price,
  priceNote,
  onFail,
  children,
}: {
  door: Door
  lang: Language
  /** "10 000", drawn in particles with a star. */
  price: string
  priceNote: string
  /** The factory cannot run here: the page shows its still first screen. */
  onFail: () => void
  children: ReactNode
}) {
  const l = lang === 'ru' ? 'ru' : 'en'
  const track = useRef<HTMLDivElement>(null)
  const plate = useRef<HTMLDivElement>(null)
  const icons = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(0)
  const slides: Slide[] = [
    { word: door.cover[l], text: door.lead[l], icon: door.icon, rings: [] },
    ...door.beats.map((b, i) => ({
      word: b.text[l],
      text: door.lines[i][l],
      icon: b.icon,
    })),
    { word: price, text: priceNote, icon: 'star' },
  ]
  const count = slides.length
  const failed = useRef(onFail)
  useEffect(() => {
    failed.current = onFail
  }, [onFail])

  const id = door.id
  const deckKey = slides.map(s => s.word).join('|')
  const current = useRef(slides)
  useEffect(() => {
    current.current = slides
  })

  useEffect(() => {
    const box = track.current
    const root = plate.current
    if (!box || !root) return
    let live = true
    let drop = () => {}
    const place = () => {
      const r = box.getBoundingClientRect()
      const way = r.height - window.innerHeight
      return way > 0
        ? Math.min(count - 1, Math.max(0, (-r.top / way) * (count - 1)))
        : 0
    }
    void (async () => {
      const host = await dustHost()
      if (!live) return
      if (!host) return failed.current()
      try {
        await host.mount(root)
        if (!live) return void host.destroy()
        const move = () => {
          const x = place()
          host.at(rest(x))
          setNow(Math.round(x))
        }
        window.addEventListener('scroll', move, {
          passive: true,
          capture: true,
        })
        drop = () => {
          window.removeEventListener('scroll', move, { capture: true })
          void host.destroy()
        }
        await host.deck(
          () =>
            draw(
              current.current.map((s, i) => ({
                ...s,
                mark: icons.current?.children[i]?.innerHTML,
                rings: i ? undefined : rosette(`t27-${id}`),
              })),
              root.clientWidth,
              root.clientHeight,
              (root.nextElementSibling as HTMLElement).offsetTop - 12
            ),
          rest(place()),
          move
        )
      } catch (e) {
        console.error('[welcome] particles', e)
        if (live) failed.current()
      }
    })()
    return () => {
      live = false
      drop()
    }
  }, [id, deckKey, count])

  const go = (i: number) => {
    const box = track.current
    if (!box) return
    const way = box.getBoundingClientRect().height - window.innerHeight
    const sentinel = box.querySelector<HTMLElement>('.cosmic__mark')
    if (!sentinel) return
    sentinel.style.top = `${(way * i) / (count - 1)}px`
    sentinel.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  return (
    <div
      ref={track}
      className="cosmic"
      data-door={door.id}
      style={{
        height: `calc(var(--app-vh-stable, 100dvh) * ${1 + ((count - 1) * STAGE_TRACK_PCT) / 100})`,
      }}
    >
      <i className="cosmic__mark" style={{ position: 'absolute' }} />
      <div className="cosmic__screen">
        <h1 className="cosmic__title">{door.title[l]}</h1>
        {/* React draws the icons once, the factory reads them from here. */}
        <div ref={icons} hidden>
          {slides.map((s, i) => {
            const Icon = ICONS[s.icon] ?? Bot
            return <Icon key={s.word + i} />
          })}
        </div>
        <div ref={plate} className="cosmic__plate" aria-hidden="true">
          <svg className="nn-dust" viewBox="0 0 100 100" />
        </div>
        <div className="cosmic__words">
          {slides.map((s, i) => (
            <p key={s.word + i} className={now === i ? 'is-now' : ''}>
              {s.text}
            </p>
          ))}
        </div>
        <div className="cosmic__action">{children}</div>
        <ol className="cosmic__dots" aria-hidden="true">
          {slides.map((s, i) => (
            <li key={s.word + i}>
              <button
                type="button"
                tabIndex={-1}
                aria-current={now === i}
                onClick={() => go(i)}
              />
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
