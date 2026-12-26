/**
 * The thin host of kit-controls.t27: a role of the kit as the class that draws
 * it (player/src/components/Kit/controls.css).
 */
import { ROLES } from './spec/kit-controls.gen'

export type KitRole = (typeof ROLES)[number]

export const KIT_ROLES: readonly KitRole[] = ROLES

export const kitClass = (role: KitRole, extra?: string): string =>
  extra ? `kit-${role} ${extra}` : `kit-${role}`
