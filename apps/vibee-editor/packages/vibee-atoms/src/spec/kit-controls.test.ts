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
  it('every role is a class of the kit', () => {
    expect(KIT_ROLES.map(r => kitClass(r))).toEqual(
      SPEC.ROLES.map(r => `kit-${r}`)
    )
  })
})
