import { describe, expect, it } from 'vitest'
import { agentsFor, placeAfter, usernameOf, type Place } from '../team-rooms'
import * as SPEC from './team-rooms.gen'

describe('team-rooms.t27, its own tests', () => {
  it('a stranger learns nothing', () => {
    expect(SPEC.STRANGER_STATUS).toBe(404)
    expect(SPEC.INVITED_READS).toBe(false)
    expect(SPEC.HISTORY_FROM_JOIN).toBe(true)
  })
  it('every move has its three parts', () => {
    for (const part of [SPEC.FROM, SPEC.EVENT, SPEC.TO])
      expect(part).toHaveLength(SPEC.MOVES)
  })
  it('nobody becomes a member without saying yes', () => {
    for (const from of SPEC.PLACES)
      for (const event of SPEC.EVENT)
        if (from !== 'member' && placeAfter(from, event) === 'member')
          expect([from, event]).toEqual(['invited', 'accept'])
  })
  it('the agents that hold the server are not for everybody', () => {
    expect(agentsFor(false)).toEqual(['tri', 'builder'])
    expect(agentsFor(true)).toContain('dsh')
    expect(agentsFor(true)).not.toContain('queen')
    expect(agentsFor(false, 'queen')[0]).toBe('queen')
  })
  it('a finger fits a face', () => {
    expect(SPEC.FACE_PX).toBeGreaterThanOrEqual(44)
  })
})

describe('the way of a person', () => {
  it('invited, in, out, and back only by a new invitation', () => {
    let at: Place = 'none'
    for (const [event, to] of [
      ['accept', 'none'],
      ['invite', 'invited'],
      ['accept', 'member'],
      ['remove', 'removed'],
      ['accept', 'removed'],
      ['invite', 'invited'],
      ['decline', 'left'],
    ] as const) {
      at = placeAfter(at, event)
      expect(at).toBe(to)
    }
  })
  it('reads a username however it was pasted', () => {
    expect(usernameOf(' @Some_One ')).toBe('some_one')
    expect(usernameOf('https://t.me/some_one')).toBe('some_one')
    expect(usernameOf('+79990001122')).toBeNull()
    expect(usernameOf('a b')).toBeNull()
  })
})
