/**
 * WHO MAY OPEN THE BROWSER OF THE APP (spec: automation/browser-gate.t27).
 *
 * The pod is a real Chromium with a person's logins, so the broker answers to
 * the people of a list only. Until 2026-12-27 this file lived on the server
 * and not in the repository, and it knew only the signature of Telegram: in an
 * ordinary browser there is none, so the owner, signed in, got 401 on every
 * try. Who the person is comes from `personIdentity` (agent/routes.ts), which
 * takes the signature or the app's session and never an agent's key.
 */
import {
  LIST_SETTING,
  SERVER_KEY_OPENS,
  STATUS_CLOSED,
  STATUS_UNKNOWN,
} from '../spec/browser-gate.gen'

export const managersOf = (
  env: Record<string, string | undefined>
): ReadonlySet<string> =>
  new Set(
    (env[LIST_SETTING] ?? '')
      .split(',')
      .map(id => id.trim())
      .filter(id => /^\d{5,15}$/.test(id))
  )

/** Null: come in. Otherwise the answer, with a code the app turns into words. */
export function managerRefusal(
  person: string | null,
  serverKey: boolean,
  managers: ReadonlySet<string>
): { status: number; body: { ok: false; code: string; error: string } } | null {
  if (serverKey && SERVER_KEY_OPENS) return null
  if (!person)
    return {
      status: STATUS_UNKNOWN,
      body: { ok: false, code: 'unauthorized', error: 'sign in first' },
    }
  return managers.has(person)
    ? null
    : {
        status: STATUS_CLOSED,
        body: { ok: false, code: 'not_a_manager', error: 'not on the list' },
      }
}
