import { faceOf } from '@/lib/face'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import { KitButton, KitInput } from '@/components/Kit/controls'
import { usernameOf } from '../../../../packages/vibee-atoms/src/team-rooms'
import type { Invited, RoomSeen } from '@/lib/rooms'
import { openTelegramLink } from '@/lib/telegram'
import type { Lang } from '@/lib/studio'
import { Face } from './Face'
import { roomCopy } from './copy'

/** The faces of a room, and the circle with a plus that calls one more person in. */
export function RoomPeople({
  lang,
  seen,
  act,
  onLeft,
}: {
  lang: Lang
  seen: RoomSeen
  act: <T>(body: object) => Promise<T | string>
  onLeft: () => void
}) {
  const c = roomCopy(lang)
  const own = seen.role === 'owner'
  const people = seen.people ?? []
  const [open, setOpen] = useState<number | 'add' | 'law' | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<{ text: string; link?: string } | null>(null)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open === 'add') field.current?.focus()
  }, [open])
  const toggle = (what: typeof open) => {
    setSaid(null)
    setOpen(now => (now === what ? null : what))
  }
  const picked = people.find(p => p.key === open)

  const call = async (e: FormEvent) => {
    e.preventDefault()
    const username = usernameOf(name)
    if (!username) return setSaid({ text: c.errors.username })
    setBusy(true)
    const a = await act<Invited>({ do: 'invite', username })
    setBusy(false)
    if (typeof a === 'string') return setSaid({ text: c.errors[a] ?? a })
    const who = `@${username}`
    setName('')
    setSaid(
      a.how === 'sent'
        ? { text: c.sent(who) }
        : a.how === 'member'
          ? { text: c.already(who) }
          : { text: c.byHand(who), link: a.link }
    )
  }

  return (
    <div className="room-people">
      <ul>
        {people.map(p => (
          <li key={p.key}>
            <button
              type="button"
              className={p.place === 'invited' ? 'is-called' : undefined}
              aria-expanded={open === p.key}
              aria-label={
                p.place === 'invited' ? `${p.name}, ${c.waiting}` : p.name
              }
              title={p.name}
              onClick={() => toggle(p.key)}
            >
              <Face name={p.name} src={faceOf(p.avatar, p.username)} />
            </button>
          </li>
        ))}
        {own ? (
          <li>
            <button
              type="button"
              aria-expanded={open === 'add'}
              aria-label={c.add}
              title={c.add}
              data-testid="room-add"
              onClick={() => toggle('add')}
            >
              <span className="room-face room-face--add">+</span>
            </button>
          </li>
        ) : null}
        <li className="room-people__law">
          <button
            type="button"
            aria-expanded={open === 'law'}
            aria-label={c.privacy}
            title={c.privacy}
            onClick={() => toggle('law')}
          >
            <ShieldCheck size={20} aria-hidden="true" />
          </button>
        </li>
      </ul>
      {open === 'add' ? (
        <form className="room-form" onSubmit={call}>
          <KitInput
            ref={field}
            value={name}
            placeholder="@username"
            aria-label={c.username}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            onChange={e => {
              setName(e.target.value)
              setSaid(null)
            }}
          />
          <KitButton
            role="primary"
            type="submit"
            disabled={busy || !name.trim()}
          >
            {c.call}
          </KitButton>
        </form>
      ) : null}
      {open === 'add' && said ? (
        <div className="room-said" role="status">
          <p>{said.text}</p>
          {said.link ? (
            <KitButton
              onClick={() => {
                if (said.link && !openTelegramLink(said.link))
                  window.open(said.link, '_blank', 'noopener')
              }}
            >
              {c.write}
            </KitButton>
          ) : null}
        </div>
      ) : null}
      {picked ? (
        <div className="room-said">
          <p>
            <b>{picked.name}</b>
            {picked.username && picked.name !== `@${picked.username}`
              ? ` @${picked.username}`
              : ''}
            {picked.key === seen.me ? ` · ${c.you}` : ''}
            {picked.place === 'invited' ? ` · ${c.waiting}` : ''}
          </p>
          {picked.key === seen.me ? (
            own ? null : (
              <KitButton onClick={() => void act({ do: 'leave' }).then(onLeft)}>
                {c.leave}
              </KitButton>
            )
          ) : own && picked.role !== 'owner' ? (
            <KitButton
              onClick={() => {
                setOpen(null)
                void act({ do: 'remove', key: picked.key })
              }}
            >
              {c.remove}
            </KitButton>
          ) : null}
        </div>
      ) : null}
      {open === 'law' ? (
        <ul className="room-law">
          {c.law.map(x => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
