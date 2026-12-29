import {
  doorId,
  doorOf,
  type Door,
  type DoorId,
} from '../../../packages/vibee-atoms/src/welcome-doors'

/**
 * WHICH ENTRANCE THE PERSON CAME THROUGH, kept until they are in: the sign-in
 * and the road speak to a broker as a broker. The doors are the spec's
 * (automation/welcome-doors.t27); this only remembers one of its names.
 */
export const KEY = 'welcome:door'

export function rememberDoor(id: DoorId): void {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // Private mode: the general entrance is shown instead.
  }
}

export function currentDoor(): Door {
  let kept: string | null = null
  try {
    kept = localStorage.getItem(KEY)
  } catch {
    // As above.
  }
  return doorOf(doorId(kept) ?? 't27')
}
