import { describe, expect, it } from 'vitest'
import * as spec from './digital-passport.gen'
import {
  passportInitials,
  passportMachineLines,
  passportNumberFrom,
  passportStatus,
  passportStepState,
  soulPreview,
} from '../digital-passport'

// The vectors of specs/automation/digital-passport.t27, run against the host.
describe('digital-passport.t27 against the host', () => {
  const all = { soul: true, voice: true, face: true, paused: false }

  it('a passport is active only when soul, voice and face are all ready', () => {
    expect(passportStatus(all)).toBe('active')
    expect(passportStatus({ ...all, face: false })).toBe('draft')
    expect(passportStatus({ ...all, voice: false })).toBe('draft')
    expect(passportStatus({ ...all, soul: false })).toBe('draft')
  })

  it('a paused passport says so whatever its steps are', () => {
    expect(passportStatus({ ...all, paused: true })).toBe('paused')
    expect(
      passportStatus({ soul: false, voice: false, face: false, paused: true })
    ).toBe('paused')
  })

  it('data without consent does not finish a step, and consent without data does not either', () => {
    for (const step of ['voice', 'face'] as const) {
      const state = (hasData: boolean, consent: boolean) =>
        passportStepState(step, { hasData, consent })
      expect(state(false, false)).toBe('missing')
      expect(state(true, false)).toBe('needs_consent')
      expect(state(false, true)).toBe('missing')
      expect(state(true, true)).toBe('ready')
    }
    expect(passportStepState('soul', { hasData: true, consent: false })).toBe(
      'ready'
    )
  })

  it('nothing is public until the person says so, and the soul never is', () => {
    expect([
      spec.DEFAULT_PUBLIC,
      spec.DEFAULT_SHOW_FACE,
      spec.DEFAULT_SHOW_VOICE,
      spec.SOUL_EVER_PUBLIC,
    ]).toEqual([false, false, false, false])
    expect(spec.PAUSED_HIDES_MEDIA).toBe(true)
    expect(spec.OPEN_WITHOUT_FLAG).toBe(false)
    expect(spec.PUBLIC_FIELDS).not.toContain('soul')
  })

  it('a number is two groups of four characters after the prefix', () => {
    expect(
      passportNumberFrom(Uint8Array.from([0, 1, 2, 3, 28, 29, 30, 31]))
    ).toBe('T27-0123-WXYZ')
    // Bytes past the alphabet wrap around it instead of printing `undefined`.
    expect(passportNumberFrom(new Uint8Array(8).fill(255))).toBe(
      'T27-ZZZZ-ZZZZ'
    )
    expect(() => passportNumberFrom(new Uint8Array(7))).toThrow(RangeError)
  })
})

describe('what the card prints', () => {
  it('takes initials from the first two words', () => {
    expect(passportInitials('дмитрий  васильев третий')).toBe('ДВ') // cyrillic-ok: a Russian name is the case under test
    expect(passportInitials('  ')).toBe('')
  })

  it('writes both machine lines in Latin, at full length', () => {
    const lines = passportMachineLines({
      number: 'T27-0123-WXYZ',
      name: 'Щукин Юрий', // cyrillic-ok: a Russian name is the case under test
      issuedAt: '2026-12-25T10:00:00.000Z',
    })
    expect(lines[0]).toBe('P<T27<<SHCHUKIN<IURII<<<<<<<<<<<')
    expect(lines[1]).toBe('T270123WXYZ<<20261225<<<<<<<<<<<')
    expect(lines.map(l => l.length)).toEqual([spec.MRZ_CHARS, spec.MRZ_CHARS])
  })

  it('previews six lines and says when there are more', () => {
    expect(soulPreview('1\n2\n3\n4\n5\n6').more).toBe(false)
    expect(soulPreview('1\n2\n3\n4\n5\n6\n7')).toEqual({
      text: '1\n2\n3\n4\n5\n6',
      more: true,
    })
  })
})
