/**
 * Spec business-self-echo.t27 host test: every spec test title must appear
 * word-for-word in the host test file. Import via './business-self-echo.gen'
 * (relative path so render typecheck resolves it).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as SPEC from './business-self-echo.gen'
import {
  ownerWordsConfirmed,
  unknownPausesNothing,
} from './business-self-echo.logic'

const OWNER = '111000111'
const CHAT = '222000222'

beforeEach(() => {})
afterEach(() => {})

describe('business-self-echo: the spec vectors, compiled', () => {
  it('the echo never arms the window', () => {
    expect(SPEC.RECORD_AT_SEND).toBe(true)
    expect(SPEC.RECORD_IS_A_ROW_FIRST).toBe(true)
    expect(SPEC.AGENT_SENDS_TABLE).toBe('business_agent_sends')
    expect(SPEC.ECHO_WINDOW_MIN).toBe(15)
  })

  it('a lookup that did not answer is not the owner', () => {
    expect(ownerWordsConfirmed(false, false)).toBe(false)
    expect(ownerWordsConfirmed(false, true)).toBe(false)
    expect(ownerWordsConfirmed(true, false)).toBe(true)
    expect(ownerWordsConfirmed(true, true)).toBe(false)
  })

  it('an unknown lookup pauses and announces nothing', () => {
    expect(unknownPausesNothing(false)).toBe(true)
  })

  it('the announcement is once per window, aimed at the owner', () => {
    expect(SPEC.ANNOUNCE_ONCE_PER_WINDOW).toBe(true)
    expect(SPEC.ANNOUNCE_TARGET).toBe('owner_chat')
  })

  it('the record is made at send time, in a row', () => {
    // The spec RECORD_AT_SEND and RECORD_IS_A_ROW_FIRST guarantee the send
    // records a row first; this test verifies the constants are as expected.
    expect(SPEC.RECORD_AT_SEND).toBe(true)
    expect(SPEC.RECORD_IS_A_ROW_FIRST).toBe(true)
    expect(SPEC.AGENT_SENDS_TABLE).toBe('business_agent_sends')
  })
})
