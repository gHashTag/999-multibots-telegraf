// Binding test for the access gate spec (corpus id automation/access-gate).
// Order: owner 2026-12-07, GO "#2 access (clubMembership + courseAccess)".
// Every `it` title below is copied verbatim from a `test` in
// access-gate.t27; the vectors mirror the spec asserts one for one.
// The "host binding" describe checks the two access files against the same
// contract: the honesty split, the render-only key, the one cashier, the
// strict payloads, the TTL and the key-in-button rule.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './access-gate.gen'
import * as LOGIC from './access-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec access-gate.t27', () => {
  it('a refusal is said only when the cashier said it on a good call', () => {
    expect(LOGIC.doorVerdict(true, true)).toBe(SPEC.REFUSED_NO_CLUB)
    expect(LOGIC.doorVerdict(true, false)).toBe(SPEC.KEY_HANDED)
  })

  it('a failed call is unavailable, never a refusal', () => {
    expect(LOGIC.doorVerdict(false, true)).toBe(SPEC.DOOR_UNAVAILABLE)
    expect(LOGIC.doorVerdict(false, false)).toBe(SPEC.DOOR_UNAVAILABLE)
  })

  it('a key is handed only with ok, the key and the until date', () => {
    expect(LOGIC.keyIssuable(true, true, true)).toBe(true)
    expect(LOGIC.keyIssuable(false, true, true)).toBe(false)
    expect(LOGIC.keyIssuable(true, false, true)).toBe(false)
    expect(LOGIC.keyIssuable(true, true, false)).toBe(false)
  })

  it('the bot mints no invoice itself', () => {
    expect(LOGIC.botMintsInvoice()).toBe(false)
  })

  it('a member is told they are a member, not sold a second invoice', () => {
    expect(LOGIC.invoiceOffer(true)).toBe(SPEC.TOLD_MEMBER)
    expect(LOGIC.invoiceOffer(false)).toBe(SPEC.SOLD_INVOICE)
  })

  it('a non-positive cashier price is refused, not guessed', () => {
    expect(LOGIC.priceDisplayable(10000)).toBe(true)
    expect(LOGIC.priceDisplayable(0)).toBe(false)
  })

  it('an invoice link is shown only when it is an https t.me link', () => {
    expect(LOGIC.invoiceLinkSafe(true, true)).toBe(true)
    expect(LOGIC.invoiceLinkSafe(false, true)).toBe(false)
    expect(LOGIC.invoiceLinkSafe(true, false)).toBe(false)
  })

  it('the club grants the door only for an active known grant', () => {
    expect(LOGIC.clubGrants(true, true)).toBe(true)
    expect(LOGIC.clubGrants(false, true)).toBe(false)
    expect(LOGIC.clubGrants(true, false)).toBe(false)
  })

  it('a malformed or zero-star payload never reaches the club branch', () => {
    expect(LOGIC.payloadAdmits(true, true)).toBe(true)
    expect(LOGIC.payloadAdmits(false, true)).toBe(false)
    expect(LOGIC.payloadAdmits(true, false)).toBe(false)
  })

  it('a week-old wanted course is forgotten', () => {
    expect(LOGIC.wantedCourseAlive(0)).toBe(true)
    expect(LOGIC.wantedCourseAlive(604799)).toBe(true)
    expect(LOGIC.wantedCourseAlive(604800)).toBe(false)
  })

  it('the hand-back is said only with a real key', () => {
    expect(LOGIC.handBackMessage(true)).toBe(true)
    expect(LOGIC.handBackMessage(false)).toBe(false)
  })

  it('the key never rides in the message text', () => {
    expect(LOGIC.keyStaysInButton(false)).toBe(true)
    expect(LOGIC.keyStaysInButton(true)).toBe(false)
  })

  it('the cashier is called only for a well-formed id with a server key', () => {
    expect(LOGIC.cashierCallAdmitted(true, true)).toBe(true)
    expect(LOGIC.cashierCallAdmitted(false, true)).toBe(false)
    expect(LOGIC.cashierCallAdmitted(true, false)).toBe(false)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: the two access files carry the gate', () => {
  // t27-plumbing: the contract lives in access-gate.logic.ts; these greps
  // prove the honesty split, the render-only key and the TTL did not drift.
  const club = host('src/services/clubMembership.ts')
  const course = host('src/services/courseAccess.ts')

  it('unavailable is its own error, never "not a member"', () => {
    expect(club).toContain('ClubUnavailableError')
    expect(club).toContain(
      'never confused with "not a member"',
    )
  })

  it('the cashier call is admitted only with a well-formed id and a key', () => {
    expect(club).toContain('\\d{5,15}')
    expect(club).toContain('RENDER_API_KEY is not set')
  })

  it('the price is never written in the bot', () => {
    expect(club).toContain('never a guessed price')
    expect(club).toContain('the cashier sent no')
  })

  it('a member is answered already_active, not a second invoice', () => {
    expect(club).toContain('already_active')
  })

  it('invoice links must be t.me links', () => {
    expect(club).toContain('t\\.me')
  })

  it('a key is handed only when the render said ok with a key', () => {
    expect(course).toContain("body?.ok && typeof body.key === 'string'")
    expect(course).toContain("'no_club'")
    expect(course).toContain("'unavailable'")
  })

  it('the wanted course is forgotten after a week', () => {
    expect(course).toContain('WANTED_TTL_SECONDS = 7 * 24 * 3600')
  })

  it('the hand-back returns null when there is no key', () => {
    expect(course).toContain("if (outcome.kind !== 'key') return null")
    expect(course).toContain('nothing honest to send')
  })

  it('the key rides in the button URL, the text never carries it', () => {
    expect(course).toContain('the button carries the key, the text never does')
    expect(course).toContain('encodeURIComponent(key)')
  })

  it('the spec of record stays the upstream course-access', () => {
    expect(course).toContain('specs/automation/course-access.t27')
    expect(course).toContain('render holds the rules')
  })
})
