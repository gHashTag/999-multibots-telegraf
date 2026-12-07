/**
 * ACCESS GATE VERDICT — judged by the compiled spec, not by the handlers.
 *
 * Spec: automation/access-gate (gHashTag/t27), vendored in spec/ with its
 * compiled logic. The bot's half of the paid door: the honesty split
 * (unavailable is never "not a member"), the render-only key, the one
 * cashier, the strict payloads, the wanted-course TTL and the
 * key-in-button rule. Exported so a handler or an admin surface can call
 * the compiled logic without importing the WASM door directly.
 *
 *   import { doorVerdict, keyIssuable } from './access-gate.mjs'
 *
 * The spec is the source: access-gate.t27 → t27c gen → zig → wasm32 →
 * spec/access-gate.logic.ts → this file. No rule is written here.
 */
import * as LOGIC from './spec/access-gate.logic.ts'
import * as SPEC from './spec/access-gate.gen.ts'

export const KEY_HANDED = SPEC.KEY_HANDED
export const REFUSED_NO_CLUB = SPEC.REFUSED_NO_CLUB
export const DOOR_UNAVAILABLE = SPEC.DOOR_UNAVAILABLE
export const SOLD_INVOICE = SPEC.SOLD_INVOICE
export const TOLD_MEMBER = SPEC.TOLD_MEMBER
export const WANTED_TTL_SECONDS = SPEC.WANTED_TTL_SECONDS

export const doorVerdict = LOGIC.doorVerdict
export const keyIssuable = LOGIC.keyIssuable
export const botMintsInvoice = LOGIC.botMintsInvoice
export const invoiceOffer = LOGIC.invoiceOffer
export const priceDisplayable = LOGIC.priceDisplayable
export const invoiceLinkSafe = LOGIC.invoiceLinkSafe
export const clubGrants = LOGIC.clubGrants
export const payloadAdmits = LOGIC.payloadAdmits
export const wantedCourseAlive = LOGIC.wantedCourseAlive
export const handBackMessage = LOGIC.handBackMessage
export const keyStaysInButton = LOGIC.keyStaysInButton
export const cashierCallAdmitted = LOGIC.cashierCallAdmitted
