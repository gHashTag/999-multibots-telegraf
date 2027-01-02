import { STORAGE_KEYS } from '@vibee/atoms'

/**
 * Read once, when the module loads, like RouteMemory's REMEMBERED. The welcome
 * page is a document of its own and writes the flag itself, so the next load of
 * the app reads it from storage.
 */
const welcomed = readWelcomed()

/**
 * Storage that cannot be read, or cannot be written, counts as "already
 * greeted": the flag could never stick, so a screen that could never be
 * dismissed for good would open on every launch. A full quota is the likely
 * case -- chats and drafts live in the same storage.
 */
function readWelcomed(): boolean {
  if (typeof window === 'undefined') return true
  try {
    if (window.localStorage.getItem(STORAGE_KEYS.welcomeSeen) !== null)
      return true
    window.localStorage.setItem(STORAGE_KEYS.welcomeSeen + ':probe', '1')
    window.localStorage.removeItem(STORAGE_KEYS.welcomeSeen + ':probe')
    return false
  } catch {
    return true
  }
}

/** True once this person has been greeted, in this session or an earlier one. */
export function isWelcomed(): boolean {
  return welcomed
}
