/**
 * Idempotency glue for paid generation jobs (render-idempotency.t27).
 *
 * The spec owns the decisions: whether a request carries a usable key, when
 * a repeat attaches to the job it already started instead of restarting,
 * and whether a decision is allowed to bill new work. This module only
 * adapts those decisions to host types. The key is a SHA-256 composite of
 * kind, owner and inputs, so the stored column never carries the raw
 * provider URLs -- two requests hash to the same key only when the inputs
 * are the same bytes.
 */
import { createHash } from 'node:crypto'

import {
  ATTACH_RUNNING,
  CREATE_NEW,
  MAX_PUBLISH_ATTEMPTS,
  REUSE_DONE,
} from '../spec/render-idempotency.gen'
import { idempotentJob, reuseDecision } from '../spec/render-idempotency.logic'

export { MAX_PUBLISH_ATTEMPTS }
// The money rule itself lives in the spec (charges_new_work); the host only
// calls it, so it is re-exported instead of copied.
export { chargesNewWork } from '../spec/render-idempotency.logic'

export type ReuseDecision =
  | typeof ATTACH_RUNNING
  | typeof REUSE_DONE
  | typeof CREATE_NEW

/** The spec's key rule, fed by a composite hash of the request's inputs. */
export function jobKeyComposite(
  kind: string,
  owner: string,
  inputA: string,
  inputB = ''
): string {
  if (!idempotentJob(kind, owner, inputA, inputB)) return ''
  const digest = createHash('sha256')
    .update(`${kind}|${owner}|${inputA}|${inputB}`)
    .digest('hex')
  return `idem-${digest.slice(0, 32)}`
}

/** The spec's reuse table, fed by the host's nullable job record. */
export function decideReuse(existing?: { state: string }): ReuseDecision {
  return reuseDecision(
    Boolean(existing),
    existing?.state ?? ''
  ) as ReuseDecision
}
