import { describe, expect, it } from 'vitest'

/**
 * WHAT THE ROUTER JUDGES A PERSON TO BE.
 *
 * NavigationRouter.getUserAccessLevel fed STAFF scenes a hard `false` and
 * ADMIN scenes an env variable (SUPER_ADMINS) that is not part of the
 * deployment environment -- so the registry's own gates
 * (SceneRegistry.isSceneAccessible, `accessLevel === AccessLevel.ADMIN`)
 * never opened for real staff. Pinned here through the same private methods
 * the router itself consults, against the canonical id lists in
 * config/access.config.ts (pinned separately by access.config.test.ts).
 */
import { navigationRouter } from '@/navigation/NavigationRouter'
import { AccessLevel } from '@/navigation/SceneRegistry'
import {
  SUPER_ADMIN_ID,
  HAIM_GROUP_STAFF_IDS,
  METAMUSE_STAFF_IDS,
} from '@/navigation/config/access.config'

describe('the router resolves access levels from the canonical staff lists', () => {
  it('the super admin resolves ADMIN even with no SUPER_ADMINS env', () => {
    const before = process.env.SUPER_ADMINS
    delete process.env.SUPER_ADMINS
    try {
      const level = (navigationRouter as any).getUserAccessLevel(SUPER_ADMIN_ID)
      expect(level).toBe(AccessLevel.ADMIN)
    } finally {
      if (before !== undefined) process.env.SUPER_ADMINS = before
    }
  })

  it('every listed staff id resolves STAFF, not PUBLIC', () => {
    const staff = [...HAIM_GROUP_STAFF_IDS, ...METAMUSE_STAFF_IDS].filter(
      id => id !== SUPER_ADMIN_ID
    )
    expect(staff.length).toBeGreaterThan(0)
    for (const id of new Set(staff)) {
      expect((navigationRouter as any).isStaff(id)).toBe(true)
    }
  })

  it('an unknown person stays PUBLIC', () => {
    expect((navigationRouter as any).isStaff('999999999')).toBe(false)
    expect((navigationRouter as any).getUserAccessLevel('999999999')).toBe(
      AccessLevel.PUBLIC
    )
  })
})
