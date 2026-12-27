import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { ChevronDown } from 'lucide-react'
import { KitButton } from '@/components/Kit/controls'
import { CrewIcon } from '@/components/Kit/CrewOrbit'
import {
  isRunMode,
  CREW_LIST,
  MEMBER_LIST,
  type CrewId,
  type MemberId,
  type StudioMode,
} from '../../../../packages/vibee-atoms/src/chat-studio'
import {
  MODES,
  MODES_OF_ALL,
} from '../../../../packages/vibee-atoms/src/spec/chat-studio.gen'
import { studioWords, type Lang } from '@/lib/studio'
import { MODELS } from '@/vendor/t27-chat/lib/homeAgent.gen'
import { Face } from '@/components/Rooms/Face'
import { roomCopy } from '@/components/Rooms/copy'
import { studioCopy } from './copy'

interface Option {
  id: string
  name: string
  hint?: string
  icon?: ReactNode
  off?: boolean
  /** Opens a new part of the list under this caption. */
  under?: string
  on?: boolean
}

/** One of several, in a small sheet over its own button. */
export function KitPick({
  label,
  value,
  options,
  onPick,
}: {
  label: string
  value: string
  options: readonly Option[]
  onPick: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const now = options.find(o => o.id === value) ?? options[0]
  useEffect(() => {
    if (!open) return
    const off = (e: Event) => {
      const stay =
        e instanceof globalThis.KeyboardEvent
          ? e.key !== 'Escape'
          : box.current?.contains(e.target as Node)
      if (!stay) setOpen(false)
    }
    window.addEventListener('pointerdown', off)
    window.addEventListener('keydown', off)
    box.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus()
    return () => {
      window.removeEventListener('pointerdown', off)
      window.removeEventListener('keydown', off)
    }
  }, [open])
  const move = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const all = [
      ...(box.current?.querySelectorAll<HTMLElement>(
        'li button:not(:disabled)'
      ) ?? []),
    ]
    const i = all.indexOf(document.activeElement as HTMLElement)
    all[(i + step + all.length) % all.length]?.focus()
  }
  return (
    <div className="kit-pick" ref={box} onKeyDown={move}>
      <KitButton
        role="chip"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${now.name}`}
        onClick={() => setOpen(v => !v)}
      >
        {now.icon}
        <span>{now.name}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </KitButton>
      {open ? (
        <ul role="menu" aria-label={label}>
          {options.map(o => (
            <li key={o.id} role="none">
              {o.under ? <p>{o.under}</p> : null}
              <button
                type="button"
                role="menuitemradio"
                aria-checked={o.on ?? o.id === now.id}
                disabled={o.off}
                onClick={() => {
                  onPick(o.id)
                  setOpen(false)
                }}
              >
                {o.icon}
                <span>{o.name}</span>
                {o.hint ? <small>{o.hint}</small> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

/** Inside the field: whom the line is for, what comes out of it, which model. */
export function StudioBar({
  lang,
  crew,
  awake,
  owner,
  member,
  rooms,
  onRoom,
  onCrew,
  mode,
  onMode,
  model,
  models,
  onModel,
  onAnother,
  another,
}: {
  lang: Lang
  crew: CrewId
  /** Who answers from the app right now, as the server says. */
  awake: Record<CrewId, boolean>
  /** GODMODE runs agents on the server, so only its owner sees it. */
  owner: boolean
  /** Whose chat this is, when it is a member's own (Builder, Telegram). */
  member: MemberId | null
  /** The teams of this person: picking one opens its chat. */
  rooms: readonly { id: string; name: string }[]
  onRoom: (id: string) => void
  onCrew: (id: CrewId | MemberId) => void
  mode: StudioMode
  onMode: (m: StudioMode) => void
  model: string
  models: Record<string, boolean>
  onModel: (id: string) => void
  /** The next line makes a new deck instead of changing the last one. */
  onAnother?: () => void
  another: boolean
}) {
  const c = studioCopy(lang)
  const w = studioWords(lang)
  const mine = crew === 'tri' ? MODES : MODES.slice(0, MODES_OF_ALL)
  const made: Option[] = mine
    .filter(id => owner || !isRunMode(id))
    .map(id => ({
      id,
      name: c.modes[id],
      hint: c.modeHints[id],
      icon: <CrewIcon id={id === 'auto' ? crew : id} size={18} />,
    }))
  if ((mode === 'deck' || mode === 'reel') && onAnother)
    made.push({
      id: 'another',
      name: c.another,
      hint: c.anotherHint,
      on: another,
    })
  const rungs: Option[] = MODELS.map(m => {
    const auto = m.id === 'auto'
    const off = !auto && !models[m.id]
    return {
      id: m.id,
      name: auto ? 'AUTO' : m.name,
      hint: off
        ? w.asleep
        : mode === 'auto'
          ? auto
            ? c.toolsHint
            : c.onlyHint
          : auto
            ? c.autoHint
            : '',
      off,
    }
  })
  return (
    <div className="studio-bar">
      <KitPick
        label={c.to}
        value={member && crew === 'tri' ? member : crew}
        options={[
          ...CREW_LIST.map(m => ({
            id: m.id as string,
            name: m.name,
            icon: <CrewIcon id={m.id} size={18} />,
            hint: awake[m.id] ? c.crew[m.id] : c.asleep,
          })),
          ...MEMBER_LIST.map(m => ({
            id: m.id as string,
            name: m.name,
            icon: <CrewIcon id={m.id} size={18} />,
            hint: c.members[m.id],
          })),
          ...rooms.map((r, i) => ({
            id: `room:${r.id}`,
            name: r.name,
            icon: <Face name={r.name} size={22} />,
            under: i ? undefined : roomCopy(lang).teams,
          })),
        ]}
        onPick={id =>
          id.startsWith('room:')
            ? onRoom(id.slice(5))
            : onCrew(id as CrewId | MemberId)
        }
      />
      <KitPick
        label={c.what}
        value={mode}
        options={made}
        onPick={id =>
          id === 'another' ? onAnother?.() : onMode(id as StudioMode)
        }
      />
      {crew === 'tri' && mode !== 'face' ? (
        <KitPick
          label={w.model}
          value={model}
          options={rungs}
          onPick={onModel}
        />
      ) : null}
    </div>
  )
}
