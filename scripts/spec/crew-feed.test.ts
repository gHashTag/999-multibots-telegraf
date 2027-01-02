import { describe, expect, it } from 'vitest'
import { EVERY_MIN, ADD_MAX, LOOK_S, ONE_S, OPEN_MAX } from './crew-feed.gen'
import { broke, green, itch, room } from './crew-feed.logic'

describe('automation/crew-feed.t27', () => {
  it('a full desk gets nothing and an empty one gets no flood', () => {
    expect(room(OPEN_MAX)).toBe(0)
    expect(room(OPEN_MAX + 5)).toBe(0)
    expect(room(0)).toBe(ADD_MAX)
    expect(room(OPEN_MAX - 1)).toBe(1)
  })
  it('blocked and empty are not green', () => {
    expect(green(false, 3, 0)).toBe(true)
    expect(green(true, 0, 0)).toBe(false)
    expect(green(false, 0, 0)).toBe(false)
    expect(green(false, 3, 1)).toBe(false)
  })
  it('a broken spec is given out once', () => {
    expect(itch(true, 0, false)).toBe(true)
    expect(itch(false, 1, false)).toBe(true)
    expect(itch(true, 0, true)).toBe(false)
    expect(itch(false, 0, false)).toBe(false)
  })
  it('only the loss of green stops the desk', () => {
    expect(broke(true, false)).toBe(true)
    expect(broke(true, true)).toBe(false)
    expect(broke(false, false)).toBe(false)
    expect(broke(false, true)).toBe(false)
  })
  it('a turn ends before the next one begins', () => {
    expect(LOOK_S + ONE_S).toBeLessThan(EVERY_MIN * 60)
  })
})
