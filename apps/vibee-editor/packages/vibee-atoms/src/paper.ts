/**
 * The thin host of paper.t27: the numbers of the scientist's paper panel and
 * the two rules the panel measures with (chat-studio.t27 v5, PAPER_IN).
 * The panel itself is apps/vibee-editor render/src/agent/paper.ts; the words
 * of the rules live in the spec, here they are only shaped for TypeScript.
 */
import {
  COMPILE_MS,
  CYRILLIC_LEAD_MAX,
  CYRILLIC_LEAD_MIN,
  LOG_TAIL_CHARS,
  MAX_TEX_BYTES,
  PAPER_RUNS_PER_HOUR,
} from './spec/paper.gen'
import { isCyrillic, runsOk } from './spec/paper.logic'

export const PAPER_MAX_TEX_BYTES = MAX_TEX_BYTES
export const PAPER_RUNS_PER_HOUR_LIMIT = PAPER_RUNS_PER_HOUR
export const PAPER_COMPILE_MS = COMPILE_MS
export const PAPER_LOG_TAIL_CHARS = LOG_TAIL_CHARS
export const PAPER_CYRILLIC_LEAD_MIN = CYRILLIC_LEAD_MIN
export const PAPER_CYRILLIC_LEAD_MAX = CYRILLIC_LEAD_MAX

/** Does this LaTeX source hold a Cyrillic byte (it needs the fontspec loop).
 * A JS string crosses into the spec's fn as UTF-8, which is the byte the rule reads. */
export const paperIsCyrillic = (s: string): boolean => isCyrillic(s)

/** Is one more compile allowed when `n` of them already ran this hour. */
export const paperRunsOk = (n: number): boolean =>
  runsOk(n, PAPER_RUNS_PER_HOUR)
