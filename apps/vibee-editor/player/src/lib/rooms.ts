/**
 * ROOMS, FROM THE APP (render src/rooms/rooms.ts, automation/team-rooms.t27).
 * The server decides who sees what; here is what it gave, asked again every few
 * seconds while the page is in view.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { atom, useAtom } from 'jotai'
import { API_BASE } from '@/config'
import { authHeaders } from '@/lib/apiFetch'
import {
  LOOK_EVERY_S,
  PAGE,
} from '../../../packages/vibee-atoms/src/spec/team-rooms.gen'
import {
  type Attached,
  type PartId,
  type PartRow,
} from '../../../packages/vibee-atoms/src/room-parts'
import { ROUTE } from '../../../packages/vibee-atoms/src/spec/room-parts.gen'
import type { RoomAgent } from '../../../packages/vibee-atoms/src/team-rooms'

export interface RoomRow {
  id: string
  name: string
  place: 'member' | 'invited'
  role: string
  people?: number
  by?: string | null
}
export interface RoomPerson {
  key: number
  name: string
  username: string | null
  avatar: string | null
  role: string
  place: string
}
export interface RoomLine {
  n: number
  person: number | null
  agent: RoomAgent | null
  text: string
  at: string
}
export interface RoomSeen {
  room: { id: string; name: string }
  place: 'member' | 'invited'
  me?: number
  role?: string
  agents?: readonly RoomAgent[]
  people?: RoomPerson[]
  lines?: RoomLine[]
}
export interface Rooms {
  admin: boolean
  rooms: RoomRow[]
}

export const ask = async <T>(
  path: string,
  body?: unknown
): Promise<T | string> => {
  try {
    const r = await fetch(`${API_BASE}/api/rooms${path}`, {
      method: body ? 'POST' : 'GET',
      headers: authHeaders(),
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const a = (await r.json()) as { ok?: boolean; error?: string }
    return a.ok ? (a as T) : (a.error ?? String(r.status))
  } catch {
    return 'network'
  }
}
export const at = (id: string) => `/${encodeURIComponent(id)}`

/** One list for the whole app: the rail, the picker and the call at the top read it. */
const roomsAtom = atom<Rooms | null>(null)
export function useRooms(on: boolean) {
  const [rooms, setRooms] = useAtom(roomsAtom)
  const refresh = useCallback(async () => {
    const a = await ask<Rooms>('')
    // An older server, or none: the same as a person without a team.
    if (typeof a !== 'string')
      setRooms({ admin: a.admin === true, rooms: a.rooms ?? [] })
  }, [setRooms])
  useEffect(() => {
    if (on) void refresh()
  }, [on, refresh])
  const create = useCallback(
    async (name: string) => {
      const a = await ask<{ id: string }>('', { name })
      await refresh()
      return typeof a === 'string' ? null : a.id
    },
    [refresh]
  )
  return { rooms, refresh, create }
}

export type Invited = { how: 'sent' | 'link' | 'member'; link?: string }

export function useRoom(id: string) {
  const [seen, setSeen] = useState<RoomSeen | null>(null)
  const [error, setError] = useState('')
  const [waits, setWaits] = useState<{
    agent: RoomAgent
    after: number
  } | null>(null)
  const last = useRef(0)

  const look = useCallback(async () => {
    const a = await ask<RoomSeen>(`${at(id)}?after=${last.current}`)
    if (typeof a === 'string') {
      setError(a)
      // Out of the room: what was read goes with it.
      if (a === 'no_room') setSeen(null)
      return
    }
    setError('')
    const fresh = a.lines ?? []
    if (fresh.length) last.current = fresh[fresh.length - 1].n
    setSeen(old => ({
      ...a,
      lines: [
        ...(old?.lines ?? []).filter(l => !fresh.some(f => f.n === l.n)),
        ...fresh,
      ].slice(-PAGE * 4),
    }))
    setWaits(w =>
      w && fresh.some(l => l.agent === w.agent && l.n > w.after) ? null : w
    )
  }, [id])

  useEffect(() => {
    void look()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void look()
    }, LOOK_EVERY_S * 1000)
    return () => window.clearInterval(timer)
  }, [look])

  const act = useCallback(
    async <T = object>(body: object): Promise<T | string> => {
      const a = await ask<T>(at(id), body)
      setError(typeof a === 'string' ? a : '')
      await look()
      return a
    },
    [id, look]
  )
  const say = useCallback(
    async (text: string, agent: RoomAgent | null) => {
      const a = await act<{ n: number }>({
        do: 'say',
        text,
        ...(agent ? { agent } : {}),
      })
      if (typeof a === 'string') return false
      if (agent) setWaits({ agent, after: a.n })
      return true
    },
    [act]
  )
  const unsay = useCallback(
    async (n: number) => {
      await act({ do: 'unsay', n })
      setSeen(s => s && { ...s, lines: s.lines?.filter(l => l.n !== n) })
    },
    [act]
  )
  return { seen, error, waits, act, say, unsay }
}

/** What is attached to a room, and the rows of one section (room-parts.t27). */
export interface PartsSeen {
  rows?: PartRow[]
  attached?: Attached[]
  /** May this person attach here; absent outside a room. */
  chooses?: boolean
  started?: string
}
export const seeParts = (room: string | null, kind: PartId, lang: string) =>
  ask<PartsSeen>(
    room
      ? `${at(room)}/${ROUTE}?kind=${kind}&lang=${lang}`
      : `?${ROUTE}=${kind}&lang=${lang}`
  )
export const pressPart = (
  room: string,
  body: {
    do: 'attach' | 'detach' | 'run'
    part: PartId
    id: string
    name?: string
  }
) => ask<PartsSeen>(`${at(room)}/${ROUTE}`, body)
