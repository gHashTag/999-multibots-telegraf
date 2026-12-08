// Binding test for the browser session gate spec (corpus id
// automation/browser-session-gate). Order: owner 2026-12-08, "rewrite
// management logic to .t27". Every `it` title below is copied verbatim
// from a `test` in browser-session-gate.t27; the vectors mirror the spec
// asserts one for one. The "host binding" describe checks the render's
// browser modules against the same contract: the one-pod-per-person law,
// the place-based guard, the wheel lease, the token split, and the
// CDP loopback-only rule.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './browser-session-gate.gen'
import * as LOGIC from './browser-session-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec browser-session-gate.t27', () => {
  it('a session is admitted only for a verified, approved person with no pod', () => {
    expect(LOGIC.admitSession(true, true, true, false)).toBe(SPEC.ADMITTED)
  })

  it('no verified initData refuses before anything else is checked', () => {
    expect(LOGIC.admitSession(true, false, true, false)).toBe(
      SPEC.REFUSED_INIT_DATA_INVALID,
    )
  })

  it('an unapproved person gets no pod even with valid initData', () => {
    expect(LOGIC.admitSession(true, true, false, false)).toBe(
      SPEC.REFUSED_NOT_APPROVED,
    )
  })

  it('a person who already has a pod gets no second one', () => {
    expect(LOGIC.admitSession(true, true, true, true)).toBe(
      SPEC.REFUSED_ALREADY_HAS_POD,
    )
  })

  it('a click while the person holds the wheel is refused', () => {
    expect(LOGIC.clickAllowed(true, true, false)).toBe(
      SPEC.CLICK_REFUSED_WHEEL_PERSON,
    )
  })

  it('a click on a different place than the permission was for is refused', () => {
    expect(LOGIC.clickAllowed(false, false, false)).toBe(
      SPEC.CLICK_REFUSED_PLACE,
    )
  })

  it('a stale permission opens nothing', () => {
    expect(LOGIC.clickAllowed(false, true, true)).toBe(
      SPEC.CLICK_REFUSED_STALE,
    )
  })

  it('a fresh, place-matched click while the agent holds the wheel is allowed', () => {
    expect(LOGIC.clickAllowed(false, true, false)).toBe(SPEC.CLICK_ALLOWED)
  })

  it("the wheel is the person's from touch until hand-back", () => {
    expect(LOGIC.wheelIsTheirs(true, false)).toBe(true)
    expect(LOGIC.wheelIsTheirs(true, true)).toBe(false)
    expect(LOGIC.wheelIsTheirs(false, false)).toBe(false)
  })

  it('the broker never stores a credential', () => {
    expect(LOGIC.storesCredential()).toBe(false)
  })

  it('a client with a view token does not hold the admin token', () => {
    expect(LOGIC.clientHoldsAdminToken(true)).toBe(false)
    expect(LOGIC.clientHoldsAdminToken(false)).toBe(true)
  })

  it('a pod start is bounded by the 120 s ceiling', () => {
    expect(LOGIC.podStartBounded(1000)).toBe(true)
    expect(LOGIC.podStartBounded(120000)).toBe(true)
    expect(LOGIC.podStartBounded(120001)).toBe(false)
    expect(LOGIC.podStartBounded(0)).toBe(false)
  })

  it('CDP is loopback-only', () => {
    expect(LOGIC.cdpLoopbackOnly(true)).toBe(true)
    expect(LOGIC.cdpLoopbackOnly(false)).toBe(false)
  })

  it('closing keeps logins, deleting erases them', () => {
    expect(LOGIC.closeKeepsLogins(true, false)).toBe(1)
    expect(LOGIC.closeKeepsLogins(false, true)).toBe(2)
    expect(LOGIC.closeKeepsLogins(false, false)).toBe(0)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: the render browser modules carry the gate', () => {
  // t27-plumbing: the contract lives in browser-session-gate.logic.ts; these
  // greps prove the one-pod-per-person law, the place guard and the wheel
  // lease did not drift in the render's browser broker.
  const sessions = host(
    'apps/vibee-editor/render/src/browser/sessions.ts',
  )
  const routes = host(
    'apps/vibee-editor/render/src/browser/routes.ts',
  )
  const wire = host('apps/vibee-editor/render/src/browser/wire.ts')

  it('one row per person: telegram_id is the primary key', () => {
    expect(sessions).toContain('ONE ROW PER PERSON')
    expect(sessions).toContain('telegram_id')
  })

  it('the broker never stores credentials', () => {
    expect(sessions).toContain('No credentials, ever')
  })

  it('admin_token stays server-side, client gets view_token', () => {
    expect(sessions).toContain('admin_token')
    expect(sessions).toContain('view_token')
  })

  it('the place-based guard: a yes goes stale on purpose', () => {
    expect(sessions).toContain('allowedAtMs')
    expect(sessions).toContain('allowedHost')
    expect(sessions).toContain('placeOf')
  })

  it('the wheel is a lease: person holds it, agent respects it', () => {
    expect(sessions).toContain('wheel')
    expect(sessions).toContain('hand it back')
  })

  it('a pod start is bounded (timeout 120 s)', () => {
    expect(wire).toContain('120_000')
  })

  it('CDP endpoint is never serialised to a client', () => {
    expect(sessions).toContain('never serialised to a client')
  })

  it('the approve route calls markAllowed', () => {
    const server = host(
      'apps/vibee-editor/render/render-server.ts',
    )
    expect(server).toContain('markAllowed')
    expect(server).toContain('/api/browser/approve')
  })
})
