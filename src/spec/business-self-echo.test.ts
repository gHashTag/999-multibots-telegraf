/**
 * Spec business-self-echo.t27 host test: every spec test title must appear
 * word-for-word in the host test file. Import via './business-self-echo.gen'
 * (relative path so render typecheck resolves it).
 *
 * Bot-host behaviour mirrors the render test but drives the bot-side service
 * (src/services/businessAgentSends.ts): its local table, its remote lookup,
 * its constants. The parity block proves the render's writer lands in the
 * same table the bot reads, byte for byte.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as SPEC from './business-self-echo.gen'
import {
  ownerWordsConfirmed,
  selfEchoKnown,
  takeoverAnnounced,
  takeoverArmed,
  unknownPausesNothing,
} from './business-self-echo.logic'
import {
  _internal,
  AGENT_SENDS_TABLE_SQL as BOT_TABLE_SQL,
  classifyBusinessMessage,
  recordBusinessAgentSend,
  resetBusinessAgentSendsForTests,
  setBusinessAgentSendsDbForTests,
} from '../services/businessAgentSends'
import {
  AGENT_SENDS_TABLE_SQL as RENDER_TABLE_SQL,
  recordBusinessAgentSendRow,
} from '../../apps/vibee-editor/render/src/agent/business-agent-sends'

const OWNER = '111000111'
const CHAT = '222000222'

beforeEach(() => {
  setBusinessAgentSendsDbForTests(null)
  resetBusinessAgentSendsForTests()
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('business-self-echo: the spec vectors, compiled', () => {
  it('the echo never arms the window', () => {
    expect(SPEC.ECHO_WINDOW_MIN).toBe(15)
    expect(takeoverArmed(selfEchoKnown(true, false), true)).toBe(false)
    expect(takeoverArmed(selfEchoKnown(false, true), true)).toBe(false)
    expect(takeoverArmed(true, false)).toBe(false)
  })

  it('the record is made at send time, in a row', () => {
    expect(SPEC.RECORD_AT_SEND).toBe(true)
    expect(SPEC.RECORD_IS_A_ROW_FIRST).toBe(true)
    expect(SPEC.AGENT_SENDS_TABLE).toBe('business_agent_sends')
  })

  it('a lookup that did not answer is not the owner', () => {
    expect(ownerWordsConfirmed(false, false)).toBe(false)
    expect(ownerWordsConfirmed(false, true)).toBe(false)
    expect(ownerWordsConfirmed(true, false)).toBe(true)
    expect(ownerWordsConfirmed(true, true)).toBe(false)
    expect(takeoverArmed(false, ownerWordsConfirmed(false, false))).toBe(false)
    expect(takeoverArmed(false, ownerWordsConfirmed(true, false))).toBe(true)
  })

  it('an unknown lookup pauses and announces nothing', () => {
    expect(unknownPausesNothing(false)).toBe(true)
    expect(takeoverArmed(false, ownerWordsConfirmed(false, false))).toBe(false)
    expect(takeoverAnnounced(false, false)).toBe(false)
    expect(takeoverAnnounced(false, true)).toBe(false)
  })

  it('the announcement is once per window, aimed at the owner', () => {
    expect(SPEC.ANNOUNCE_ONCE_PER_WINDOW).toBe(true)
    expect(takeoverAnnounced(true, false)).toBe(true)
    expect(takeoverAnnounced(true, true)).toBe(false)
    expect(SPEC.ANNOUNCE_TARGET).toBe('owner_chat')
  })
})

describe('business-self-echo: bot-host behaviour', () => {
  it('a send recorded at send time is an echo, whatever the remote says', async () => {
    expect(await recordBusinessAgentSend(OWNER, CHAT, 77)).toBe(true)
    vi.stubEnv('RENDER_API_KEY', '')
    expect(await classifyBusinessMessage(OWNER, CHAT, 77)).toBe('echo')
  })

  it('the window constant is the spec constant, not a second 15', () => {
    expect(_internal.WINDOW_MIN).toBe(SPEC.ECHO_WINDOW_MIN)
  })

  it('a message nobody sent as the agent, with a silent lookup, is unknown', async () => {
    vi.stubEnv('RENDER_API_KEY', '')
    expect(await classifyBusinessMessage(OWNER, CHAT, 4242)).toBe('unknown')
    expect(unknownPausesNothing(false)).toBe(true)
  })

  it('the remote ANSWERING not-agent is positive evidence of the owner', async () => {
    vi.stubEnv('RENDER_API_KEY', 'test-key')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ agent: false }) }))
    )
    expect(await classifyBusinessMessage(OWNER, CHAT, 4242)).toBe('owner')
  })

  it('the remote answering agent is an echo even without a local record', async () => {
    vi.stubEnv('RENDER_API_KEY', 'test-key')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ agent: true }) }))
    )
    expect(await classifyBusinessMessage(OWNER, CHAT, 4243)).toBe('echo')
  })

  it('a failed remote call is unknown, never not-agent', async () => {
    vi.stubEnv('RENDER_API_KEY', 'test-key')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down')
      })
    )
    expect(await classifyBusinessMessage(OWNER, CHAT, 4244)).toBe('unknown')
  })
})

describe('business-self-echo: one table, both writers', () => {
  // The bot writes its business sends, the render writes its proposal sends;
  // both must land in ONE table described by ONE string, so the echo check
  // sees every writer's rows no matter which process wrote them.
  it("the render's CREATE is the bot's, byte for byte", () => {
    expect(RENDER_TABLE_SQL).toBe(BOT_TABLE_SQL)
    expect(RENDER_TABLE_SQL).toContain(SPEC.AGENT_SENDS_TABLE)
  })

  it('the render records a proposal send row-first', async () => {
    const calls: { sql: string; params?: unknown[] }[] = []
    const pool = {
      query: async (sql: string, params?: unknown[]) => {
        calls.push({ sql, params })
        return { rows: [] }
      },
    }
    expect(await recordBusinessAgentSendRow(pool, OWNER, CHAT, 7001)).toBe(true)
    expect(calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS')
    expect(calls[1].sql).toContain('INSERT INTO')
    expect(calls[1].params).toEqual([OWNER, CHAT, 7001])
  })

  it('a non-id is not recorded, and a refusing base does not throw', async () => {
    const calls: { sql: string }[] = []
    const pool = {
      query: async (sql: string) => {
        calls.push({ sql })
        throw new Error('base down')
      },
    }
    expect(await recordBusinessAgentSendRow(pool, OWNER, CHAT, undefined)).toBe(
      false
    )
    expect(await recordBusinessAgentSendRow(pool, OWNER, CHAT, -1)).toBe(false)
    expect(await recordBusinessAgentSendRow(pool, OWNER, CHAT, 7002)).toBe(
      false
    )
    // the CREATE ran once; the insert's failure is the base's, swallowed
    expect(calls).toHaveLength(1)
  })
})
