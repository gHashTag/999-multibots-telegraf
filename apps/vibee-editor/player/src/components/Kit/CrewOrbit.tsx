import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  CREW_LIST,
  type CrewId,
} from '../../../../packages/vibee-atoms/src/chat-studio'
import { BODY_PX } from '../../../../packages/vibee-atoms/src/spec/chat-studio.gen'
import { flyCrew } from './crewField'
import { markInside, type DustMark } from './dustMarks'
import './CrewOrbit.css'

/** The still mark of an agent, for a menu and for a screen without motion. */
export function CrewIcon({ id, size }: { id: DustMark; size: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      // Our own path data (dustMarks.ts).
      dangerouslySetInnerHTML={{ __html: markInside(id, 1.7) }}
    />
  )
}

/**
 * TRI, HERMES AND DSH, EACH IN ITS OWN CIRCLE, of star particles. The circles
 * stand still under a pointer or a focus, so a press never misses.
 */
export function CrewOrbit({
  hrefOf,
  hints,
  label,
}: {
  hrefOf: (id: CrewId) => string
  hints: Record<CrewId, string>
  label: string
}) {
  const nav = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [dust, setDust] = useState(false)
  useEffect(() => {
    if (typeof WebAssembly === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let stopped = false
    const board = canvas.current
    const discs = [
      ...(nav.current?.querySelectorAll<HTMLElement>('.crew-orbit__disc') ??
        []),
    ]
    if (board)
      flyCrew(
        board,
        discs.map((at, i) => ({ at, mark: CREW_LIST[i].id })),
        () => stopped
      ).then(
        () => !stopped && setDust(true),
        () => {
          // The still marks are already there.
        }
      )
    return () => {
      stopped = true
    }
  }, [])
  return (
    <nav
      ref={nav}
      className={dust ? 'crew-orbit is-dust' : 'crew-orbit'}
      aria-label={label}
      data-testid="crew-orbit"
      style={{ '--body': `${BODY_PX}px` } as CSSProperties}
    >
      <canvas ref={canvas} className="crew-orbit__dust" aria-hidden="true" />
      {CREW_LIST.map(c => (
        <div
          key={c.id}
          className="crew-orbit__ring"
          style={
            {
              '--ring': `${c.radius}%`,
              '--turn': `${c.turn}s`,
              '--start': `${c.start}deg`,
            } as CSSProperties
          }
        >
          <svg viewBox="-50 -50 100 100" aria-hidden="true">
            <circle r="50" strokeWidth="1.6" strokeDasharray="0.1 6" />
          </svg>
          <Link
            to={hrefOf(c.id)}
            className="crew-orbit__body"
            aria-label={`${c.name}: ${hints[c.id]}`}
          >
            <span className="crew-orbit__disc">
              <CrewIcon id={c.id} size={40} />
            </span>
            <span className="crew-orbit__name">{c.name}</span>
          </Link>
        </div>
      ))}
    </nav>
  )
}
