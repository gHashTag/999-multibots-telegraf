import { describe, expect, it } from 'vitest'
import {
  CREW_LIST,
  crewOf,
  HOLIDAY_ART,
  isPhone,
  isRunMode,
  MEMBER_LIST,
  memberIn,
  modeOf,
  needsPay,
  sizeOfKind,
  snowsOn,
} from '../chat-studio'
import * as SPEC from './chat-studio.gen'

describe('chat-studio.t27, its own tests', () => {
  it('it snows at christmas and not in spring', () => {
    expect(snowsOn(new Date(2026, 11, 25))).toBe(true)
    expect(snowsOn(new Date(2027, 0, 7))).toBe(true)
    expect(snowsOn(new Date(2026, 11, 9))).toBe(false)
    expect(snowsOn(new Date(2027, 0, 15))).toBe(false)
    expect(snowsOn(new Date(2026, 3, 1))).toBe(false)
  })
  it('a line is for TRI unless another is chosen', () => {
    expect(SPEC.CREW[0]).toBe('tri')
    expect(SPEC.MODES[0]).toBe('auto')
    expect(SPEC.MODES[SPEC.MODES_OF_ALL - 1]).toBe('god')
    expect(crewOf(null)).toBe('tri')
    expect(crewOf('dsh')).toBe('dsh')
    expect(modeOf('nonsense')).toBe('auto')
  })
  it('every member has a chat and the faces have one home', () => {
    expect(new Set(MEMBER_LIST.map(m => m.chat)).size).toBe(MEMBER_LIST.length)
    expect(memberIn('tabtelegram')?.faces).toBe(true)
    expect(memberIn('tabmybot')?.faces).toBe(false)
    expect(memberIn(null)).toBeNull()
  })
  it("the browser is chosen beside GODMODE and is the owner's", () => {
    expect(SPEC.MODES[SPEC.MODES_OF_ALL]).toBe('web')
    expect(SPEC.MODES.filter(isRunMode)).toEqual(['god', 'web'])
  })
  it('only the presentation is free', () => {
    expect(SPEC.MODES.filter(m => !needsPay(m))).toEqual(['deck'])
  })
  it('a phone gets an upright presentation and a computer a wide one', () => {
    const phone = isPhone({ touch: true, width: 390, height: 844 })
    expect(phone).toBe(true)
    // On its side it is still a phone.
    expect(isPhone({ touch: true, width: 844, height: 390 })).toBe(true)
    expect(isPhone({ touch: true, width: 1024, height: 1366 })).toBe(false)
    // A narrow window of a computer is not a phone.
    expect(isPhone({ touch: false, width: 390, height: 844 })).toBe(false)
    expect(sizeOfKind('deck', phone)).toBe('9:16')
    expect(sizeOfKind('deck', false)).toBe('16:9')
    expect(sizeOfKind('reel', false)).toBe('9:16')
    expect(sizeOfKind('reel', true)).toBe('9:16')
  })
  it('no two agents share a circle', () => {
    expect(new Set(CREW_LIST.map(c => c.radius)).size).toBe(CREW_LIST.length)
    expect(Math.max(...SPEC.ORBIT_RADIUS_PC)).toBeLessThanOrEqual(100)
    expect(new Set(SPEC.ORBIT_TURN_S).size).toBe(1)
    expect(SPEC.ORBIT_START_DEG[0] - SPEC.ORBIT_START_DEG[1]).toBe(90)
    expect(SPEC.ORBIT_START_DEG[1] - SPEC.ORBIT_START_DEG[2]).toBe(90)
    expect(SPEC.ORBIT_START_DEG[2] - SPEC.ORBIT_START_DEG[3]).toBe(90)
  })
  it('the paper panel has one home', () => {
    expect(SPEC.PAPER_IN).toBe('scientist')
    expect(SPEC.CREW[3]).toBe(SPEC.PAPER_IN)
    expect(SPEC.CREW_NAMES[3]).toBe('Scientist')
    expect(crewOf('scientist')).toBe('scientist')
  })
  it('a finger catches a flying agent', () => {
    expect(SPEC.BODY_PX).toBeGreaterThanOrEqual(44)
  })
  it('a holiday drawing is strokes and nothing else', () => {
    for (const art of Object.values(HOLIDAY_ART))
      for (const d of art.slice(1).split('|'))
        expect(d).toMatch(/^\*?[Mm][MmLlHhVvAaCcSsQqTtZz0-9 .,-]+$/)
  })
})
