import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { threadFor } from './routes'
import { marketplaceAgentThread } from './conversation'

/**
 * Keeper preview of the page roster. `hermes` and `deepseek-harness` are
 * page-only entries (status soon, not MARKETPLACE_AGENTS); a keeper may open
 * them for the demo, a normal user must still get agent_unavailable.
 */
const OWNER = '1'
const OTHER = '2'
const ROSTER = ['hermes', 'deepseek-harness']
const getPool = () => ({ query: async () => ({ rows: [] }) })

describe('keeper preview of page roster', () => {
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

  it('lets a keeper open Hermes and DeepSeek Harness', async () => {
    for (const agent of ROSTER) {
      const gate: any = await threadFor(undefined, OWNER, getPool, agent)
      expect(gate).toMatchObject({
        ok: true,
        agent,
        thread: marketplaceAgentThread(agent),
      })
    }
  })

  it('still refuses a normal user for the roster', async () => {
    for (const agent of ROSTER) {
      const gate: any = await threadFor(undefined, OTHER, getPool, agent)
      expect(gate).toMatchObject({
        ok: false,
        status: 400,
        code: 'agent_unavailable',
      })
    }
  })

  it('still lets a keeper open a catalogued agent', async () => {
    const gate: any = await threadFor(undefined, OWNER, getPool, 'blogger')
    expect(gate.ok).toBe(true)
    expect(gate.agent).toBe('blogger')
  })
})
