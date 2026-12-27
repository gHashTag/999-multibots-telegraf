import { describe, expect, it } from 'vitest'
import * as SPEC from './chat-keep.gen'

describe('chat-keep.t27, its own tests', () => {
  it('nothing is lost by leaving', () => {
    expect(SPEC.DEVICE_BRINGS_ITS_OWN).toBe(true)
    expect(SPEC.CLEAR_HIDES).toBe(true)
  })
  it('a run is never without a card', () => {
    expect(SPEC.RUN_ALWAYS_HAS_A_CARD).toBe(true)
    expect(SPEC.RUN_CHAT_ID_LEN + SPEC.RUN_CHAT.length).toBeLessThanOrEqual(24)
  })
  it('a chat is longer than one evening', () => {
    expect(SPEC.PER_CHAT_MAX).toBeGreaterThanOrEqual(100)
  })
})
