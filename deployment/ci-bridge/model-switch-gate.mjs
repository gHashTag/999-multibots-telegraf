/**
 * MODEL SWITCH GATE VERDICT — judged by the compiled spec, not by handlers.
 *
 * Spec: automation/model-switch-gate (gHashTag/t27), vendored in spec/ with
 * its compiled logic. The bot's half of the provider switch: the key gate,
 * the switch admission (known provider, not parked), the typed failures
 * (timeout / key refused / tool refused), the no-loop law, the breaker
 * view, the bounded timeout and the never-guessed agent-sent verdict.
 *
 *   import { switchAdmitted, failureKind } from './model-switch-gate.mjs'
 *
 * The spec is the source: model-switch-gate.t27 → t27c gen → zig → wasm32
 * → spec/model-switch-gate.logic.ts → this file. No rule is written here.
 */
import * as LOGIC from './spec/model-switch-gate.logic.ts'
import * as SPEC from './spec/model-switch-gate.gen.ts'

export const SWITCH_ASKED = SPEC.SWITCH_ASKED
export const REFUSED_NO_KEY = SPEC.REFUSED_NO_KEY
export const REFUSED_UNKNOWN_PROVIDER = SPEC.REFUSED_UNKNOWN_PROVIDER
export const REFUSED_PARKED = SPEC.REFUSED_PARKED
export const FAILURE_NONE = SPEC.FAILURE_NONE
export const FAILURE_TIMEOUT = SPEC.FAILURE_TIMEOUT
export const FAILURE_KEY_REFUSED = SPEC.FAILURE_KEY_REFUSED
export const FAILURE_TOOL_REFUSED = SPEC.FAILURE_TOOL_REFUSED
export const TOOL_TIMEOUT_MS = SPEC.TOOL_TIMEOUT_MS

export const callAdmitted = LOGIC.callAdmitted
export const switchAdmitted = LOGIC.switchAdmitted
export const breakerBlocks = LOGIC.breakerBlocks
export const failureKind = LOGIC.failureKind
export const autoRetries = LOGIC.autoRetries
export const viewNamesAnswerer = LOGIC.viewNamesAnswerer
export const wasAgentSent = LOGIC.wasAgentSent
export const timeoutBounded = LOGIC.timeoutBounded
export const ownerReadsWordsOnly = LOGIC.ownerReadsWordsOnly
