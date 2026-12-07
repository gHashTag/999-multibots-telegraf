/**
 * OWNER-ONLY MUTE TOOLS: the owner asks IN HIS OWN CHAT and the assistant
 * does it -- no clicking through CRM screens, no "you can do it in the UI".
 * The request that produced this file (owner, 2026-12-06): "turn off
 * the auto-reporter for Andrey", then "do it yourself" -- and the assistant of that day
 * could only point at the switch instead of flipping it, because
 * autopilot_set/autopilot_lead sit behind DIRECT_CALL_ONLY and there was NO
 * per-contact mute tool at all.
 *
 * Spec: crm-owner-mute.t27 (vendored beside this file). The laws it fixes:
 *   owner_turn_only  -- an OWNER turn only: a seller session AND not the
 *                       business surface. In a business DM ctx.telegramId is
 *                       the CLIENT; requireSeller(ctx) alone proves only
 *                       that SOME seller session exists, never that the
 *                       caller is the owner -- so the surface check below is
 *                       not decoration, it is the refusal.
 *   mute_row         -- a row exists, source='owner', owner_told_at set
 *                       (OWNER_TOLD_IMMEDIATELY: the owner asked here, so
 *                       the asking turn IS the telling).
 *   unmute_row       -- a row actually cleared; unmuting a client who was
 *                       never muted reports exactly that.
 *   autopilot_picks  -- the autopilot picks a chosen lead only when it is
 *                       chosen AND not muted; the shared gate
 *                       assistantMayReach already consults this table on
 *                       every send, so muting here silences the auto-reporter
 *                       the same minute.
 *
 * Refusals here are plain Error, not ToolRefusal: the closed
 * ToolRefusalCode union holds the SHARED GATES only (crm-tool-codes.test.ts);
 * a single tool's refusal is the open set, and the CRM screen words it as
 * tool_failed. The model reads the Russian sentence either way.
 */
import type { AgentTool, ToolContext } from './tools'
import { requireSeller } from './telegram-tools'
import { CLIENT_ID_PATTERN } from '../spec/crm-owner-mute.gen'
import { ownerTurnOnly, unmuteRow } from '../spec/crm-owner-mute.logic'
import { OPT_OUT_TABLE } from './assistant-opt-out'

const CLIENT_ID = new RegExp(CLIENT_ID_PATTERN)

/** source='owner': the OWNER asked (the client-asked path writes source='client' in the bot). */
const MUTE_UPSERT = `INSERT INTO assistant_opt_outs
  (owner_id, client_id, active, source, owner_told_at)
VALUES ($1, $2, true, 'owner', now())
ON CONFLICT (owner_id, client_id) DO UPDATE
  SET active = true, source = 'owner', owner_told_at = now(), resumed_at = NULL`

const MUTE_RELEASE = `UPDATE assistant_opt_outs
  SET active = false, resumed_at = now()
WHERE owner_id = $1 AND client_id = $2 AND active`

/** THE OWNER TURN GATE: seller session AND not a business (client-facing) surface. */
async function requireOwnerTurn(ctx?: ToolContext): Promise<void> {
  await requireSeller(ctx)
  if (!ownerTurnOnly(true, ctx?.surface === 'business')) {
    throw new Error(
      'not_owner_turn: Это слово клиента в бизнес-личке, а не твоё: глушить и отпускать ' +
        'ассистента может только владелец, в своём собственном чате.'
    )
  }
}

function checkClient(client: unknown): string {
  const id = String(client ?? '').trim()
  if (!CLIENT_ID.test(id)) {
    throw new Error('bad_client: client: telegram_id человека, только цифры.')
  }
  return id
}

export const OWNER_MUTE_TOOLS: AgentTool[] = [
  {
    name: 'crm_mute_client',
    description:
      'Заглушить ассистента в личке с одним клиентом по его telegram_id: ' +
      'ни автоответов, ни автопилота, ни автоотчётов этому человеку, пока ' +
      'заглушка стоит. Только из своего чата владельца.',
    parameters: {
      type: 'object',
      properties: {
        client: {
          type: 'string',
          description: 'telegram_id клиента, только цифры',
        },
      },
      required: ['client'],
      additionalProperties: false,
    },
    async handler(a: Record<string, any>, ctx?: ToolContext) {
      const owner = String(ctx?.telegramId ?? '')
      await requireOwnerTurn(ctx)
      const client = checkClient(a.client)
      await ctx!.pool.query(OPT_OUT_TABLE)
      const r = (await ctx!.pool.query(MUTE_UPSERT, [owner, client])) as {
        rowCount?: number | null
      }
      if ((r.rowCount ?? 0) < 1) {
        throw new Error(
          'db_no_row: база не подтвердила запись: ассистент в этом чате пока не заглушён, повтори.'
        )
      }
      return {
        muted: true,
        client,
        source: 'owner',
        note: 'Ассистент этому клиенту больше не пишет: ни сам, ни по автопилоту. Вернуть -- crm_unmute_client.',
      }
    },
  },
  {
    name: 'crm_unmute_client',
    description:
      'Вернуть ассистента в личку с клиентом после заглушения: снять ' +
      'заглушку по его telegram_id. Только для СВОЕГО чата владельца.',
    parameters: {
      type: 'object',
      properties: {
        client: {
          type: 'string',
          description: 'telegram_id клиента, только цифры',
        },
      },
      required: ['client'],
      additionalProperties: false,
    },
    async handler(a: Record<string, any>, ctx?: ToolContext) {
      const owner = String(ctx?.telegramId ?? '')
      await requireOwnerTurn(ctx)
      const client = checkClient(a.client)
      const r = (await ctx!.pool.query(MUTE_RELEASE, [owner, client])) as {
        rowCount?: number | null
      }
      const cleared = unmuteRow((r.rowCount ?? 0) > 0)
      return {
        muted: !cleared,
        client,
        note: cleared
          ? 'Ассистент снова отвечает этому клиенту сам.'
          : 'Этого клиента никто и не заглушал: ассистент там и так работает.',
      }
    },
  },
]
