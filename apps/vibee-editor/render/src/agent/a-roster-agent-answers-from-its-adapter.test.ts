import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { systemPrompt } from './chat'
import {
  ROSTER_ADAPTERS,
  ROSTER_IDS_REQUIRING_ADAPTERS,
  rosterAdapterGate,
} from './roster-adapters'
import { AGENT_MARKET_ROSTER } from '../../../packages/vibee-atoms/src/agent-marketplace'
import { threadFor } from './routes'

/**
 * THE PAGE ROSTER ANSWERS FROM ITS ADAPTER (owner, 2026-12-14).
 *
 * Hermes, DeepSeek Harness and TRI CLAW each carry their own specialization,
 * and a roster id without an adapter is an explicit 501 before any stream
 * opens -- never the general assistant's voice.
 */
const OWNER = '1'
const OTHER = '2'
const TRIO = ['hermes', 'deepseek-harness', 'tri-claw'] as const
const getPool = () => ({ query: async () => ({ rows: [] }) })

describe('roster adapters', () => {
  it('registers every roster agent of the page', () => {
    expect(ROSTER_IDS_REQUIRING_ADAPTERS).toEqual(
      AGENT_MARKET_ROSTER.map(agent => agent.id)
    )
    for (const id of ROSTER_IDS_REQUIRING_ADAPTERS)
      expect(ROSTER_ADAPTERS[id], id).toBeTruthy()
  })

  it('gives each trio agent its own prompt, not the general voice', () => {
    const prompts = TRIO.map(id => systemPrompt('miniapp', false, id))
    for (const p of prompts) expect(p.length).toBeGreaterThan(0)
    expect(new Set(prompts).size).toBe(TRIO.length)
    expect(prompts[0]).toContain('HERMES-OK')
    expect(prompts[1]).toContain('code_run')
    expect(prompts[2]).toContain('app_tabs')
  })

  it('lets every trio agent through with its adapter registered', () => {
    for (const id of TRIO) expect(rosterAdapterGate(id)).toEqual({ ok: true })
  })

  it('refuses a roster agent without an adapter, before any stream', () => {
    for (const id of TRIO) {
      const gate = rosterAdapterGate(id, {})
      expect(gate).toMatchObject({
        ok: false,
        status: 501,
        code: 'agent_adapter_missing',
      })
    }
  })

  it('leaves non-roster specialists alone', () => {
    expect(rosterAdapterGate('blogger', {})).toEqual({ ok: true })
  })

  describe('keeper gate keeps the trio preview-only', () => {
    const oldOwner = process.env.OWNER_TELEGRAM_ID
    const oldKeepers = process.env.HIVE_KEEPERS

    beforeEach(() => {
      delete process.env.HIVE_KEEPERS
      process.env.OWNER_TELEGRAM_ID = OWNER
    })
    afterEach(() => {
      if (oldOwner === undefined) delete process.env.OWNER_TELEGRAM_ID
      else process.env.OWNER_TELEGRAM_ID = oldOwner
      if (oldKeepers === undefined) delete process.env.HIVE_KEEPERS
      else process.env.HIVE_KEEPERS = oldKeepers
    })

    it('lets a keeper open TRI CLAW like the other roster agents', async () => {
      const gate: any = await threadFor(undefined, OWNER, getPool, 'tri-claw')
      expect(gate).toMatchObject({ ok: true, agent: 'tri-claw' })
    })

    it('still refuses a normal user for TRI CLAW', async () => {
      const gate: any = await threadFor(undefined, OTHER, getPool, 'tri-claw')
      expect(gate).toMatchObject({
        ok: false,
        status: 400,
        code: 'agent_unavailable',
      })
    })
  })
})
