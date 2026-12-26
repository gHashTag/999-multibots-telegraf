import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { ChevronDown } from 'lucide-react'
import { KitButton, KitChips } from '@/components/Kit/controls'
import { CrewIcon } from '@/components/Kit/CrewOrbit'
import {
  CREW_LIST,
  type CrewId,
  type StudioMode,
} from '../../../../packages/vibee-atoms/src/chat-studio'
import { studioWords, type Lang } from '@/lib/studio'
import { MODELS } from '@/vendor/t27-chat/lib/homeAgent.gen'
import { studioCopy } from './copy'

interface Option {
  id: string
  name: string
  hint?: string
  icon?: ReactNode
  off?: boolean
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
        {now.name}
        <ChevronDown size={14} aria-hidden="true" />
      </KitButton>
      {open ? (
        <ul role="menu" aria-label={label}>
          {options.map(o => (
            <li key={o.id} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={o.id === now.id}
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

/** Above the field: whom it is for, what comes out, and by which model. */
export function StudioBar({
  lang,
  crew,
  awake,
  onCrew,
  mode,
  onMode,
  model,
  models,
  onModel,
  onFace,
  onAnother,
}: {
  lang: Lang
  crew: CrewId
  /** Who answers from the app right now, as the server says. */
  awake: Record<CrewId, boolean>
  onCrew: (id: CrewId) => void
  mode: StudioMode
  onMode: (m: StudioMode) => void
  model: string
  models: Record<string, boolean>
  onModel: (id: string) => void
  /** A reel with the person's own face; absent while nothing is written. */
  onFace?: () => void
  /** The next line makes a new deck instead of changing the last one. */
  onAnother?: () => void
}) {
  const c = studioCopy(lang)
  const w = studioWords(lang)
  return (
    <div className="studio-bar">
      <KitPick
        label={c.to}
        value={crew}
        options={CREW_LIST.map(m => ({
          id: m.id,
          name: m.name,
          icon: <CrewIcon id={m.id} size={16} />,
          hint: awake[m.id] ? c.crew[m.id] : c.asleep,
        }))}
        onPick={id => onCrew(id as CrewId)}
      />
      {crew === 'tri' ? (
        <KitChips
          label={c.title}
          value={mode}
          options={(['auto', 'deck', 'reel'] as const).map(id => ({
            id,
            name: c.modes[id],
          }))}
          onPick={onMode}
        />
      ) : null}
      {crew === 'tri' && mode !== 'auto' ? (
        <KitPick
          label={w.model}
          value={model}
          options={MODELS.map(m => ({
            id: m.id,
            name: m.name,
            hint: m.id !== 'auto' && !models[m.id] ? w.asleep : '',
            off: m.id !== 'auto' && !models[m.id],
          }))}
          onPick={onModel}
        />
      ) : null}
      {onAnother ? (
        <KitButton role="chip" onClick={onAnother}>
          {c.another}
        </KitButton>
      ) : null}
      {onFace ? (
        <KitButton role="chip" onClick={onFace}>
          {c.face}
        </KitButton>
      ) : null}
    </div>
  )
}
