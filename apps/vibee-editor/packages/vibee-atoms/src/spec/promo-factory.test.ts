import { describe, expect, it } from 'vitest'
import { slotsOf, topicAt } from '../promo-factory'
import * as SPEC from './promo-factory.gen'

describe('promo-factory.t27, its own tests', () => {
  it('the language is spoken of most', () => {
    const said = SPEC.TURN.filter(t => t === 't27').length
    expect(said).toBe(SPEC.TURN_T27)
    expect(said * 2).toBeGreaterThanOrEqual(SPEC.TURN.length)
    expect(topicAt(0)).toBe('t27')
    expect(topicAt(SPEC.TURN.length)).toBe('t27')
    expect(new Set(SPEC.TURN)).toEqual(new Set(SPEC.TOPICS))
  })
  it('posts and stories do not meet', () => {
    const day = slotsOf(Date.UTC(2027, 0, 5))
    expect(day.map(s => s.kind)).toEqual([
      'post',
      'story',
      'post',
      'story',
      'post',
    ])
    expect(new Date(day[0].at).toISOString()).toBe('2027-01-05T07:00:00.000Z')
    expect(new Set(day.map(s => s.at)).size).toBe(day.length)
  })
  it('nothing goes out without a press, nor twice', () => {
    expect(SPEC.STARTS_BY_PRESS).toBe(true)
    expect(SPEC.NEVER_TWICE).toBe(true)
    expect(SPEC.ONLY_OWN_PLACES).toBe(true)
  })
  it('a story is under the thirty megabytes of Telegram', () => {
    expect(SPEC.MEDIA_MAX).toBeLessThan(30_000_000)
  })
  it('the plan is shorter than the memory of what was said', () => {
    expect(SPEC.PLAN_DAYS).toBeLessThan(SPEC.REPEAT_DAYS)
    expect(SPEC.INSTAGRAM_A_DAY_MAX).toBeLessThanOrEqual(100)
  })
})
