/**
 * WHO MAY OPEN THE PER-PERSON BROWSER.
 *
 * The browser tab is a manager-only surface on this deployment: the pod is
 * the person's own real Chromium with their logins, so handing one to an
 * arbitrary catalog visitor is a fail-closed violation, not a UX choice.
 * The allowlist lives in the environment (`BROWSER_MANAGER_IDS`, comma-
 * separated Telegram user ids) and an EMPTY or MISSING list denies everyone
 * -- silence must not look like permission.
 *
 * Agent-key callers are exempt: the key is a server-configured secret, so
 * whoever holds it is already inside the trust boundary (the agent acts for
 * the owner). Persons are judged by their verified Telegram identity, via
 * the same `verifiedTelegramId` the rest of the server trusts.
 */

export function managerIdsFromEnv(env: { BROWSER_MANAGER_IDS?: string }): Set<string> {
  const raw = (env.BROWSER_MANAGER_IDS || '').trim()
  if (!raw) return new Set()
  return new Set(
    raw
      .split(',')
      .map((v) => v.trim())
      .filter((v) => /^\d{2,}$/.test(v))
  )
}

export interface ManagerGateResult {
  /** true -- pass through to the browser broker. */
  allowed: boolean
  /** HTTP status to answer with when not allowed. */
  status: number
  /** Why, without secrets and without the initData itself. */
  reason: string
  /** The verified id (for the refusal log), when one was verified. */
  telegramId?: string
}

export function checkManagerAccess(
  req: { headers: Record<string, unknown> },
  verifiedTelegramId: (req: unknown) => string | null,
  hasAgentKey: (req: unknown) => boolean,
  managers: Set<string>
): ManagerGateResult {
  /* The agent door is a configured secret, not a person -- it keeps working. */
  if (hasAgentKey(req)) {
    return { allowed: true, status: 200, reason: 'agent key' }
  }
  const telegramId = verifiedTelegramId(req)
  if (!telegramId) {
    return {
      allowed: false,
      status: 401,
      reason: 'no verified Telegram identity',
    }
  }
  if (!managers.has(telegramId)) {
    return {
      allowed: false,
      status: 403,
      reason: 'not a manager',
      telegramId,
    }
  }
  return { allowed: true, status: 200, reason: 'manager', telegramId }
}
