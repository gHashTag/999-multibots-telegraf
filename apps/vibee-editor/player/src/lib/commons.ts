/** The common library from the app (render src/rooms/commons.ts, automation/room-commons.t27). */
import type {
  CommonKind,
  CommonRow,
  CommonWork,
} from '../../../packages/vibee-atoms/src/room-commons'
import { ROUTE } from '../../../packages/vibee-atoms/src/spec/room-commons.gen'
import { ask, at } from './rooms'

export const seeCommons = (kind: CommonKind) =>
  ask<{ rows: CommonRow[] }>(`?${ROUTE}=${kind}`)
export const readCommon = (kind: CommonKind, n: number) =>
  ask<{ work: CommonWork }>(`?${ROUTE}=${kind}&n=${n}`)

export type CommonPress =
  | {
      do: 'share'
      kind: CommonKind
      name: string
      note: string
      text: string
      path?: string
    }
  | { do: 'take' | 'withdraw'; kind: CommonKind; n: number }
  | { do: 'job'; kind: CommonKind; id: string; on: boolean }
export const pressCommons = (room: string, body: CommonPress) =>
  ask<{ n?: number; path?: string }>(`${at(room)}/${ROUTE}`, body)

/** A work landed in the project of this room: the right panel reads it again and opens it. */
const LANDED = 't27:room-file'
export const sayLanded = (path: string) =>
  window.dispatchEvent(new CustomEvent<string>(LANDED, { detail: path }))
export function onLanded(then: (path: string) => void) {
  const hear = (e: Event) => then((e as CustomEvent<string>).detail)
  window.addEventListener(LANDED, hear)
  return () => window.removeEventListener(LANDED, hear)
}
