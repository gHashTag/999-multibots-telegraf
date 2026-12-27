/** The thin host of promo-factory.t27, shared by the player and the server. */
import { DAY_MS, POST_AT, STORY_AT, TURN } from './spec/promo-factory.gen'

export type PromoTopic = (typeof TURN)[number]
export type PromoKind = 'post' | 'story'
export interface PromoSlide {
  h: string
  t: string
  /** A lesson of t27.ai, whose drawing the slide wears. */
  p: string
}

export const topicAt = (n: number): PromoTopic => TURN[n % TURN.length]

/** The day parts of one UTC day, in order; `n` counts them from the first day of all. */
export function slotsOf(
  day: number
): { at: number; kind: PromoKind; n: number }[] {
  const start = Math.floor(day / DAY_MS) * DAY_MS
  const all = [
    ...POST_AT.map(m => ({
      at: start + m * 60_000,
      kind: 'post' as PromoKind,
    })),
    ...STORY_AT.map(m => ({
      at: start + m * 60_000,
      kind: 'story' as PromoKind,
    })),
  ].sort((a, b) => a.at - b.at)
  return all.map((s, i) => ({ ...s, n: (start / DAY_MS) * all.length + i }))
}

export {
  DAY_MS,
  INSTAGRAM_A_DAY_MAX,
  LATE_MAX_MIN,
  LOOK,
  MEDIA_MAX,
  PLACES_MAX,
  PLAN_DAYS,
  POST_SIZE,
  REPEAT_DAYS,
  STORY_SIZE,
  TICK_S,
} from './spec/promo-factory.gen'
