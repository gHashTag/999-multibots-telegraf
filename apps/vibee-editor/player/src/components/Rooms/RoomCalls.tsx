import { useNavigate } from 'react-router-dom'
import { KitButton } from '@/components/Kit/controls'
import { useRooms } from '@/lib/rooms'
import type { Lang } from '@/lib/studio'
import { roomCopy } from './copy'
import './Rooms.css'

/** Somebody calls this person into a team: said at the top of their own chat. */
export function RoomCalls({ lang }: { lang: Lang }) {
  const c = roomCopy(lang)
  const go = useNavigate()
  const { rooms } = useRooms(true)
  const calls = rooms?.rooms.filter(r => r.place === 'invited') ?? []
  return calls.map(r => (
    <div key={r.id} className="room-call" role="status">
      <p>{c.calls(r.by, r.name)}</p>
      <KitButton
        role="primary"
        onClick={() => go(`/chat?room=${encodeURIComponent(r.id)}`)}
      >
        {c.accept}
      </KitButton>
    </div>
  ))
}
