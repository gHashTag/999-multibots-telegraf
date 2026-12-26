import type { ReactNode } from 'react'
import { Bot, Building2, CalendarDays, CheckCircle2 } from 'lucide-react'
import type { Door } from '../../../../packages/vibee-atoms/src/welcome-doors'
import type { Language } from '@/hooks/useLanguage'
import { StarArt } from '@/components/Kit/StarArt'
import './DoorStage.css'

const ICONS = { bot: Bot, building: Building2, calendar: CalendarDays }

export function DoorIcon({ door }: { door: Door }) {
  const Icon = ICONS[door.icon]
  return <Icon aria-hidden="true" />
}

/**
 * THE FIRST SCREEN, ONE FOR EVERY ENTRANCE: /welcome, a client bot's
 * /welcome/<door> and the sign-in draw this, with the words of the door and
 * the action the place needs (start, or sign in).
 */
export function DoorStage({
  door,
  lang,
  children,
}: {
  door: Door
  lang: Language
  /** The action, right under the promise. */
  children: ReactNode
}) {
  const l = lang === 'ru' ? 'ru' : 'en'
  return (
    <div className="door-stage kit-stage" data-door={door.id}>
      <StarArt seed={door.id} icon={<DoorIcon door={door} />} />
      {door.id === 't27' ? null : (
        <p className="door-stage__for">{door.name}</p>
      )}
      <h1>{door.title[l]}</h1>
      <p className="door-stage__lead">{door.lead[l]}</p>
      <div className="door-stage__action">{children}</div>
      <ul className="door-stage__can">
        {door.lines.map(line => (
          <li key={line.en}>
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{line[l]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
