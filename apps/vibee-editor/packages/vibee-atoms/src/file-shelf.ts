/** The thin host of file-shelf.t27: what a file is, by its first bytes. */
import { MIMES, TYPES } from './spec/file-shelf.gen'

export type ShelfType = (typeof TYPES)[number]
export const mimeOf = (type: string): string =>
  MIMES[TYPES.findIndex(t => t === type)] ?? 'application/octet-stream'

export {
  FILE_MAX,
  FREE_MIN_PC,
  KEYS_MAX,
  KEY_DAYS,
  KEY_DAYS_MAX,
  KEY_PREFIX,
  LINK_LIFE_S,
  PARTS_MAX,
  PART_LIFE_S,
  PART_MAX,
  PERSON_MAX,
} from './spec/file-shelf.gen'
