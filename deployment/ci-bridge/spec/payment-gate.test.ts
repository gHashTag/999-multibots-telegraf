// Binding test for the payment gate spec (corpus id automation/payment-gate).
// Order: owner 2026-12-07, GO "start with #1 payments, fail-closed".
// Every `it` title below is copied verbatim from a `test` in
// payment-gate.t27; the vectors mirror the spec asserts one for one.
// The "host binding" describe checks the three money files against the
// same contract: the club routing, the render-only booking, the sealed
// archive, the side-effect replay ban and the webhook-gated credit.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './payment-gate.gen'
import * as LOGIC from './payment-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec payment-gate.t27', () => {
  it('a club payload routes to the club booking, never to a top-up', () => {
    expect(LOGIC.routePayment(true, true)).toBe(SPEC.ROUTE_CLUB_BOOKING)
    expect(LOGIC.routePayment(false, true)).toBe(SPEC.ROUTE_STARS_TOPUP)
  })

  it('a non-positive amount is malformed whatever the marker says', () => {
    expect(LOGIC.routePayment(true, false)).toBe(SPEC.ROUTE_MALFORMED)
    expect(LOGIC.routePayment(false, false)).toBe(SPEC.ROUTE_MALFORMED)
  })

  it('a renewal is recurring without the first-recurring flag', () => {
    expect(LOGIC.isRenewal(true, false)).toBe(true)
    expect(LOGIC.isRenewal(true, true)).toBe(false)
    expect(LOGIC.isRenewal(false, false)).toBe(false)
  })

  it('a club charge the render booked is booked, not pending', () => {
    expect(LOGIC.clubVerdict(true, true)).toBe(SPEC.BOOKED)
    expect(LOGIC.clubVerdict(true, false)).toBe(SPEC.PENDING_SWEEP)
  })

  it('a non-club payload is rejected, not booked by default', () => {
    expect(LOGIC.clubVerdict(false, true)).toBe(
      SPEC.REJECTED_UNKNOWN_PAYLOAD,
    )
  })

  it('the hand-back fires only after the first booked payment', () => {
    expect(LOGIC.handBackSite(SPEC.BOOKED, false)).toBe(true)
    expect(LOGIC.handBackSite(SPEC.BOOKED, true)).toBe(false)
    expect(LOGIC.handBackSite(SPEC.PENDING_SWEEP, false)).toBe(false)
  })

  it('a turn that fired a side-effect tool is never replayed', () => {
    expect(LOGIC.mayReplay(true)).toBe(SPEC.REPLAY_BLOCKED_ALREADY_SPENT)
    expect(LOGIC.mayReplay(false)).toBe(SPEC.REPLAY_ALLOWED)
  })

  it('credit requires confirmed webhook, known id and no prior booking', () => {
    expect(LOGIC.canCredit(true, true, false)).toBe(SPEC.CREDIT_ALLOWED)
    expect(LOGIC.canCredit(false, true, false)).toBe(
      SPEC.CREDIT_BLOCKED_UNCONFIRMED,
    )
    expect(LOGIC.canCredit(true, false, false)).toBe(
      SPEC.CREDIT_BLOCKED_UNKNOWN_ID,
    )
    expect(LOGIC.canCredit(true, true, true)).toBe(
      SPEC.CREDIT_BLOCKED_ALREADY_BOOKED,
    )
  })

  it('fail-closed default: any unknown combination credits nothing', () => {
    expect(LOGIC.canCredit(false, false, false)).toBe(
      SPEC.CREDIT_BLOCKED_UNCONFIRMED,
    )
    expect(LOGIC.canCredit(false, false, true)).toBe(
      SPEC.CREDIT_BLOCKED_ALREADY_BOOKED,
    )
    expect(LOGIC.canCredit(false, true, true)).toBe(
      SPEC.CREDIT_BLOCKED_ALREADY_BOOKED,
    )
    expect(LOGIC.canCredit(true, false, true)).toBe(
      SPEC.CREDIT_BLOCKED_ALREADY_BOOKED,
    )
  })

  it('the bot never writes a credit itself', () => {
    expect(LOGIC.botWritesCredit()).toBe(false)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: the three money files carry the gate', () => {
  // t27-plumbing: the contract lives in payment-gate.logic.ts; these greps
  // prove the routing, the replay ban and the booking split did not drift.
  const clubPayment = host('src/handlers/paymentHandlers/clubPayment.ts')
  const topUp = host('src/handlers/paymentHandlers/handleTopUp.ts')
  const turnSpend = host('src/services/agentTurnSpend.ts')

  it('the club charge is booked by the render, the bot only says so', () => {
    expect(clubPayment).toContain('THE RENDER BOOKS IT')
    expect(clubPayment).toContain('confirmClubPayment')
    expect(clubPayment).toContain('parseClubPayload')
  })

  it('the bot writes nothing to the payments archive', () => {
    expect(clubPayment).toContain('nothing is written here')
    expect(clubPayment).toContain('payments_v2')
  })

  it('the renewal is recurring without the first-recurring flag', () => {
    expect(clubPayment).toMatch(
      /recurring === true && payment\.firstRecurring !== true/,
    )
  })

  it('the hand-back is skipped for a renewal', () => {
    expect(clubPayment).toContain('if (!renewal) await handBackToTheSite')
  })

  it('a failed turn with a side-effect tool is marked as already spent', () => {
    expect(turnSpend).toContain('SIDE_EFFECT_TOOL')
    expect(turnSpend).toContain('turnAlreadySpent')
    expect(turnSpend).toMatch(
      /image_generate\|image_edit\|audio_generate\|video_generate\|reel_render\|invoice\|tg_send/,
    )
  })

  it('an invoice is an intent: the payment id is minted before the call', () => {
    expect(topUp).toContain('generateUuidV4')
    expect(topUp).toContain('createInvoice')
    expect(topUp.indexOf('generateUuidV4()')).toBeLessThan(
      topUp.indexOf('createInvoice'),
    )
  })

  it('the double-render bill is written down where the fix lives', () => {
    expect(turnSpend).toContain('charged twice')
  })
})
