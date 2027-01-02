import { describe, expect, it } from 'vitest'
import { MARK_MIN } from './live-mark.gen'
import { isLive, markOk } from './live-mark.logic'

describe('automation/live-mark.t27', () => {
  it('only a full answer with the marker of this release is live', () => {
    expect(isLive(200, true)).toBe(true)
    expect(isLive(200, false)).toBe(false)
    expect(isLive(404, true)).toBe(false)
    expect(isLive(0, false)).toBe(false)
  })
  it('a short marker proves nothing', () => {
    expect(markOk(0)).toBe(false)
    expect(markOk(MARK_MIN - 1)).toBe(false)
    expect(markOk(MARK_MIN)).toBe(true)
  })
})
