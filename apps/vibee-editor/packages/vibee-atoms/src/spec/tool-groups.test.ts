import { describe, expect, it } from 'vitest'
import * as SPEC from './tool-groups.gen'
import { answersHere, groupFits, groupShown } from './tool-groups.logic'

describe('tool-groups.t27, its own tests', () => {
  it('a group is never empty and never over the limit', () => {
    expect(groupFits(0)).toBe(false)
    expect(groupFits(1)).toBe(true)
    expect(groupFits(SPEC.TOOLS_PER_GROUP_MAX)).toBe(true)
    expect(groupFits(SPEC.TOOLS_PER_GROUP_MAX + 1)).toBe(false)
    for (const tools of SPEC.GROUP_TOOLS)
      expect(groupFits(tools.split(' ').length)).toBe(true)
  })
  it('a group answers only for its own tools', () => {
    expect(answersHere('mail', 'mail')).toBe(true)
    expect(answersHere('mail', 'money')).toBe(false)
    expect(answersHere('mail', '')).toBe(false)
  })
  it('an admin group is shown to admins only', () => {
    expect(groupShown(false, false)).toBe(true)
    expect(groupShown(true, false)).toBe(false)
    expect(groupShown(true, true)).toBe(true)
  })
})
