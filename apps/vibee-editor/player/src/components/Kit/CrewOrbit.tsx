import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Feather, SquareTerminal } from 'lucide-react'
import {
  CREW_LIST,
  type CrewId,
} from '../../../../packages/vibee-atoms/src/chat-studio'
import { BODY_PX } from '../../../../packages/vibee-atoms/src/spec/chat-studio.gen'
import { KitMark } from './KitMark'
import './CrewOrbit.css'

export function CrewIcon({ id, size }: { id: CrewId; size: number }) {
  if (id === 'hermes') return <Feather size={size} aria-hidden="true" />
  if (id === 'dsh') return <SquareTerminal size={size} aria-hidden="true" />
  return <KitMark size={size} />
}

/**
 * TRI, HERMES AND DSH, EACH IN ITS OWN CIRCLE. They stand still under a
 * pointer or a focus, so a press never misses.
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
  return (
    <nav
      className="crew-orbit"
      aria-label={label}
      data-testid="crew-orbit"
      style={{ '--body': `${BODY_PX}px` } as CSSProperties}
    >
      <KitMark size={46} className="crew-orbit__sun" />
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
            className={`crew-orbit__body${c.id === 'tri' ? ' is-first' : ''}`}
            aria-label={`${c.name}: ${hints[c.id]}`}
          >
            <span className="crew-orbit__disc">
              <CrewIcon id={c.id} size={c.id === 'tri' ? 34 : 24} />
            </span>
            <span className="crew-orbit__name">{c.name}</span>
          </Link>
        </div>
      ))}
    </nav>
  )
}
