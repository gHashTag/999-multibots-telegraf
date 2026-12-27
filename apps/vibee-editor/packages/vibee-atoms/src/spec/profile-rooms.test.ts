import { describe, expect, it } from 'vitest'
import { cardIn, markOf, ROOM_LIST, roomAt, tabsOf } from '../profile-rooms'
import * as SPEC from './profile-rooms.gen'

const at = (q: string) => roomAt(new URLSearchParams(q))

describe('profile-rooms.t27', () => {
  it('a phone shows every room at once', () => {
    expect(SPEC.ROOMS.length).toBeLessThanOrEqual(SPEC.ROOMS_MAX)
    expect(ROOM_LIST.map(markOf)).toEqual([...SPEC.ROOM_MARK])
  })
  it('nothing is without a room, and nothing stands in two', () => {
    expect(ROOM_LIST.flatMap(tabsOf).sort()).toEqual([...SPEC.TABS].sort())
    for (const c of SPEC.CARDS)
      expect(ROOM_LIST.filter(r => cardIn(c, r))).toHaveLength(1)
    for (const r of [...SPEC.TAB_ROOM, ...SPEC.CARD_ROOM])
      expect(ROOM_LIST).toContain(r)
  })
  it('an address opens the room of its section', () => {
    expect(at('')).toBe('work')
    expect(at('tab=agent')).toBe('agent')
    expect(at('tab=followers')).toBe('people')
    expect(at('room=money&tab=agent')).toBe('money')
    expect(at('room=nonsense&tab=nonsense')).toBe('work')
  })
})
