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
import { STAGE_TRACK_PCT } from '../../../../packages/vibee-atoms/src/spec/welcome-doors.gen'
import type { Door } from '../../../../packages/vibee-atoms/src/welcome-doors'
import type { Language } from '@/hooks/useLanguage'
import { rosette } from '@/components/Kit/guilloche'
import { dustHost } from '@/components/Kit/dustDeck'
import { draw, rest, slidesOf } from './stageDraw'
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
  const slides = slidesOf(door, l, price, priceNote)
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
