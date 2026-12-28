import { describe, expect, it } from 'vitest'
import * as SPEC from './crew-workshop.gen'

describe('crew-workshop.t27, its own tests', () => {
  it('only a listed, boxed and walled program gets a shell', () => {
    expect(SPEC.SHELL_NEEDS).toHaveLength(3)
    expect(SPEC.SHELL_AGENTS).toEqual(['dsh'])
  })
  it('of this machine only name lookup and the models', () => {
    expect(SPEC.OWN_PORTS).toEqual([53, 3131])
  })
  it('every repository has its three parts', () => {
    for (const part of [SPEC.REPO_NAMES, SPEC.REPO_SLUGS, SPEC.REPO_BRANCHES])
      expect(part).toHaveLength(SPEC.REPOS)
  })
  it('old work goes away', () => {
    expect(SPEC.RUNS_KEEP).toBeGreaterThanOrEqual(1)
    expect(SPEC.KEEP_HOURS).toBeGreaterThanOrEqual(1)
    expect(SPEC.DISK_MB).toBeLessThanOrEqual(4096)
  })
  it('a pull request is a draft and nothing is merged', () => {
    expect(SPEC.PR_DRAFT).toBe(true)
    expect(SPEC.PR_MERGES).toBe(false)
    expect(SPEC.PR_PREFIX).toBe('crew/')
  })
})
