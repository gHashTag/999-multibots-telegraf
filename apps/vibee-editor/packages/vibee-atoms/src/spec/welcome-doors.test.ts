import { describe, expect, it } from 'vitest'
import { doorId, doorOf, doorOfStart, doorPath } from '../welcome-doors'
import * as SPEC from './welcome-doors.gen'

describe('welcome-doors.t27, its own tests', () => {
  it('every door has its four lines', () => {
    expect(SPEC.DOOR_COUNT).toBe(3)
    expect(SPEC.LINES_PER_DOOR * SPEC.DOOR_COUNT).toBe(SPEC.LINES.length)
    for (const list of [
      SPEC.DOOR_IDS,
      SPEC.DOOR_NAMES,
      SPEC.DOOR_FOCUS,
      SPEC.DOOR_ICONS,
      SPEC.TITLES,
      SPEC.LEADS,
      SPEC.GIFTS,
      SPEC.SELL_HINTS,
    ])
      expect(list).toHaveLength(SPEC.DOOR_COUNT)
  })
  it('the stage stands longer than nothing and still moves', () => {
    expect(SPEC.STAGE_SLIDES).toBe(SPEC.LINES_PER_DOOR + 2)
    expect(SPEC.STAGE_HOLD_PCT * 2).toBeLessThan(100)
    expect(SPEC.STAGE_LETTER_MIN).toBeLessThan(SPEC.STAGE_LETTER_MAX)
  })
  it('our own door comes first', () => {
    expect(SPEC.DOOR_IDS[0]).toBe('t27')
  })
  it("the clients' doors are the broker's and the organiser's", () => {
    expect(SPEC.DOOR_IDS[1]).toBe('givel')
    expect(SPEC.DOOR_IDS[2]).toBe('goodtime')
  })
})

describe('the glue', () => {
  it('has every door in both languages', () => {
    for (const id of SPEC.DOOR_IDS) {
      const d = doorOf(id)
      expect(d.lines).toHaveLength(SPEC.LINES_PER_DOOR)
      expect(d.beats).toHaveLength(SPEC.LINES_PER_DOOR)
      for (const t of [
        d.cover,
        ...d.beats.map(b => b.text),
        d.title,
        d.lead,
        d.gift,
        d.sellHint,
        ...d.lines,
      ]) {
        expect(t.en).toMatch(/[A-Za-z]/)
        expect(t.ru).toMatch(/[А-Яа-я]/) // cyrillic-ok: the Russian text is there
      }
    }
    expect(doorOf('givel').lines[0].en).toContain('budget')
    expect(doorOf('goodtime').lines[0].en).toContain('guests')
  })
  it('opens a door by its start parameter and refuses any other name', () => {
    expect(doorOfStart('in_givel')).toBe('givel')
    expect(doorOfStart('in_nobody')).toBeNull()
    expect(doorOfStart('givel')).toBeNull()
    expect(doorId('GoodTime')).toBe('goodtime')
    expect(doorId('map')).toBeNull()
    expect(doorPath('givel')).toBe('/welcome/givel')
  })
})
