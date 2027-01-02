/**
 * The thin host of chat-studio.t27: the three agents, what the chat makes, and
 * the days on which it snows.
 */
import {
  CREW,
  CREW_NAMES,
  DECK_SIZE,
  DECK_SIZE_PHONE,
  FACES_IN,
  FREE_MODES,
  HOLIDAY_NAMES,
  HOLIDAY_STROKES,
  KEEP,
  MEMBERS,
  MEMBER_CHATS,
  MEMBER_NAMES,
  MODES,
  ORBIT_RADIUS_PC,
  ORBIT_START_DEG,
  ORBIT_TURN_S,
  OWNER_MODES,
  PAPER_IN,
  PHONE_SIDE_MAX,
  REEL_SIZE,
  REEL_SLIDES,
  SNOW_FROM,
  SNOW_TO,
} from './spec/chat-studio.gen'

export type CrewId = (typeof CREW)[number]
export type StudioMode = (typeof MODES)[number]
/** What the studio itself makes; a reel with a face is the agent's work. */
export type StudioKind = Exclude<StudioMode, 'auto' | 'god' | 'web' | 'face'>

export interface CrewMember {
  id: CrewId
  name: string
  /** Percent of the half of the stage, seconds a turn, degrees at the start. */
  radius: number
  turn: number
  start: number
}

export const CREW_LIST: readonly CrewMember[] = CREW.map((id, i) => ({
  id,
  name: CREW_NAMES[i],
  radius: ORBIT_RADIUS_PC[i],
  turn: ORBIT_TURN_S[i],
  start: ORBIT_START_DEG[i],
}))

/** The crew agent whose chat carries the paper panel (chat-studio.t27 v5, PAPER_IN). */
export const PAPER_CREW = PAPER_IN as CrewId
export const isPaperCrew = (crew: CrewId): boolean => crew === PAPER_IN

export type MemberId = (typeof MEMBERS)[number]
/** Builder and Telegram: the same agent with a chat and a trade of its own. */
export const MEMBER_LIST = MEMBERS.map((id, i) => ({
  id,
  name: MEMBER_NAMES[i],
  chat: MEMBER_CHATS[i] as string,
  /** The faces of clients stand over this chat. */
  faces: (id as string) === FACES_IN,
}))
export const memberIn = (conversation: string | null) =>
  MEMBER_LIST.find(m => m.chat === conversation) ?? null

export const crewOf = (raw: string | null | undefined): CrewId =>
  CREW.find(id => id === raw) ?? CREW[0]

export const modeOf = (raw: string | null | undefined): StudioMode =>
  MODES.find(id => id === raw) ?? MODES[0]

/** GODMODE and the browser: a run of agents on the server. */
export type RunMode = (typeof OWNER_MODES)[number]
export const isRunMode = (mode: StudioMode): mode is RunMode =>
  OWNER_MODES.some(m => m === mode)

/** Must a person have paid for this? The server asks again where it spends. */
export const needsPay = (mode: StudioMode): boolean =>
  !FREE_MODES.some(m => m === mode)

export const STUDIO_KEEP = KEEP
export const isPhone = (screen: {
  touch: boolean
  width: number
  height: number
}): boolean =>
  screen.touch && Math.min(screen.width, screen.height) <= PHONE_SIDE_MAX
/** The shape nobody asked for in words: by what is made and where it is asked. */
export const sizeOfKind = (kind: StudioKind, phone: boolean): string =>
  kind === 'reel' ? REEL_SIZE : phone ? DECK_SIZE_PHONE : DECK_SIZE
export const REEL_LENGTH = REEL_SLIDES

/** The holiday drawings as a slide wears them: "~" and the strokes. */
export const HOLIDAY_ART: Readonly<Record<string, string>> = Object.fromEntries(
  HOLIDAY_NAMES.map((name, i) => [name, `~${HOLIDAY_STROKES[i]}`])
)

/** A day of the season, which goes over the new year. */
export const snowsOn = (d: Date): boolean => {
  const day = (d.getMonth() + 1) * 100 + d.getDate()
  return day >= SNOW_FROM || day <= SNOW_TO
}
