import { describe, expect, it } from 'vitest'
import { markInside, type DustMark } from '../components/Kit/dustMarks'
import { wordInside } from '../components/Kit/letters'
import { MARK_PETALS } from '../components/Kit/mark'
import * as SPEC from './kit-dust.gen'

describe('kit-dust.t27', () => {
  it('the mark of T27 has 27 petals', () => {
    expect(MARK_PETALS).toHaveLength(27)
    expect(markInside('tri').match(/<path /g)).toHaveLength(27)
  })
  it('a heading keeps its mark and its word on the board', () => {
    const side = SPEC.MARK_SIDE * SPEC.HEAD_MARK_SCALE_E2
    const hundred = SPEC.BOARD * 100
    expect(SPEC.HEAD_MARK_X * 100 + side).toBeLessThanOrEqual(hundred)
    expect(SPEC.HEAD_WORD_WIDE).toBeLessThanOrEqual(SPEC.BOARD)
    expect(SPEC.HEAD_MARK_Y * 100 + side).toBeLessThanOrEqual(
      SPEC.HEAD_WORD_Y * 100
    )
    expect(
      SPEC.HEAD_WORD_Y * 100 + SPEC.HEAD_WORD_TALL * SPEC.HEAD_WORD_DROP_E2
    ).toBeLessThanOrEqual(hundred)
    expect(wordInside('T27', markInside('coin'))).toContain('scale(1.9)')
  })
  it('every mark is a drawing of its own', () => {
    const drawn = SPEC.MARKS.map(([id]) => markInside(id as DustMark))
    expect(new Set(drawn).size).toBe(SPEC.MARKS.length)
    for (const d of drawn) expect(d).toContain('stroke-width="1.5"')
  })
})
