import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as SPEC from '../../../packages/vibee-atoms/src/spec/kit-controls.gen'

const SRC = join(__dirname, '..')
const sheets = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory()
      ? sheets(join(dir, e.name))
      : e.name.endsWith('.css')
        ? [join(dir, e.name)]
        : []
  )
const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const kit = bare(readFileSync(join(SRC, 'components/Kit/controls.css'), 'utf8'))

/** Red, green and blue of every colour written in a stylesheet. */
function colours(css: string): { text: string; rgb: number[] }[] {
  const hex = [...css.matchAll(/#([0-9a-f]{3,8})\b/gi)]
    .filter(m => [3, 4, 6, 8].includes(m[1].length))
    .map(m => {
      const h = m[1].length < 5 ? [...m[1]].map(c => c + c).join('') : m[1]
      return {
        text: m[0],
        rgb: [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)),
      }
    })
  const fn = [
    ...css.matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/g),
  ].map(m => ({ text: m[0], rgb: [m[1], m[2], m[3]].map(Number) }))
  return [...hex, ...fn]
}
/** Code keeps the colours of its syntax (the owner's own exception). */
const CODE = ['pages/Token.css', 'components/Chat/CodeNeon.css']

describe('the controls of the UI Kit', () => {
  it('a finger fits every control', () => {
    expect(SPEC.TOUCH_PX).toBeGreaterThanOrEqual(44)
    expect(SPEC.FIELD_TEXT_PX).toBeGreaterThanOrEqual(16)
    expect(kit).toContain(`--kit-touch: ${SPEC.TOUCH_PX}px`)
  })
  it('a card is rounder than its field and a pill is rounder than both', () => {
    expect(SPEC.CARD_RADIUS_PX).toBeGreaterThan(SPEC.FIELD_RADIUS_PX)
    expect(SPEC.PILL_PX).toBeGreaterThan(SPEC.CARD_RADIUS_PX)
    expect(kit).toContain(`--kit-card: ${SPEC.CARD_RADIUS_PX}px`)
    expect(kit).toContain(`--kit-field-radius: ${SPEC.FIELD_RADIUS_PX}px`)
  })
  it('grey means grey', () => {
    expect(SPEC.CHROMA_MAX).toBeLessThan(3)
    const loud = sheets(SRC)
      .filter(f => !CODE.includes(relative(SRC, f)))
      .flatMap(f =>
        colours(bare(readFileSync(f, 'utf8')))
          .filter(
            c => Math.max(...c.rgb) - Math.min(...c.rgb) > SPEC.CHROMA_MAX
          )
          .map(c => `${relative(SRC, f)} ${c.text}`)
      )
    expect(loud).toEqual([])
  })
})
