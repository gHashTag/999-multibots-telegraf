/**
 * THE MODERATION GATE, RENDER SIDE: NO MESSAGE LEAVES TO A CONTACT WITHOUT
 * THE OWNER'S MODERATION.
 *
 * Owner, 2026-12-08: "all outgoing messages to contacts go through moderation
 * only." On the bot the law lives at the one auto-send authorization point
 * (`crmProactive.pushCard` -> `takeModeratedAutoSend`); the render's
 * `autopilot-tools.ts` deliberately only LOOKS at the switch, because the
 * bot's cards were the only automated writes. They no longer are: the duet
 * (`crm-duet-tool.ts`) sends from the owner's own GramJS session straight to
 * a real person, and no bot sits in that loop. So the render now asks the
 * SAME question the bot asks, from the SAME compiled spec -- the spec of
 * record (src/spec/crm-autosend-moderation-gate.t27) and its t27c output are
 * vendored byte-for-byte beside this file, and the parity test compares them
 * against the bot's copies.
 *
 * THE LAW (the spec's, not a retelling): the gate opens only when the
 * environment switch is present and exactly the open word ("true") AND the
 * owner's autopilot answers yes AND the database actually answered. Junk,
 * "TRUE", "1", unset -- closed. A database that will not answer -- closed.
 * An expired window, an exhausted day -- closed. A closed gate never sends:
 * the caller receives a named refusal, so the run stops loudly instead of a
 * line leaving quietly.
 *
 * WHAT THIS DELIBERATELY DOES NOT DO: it does not spend the daily cap (the
 * bot's `takeAutopilotSend` owns that statement, and the render's twin file
 * keeps the bot's strings byte-for byte). It reads what is left and refuses
 * when nothing is; the bot's own sends keep the count true.
 */
import { envOpen } from '../spec/crm-autosend-moderation-gate.logic'
import { autopilotView, chosenLeads } from './autopilot-tools'

/** The refusal's name: a run status can match on it without parsing words. */
export const MODERATION_GATE_CLOSED = 'moderation_gate_closed'

/** The env word exactly as the spec's ENV_OPEN_WORD requires it. */
export function autosendSwitchState(): { set: boolean; exact: boolean } {
  const raw = process.env.CRM_AUTOSEND_ENABLED
  return { set: raw !== undefined, exact: raw === 'true' }
}

type Pool = {
  query(sql: string, params?: unknown[]): Promise<{ rows?: any[] }>
}

/**
 * May a message from the owner's session reach THIS person now?
 *
 * Everything unknown is closed: an absent pool, a database that will not
 * answer, a chosen list that cannot be read. Only a proven-open gate says
 * yes -- the same fail-closed shape the bot's law prescribes.
 */
export async function moderatedContactSendAllowed(
  pool: Pool | undefined | null,
  owner: string,
  lead: string
): Promise<boolean> {
  const { set, exact } = autosendSwitchState()
  if (!envOpen(set, exact)) return false
  if (!pool) return false
  try {
    const view = await autopilotView(pool, owner)
    if (!view.on) return false
    if (view.left_today <= 0) return false
    if (view.scope === 'chosen') {
      const leads = await chosenLeads(pool, owner)
      if (!leads.includes(String(lead))) return false
    }
    return true
  } catch {
    // An unknown answer is a closed gate -- the spec's own sentence.
    return false
  }
}

/**
 * The duet's send guard: throws the named refusal when the gate is closed.
 * The throw ends the turn the way any failed send does, and the run status
 * carries the reason -- a closed gate never produces a silent drop.
 */
export async function requireModeratedContactSend(
  ctx: { pool?: unknown; telegramId?: string | number } | undefined,
  to: string | number
): Promise<void> {
  const owner = String(ctx?.telegramId ?? '')
  const ok = await moderatedContactSendAllowed(
    ctx?.pool as Pool | undefined,
    owner,
    String(to)
  )
  if (ok) return
  throw new Error(
    `${MODERATION_GATE_CLOSED}: сообщение человеку ${String(to)} не отправлено -- ` +
      'исходящие сообщения контактам проходят только модерацию. Включите ' +
      'CRM_AUTOSEND_ENABLED="true" и автопилот (autopilot_set), чтобы ' +
      'открыть проход, или проведите строки через карточки-предложения.'
  )
}
