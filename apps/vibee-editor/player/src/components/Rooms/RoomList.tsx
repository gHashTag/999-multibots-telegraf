import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { KitButton } from '@/components/Kit/controls'
import { NAME_MAX } from '../../../../packages/vibee-atoms/src/spec/team-rooms.gen'
import { ROOM as QUEEN } from '../../../../packages/vibee-atoms/src/spec/room-queen.gen'
import { CrewIcon } from '@/components/Kit/CrewOrbit'
import { useRooms, type Rooms } from '@/lib/rooms'
import type { Lang } from '@/lib/studio'
import { Face } from './Face'
import { roomCopy } from './copy'
import './Rooms.css'
import './Queen.css'

/** The teams above the chats of the rail. Nothing is drawn for a person without one. */
export function RoomList(props: {
  lang: Lang
  current: string | null
  onOpen: () => void
}) {
  const { rooms, create } = useRooms(false)
  if (!rooms?.rooms.length && !rooms?.admin) return null
  return <Rows {...props} rooms={rooms} create={create} />
}

function Rows({
  lang,
  current,
  onOpen,
  rooms,
  create,
}: {
  lang: Lang
  current: string | null
  onOpen: () => void
  rooms: Rooms
  create: (name: string) => Promise<string | null>
}) {
  const c = roomCopy(lang)
  const go = useNavigate()
  const [name, setName] = useState<string | null>(null)
  const make = async (e: FormEvent) => {
    e.preventDefault()
    const id = name?.trim() ? await create(name.trim()) : null
    setName(null)
    if (id) go(`/chat?room=${encodeURIComponent(id)}`)
  }
  return (
    <section className="room-list" aria-label={c.teams}>
      {/* The main chat stands above everything. */}
      {rooms.rooms
        .filter(r => r.id === QUEEN)
        .map(r => (
          <Link
            key={r.id}
            to={`/chat?room=${QUEEN}`}
            className="room-list__row is-queen"
            aria-current={current === QUEEN ? 'page' : undefined}
            onClick={onOpen}
          >
            <span className="queen-mark">
              <CrewIcon id="tri" size={26} />
            </span>
            <b>{r.name}</b>
            <small>{c.queen.main}</small>
          </Link>
        ))}
      <p className="conv-rail__day">{c.teams}</p>
      {rooms.rooms
        .filter(r => r.id !== QUEEN)
        .map(r => (
          <Link
            key={r.id}
            to={`/chat?room=${encodeURIComponent(r.id)}`}
            className="room-list__row"
            aria-current={r.id === current ? 'page' : undefined}
            onClick={onOpen}
          >
            <Face name={r.name} size={32} />
            <b>{r.name}</b>
            <small>{r.place === 'invited' ? c.accept : r.people}</small>
          </Link>
        ))}
      {rooms.admin ? (
        name === null ? (
          <button
            type="button"
            className="room-list__row"
            onClick={() => setName('')}
          >
            <span className="room-face room-face--add">+</span>
            {c.newRoom}
          </button>
        ) : (
          <form className="room-form" onSubmit={make}>
            <input
              autoFocus
              value={name}
              maxLength={NAME_MAX}
              placeholder={c.roomName}
              aria-label={c.roomName}
              onChange={e => setName(e.target.value)}
            />
            <KitButton type="submit" disabled={!name.trim()}>
              {c.create}
            </KitButton>
          </form>
        )
      ) : null}
    </section>
  )
}
