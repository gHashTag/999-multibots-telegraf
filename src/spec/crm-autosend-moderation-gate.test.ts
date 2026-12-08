// Spec crm-autosend-moderation-gate.t27 binding test (owner order, 2026-12-08).
// Runs every vector of the vendored spec against its compiled logic (wasm).
// The gate enforces: auto-send to contacts is off unless the owner's env switch
// says "true"; an unknown database answer closes the gate; a closed gate means
// the normal proposal card with its two presses is the moderation queue.
import { describe, expect, it } from 'vitest'
import * as SPEC from './crm-autosend-moderation-gate.gen'
import * as LOGIC from './crm-autosend-moderation-gate.logic'

describe('spec crm-autosend-moderation-gate.t27', () => {
  it('the gate is closed by default', () => {
    expect(SPEC.CRM_AUTOSEND_ENABLED).toBe(false)
    expect(LOGIC.gateOpen(false, false, true, true)).toBe(false)
  })

  it('the switch must be the exact open word', () => {
    expect(LOGIC.envOpen(true, true)).toBe(true)
    expect(LOGIC.envOpen(false, true)).toBe(false)
    expect(LOGIC.envOpen(true, false)).toBe(false)
    expect(LOGIC.envOpen(false, false)).toBe(false)
  })

  it('every switch must be on and the database must have answered', () => {
    expect(LOGIC.gateOpen(true, true, true, true)).toBe(true)
    expect(LOGIC.gateOpen(true, true, true, false)).toBe(false)
    expect(LOGIC.gateOpen(true, true, false, true)).toBe(false)
    expect(LOGIC.gateOpen(true, false, true, true)).toBe(false)
    expect(LOGIC.gateOpen(false, true, true, true)).toBe(false)
  })

  it('a closed gate makes the card required', () => {
    expect(LOGIC.cardRequired(false)).toBe(true)
    expect(LOGIC.cardRequired(true)).toBe(false)
  })

  it('the autopilot window and cap are the ones the gate inherits', () => {
    expect(LOGIC.windowValid(8, 20)).toBe(true)
    expect(LOGIC.windowValid(9, 20)).toBe(false)
    expect(LOGIC.windowValid(8, 21)).toBe(false)
    expect(SPEC.AUTOPILOT_WINDOW_HOURS).toBe(8)
    expect(SPEC.AUTOPILOT_DAILY_CAP).toBe(20)
  })

  it("the queue speaks the proposals' markers", () => {
    expect(LOGIC.twoPresses(true, true)).toBe(true)
    expect(LOGIC.twoPresses(true, false)).toBe(false)
    expect(SPEC.PROPOSAL_OK).toBe('tgp:ok:')
    expect(SPEC.PROPOSAL_NO).toBe('tgp:no:')
  })
})
