/**
 * TRINITY AGENT GATE VERDICT — judged by the compiled spec, not by handlers.
 *
 * Spec: automation/trinity-agent-gate (gHashTag/t27), vendored in spec/ with
 * its compiled logic. The bot's client for the render agent, as
 * src/services/trinityAgent.ts holds it: the server-key gate, the bounded
 * history read (depth 40, a 20 s deadline), the NDJSON tail held until its
 * newline, the transport-death partial kept only when something usable
 * arrived, and the stream-said failure that is never an empty reply.
 *
 *   import { turnAdmitted, historyBounded, streamDeathVerdict } from './trinity-agent-gate.mjs'
 *
 * The spec is the source: trinity-agent-gate.t27 → t27c gen → zig → wasm32
 * → spec/trinity-agent-gate.logic.ts → this file. No rule is written here.
 * url-gate owns the hosts; model-switch-gate owns the typed failures and
 * the retry laws; payment-gate owns may_replay.
 */
import * as LOGIC from './spec/trinity-agent-gate.logic.ts'
import * as SPEC from './spec/trinity-agent-gate.gen.ts'

export const HISTORY_DEPTH = SPEC.HISTORY_DEPTH
export const HISTORY_TIMEOUT_MS = SPEC.HISTORY_TIMEOUT_MS
export const LINE_PARSED = SPEC.LINE_PARSED
export const LINE_HELD_AS_TAIL = SPEC.LINE_HELD_AS_TAIL
export const VERDICT_PROPAGATE = SPEC.VERDICT_PROPAGATE
export const VERDICT_KEEP_PARTIAL = SPEC.VERDICT_KEEP_PARTIAL
export const VERDICT_FAIL_LOUD = SPEC.VERDICT_FAIL_LOUD

export const turnAdmitted = LOGIC.turnAdmitted
export const recordAdmitted = LOGIC.recordAdmitted
export const historyBounded = LOGIC.historyBounded
export const historyReadBounded = LOGIC.historyReadBounded
export const partialLineVerdict = LOGIC.partialLineVerdict
export const usableArrived = LOGIC.usableArrived
export const streamDeathVerdict = LOGIC.streamDeathVerdict
export const reportedErrorFailsTurn = LOGIC.reportedErrorFailsTurn
