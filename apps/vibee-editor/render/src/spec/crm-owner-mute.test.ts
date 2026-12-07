/**
 * Spec crm-owner-mute.t27, every test block run against the compiled logic
 * the tools call, plus the host contract for the owner's word of 2026-12-06
 * ("отключи автоотчетчик у Andrey", then "сам сделай"): the model can now DO
 * the mute itself, and only on the OWNER'S turn -- a business-DM turn is the
 * CLIENT speaking, and requireSeller alone proves a seller session exists,
 * never that the caller is the owner.
 */
import { describe, expect, it, vi } from 'vitest'
import * as SPEC from './crm-owner-mute.gen'
import {
  autopilotPicks,
  muteRow,
  ownerTurnOnly,
  unmuteRow,
} from './crm-owner-mute.logic'
import { OWNER_MUTE_TOOLS } from '../agent/owner-mute-tools'
import { OPT_OUT_TABLE } from '../agent/assistant-opt-out'

const OWNER = '144022504' // PLATFORM_OWNER_FALLBACK: isSeller treats it as a seller
const ANDREY = '8190001592'

type Call = { sql: string; params?: unknown[] }
function fakePool(rowCounts: number[] = []) {
  const calls: Call[] = []
  return {
    calls,
    query: vi.fn(async (sql: string, params?: unknown[]) => {
      calls.push({ sql, params })
      const rowCount = rowCounts.length ? (rowCounts.shift() as number) : 1
      return { rows: [], rowCount }
    }),
  }
}
function ctxWith(pool: unknown, surface?: string) {
  return { telegramId: OWNER, surface, pool } as never
}
// Per-tool refusals are the OPEN set (crm-tool-codes.test.ts): a plain Error
// whose message names itself, worded as tool_failed on the CRM screen.
async function refusalOf(p: Promise<unknown>): Promise<string> {
  try {
    await p
  } catch (e) {
    return (e as Error).message
  }
  return 'no refusal thrown'
}

const mute = OWNER_MUTE_TOOLS.find(t => t.name === 'crm_mute_client')!
const unmute = OWNER_MUTE_TOOLS.find(t => t.name === 'crm_unmute_client')!

describe('crm-owner-mute: the spec vectors, compiled', () => {
  it("only the owner's own turn mutes", () => {
    expect(ownerTurnOnly(true, false)).toBe(true)
    expect(ownerTurnOnly(true, true)).toBe(false)
    expect(ownerTurnOnly(false, false)).toBe(false)
    expect(ownerTurnOnly(false, true)).toBe(false)
  })

  it('the mute row is owner-sourced and told at once', () => {
    expect(SPEC.MUTE_SOURCE).toBe('owner')
    expect(SPEC.OWNER_TOLD_IMMEDIATELY).toBe(true)
    expect(SPEC.MUTE_TABLE).toBe('assistant_opt_outs')
    expect(muteRow(true, true, true)).toBe(true)
    expect(muteRow(true, false, true)).toBe(false)
    expect(muteRow(true, true, false)).toBe(false)
    expect(muteRow(false, true, true)).toBe(false)
  })

  it('a muted client is not picked by the autopilot', () => {
    expect(autopilotPicks(true, true)).toBe(false)
    expect(autopilotPicks(true, false)).toBe(true)
    expect(autopilotPicks(false, false)).toBe(false)
    expect(SPEC.AUTOPILOT_EXCLUDES_MUTED).toBe(true)
    expect(SPEC.AUTOPILOT_LEADS_TABLE).toBe('crm_autopilot_leads')
  })

  it('unmute clears the row and names the window', () => {
    expect(unmuteRow(true)).toBe(true)
    expect(unmuteRow(false)).toBe(false)
    expect(SPEC.UNMUTE_WINDOW_NOTE_MIN).toBe(30)
    expect(SPEC.CLIENT_ID_PATTERN).toBe('^\\d{5,15}$')
  })
})

describe('crm-owner-mute: the tools the model can now call', () => {
  it('both tools are registered under their spec names', () => {
    expect(mute.name).toBe('crm_mute_client')
    expect(unmute.name).toBe('crm_unmute_client')
    expect(SPEC.ID).toBe('crm-owner-mute')
    expect(SPEC.REPO).toBe('999-multibots-telegraf')
  })

  it('the owner asks, the row lands with source=owner', async () => {
    const pool = fakePool()
    const out = (await mute.handler({ client: ANDREY }, ctxWith(pool))) as {
      muted: boolean
      client: string
      source: string
    }
    expect(out.muted).toBe(true)
    expect(out.client).toBe(ANDREY)
    expect(out.source).toBe('owner')
    // First the table, then the upsert -- and the upsert carries the owner
    // key and the client id, with owner_told_at set by the row itself.
    expect(pool.calls[0].sql).toBe(OPT_OUT_TABLE)
    expect(pool.calls[1].sql).toContain('INSERT INTO assistant_opt_outs')
    expect(pool.calls[1].sql).toContain("'owner'")
    expect(pool.calls[1].params).toEqual([OWNER, ANDREY])
  })

  it('a business-DM turn is the client speaking: refused before any query', async () => {
    const pool = fakePool()
    const why = await refusalOf(
      mute.handler({ client: ANDREY }, ctxWith(pool, 'business'))
    )
    expect(why).toContain('not_owner_turn')
    expect(why).toContain('только владелец')
    expect(pool.calls).toHaveLength(0)
  })

  it('a username or a name is not a client id', async () => {
    const pool = fakePool()
    expect(
      await refusalOf(mute.handler({ client: '@reactotron' }, ctxWith(pool)))
    ).toContain('bad_client')
    expect(
      await refusalOf(mute.handler({ client: 'Andrey' }, ctxWith(pool)))
    ).toContain('только цифры')
    expect(pool.calls).toHaveLength(0)
  })

  it('a row the base did not confirm is not a mute: the owner is told so', async () => {
    const pool = fakePool([1, 0]) // table created, upsert touched no row
    const why = await refusalOf(mute.handler({ client: ANDREY }, ctxWith(pool)))
    expect(why).toContain('db_no_row')
  })

  it('unmute clears a real mute and reports exactly that', async () => {
    const pool = fakePool([1])
    const out = (await unmute.handler({ client: ANDREY }, ctxWith(pool))) as {
      muted: boolean
      client: string
    }
    expect(out.muted).toBe(false)
    expect(out.client).toBe(ANDREY)
    expect(pool.calls[0].sql).toContain('UPDATE assistant_opt_outs')
    expect(pool.calls[0].params).toEqual([OWNER, ANDREY])
  })

  it('unmuting a client nobody muted says so, it does not pretend', async () => {
    const pool = fakePool([0])
    const out = (await unmute.handler({ client: ANDREY }, ctxWith(pool))) as {
      muted: boolean
    }
    expect(unmuteRow(false)).toBe(false)
    expect(out.muted).toBe(true)
  })
})
