import { describe, expect, it } from 'vitest'
import * as SPEC from './room-commons.gen'
import {
  counts,
  jobSeen,
  mayOpenJob,
  mayShare,
  mayTake,
  mayWithdraw,
  sharesLeft,
  sizeFits,
} from './room-commons.logic'

describe('room-commons.t27, its own tests', () => {
  it('the owner of a room decides what leaves it and every member takes', () => {
    expect(mayShare(false, false)).toBe(false)
    expect(mayShare(true, false)).toBe(true)
    expect(mayShare(false, true)).toBe(true)
    expect(mayTake(true)).toBe(true)
    expect(mayTake(false)).toBe(false)
  })
  it('only its author or an admin takes a work back', () => {
    expect(mayWithdraw(false, false)).toBe(false)
    expect(mayWithdraw(true, false)).toBe(true)
    expect(mayWithdraw(false, true)).toBe(true)
  })
  it('a job of the server is common after an admin opened it', () => {
    expect(mayOpenJob(false)).toBe(false)
    expect(mayOpenJob(true)).toBe(true)
    expect(jobSeen(false, false)).toBe(false)
    expect(jobSeen(false, true)).toBe(true)
    expect(jobSeen(true, false)).toBe(true)
  })
  it('a work is one file of a bounded size', () => {
    expect(SPEC.WORDS).toHaveLength(SPEC.KINDS.length)
    expect(SPEC.ENDS).toHaveLength(SPEC.KINDS.length)
    expect(sizeFits(0)).toBe(false)
    expect(sizeFits(1)).toBe(true)
    expect(sizeFits(SPEC.TEXT_MAX)).toBe(true)
    expect(sizeFits(SPEC.TEXT_MAX + 1)).toBe(false)
    expect(sharesLeft(0)).toBe(true)
    expect(sharesLeft(SPEC.SHARES_PER_DAY)).toBe(false)
  })
  it('a work is counted when another person takes it for the first time', () => {
    expect(counts(false, false)).toBe(true)
    expect(counts(true, false)).toBe(false)
    expect(counts(false, true)).toBe(false)
  })
})
