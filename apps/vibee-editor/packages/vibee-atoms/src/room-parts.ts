/**
 * The parts of a chat as the server and the player both speak of them
 * (automation/room-parts.t27). The rules are the spec's own functions in
 * spec/room-parts.logic.ts; here are only the shapes and two look-ups.
 */
import * as SPEC from './spec/room-parts.gen'

export type PartId = (typeof SPEC.PART_IDS)[number]
export const PART_IDS: readonly PartId[] = SPEC.PART_IDS

export interface PartRow {
  id: string
  name: string
  note: string
  /** Can it be given to a room, and can an admin start it by hand. */
  fits: boolean
  runs?: boolean
  attached?: boolean
  /** A job of the server that an admin opened to everybody. */
  opened?: boolean
}
export interface Attached {
  part: string
  id: string
  name: string
  note: string
}

/** The number of a section in the spec, -1 for a word it does not have. */
export const partOf = (raw: unknown): number =>
  (PART_IDS as readonly string[]).indexOf(String(raw))

/** Is this one of the tools a room may use at all. */
export const listedTool = (name: string) =>
  (SPEC.ROOM_TOOLS as readonly string[]).includes(name)
