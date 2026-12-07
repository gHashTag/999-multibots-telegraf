// Binding test for the crm sweep gate spec (corpus id automation/crm-sweep-gate).
// Order: owner 2026-12-08, GO "the bot-side fail-closed laws of the CRM
// proactive sweep". Every `it` title below is copied verbatim from a `test`
// in crm-sweep-gate.t27; the vectors mirror the spec asserts one for one.
// The "host binding" describe checks the sweep's files against the same
// contract: the opt-out door, the fail-closed autopilot take, the cold
// redraw, the bounded batches, the one-bad-lead advance and the quiet
// windows for refused/later touches.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './crm-sweep-gate.gen'
import * as LOGIC from './crm-sweep-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec crm-sweep-gate.t27', () => {
  it('a client who switched the assistant off gets no outreach card', () => {
    expect(LOGIC.outreachCardAllowed(false)).toBe(true)
    expect(LOGIC.outreachCardAllowed(true)).toBe(false)
    expect(SPEC.OPT_OUT_TABLE).toBe('assistant_opt_outs')
  })

  it('autopilot never overrides a refusal', () => {
    expect(LOGIC.autoOverridesRefusal()).toBe(false)
  })

  it('an autopilot send is taken only with every door open', () => {
    expect(
      LOGIC.autopilotTake(true, true, true, true, true, true),
    ).toBe(true)
    expect(LOGIC.autopilotTake(false, true, true, true, true, true)).toBe(
      false,
    )
    expect(LOGIC.autopilotTake(true, false, true, true, true, true)).toBe(
      false,
    )
    expect(LOGIC.autopilotTake(true, true, false, true, true, true)).toBe(
      false,
    )
    expect(LOGIC.autopilotTake(true, true, true, false, true, true)).toBe(
      false,
    )
    expect(LOGIC.autopilotTake(true, true, true, true, false, true)).toBe(
      false,
    )
    expect(LOGIC.autopilotTake(true, true, true, true, true, false)).toBe(
      false,
    )
    expect(SPEC.AUTOPILOT_DAILY_CAP).toBe(20)
    expect(SPEC.AUTOPILOT_HOURS).toBe(8)
  })

  it('the budget is spent when the send is taken, and never shrinks', () => {
    expect(LOGIC.spentAfterTake(5, true)).toBe(6)
    expect(LOGIC.spentAfterTake(5, false)).toBe(5)
    expect(LOGIC.spentNeverShrinks(5, 6)).toBe(true)
    expect(LOGIC.spentNeverShrinks(6, 5)).toBe(false)
  })

  it('a person whose card was not pressed comes back after a day', () => {
    expect(LOGIC.redrawAllowed(0)).toBe(false)
    expect(LOGIC.redrawAllowed(86399999)).toBe(false)
    expect(LOGIC.redrawAllowed(86400000)).toBe(true)
    expect(SPEC.COLD_MS).toBe(86400000)
  })

  it("the owner's hold grows with silence but never past a day", () => {
    expect(LOGIC.holdStartsAtBase(0)).toBe(true)
    expect(LOGIC.holdStartsAtBase(2)).toBe(true)
    expect(LOGIC.holdStartsAtBase(3)).toBe(false)
    expect(LOGIC.holdCapped(SPEC.HOLD_MS)).toBe(true)
    expect(LOGIC.holdCapped(SPEC.BACKOFF_CAP_MS)).toBe(true)
    expect(LOGIC.holdCapped(SPEC.BACKOFF_CAP_MS + 1)).toBe(false)
    expect(SPEC.HOLD_MS).toBe(7200000)
    expect(SPEC.UNPRESSED_BEFORE_BACKOFF).toBe(3)
  })

  it('the sweep hands the model five rows, no more', () => {
    expect(LOGIC.briefRows(0)).toBe(true)
    expect(LOGIC.briefRows(5)).toBe(true)
    expect(LOGIC.briefRows(6)).toBe(false)
    expect(SPEC.LOOK_LIMIT).toBe(5)
  })

  it("one press queues at most the preset's cap", () => {
    expect(LOGIC.presetBatch(SPEC.PRESET_CAP_WAITING, 100)).toBe(20)
    expect(LOGIC.presetBatch(SPEC.PRESET_CAP_HOT, 100)).toBe(10)
    expect(LOGIC.presetBatch(SPEC.PRESET_CAP_WINBACK, 100)).toBe(3)
    expect(LOGIC.presetBatch(SPEC.PRESET_CAP_TALK, 4)).toBe(4)
    expect(SPEC.PRESET_CAP_DUE).toBe(5)
    expect(SPEC.PRESET_CAP_OURS).toBe(5)
  })

  it('one bad lead is marked and the sweep moves on; three in a row stop it', () => {
    expect(LOGIC.sweepAdvances(0)).toBe(true)
    expect(LOGIC.sweepAdvances(1)).toBe(true)
    expect(LOGIC.sweepAdvances(2)).toBe(true)
    expect(LOGIC.sweepAdvances(3)).toBe(false)
    expect(SPEC.FAILED_IN_A_ROW_MAX).toBe(3)
  })

  it('a refusal stays quiet for thirty days', () => {
    expect(LOGIC.touchVerdict(true, 0)).toBe(SPEC.TOUCH_QUIET)
    expect(LOGIC.touchVerdict(true, 29)).toBe(SPEC.TOUCH_QUIET)
    expect(LOGIC.touchVerdict(true, 30)).toBe(SPEC.TOUCH_DUE)
    expect(SPEC.REFUSED_QUIET_DAYS).toBe(30)
  })

  it('a later touch comes due after fourteen days', () => {
    expect(LOGIC.touchVerdict(false, 13)).toBe(SPEC.TOUCH_QUIET)
    expect(LOGIC.touchVerdict(false, 14)).toBe(SPEC.TOUCH_DUE)
    expect(SPEC.LATER_RETOUCH_DAYS).toBe(14)
  })

  it('the generic sweep prepares, it never sends itself', () => {
    expect(LOGIC.genericSweepSends()).toBe(false)
  })

  it('the cron retries nothing', () => {
    expect(SPEC.SWEEP_CRON_RETRIES).toBe(0)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: the sweep files carry the gate', () => {
  // t27-plumbing: the contract lives in crm-sweep-gate.logic.ts; these greps
  // prove the opt-out door, the fail-closed take and the bounds did not
  // drift. The render side of record (who may write the mute, what the row
  // looks like) is crm-owner-mute and is not re-checked here.
  const proactive = host('src/services/crmProactive.ts')
  const optOut = host('src/services/assistantOptOut.ts')
  const autopilot = host('src/services/crmAutopilot.ts')
  const sweepScope = host('src/services/crmSweepScope.ts')
  const cron = host('src/inngest_app/functions/crm/crmProactiveSweep.ts')

  it('the opt-out row is read at the card door, before anything is drawn', () => {
    expect(proactive).toContain('assistantAllowed(ownerId, stopFor, {')
    expect(proactive).toContain("whenUnknown: 'allow',")
  })

  it('the client stop and the owner mute are one table the bot reads', () => {
    expect(optOut).toContain('OPT_OUT_LIST')
    expect(optOut).toContain('assistant-opt-out')
  })

  it('the auto door is fail-closed: an unknown answer is no', () => {
    expect(autopilot).toContain('safe reading of silence')
    expect(autopilot).toContain("String(leadId ?? '')")
  })

  it('the autopilot is capped, expiring and never overrides a refusal', () => {
    expect(autopilot).toContain('AUTOPILOT_DAILY_CAP = 20')
    expect(autopilot).toContain('AUTOPILOT_HOURS = 8')
    expect(autopilot).toContain('never overrides a REFUSAL')
    expect(autopilot).toContain("is not in the sweep's list at all")
  })

  it('the budget is taken before the send and not given back on failure', () => {
    expect(proactive).toContain('not given back on failure')
  })

  it('the cold redraw is a day and the backoff cap is a day', () => {
    expect(proactive).toContain('const COLD_MS = 24 * 60 * 60_000')
    expect(proactive).toContain('export const BACKOFF_CAP_MS = 24 * 60 * 60_000')
    expect(proactive).toContain('export const HOLD_MS_DEFAULT = 120 * 60_000')
    expect(proactive).toContain('export const UNPRESSED_BEFORE_BACKOFF = 3')
  })

  it('the batch is bounded: five rows to the model, preset caps on a press', () => {
    expect(proactive).toContain('export const LOOK_LIMIT = 5')
    expect(sweepScope).toContain('waiting: 20,')
    expect(sweepScope).toContain('hot: 10,')
    expect(sweepScope).toContain('winback: 3,')
  })

  it('one bad lead moves the cursor on; three in a row stop the walk', () => {
    expect(proactive).toContain('const FAILED_IN_A_ROW_MAX = 3')
    expect(proactive).toContain('s.cursor += 1')
  })

  it('records-only touches stay quiet: refused thirty days, later fourteen', () => {
    expect(sweepScope).toContain('отказ за 30 дней')
    expect(sweepScope).toContain('touchAge >= 14')
  })

  it('the generic sweep prepares only: it never sends itself', () => {
    expect(sweepScope).toContain('НИЧЕГО НЕ ОТПРАВЛЯЙ САМ')
  })

  it('the cron retries nothing', () => {
    expect(cron).toContain('retries: 0,')
  })
})
