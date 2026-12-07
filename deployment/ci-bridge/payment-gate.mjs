/**
 * PAYMENT GATE VERDICT — judged by the compiled spec, not by the handlers.
 *
 * Spec: automation/payment-gate (gHashTag/t27), vendored in spec/ with its
 * compiled logic. The money rules: club routing (never a top-up), the
 * render-only booking, the sealed archive, the side-effect replay ban and
 * the webhook-gated credit. Exported so a handler or an admin surface can
 * call the compiled logic without importing the WASM door directly.
 *
 *   import { canCredit, mayReplay, routePayment } from './payment-gate.mjs'
 *
 * The spec is the source: payment-gate.t27 → t27c gen → zig → wasm32 →
 * spec/payment-gate.logic.ts → this file. No rule is written here.
 */
import * as LOGIC from './spec/payment-gate.logic.ts'
import * as SPEC from './spec/payment-gate.gen.ts'

export const BOOKED = SPEC.BOOKED
export const PENDING_SWEEP = SPEC.PENDING_SWEEP
export const REJECTED_UNKNOWN_PAYLOAD = SPEC.REJECTED_UNKNOWN_PAYLOAD
export const REPLAY_ALLOWED = SPEC.REPLAY_ALLOWED
export const REPLAY_BLOCKED_ALREADY_SPENT = SPEC.REPLAY_BLOCKED_ALREADY_SPENT
export const CREDIT_ALLOWED = SPEC.CREDIT_ALLOWED
export const CREDIT_BLOCKED_UNCONFIRMED = SPEC.CREDIT_BLOCKED_UNCONFIRMED
export const CREDIT_BLOCKED_UNKNOWN_ID = SPEC.CREDIT_BLOCKED_UNKNOWN_ID
export const CREDIT_BLOCKED_ALREADY_BOOKED = SPEC.CREDIT_BLOCKED_ALREADY_BOOKED

export const routePayment = LOGIC.routePayment
export const isRenewal = LOGIC.isRenewal
export const clubVerdict = LOGIC.clubVerdict
export const handBackSite = LOGIC.handBackSite
export const mayReplay = LOGIC.mayReplay
export const canCredit = LOGIC.canCredit
export const botWritesCredit = LOGIC.botWritesCredit
