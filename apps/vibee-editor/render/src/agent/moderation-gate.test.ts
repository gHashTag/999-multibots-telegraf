/**
 * THE MODERATION GATE ON THE RENDER, PINNED.
 *
 * Owner, 2026-12-08: "all outgoing messages to contacts go through moderation
 * only." The render's one unguarded writer was the duet: its seller lines left
 * the owner's GramJS session straight to a real person, past every proposal
 * card. The gate now stands in front of that send, and this file pins three
 * things: the vendored spec output is byte-identical to the bot's (two hosts,
 * one compiled law), the compiled vectors still answer as the spec says, and
 * the host wiring is fail-closed in every direction an answer can fail.
 *
 * Spec: src/spec/crm-autosend-moderation-gate.t27 (the bot's copy, vendored
 * byte-for-byte). Fictional ids (9000000xx).
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  MODERATION_GATE_CLOSED,
  autosendSwitchState,
  moderatedContactSendAllowed,
  requireModeratedContactSend,
} from './moderation-gate'
import { envOpen, gateOpen } from '../spec/crm-autosend-moderation-gate.logic'

const OWNER = '900000097'
const LEAD = '900000098'

afterEach(() => {
  vi.unstubAllEnvs()
  delete process.env.CRM_AUTOSEND_ENABLED
})

/**
 * A database double: the module's own SQL in the head, so a change to a
 * statement has to be a change to the behaviour described here. `state` is
 * what AUTOPILOT_READ finds; `leads` what AUTOPILOT_LEAD_LIST finds; a
 * `failOn` substring makes that statement throw (a database that will not
 * answer).
 */
function dbDouble(
  state: { until: Date; day: string; sent_today: number; scope: string },
  leads: string[] = [],
  failOn = ''
) {
  const calls: string[] = []
  return {
    calls,
    async query(sql: string) {
      calls.push(sql)
      if (failOn && sql.includes(failOn)) throw new Error('db down')
      if (sql.includes('SELECT until, day, sent_today, scope'))
        return { rows: [state] }
      if (sql.includes('SELECT lead_id FROM crm_autopilot_leads'))
        return { rows: leads.map(l => ({ lead_id: l })) }
      return { rows: [] }
    },
  }
}

/** An autopilot row that is ON for the next hour, all-scope. */
const onRow = (over: Partial<{ left: number; scope: string }> = {}) => ({
  until: new Date(Date.now() + 60 * 60 * 1000),
  day: new Date().toISOString().slice(0, 10),
  sent_today: 0,
  scope: over.scope ?? 'all',
})

describe("the vendored spec output is the bot's, byte for byte", () => {
  it('logic.ts', () => {
    const here = fileURLToPath(new URL('.', import.meta.url))
    const vendored = readFileSync(
      `${here}../spec/crm-autosend-moderation-gate.logic.ts`
    )
    const bot = readFileSync(
      `${here}../../../../../src/spec/crm-autosend-moderation-gate.logic.ts`
    )
    expect(vendored.equals(bot)).toBe(true)
  })

  it('the spec of record (.t27)', () => {
    const here = fileURLToPath(new URL('.', import.meta.url))
    const vendored = readFileSync(
      `${here}../spec/crm-autosend-moderation-gate.t27`
    )
    const bot = readFileSync(
      `${here}../../../../../src/spec/crm-autosend-moderation-gate.t27`
    )
    expect(vendored.equals(bot)).toBe(true)
  })
})

describe("the compiled vectors (the spec's own tests, re-asked here)", () => {
  it('the gate is closed by default', () => {
    expect(gateOpen(false, false, true, true)).toBe(false)
  })
  it('the switch must be the exact open word', () => {
    expect(envOpen(true, true)).toBe(true)
    expect(envOpen(false, true)).toBe(false)
    expect(envOpen(true, false)).toBe(false)
    expect(envOpen(false, false)).toBe(false)
  })
  it('every switch must be on and the database must have answered', () => {
    expect(gateOpen(true, true, true, true)).toBe(true)
    expect(gateOpen(true, true, true, false)).toBe(false)
    expect(gateOpen(true, true, false, true)).toBe(false)
    expect(gateOpen(true, false, true, true)).toBe(false)
    expect(gateOpen(false, true, true, true)).toBe(false)
  })
})

describe('the env switch, as the host reads it', () => {
  it.each([
    [undefined, false],
    ['true', true],
    ['TRUE', false],
    ['1', false],
    ['yes', false],
    ['', false],
    [' true', false],
  ])('CRM_AUTOSEND_ENABLED=%p -> set/exact %p', (raw, open) => {
    if (raw !== undefined) process.env.CRM_AUTOSEND_ENABLED = raw
    else delete process.env.CRM_AUTOSEND_ENABLED
    const { set, exact } = autosendSwitchState()
    expect(envOpen(set, exact)).toBe(open)
  })
})

describe('the gate is closed in every unknown direction', () => {
  it('closed without the env word, whatever the switch row says', async () => {
    delete process.env.CRM_AUTOSEND_ENABLED
    expect(
      await moderatedContactSendAllowed(dbDouble(onRow()) as any, OWNER, LEAD)
    ).toBe(false)
  })

  it('closed with the env word but the autopilot off (no row)', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    const pool = dbDouble({
      until: new Date(Date.now() - 1000),
      day: new Date().toISOString().slice(0, 10),
      sent_today: 0,
      scope: 'all',
    })
    expect(await moderatedContactSendAllowed(pool as any, OWNER, LEAD)).toBe(
      false
    )
  })

  it('closed when the database will not answer', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    const pool = dbDouble(onRow(), [], 'SELECT until')
    expect(await moderatedContactSendAllowed(pool as any, OWNER, LEAD)).toBe(
      false
    )
  })

  it('closed when the day is spent', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    const pool = dbDouble(onRow(), [])
    pool.query = (async (sql: string) =>
      sql.includes('SELECT until, day, sent_today, scope')
        ? {
            rows: [
              {
                until: new Date(Date.now() + 60 * 60 * 1000),
                day: new Date().toISOString().slice(0, 10),
                sent_today: 20,
                scope: 'all',
              },
            ],
          }
        : { rows: [] }) as any
    expect(await moderatedContactSendAllowed(pool as any, OWNER, LEAD)).toBe(
      false
    )
  })

  it('closed with no pool at all', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    expect(await moderatedContactSendAllowed(null, OWNER, LEAD)).toBe(false)
    expect(await moderatedContactSendAllowed(undefined, OWNER, LEAD)).toBe(
      false
    )
  })
})

describe('an open gate, and the chosen list', () => {
  it('open: env word + window on + room left', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    expect(
      await moderatedContactSendAllowed(dbDouble(onRow()) as any, OWNER, LEAD)
    ).toBe(true)
  })

  it('closed on chosen scope when the person is not picked', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    const pool = dbDouble(onRow({ scope: 'chosen' }), ['900000099'])
    expect(await moderatedContactSendAllowed(pool as any, OWNER, LEAD)).toBe(
      false
    )
  })

  it('open on chosen scope when the person is picked', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    const pool = dbDouble(onRow({ scope: 'chosen' }), [LEAD])
    expect(await moderatedContactSendAllowed(pool as any, OWNER, LEAD)).toBe(
      true
    )
  })

  it('closed when the chosen list itself cannot be read', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    const pool = dbDouble(onRow({ scope: 'chosen' }), [], 'SELECT lead_id')
    expect(await moderatedContactSendAllowed(pool as any, OWNER, LEAD)).toBe(
      false
    )
  })
})

describe('the guard the duet calls', () => {
  it('passes silently through an open gate', async () => {
    process.env.CRM_AUTOSEND_ENABLED = 'true'
    await expect(
      requireModeratedContactSend(
        { pool: dbDouble(onRow()) as any, telegramId: OWNER },
        LEAD
      )
    ).resolves.toBeUndefined()
  })

  it('throws the NAMED refusal through a closed one', async () => {
    delete process.env.CRM_AUTOSEND_ENABLED
    let why = ''
    try {
      await requireModeratedContactSend(
        { pool: dbDouble(onRow()) as any, telegramId: OWNER },
        LEAD
      )
    } catch (e) {
      why = e instanceof Error ? e.message : String(e)
    }
    expect(why.startsWith(MODERATION_GATE_CLOSED)).toBe(true)
    expect(why).toContain(LEAD)
  })

  it('the duet asks the gate before its first byte to the buyer', async () => {
    // The wiring pin: in crm-duet-tool.ts the guard stands between the
    // dry-run branch and the first send to the person -- a reorder that
    // sends first and asks later fails here.
    const here = fileURLToPath(new URL('.', import.meta.url))
    const src = readFileSync(`${here}crm-duet-tool.ts`, 'utf8')
    const branch = src.indexOf('if (!run.dry_run) {')
    const guard = src.indexOf(
      'requireModeratedContactSend(ownerCtx, run.buyer)'
    )
    const firstSend = src.indexOf('deps.sendText(ownerCtx, run.buyer')
    expect(branch).toBeGreaterThan(-1)
    expect(guard).toBeGreaterThan(branch)
    expect(guard).toBeLessThan(firstSend)
    expect(src).toContain("from './moderation-gate'")
  })
})
