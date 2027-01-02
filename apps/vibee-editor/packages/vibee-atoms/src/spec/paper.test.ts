import { describe, expect, it } from 'vitest'
import {
  PAPER_COMPILE_MS,
  PAPER_CYRILLIC_LEAD_MAX,
  PAPER_CYRILLIC_LEAD_MIN,
  PAPER_LOG_TAIL_CHARS,
  PAPER_MAX_TEX_BYTES,
  PAPER_RUNS_PER_HOUR_LIMIT,
  paperIsCyrillic,
  paperRunsOk,
} from '../paper'
import * as SPEC from './paper.gen'

describe('paper.t27, its own tests', () => {
  it('a Latin source needs no font loop and a Cyrillic byte is seen at once', () => {
    expect(paperIsCyrillic('DejaVu Serif compiles Latin')).toBe(false)
    expect(paperIsCyrillic('')).toBe(false)
    expect(paperIsCyrillic('\u041F')).toBe(true) // Cyrillic capital er
    expect(paperIsCyrillic('ascii \u0442 ascii')).toBe(true) // Cyrillic te
    expect(PAPER_CYRILLIC_LEAD_MIN).toBe(208)
    expect(PAPER_CYRILLIC_LEAD_MAX).toBe(210)
  })

  it('the hour of compiles ends at the number, not after it', () => {
    expect(paperRunsOk(0)).toBe(true)
    expect(paperRunsOk(19)).toBe(true)
    expect(paperRunsOk(20)).toBe(false)
    expect(paperRunsOk(21)).toBe(false)
    expect(PAPER_MAX_TEX_BYTES).toBe(262144)
    expect(PAPER_COMPILE_MS).toBe(180000)
  })

  it('the host runs the spec numbers, not its own copies', () => {
    expect(PAPER_MAX_TEX_BYTES).toBe(SPEC.MAX_TEX_BYTES)
    expect(PAPER_RUNS_PER_HOUR_LIMIT).toBe(SPEC.PAPER_RUNS_PER_HOUR)
    expect(PAPER_COMPILE_MS).toBe(SPEC.COMPILE_MS)
    expect(PAPER_LOG_TAIL_CHARS).toBe(SPEC.LOG_TAIL_CHARS)
  })
})
