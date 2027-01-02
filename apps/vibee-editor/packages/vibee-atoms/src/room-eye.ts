/** What the eye of a room sees, as the player sends it and the server reads it (automation/room-eye.t27). */
import type { WIDTHS } from './spec/room-eye.gen'

export interface EyeView {
  width: (typeof WIDTHS)[number]
  errors: string[]
  /** How far the page slides sideways, px. */
  over: number
  /** Things to press that are smaller than a finger. */
  small: string[]
  empty: boolean
  /** The first words a person reads. */
  words: string
  /** Pixels that differ from the look before, null for the first look. */
  changed: number | null
}
export interface EyeShot extends EyeView {
  /** A JPEG as a data address, null when the browser could not take it. */
  shot: string | null
}
export interface EyeLook {
  rev: number
  views: EyeView[]
  /** What the vision model read off the phone picture, null when nobody looked. */
  seen: string | null
  wrong: boolean
}
