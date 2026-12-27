import { describe, expect, it } from 'vitest'
import * as SPEC from './invite-links.gen'

describe('invite-links.t27, its own tests', () => {
  it('one person is brought once', () => {
    expect(SPEC.NEW_WITHIN_H).toBe(24)
    expect(SPEC.KEEP_DAYS).toBe(30)
    expect(new Set(SPEC.CODE_FROM).size).toBe(SPEC.CODE_FROM.length)
    expect(SPEC.CODE_FROM).not.toMatch(/[il1o0]/)
  })
  it('the picture is nine by sixteen and the code stands clear of the buttons', () => {
    expect(SPEC.STORY_W * 16).toBe(SPEC.STORY_H * 9)
    expect(SPEC.QR_SIDE).toBeLessThan(SPEC.STORY_W)
    expect(SPEC.SAFE_TOP + SPEC.QR_SIDE + SPEC.SAFE_BOTTOM).toBeLessThan(
      SPEC.STORY_H
    )
  })
  it('nothing is promised before the owner names the reward', () => {
    expect(SPEC.REWARD_PC).toBe(0)
  })
})
