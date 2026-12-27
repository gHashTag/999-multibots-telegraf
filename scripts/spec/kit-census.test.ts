/**
 * The tests of kit-census.t27, and the count itself: the stylesheet of the kit
 * is what kit-controls.t27 says, and nobody draws a new control beside the
 * kit's own.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as SPEC from './kit-census.gen'
// @ts-expect-error -- an .mjs script without types
import { census, growth, SRC } from '../kit-census.mjs'
// @ts-expect-error -- an .mjs script without types
import { readGen, SHEET, sheetOf } from '../kit-sheet.mjs'

const LOOK = join(
  SRC,
  '../../packages/vibee-atoms/src/spec/kit-controls.gen.ts'
)

describe('kit-census.t27', () => {
  it('a control is something a person presses or types into', () => {
    expect(SPEC.TAGS).toHaveLength(4)
    const parts = readFileSync(join(SRC, 'components/Kit/controls.tsx'), 'utf8')
    for (const part of SPEC.KIT_PARTS)
      expect(parts).toContain(`export function ${part}`)
  })
  it('the debt is named file by file', () => {
    const debt = [...SPEC.DOGFOOD, ...SPEC.REFACTOR]
    expect(debt.length).toBeLessThanOrEqual(SPEC.OWN_MAX)
    const all = [...debt, ...SPEC.UNREACHED]
    expect(new Set(all).size).toBe(all.length)
    expect(all.filter(f => !existsSync(join(SRC, f)))).toEqual([])
  })
  it('no screen draws a new control by hand', () => {
    expect(growth(census(SPEC), SPEC)).toEqual([])
  })
  it('a new hand-drawn control is refused', () => {
    const now = {
      refactor: [{ path: 'pages/New.tsx', own: 2 }],
      dogfood: [],
      own: 3,
    }
    const spec = { DOGFOOD: [], REFACTOR: ['pages/Old.tsx'], OWN_MAX: 1 }
    expect(growth(now, spec)).toHaveLength(2)
  })
  it('controls.css is written from the spec', async () => {
    const text = await sheetOf(await readGen(LOOK))
    expect(readFileSync(SHEET, 'utf8')).toBe(text)
  })
})
