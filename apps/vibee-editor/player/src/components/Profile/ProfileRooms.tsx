import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { KitChips } from '@/components/Kit/controls'
import { DustWord } from '@/components/Kit/DustWord'
import { useLanguage } from '@/hooks/useLanguage'
import {
  CARDS,
  TITLE_PX,
} from '../../../../packages/vibee-atoms/src/spec/profile-rooms.gen'
import {
  cardIn,
  markOf,
  ROOM_LIST,
  roomAt,
  tabsOf,
  type RoomCard,
  type RoomId,
} from '../../../../packages/vibee-atoms/src/profile-rooms'
import { ProfileTabs } from './ProfileTabs'
import './ProfileRooms.css'

/**
 * ONE'S OWN PROFILE, ROOM BY ROOM (profile-rooms.t27). It was eleven blocks one
 * under another and then a strip of ten sections; now four chips, and a room
 * holds what belongs together. The open room is in the address, so a reload and
 * the Back button of another screen return to it.
 */
export function ProfileRooms({
  cards,
}: {
  cards: Record<RoomCard, ReactNode>
}) {
  const { t } = useLanguage()
  const [search, setSearch] = useSearchParams()
  const room = roomAt(search)
  const open = (next: RoomId) =>
    setSearch(
      was => {
        const to = new URLSearchParams(was)
        to.set('room', next)
        to.delete('tab')
        return to
      },
      { replace: true }
    )
  const sections = tabsOf(room)
  const inRoom = CARDS.filter(c => cardIn(c, room))
  return (
    <div className="profile-rooms" data-room={room}>
      <KitChips
        label={t('profile.rooms')}
        value={room}
        options={ROOM_LIST.map(id => ({ id, name: t(`profile.room.${id}`) }))}
        onPick={open}
      />
      <DustWord
        word={t(`profile.room.${room}`)}
        mark={markOf(room)}
        size={TITLE_PX}
      />
      {sections.length > 0 && <ProfileTabs key={room} sections={sections} />}
      {inRoom.map(c => (
        <div key={c}>{cards[c]}</div>
      ))}
    </div>
  )
}
