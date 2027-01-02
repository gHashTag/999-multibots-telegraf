/** The common library, as the server gives it and the player draws it (automation/room-commons.t27). */
import * as SPEC from './spec/room-commons.gen'

export type CommonKind = (typeof SPEC.KINDS)[number]
export interface CommonRow {
  n: number
  name: string
  note: string
  by: string
  size: number
  /** How many other people took it. */
  taken: number
  /** The work it was made from, and whose it is. */
  from: { name: string; by: string } | null
  /** May this person take it back. */
  mine: boolean
}
export interface CommonWork {
  n: number
  name: string
  text: string
}

/** The kind of a file, null for one that is not a whole work: a style, a picture. */
export function kindOfFile(path: string): CommonKind | null {
  const end = path.slice(path.lastIndexOf('.') + 1)
  const i = (SPEC.ENDS as readonly string[]).indexOf(end)
  return i < 0 ? null : SPEC.KINDS[i]
}
