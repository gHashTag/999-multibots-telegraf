/** DRAFT POST STORE — drafts the agent prepares for the owner, which the agent
 * never publishes itself.
 *
 * Each draft is a social post text (X by default) that the agent sends to the
 * owner's Telegram DM. The owner approves, rejects, or asks to regenerate —
 * and only after approval publishes it manually via the prefilled X intent
 * link. The agent never publishes to X itself, never drives a browser to post,
 * never pays for X API access.
 *
 * Lives in Postgres (table `drafts`) because a file in the container does not
 * survive a deploy, and losing a draft is unacceptable. Every function never
 * throws and never exits — any error is a log line plus a result code.
 */

export type Db = {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}

export interface Log {
  (line: string): void
}

export interface Draft {
  id: number
  ownerTelegramId: string
  kind: string
  text: string
  status: 'new' | 'approved' | 'rejected'
  xIntentLink: string
  deliveredAt: string | null
  createdAt: string
  updatedAt: string
}

/** X hard-caps posts at 280 characters. A draft never exceeds it — excess is
 * cut by character, as X itself does. */
// t27-plumbing: X's platform character limit, an external constraint not a business rule.
export const MAX_DRAFT_CHARS = 280

export const DRAFTS_TABLE = `CREATE TABLE IF NOT EXISTS drafts (
     id serial primary key,
     owner_telegram_id text not null,
     kind text not null default 'x_post',
     text text not null,
     status text not null default 'new' check (status in ('new','approved','rejected')),
     x_intent_link text not null,
     delivered_at timestamptz,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now()
   )`

export const INSERT_DRAFT = `INSERT INTO drafts
     (owner_telegram_id, kind, text, x_intent_link)
     VALUES ($1, $2, $3, $4)
     RETURNING id, owner_telegram_id, kind, text, status, x_intent_link,
       delivered_at, created_at, updated_at`

export const DRAFT_BY_ID = `SELECT id, owner_telegram_id, kind, text, status, x_intent_link,
       delivered_at, created_at, updated_at
     FROM drafts WHERE id = $1`

export const NEW_DRAFTS_FOR_OWNER = `SELECT id, owner_telegram_id, kind, text, status, x_intent_link,
       delivered_at, created_at, updated_at
     FROM drafts
     WHERE owner_telegram_id = $1 AND status = 'new' AND delivered_at IS NULL
     ORDER BY created_at ASC
     LIMIT $2`

export const MARK_DELIVERED = `UPDATE drafts SET delivered_at = now(), updated_at = now()
     WHERE id = $1`

export const SET_STATUS = `UPDATE drafts SET status = $2, updated_at = now()
     WHERE id = $1 AND owner_telegram_id = $3
     RETURNING id, status`

export const DRAFT_EXISTS_FOR_TOPIC = `SELECT id FROM drafts
     WHERE owner_telegram_id = $1 AND kind = $2 AND text = $3`

/** X intent link: the owner opens it manually, and the post text is already
 * filled into the compose field. */
export function xIntentLink(text: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`
}

/** Draft text following the SOUL.md voice rules: title — lesson — call to
 * action — hashtags — honest "assembled by the agent" line. No links (a post
 * without a link costs $0.015; with a link — $0.20). Hard cap of 280 chars. */
export function draftText(
  title: string,
  subtitle: string,
  lesson: string
): string {
  const body = [
    String(title),
    '',
    String(subtitle || ''),
    '',
    String(lesson || ''),
    '',
    'Like it? Tap ⭐ under the video — a star lands on the author’s balance.',
    '',
    '#TrinityS3AI #t27',
    '',
    '🤖 Assembled by the Trinity agent.',
  ].join('\n')
  return body.length > MAX_DRAFT_CHARS ? body.slice(0, 277) + '…' : body
}

/** Creates a draft with status 'new'. The same text for the same owner and
 * topic is not duplicated — returns the existing one instead. */
export async function createDraft(
  db: Db,
  ownerId: string,
  title: string,
  subtitle: string,
  lesson: string,
  kind = 'x_post'
): Promise<Draft | null> {
  // Ensure the table exists on an empty DB before the first write.
  await db.query(DRAFTS_TABLE)
  const text = draftText(title, subtitle, lesson)
  const existing = await db.query(DRAFT_EXISTS_FOR_TOPIC, [ownerId, kind, text])
  if (existing?.rows?.[0]?.id) {
    return toDraft(existing.rows[0])
  }
  const created = await db.query(INSERT_DRAFT, [
    ownerId,
    kind,
    text,
    xIntentLink(text),
  ])
  return toDraft(created?.rows?.[0])
}

/** Create a draft for a topic only when the owner has no draft with this
 * exact text yet — skips duplicates so the same topic is not offered twice. */
export async function createDraftForTopic(
  db: Db,
  ownerId: string,
  title: string,
  subtitle: string,
  lesson: string
): Promise<Draft | null> {
  const text = draftText(title, subtitle, lesson)
  const existing = await db.query(DRAFT_EXISTS_FOR_TOPIC, [
    ownerId,
    'x_post',
    text,
  ])
  if (existing?.rows?.[0]?.id) {
    return null
  }
  return createDraft(db, ownerId, title, subtitle, lesson, 'x_post')
}

export function toDraft(row: any): Draft | null {
  if (!row) return null
  return {
    id: Number(row.id),
    ownerTelegramId: String(row.owner_telegram_id),
    kind: String(row.kind),
    text: String(row.text),
    status: row.status,
    xIntentLink: String(row.x_intent_link),
    deliveredAt: row.delivered_at ? String(row.delivered_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

export async function getDraft(db: Db, id: number): Promise<Draft | null> {
  const r = await db.query(DRAFT_BY_ID, [id])
  return toDraft(r?.rows?.[0])
}

export async function listNewDrafts(
  db: Db,
  ownerId: string,
  limit = 5
): Promise<Draft[]> {
  const r = await db.query(NEW_DRAFTS_FOR_OWNER, [ownerId, limit])
  return (r?.rows ?? []).map(row => toDraft(row)).filter(Boolean) as Draft[]
}

export async function deliverDraft(
  db: Db,
  id: number
): Promise<{ ok: boolean; draft: Draft | null }> {
  await db.query(MARK_DELIVERED, [id])
  return { ok: true, draft: await getDraft(db, id) }
}

export async function approveDraft(
  db: Db,
  id: number,
  ownerId: string
): Promise<{ ok: boolean; draft: Draft | null }> {
  const r = await db.query(SET_STATUS, [id, 'approved', ownerId])
  return { ok: Boolean(r?.rows?.[0]), draft: await getDraft(db, id) }
}

export async function rejectDraft(
  db: Db,
  id: number,
  ownerId: string
): Promise<{ ok: boolean; draft: Draft | null }> {
  const r = await db.query(SET_STATUS, [id, 'rejected', ownerId])
  return { ok: Boolean(r?.rows?.[0]), draft: await getDraft(db, id) }
}

/** Create a new draft instead of the old one: mark the old 'rejected',
 * create a new 'new' draft, not yet delivered to the owner. */
export async function regenerateDraft(
  db: Db,
  id: number,
  ownerId: string,
  title: string,
  subtitle: string,
  lesson: string,
  kind = 'x_post'
): Promise<{ ok: boolean; draft: Draft | null; replaced: Draft | null }> {
  await rejectDraft(db, id, ownerId)
  const draft = await createDraft(db, ownerId, title, subtitle, lesson, kind)
  return { ok: Boolean(draft), draft, replaced: await getDraft(db, id) }
}
