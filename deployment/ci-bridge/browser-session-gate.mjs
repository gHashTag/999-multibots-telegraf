/**
 * BROWSER SESSION GATE VERDICT — judged by the compiled spec, not by the
 * render's browser broker.
 *
 * Spec: automation/browser-session-gate (gHashTag/t27), vendored in spec/
 * with its compiled logic. The laws of a per-user browser session: one
 * person = one pod, place-based click guard, wheel lease, no credential
 * stored, admin/view token split, bounded pod start, CDP loopback-only,
 * close-keeps-logins / delete-erases.
 *
 *   import { admitSession, clickAllowed } from './browser-session-gate.mjs'
 *
 * The spec is the source: browser-session-gate.t27 → t27c gen → zig →
 * wasm32 → spec/browser-session-gate.logic.ts → this file. No rule is
 * written here.
 */
import * as LOGIC from './spec/browser-session-gate.logic.ts'
import * as SPEC from './spec/browser-session-gate.gen.ts'

export const ADMITTED = SPEC.ADMITTED
export const REFUSED_ALREADY_HAS_POD = SPEC.REFUSED_ALREADY_HAS_POD
export const REFUSED_NOT_APPROVED = SPEC.REFUSED_NOT_APPROVED
export const REFUSED_INIT_DATA_INVALID = SPEC.REFUSED_INIT_DATA_INVALID
export const CLICK_ALLOWED = SPEC.CLICK_ALLOWED
export const CLICK_REFUSED_PLACE = SPEC.CLICK_REFUSED_PLACE
export const CLICK_REFUSED_STALE = SPEC.CLICK_REFUSED_STALE
export const CLICK_REFUSED_WHEEL_PERSON = SPEC.CLICK_REFUSED_WHEEL_PERSON

export const admitSession = LOGIC.admitSession
export const clickAllowed = LOGIC.clickAllowed
export const wheelIsTheirs = LOGIC.wheelIsTheirs
export const storesCredential = LOGIC.storesCredential
export const clientHoldsAdminToken = LOGIC.clientHoldsAdminToken
export const podStartBounded = LOGIC.podStartBounded
export const cdpLoopbackOnly = LOGIC.cdpLoopbackOnly
export const closeKeepsLogins = LOGIC.closeKeepsLogins
