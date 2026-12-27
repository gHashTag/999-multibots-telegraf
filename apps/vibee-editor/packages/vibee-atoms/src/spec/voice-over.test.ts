import { describe, expect, it } from 'vitest'
import { segmentsOf } from '../voice-over'
import * as SPEC from './voice-over.gen'

describe('voice-over.t27, its own tests', () => {
  it('a sample is not a consent to speak', () => {
    expect(SPEC.CONSENT_KIND).toBe('voiceover')
    expect(SPEC.CONSENT_VERSION).toBe(1)
  })
  it('one film at a time', () => {
    expect(SPEC.AT_ONCE).toBe(1)
    expect(SPEC.STATES[1]).toBe('ready')
  })
  it('a slide is on show long enough to be read', () => {
    expect(SPEC.STAY_MIN_CS).toBeLessThan(SPEC.STAY_MAX_CS)
    expect(SPEC.OPEN_CS).toBeGreaterThan(SPEC.MOVE_CS)
    // The path of the player, frame by frame: the cover, a slide of ten words (an empty heading counts for one there too), the close.
    const ten = 'a b c d e f g h i j'
    expect(
      segmentsOf([
        { h: '', t: 'x' },
        { h: '', t: ten },
      ])
    ).toEqual([(126 + 44) / 30, (124 + 48) / 30])
  })
})
