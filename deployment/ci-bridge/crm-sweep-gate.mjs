/**
 * CRM SWEEP GATE VERDICT — judged by the compiled spec, not by the sweep.
 *
 * Spec: automation/crm-sweep-gate (gHashTag/t27), vendored in spec/ with its
 * compiled logic. The bot-side fail-closed laws of the CRM proactive sweep
 * (src/services/crmProactive.ts and its twins assistantOptOut.ts and
 * crmAutopilot.ts): the opt-out door before anything is drawn, autopilot
 * never overriding a refusal, the fail-closed auto take (cap 20/day, window
 * 8 h, budget never refunded), the 24 h cold redraw, the hold backoff
 * capped at a day, bounded batches (look limit 5, preset caps), the
 * one-bad-lead advance with a three-in-a-row stop, the refused/later quiet
 * windows, and a cron that retries nothing. The render side of record is
 * crm-owner-mute (who may write the mute and what the row looks like);
 * nothing of that is restated here. Exported so a handler or an admin
 * surface can call the compiled logic without importing the WASM door
 * directly.
 *
 *   import { outreachCardAllowed, autopilotTake } from './crm-sweep-gate.mjs'
 *
 * The spec is the source: crm-sweep-gate.t27 → t27c gen → zig → wasm32 →
 * spec/crm-sweep-gate.logic.ts → this file. No rule is written here.
 */
import * as LOGIC from './spec/crm-sweep-gate.logic.ts'
import * as SPEC from './spec/crm-sweep-gate.gen.ts'

export const OPT_OUT_TABLE = SPEC.OPT_OUT_TABLE
export const AUTOPILOT_DAILY_CAP = SPEC.AUTOPILOT_DAILY_CAP
export const AUTOPILOT_HOURS = SPEC.AUTOPILOT_HOURS
export const COLD_MS = SPEC.COLD_MS
export const HOLD_MS = SPEC.HOLD_MS
export const UNPRESSED_BEFORE_BACKOFF = SPEC.UNPRESSED_BEFORE_BACKOFF
export const BACKOFF_CAP_MS = SPEC.BACKOFF_CAP_MS
export const LOOK_LIMIT = SPEC.LOOK_LIMIT
export const PRESET_CAP_WAITING = SPEC.PRESET_CAP_WAITING
export const PRESET_CAP_HOT = SPEC.PRESET_CAP_HOT
export const PRESET_CAP_TALK = SPEC.PRESET_CAP_TALK
export const PRESET_CAP_DUE = SPEC.PRESET_CAP_DUE
export const PRESET_CAP_OURS = SPEC.PRESET_CAP_OURS
export const PRESET_CAP_WINBACK = SPEC.PRESET_CAP_WINBACK
export const FAILED_IN_A_ROW_MAX = SPEC.FAILED_IN_A_ROW_MAX
export const REFUSED_QUIET_DAYS = SPEC.REFUSED_QUIET_DAYS
export const LATER_RETOUCH_DAYS = SPEC.LATER_RETOUCH_DAYS
export const TOUCH_QUIET = SPEC.TOUCH_QUIET
export const TOUCH_DUE = SPEC.TOUCH_DUE
export const SWEEP_CRON_RETRIES = SPEC.SWEEP_CRON_RETRIES

export const outreachCardAllowed = LOGIC.outreachCardAllowed
export const autoOverridesRefusal = LOGIC.autoOverridesRefusal
export const autopilotTake = LOGIC.autopilotTake
export const spentAfterTake = LOGIC.spentAfterTake
export const spentNeverShrinks = LOGIC.spentNeverShrinks
export const redrawAllowed = LOGIC.redrawAllowed
export const holdStartsAtBase = LOGIC.holdStartsAtBase
export const holdCapped = LOGIC.holdCapped
export const briefRows = LOGIC.briefRows
export const presetBatch = LOGIC.presetBatch
export const sweepAdvances = LOGIC.sweepAdvances
export const touchVerdict = LOGIC.touchVerdict
export const genericSweepSends = LOGIC.genericSweepSends
