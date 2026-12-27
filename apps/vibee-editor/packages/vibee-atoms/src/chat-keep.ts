/** The thin host of chat-keep.t27, shared by the player and the server. */
import { KINDS } from './spec/chat-keep.gen'

export type KeptKind = (typeof KINDS)[number]

export const isKept = (kind: unknown): kind is KeptKind =>
  KINDS.some(k => k === kind)

export {
  CHATS_MAX,
  ITEMS_AT_ONCE,
  ITEM_BYTES_MAX,
  PER_CHAT_MAX,
  RUN_CHAT,
  RUN_CHAT_ID_LEN,
  SEND_AFTER_MS,
} from './spec/chat-keep.gen'
