import { describe, expect, it } from 'vitest'
import * as SPEC from './room-queen.gen'
import { may, mayReadFor, speaks, stageOf, urgency } from './room-queen.logic'

const { S_BUILD, S_CHECK, S_READ, S_JUDGE, S_LAND, C_NONE, C_GREEN, C_RED } =
  SPEC

describe('room-queen.t27, its own tests', () => {
  it('a link stands at the first stage that is not golden', () => {
    expect(stageOf(true, C_GREEN, true, false, false)).toBe(S_BUILD)
    expect(stageOf(false, C_NONE, true, false, false)).toBe(S_CHECK)
    expect(stageOf(false, C_RED, true, false, false)).toBe(S_CHECK)
    expect(stageOf(false, C_GREEN, false, false, false)).toBe(S_READ)
    expect(stageOf(false, C_GREEN, true, true, false)).toBe(S_JUDGE)
    expect(stageOf(false, C_GREEN, true, false, true)).toBe(S_JUDGE)
    expect(stageOf(false, C_GREEN, true, false, false)).toBe(S_LAND)
    expect(SPEC.STAGES).toHaveLength(S_LAND + 1)
  })
  it('a red main comes first and then what is nearest to the end', () => {
    const all = [
      urgency(true, S_BUILD, C_NONE),
      urgency(false, S_LAND, C_GREEN),
      urgency(false, S_READ, C_GREEN),
      urgency(false, S_CHECK, C_RED),
      urgency(false, S_CHECK, C_NONE),
    ]
    expect([...all].sort((a, b) => b - a)).toEqual(all)
  })
  it('money, keys, deleting, messages and the rules stay with the owner', () => {
    expect(SPEC.ACTS).toHaveLength(SPEC.LEVEL.length)
    for (const act of [
      'money',
      'keys',
      'delete data',
      'message people',
      'change the rules',
    ] as const)
      expect([act, may(SPEC.LEVEL[SPEC.ACTS.indexOf(act)], true)]).toEqual([
        act,
        false,
      ])
    expect([may(0, false), may(1, false), may(1, true)]).toEqual([
      true,
      false,
      true,
    ])
  })
  it('nobody accepts his own work', () => {
    expect(mayReadFor(true)).toBe(false)
    expect(mayReadFor(false)).toBe(true)
  })
  it('she speaks when something is new and not without end', () => {
    expect(speaks(true, 0)).toBe(true)
    expect(speaks(false, 0)).toBe(false)
    expect(speaks(true, SPEC.SAY_A_DAY)).toBe(false)
  })
})
