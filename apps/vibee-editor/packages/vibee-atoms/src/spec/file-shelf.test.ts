import { describe, expect, it } from 'vitest'
import * as SPEC from './file-shelf.gen'

describe('file-shelf.t27, its own tests', () => {
  it('a key for files may put and read its own, and nothing else', () => {
    expect(SPEC.KEY_MAY).toEqual(['put', 'list'])
    expect(SPEC.KEY_DAYS).toBeLessThanOrEqual(SPEC.KEY_DAYS_MAX)
  })
  it('the parts of the largest file fit', () => {
    expect(SPEC.PART_MAX * SPEC.PARTS_MAX).toBeGreaterThanOrEqual(SPEC.FILE_MAX)
    expect(SPEC.FILE_MAX).toBeLessThan(SPEC.PERSON_MAX)
    expect(SPEC.TYPES).toHaveLength(SPEC.MIMES.length)
  })
  it('a link is for one file and one hour', () => {
    expect(SPEC.LINK_USES).toBe(1)
    expect(SPEC.LINK_LIFE_S).toBe(3600)
  })
  it('the disk is never filled to the end', () => {
    expect(SPEC.FREE_MIN_PC).toBeGreaterThanOrEqual(5)
  })
})
