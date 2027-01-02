/** The thin host of team-rooms.t27: it reads the table and adds no rule. */
import {
  AGENTS,
  AGENTS_OF_ALL,
  EVENT,
  FROM,
  PLACES,
  TO,
} from './spec/team-rooms.gen'
import { AGENT, ROOM } from './spec/room-queen.gen'

/** QUEEN answers in her own room only (automation/room-queen.t27). */
export type RoomAgent = (typeof AGENTS)[number] | typeof AGENT
export type Place = (typeof PLACES)[number]
export type RoomEvent = (typeof EVENT)[number]

/** Where a person stands after an event; no rule, no change. */
export const placeAfter = (place: Place, event: RoomEvent): Place => {
  const i = FROM.findIndex((from, k) => from === place && EVENT[k] === event)
  return i < 0 ? place : TO[i]
}

export const roomAgent = (raw: unknown): RoomAgent | null =>
  raw === AGENT ? AGENT : (AGENTS.find(id => id === raw) ?? null)

/** Whom this person may ask in a room; QUEEN comes first in hers. */
export const agentsFor = (
  admin: boolean,
  room: string | null = null
): readonly RoomAgent[] => [
  ...(room === ROOM ? ([AGENT] as const) : []),
  ...(admin ? AGENTS : AGENTS.slice(0, AGENTS_OF_ALL)),
]

/** "@Name", "t.me/name", "https://t.me/name" -> "name"; null when it cannot be a username. */
export const usernameOf = (raw: unknown): string | null =>
  /^(?:https?:\/\/)?(?:t\.me\/|@)?([a-z][a-z0-9_]{3,31})\/?$/i
    .exec(String(raw ?? '').trim())?.[1]
    .toLowerCase() ?? null
