import { describe, expect, it } from 'vitest'
import { KIT_ROLES, kitClass } from '../kit-controls'
import * as SPEC from './kit-controls.gen'

describe('kit-controls.t27, its own tests', () => {
  it('a finger fits every control', () => {
    expect(SPEC.TOUCH_PX).toBeGreaterThanOrEqual(44)
    expect(SPEC.FIELD_TEXT_PX).toBeGreaterThanOrEqual(16)
  })
  it('a card is rounder than its field and a pill is rounder than both', () => {
    expect(SPEC.CARD_RADIUS_PX).toBeGreaterThan(SPEC.FIELD_RADIUS_PX)
    expect(SPEC.PILL_PX).toBeGreaterThan(SPEC.CARD_RADIUS_PX)
  })
  it('grey means grey', () => {
    expect(SPEC.CHROMA_MAX).toBeLessThan(3)
  })
  it('every rule of the look says when, whom and how', () => {
    expect(SPEC.LOOKS).toHaveLength(SPEC.ROLES.length + 1)
    const rules = SPEC.LOOKS.flatMap(name => [
      ...(SPEC[`LOOK_${name}`] as readonly (readonly string[])[]),
    ])
    for (const [when, whom, how] of rules) {
      expect(when === '' || when.startsWith('@media ')).toBe(true)
      expect(whom).not.toBe('')
      // The sheet's writer opens a role only at the start of a selector: a tag
      // before it (input%bare) goes to the browser as it is and is dropped.
      expect(whom).not.toMatch(/[\w)\]]%/)
      expect(how).toMatch(/^[a-z-]+: /)
    }
    for (const role of SPEC.ROLES)
      expect(rules.some(r => r[1].includes(`%${role}`))).toBe(true)
  })
  it('every role is a class of the kit', () => {
    expect(KIT_ROLES.map(r => kitClass(r))).toEqual(
      SPEC.ROLES.map(r => `kit-${r}`)
    )
  })
})
