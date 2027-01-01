/** DRAFT DELIVERY TO THE OWNER'S DM — "drafts to DM for approval".
 *
 * Mirrors src/channel-delivery.ts: logic in src/ (visible to tsc), never
 * throws and never exits, per-day quota counted from the DB, not a file.
 *
 * One pass:
 *   1. If DRAFTS_TO_DM is not '1' — dry run, nothing sent (off by default;
 *      the owner enables it deliberately).
 *   2. Reads drafts with status 'new' that are not yet delivered
 *      (delivered_at IS NULL), for OWNER_TELEGRAM_ID only — nobody else gets
 *      a draft.
 *   3. Sends each via the injectable `send(chatId, text)` function — tests
 *      substitute it and never touch the network.
 *   4. After a successful send sets delivered_at — the same draft is never
 *      delivered twice.
 *
 * The message contains: the draft text, an X intent link (the owner opens it
 * and publishes manually), and three actions — approve / reject / regenerate.
 * Afterwards the draft status in table `drafts` is 'new' / 'approved' /
 * 'rejected'. The agent publishes nothing itself.
 */

import fs from 'node:fs'
import path from 'node:path'
import { xIntentLink, createDraft, type Draft, DRAFTS_TABLE } from './drafts'
import { createDraftForTopic } from './drafts'
import { telegramApiFor } from './telegram-api'

export type Db = {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}

export interface Log {
  (line: string): void
}

export interface DraftRow {
  id: number
  ownerTelegramId: string
  text: string
  xIntentLink: string
}

export interface SendResult {
  ok: boolean
  error?: string
}

export interface DeliveryOutcome {
  dryRun: boolean
  reason: string
  sent: number
  failed: number
  pending: number
  skipped: number
}

export type SendMessage = (input: {
  chatId: string
  text: string
}) => Promise<SendResult>

/**
 * The daemon's delivery sender: Telegram sendMessage via the channel bot's
 * token. Guarded to the owner's DM — a forged chat id in a drafts row must
 * not turn a private review draft into a message to a third party, so the
 * chat is checked against OWNER_TELEGRAM_ID before any network call.
 */
export function draftSender(
  env: Record<string, string | undefined>
): SendMessage {
  return async ({ chatId, text }) => {
    const owner = env.OWNER_TELEGRAM_ID ?? ''
    if (!owner || String(chatId) !== String(owner)) {
      return { ok: false, error: 'draft chat is not the owner — refusing' }
    }
    const token = env.TELEGRAM_CHANNEL_BOT_TOKEN ?? ''
    if (!token) {
      return { ok: false, error: 'no bot token for draft delivery' }
    }
    try {
      const r = await fetch(`${telegramApiFor(token)}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: true,
        }),
      })
      const j = await r.json().catch(() => null)
      return j?.ok
        ? { ok: true }
        : { ok: false, error: String(j?.description ?? `http ${r.status}`) }
    } catch (e) {
      return { ok: false, error: String(e).slice(0, 120) }
    }
  }
}

export const ENV_NAMES = {
  gate: ['DRAFTS_TO_DM'],
  owner: ['OWNER_TELEGRAM_ID'],
} as const

/** One draft per pass. The autopilot ticks every 30 minutes, so a per-pass
 * limit of 1 without a daily quota would grow to 48 per day. */
// t27-plumbing: per-pass safety ceiling, an implementation choice not a business rule.
export const DEFAULT_MAX_PER_RUN = 1
/** Off by default: the owner enables DRAFTS_TO_DM=1 when ready to review
 * drafts. */
export const DEFAULT_GATE = '0'

type Env = Record<string, string | undefined>

function pick(
  names: readonly string[],
  env: Env
): { name: string; value: string } {
  for (const name of names) {
    const value = (env[name] || '').trim()
    if (value) return { name, value }
  }
  return { name: '', value: '' }
}

export interface DraftConfig {
  gate: boolean
  owner: string
}

export function readConfig(env: Env = process.env): DraftConfig {
  const gate = pick(ENV_NAMES.gate, env)
  const owner = pick(ENV_NAMES.owner, env)
  return { gate: gate.value === '1', owner: owner.value }
}

/** Message text to the owner: draft + X intent link + three actions. */
export function draftMessage(draft: DraftRow): string {
  return [
    'Draft X post (not published by the agent):',
    '',
    draft.text,
    '',
    'Publish on X (opens in your browser, you press "Publish"):',
    draft.xIntentLink,
    '',
    'Actions: approve — reject — regenerate.',
    'The draft is not published without your approval.',
  ].join('\n')
}

export const SELECT_NEW_DRAFTS = `SELECT id, owner_telegram_id, text, x_intent_link
     FROM drafts
     WHERE owner_telegram_id = $1 AND status = 'new' AND delivered_at IS NULL
     ORDER BY created_at ASC
     LIMIT $2`

export const COUNT_NEW_DRAFTS = `SELECT count(*)::int AS n
     FROM drafts
     WHERE owner_telegram_id = $1 AND status = 'new' AND delivered_at IS NULL`

export const MARK_DELIVERED = `UPDATE drafts SET delivered_at = now()
     WHERE id = $1`

export async function deliverDrafts(opts: {
  db: Db | null
  log: Log
  env?: Env
  send?: SendMessage
}): Promise<DeliveryOutcome> {
  const { db, log } = opts
  const env = opts.env || process.env
  const send = opts.send
  const cfg = readConfig(env)

  if (!cfg.gate) {
    const reason = 'drafts: DRAFTS_TO_DM not enabled — sending nothing'
    log(reason)
    return outcome({ dryRun: true, reason })
  }
  if (!db) {
    const reason = env.DATABASE_URL
      ? 'drafts: database not open — sending nothing'
      : 'drafts: no DATABASE_URL — sending nothing'
    log(reason)
    return outcome({ dryRun: true, reason })
  }
  if (!cfg.owner) {
    const reason = `drafts: owner not defined (${ENV_NAMES.owner.join(' / ')}) — sending nothing`
    log(reason)
    return outcome({ dryRun: true, reason })
  }
  // Ensure the table exists on an empty DB before the first write.
  await db.query(DRAFTS_TABLE)
  if (!send) {
    const reason = 'drafts: send function not passed — sending nothing'
    log(reason)
    return outcome({ dryRun: true, reason })
  }

  const pendingRes = await db.query(COUNT_NEW_DRAFTS, [cfg.owner])
  const pending = Number(pendingRes?.rows?.[0]?.n) || 0
  if (pending === 0) {
    const reason = 'drafts: nothing new — nothing to deliver'
    log(reason)
    return outcome({ reason, pending })
  }

  const rows = (
    await db.query(SELECT_NEW_DRAFTS, [cfg.owner, DEFAULT_MAX_PER_RUN])
  )?.rows as any[]
  const drafts = (rows ?? []).map((row: any) => ({
    id: Number(row.id),
    ownerTelegramId: String(row.owner_telegram_id),
    text: String(row.text),
    xIntentLink: String(row.x_intent_link),
  }))
  if (!drafts.length) {
    return outcome({
      reason: 'drafts: nothing new — nothing to deliver',
      pending,
    })
  }

  let sent = 0
  let failed = 0
  for (const draft of drafts) {
    if (sent + failed >= DEFAULT_MAX_PER_RUN) break
    const message = draftMessage(draft)
    const res = await send({ chatId: draft.ownerTelegramId, text: message })
    if (res.ok) {
      await db.query(MARK_DELIVERED, [draft.id])
      sent++
      log(`draft: delivered to owner (id ${draft.id})`)
    } else {
      failed++
      log(
        `draft: not delivered (id ${draft.id}): ${String(res.error).slice(0, 160)}`
      )
      break
    }
  }

  const skipped = Math.max(0, pending - sent)
  if (skipped)
    log(`draft: ${skipped} left in queue (pass cap ${DEFAULT_MAX_PER_RUN})`)
  return outcome({
    reason: `delivered ${sent}, failed ${failed}`,
    sent,
    failed,
    pending,
    skipped,
  })
}

function outcome(o: Partial<DeliveryOutcome>): DeliveryOutcome {
  return {
    dryRun: false,
    reason: '',
    sent: 0,
    failed: 0,
    pending: 0,
    skipped: 0,
    ...o,
  }
}

/** One autopilot pass: create one draft from the next topic in
 * loop/topics.json (skipping topics that already have a draft) and deliver it
 * to the owner. Called from agent-autopilot.ts next to channelTick. */
export async function draftTick(opts: {
  db: Db | null
  log: Log
  env?: Env
  send?: SendMessage
}): Promise<DeliveryOutcome> {
  const { db, log } = opts
  const env = opts.env || process.env
  const cfg = readConfig(env)
  if (!cfg.gate || !cfg.owner || !db) {
    return deliverDrafts({ db, log, env, send: opts.send })
  }

  const LOOP_DIR = env.LOOP_DIR || path.resolve(process.cwd(), '../../../loop')
  const TOPICS_FILE = path.join(LOOP_DIR, 'topics.json')
  let topics: Array<{ title: string; subtitle?: string; lesson?: string }> = []
  try {
    const raw = JSON.parse(fs.readFileSync(TOPICS_FILE, 'utf8'))
    if (Array.isArray(raw)) topics = raw
  } catch {
    // no topics file — no draft from the queue this pass
  }

  let created: Draft | null = null
  for (const topic of topics) {
    created = await createDraftForTopic(
      db,
      cfg.owner,
      topic.title,
      topic.subtitle ?? '',
      topic.lesson ?? ''
    )
    if (created) break // one draft per pass
  }

  if (!created) {
    log('draft: no new topic for a draft')
    return outcome({ reason: 'no new topic', pending: 0 })
  }
  log(`draft: created «${created.text.slice(0, 40)}…» (id ${created.id})`)

  return deliverDrafts({ db, log, env, send: opts.send })
}
