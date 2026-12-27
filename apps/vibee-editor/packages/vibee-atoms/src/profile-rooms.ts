/**
 * THE ROOMS OF A PERSON'S OWN PROFILE (spec/profile-rooms.t27): which section
 * and which card stands where, and which room an address opens.
 */
import {
  CARD_ROOM,
  CARDS,
  ROOM_MARK,
  ROOMS,
  TAB_ROOM,
  TABS,
} from './spec/profile-rooms.gen'

export type RoomId = (typeof ROOMS)[number]
export type RoomTab = (typeof TABS)[number]
export type RoomCard = (typeof CARDS)[number]
export const ROOM_LIST: readonly RoomId[] = ROOMS

const roomIn = (names: readonly string[], rooms: readonly RoomId[]) =>
  new Map(names.map((n, i) => [n, rooms[i]]))
const tabRoom = roomIn(TABS, TAB_ROOM)
const cardRoom = roomIn(CARDS, CARD_ROOM)

export const tabsOf = (room: RoomId): RoomTab[] =>
  TABS.filter(t => tabRoom.get(t) === room)
export const cardIn = (card: RoomCard, room: RoomId): boolean =>
  cardRoom.get(card) === room
export const markOf = (room: RoomId) => ROOM_MARK[ROOMS.indexOf(room)]

/** `?room=` first, then the room of the section named by `?tab=`, else the first. */
export function roomAt(search: URLSearchParams): RoomId {
  const named = search.get('room')
  return (
    ROOMS.find(r => r === named) ??
    tabRoom.get(search.get('tab') ?? '') ??
    ROOMS[0]
  )
}
