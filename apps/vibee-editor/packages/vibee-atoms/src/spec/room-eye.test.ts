import { describe, expect, it } from 'vitest'
import * as SPEC from './room-eye.gen'
import { isWrong, noChange, sendsBack } from './room-eye.logic'

describe('room-eye.t27, its own tests', () => {
  it('the looks that are kept are enough to count a day', () => {
    expect(SPEC.LOOKS_KEEP).toBeGreaterThan(SPEC.READS_A_DAY)
  })
  it('what a machine is sure of is wrong and the rest is not', () => {
    expect(isWrong(0, 0, 0, false)).toBe(false)
    expect(isWrong(0, SPEC.OVER_PX, 0, false)).toBe(false)
    expect(isWrong(1, 0, 0, false)).toBe(true)
    expect(isWrong(0, SPEC.OVER_PX + 1, 0, false)).toBe(true)
    expect(isWrong(0, 0, 1, false)).toBe(true)
    expect(isWrong(0, 0, 0, true)).toBe(true)
  })
  it('two equal pictures are not a pass', () => {
    expect(noChange(true, 0)).toBe(true)
    expect(noChange(true, 1)).toBe(false)
    expect(noChange(false, 0)).toBe(false)
  })
  it('builder mends only its own page and stops', () => {
    expect(sendsBack(true, true, 0)).toBe(true)
    expect(sendsBack(false, true, 0)).toBe(false)
    expect(sendsBack(true, false, 0)).toBe(false)
    expect(sendsBack(true, true, SPEC.FIXES_MAX)).toBe(false)
  })
  it('the page is seen on a phone and on a computer', () => {
    expect(SPEC.WIDTHS[0]).toBeLessThan(400)
    expect(SPEC.WIDTHS[1]).toBeGreaterThan(1000)
    expect(SPEC.TOUCH_PX).toBeGreaterThanOrEqual(44)
  })
})
