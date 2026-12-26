import { describe, expect, it } from 'vitest'
import * as SPEC from './onboarding-road.gen'

/** automation/onboarding-road.t27: its own tests, run against the generated values. */
describe('onboarding-road.t27, its own tests', () => {
  it('the road opens with the story and ends with done', () => {
    expect(SPEC.ROAD_COUNT).toBe(8)
    expect(SPEC.BOT_COUNT).toBe(5)
    expect(SPEC.ROAD_STEPS).toHaveLength(SPEC.ROAD_COUNT)
    expect(SPEC.BOT_EVENTS).toHaveLength(SPEC.BOT_COUNT)
    expect(SPEC.ROAD_STEPS[0]).toBe('value')
    expect(SPEC.ROAD_STEPS.at(-1)).toBe('done')
  })
  it('a person is called at most three times and not twice a day', () => {
    expect(SPEC.CALLS_MAX).toBe(3)
    expect(SPEC.CALL_QUIET_HOURS).toBe(24)
  })
  it('a call leaves only by a press', () => {
    expect(SPEC.CALL_BY_PRESS_ONLY).toBe(true)
  })
  it('a style is judged by more than one post', () => {
    expect(SPEC.SOUL_POSTS_MIN).toBeGreaterThan(1)
    expect(SPEC.SOUL_SHORT_WORDS).toBeLessThan(SPEC.SOUL_LONG_WORDS)
  })
  it('a walk through a bot ends', () => {
    expect(SPEC.TALK_WAIT_S).toBeLessThan(SPEC.TALK_WAIT_S_MAX)
    expect(SPEC.TALK_WAIT_S_MAX).toBeLessThan(SPEC.TALK_BUDGET_S)
  })
})
