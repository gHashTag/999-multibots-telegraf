/**
 * A PERSON'S OWN AGENT KEYS: issue, list, revoke.
 *
 *   POST   /api/agent/keys        {label?}  issues a key and shows it ONCE
 *   GET    /api/agent/keys                  the person's own, prefix and label only
 *   DELETE /api/agent/keys/:prefix          revokes one
 *
 * Only the SHA-256 of a key is stored. The file imports nothing of the agent,
 * so the small service beside the render server can carry it whole.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { isAgentRole } from './agent-roles'

type Json = Record<string, unknown>

export interface KeyStore {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}

/** SHA-256 hex: what the database holds in place of the key, as with a password. */
export function keyHash(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

const MAX_BODY = 4096 // t27-plumbing: a transport bound on a one-field body

/**
 * The role column did not exist when agent keys first shipped. Add it once per
 * process, backfill the old keys to owner (they already had the full surface),
 * and make new keys least-privilege by default (builder). A key issued after
 * this change can still be owner/ops explicitly.
 */
let schemaReady: Promise<void> | null = null
function ensureSchema(pool: KeyStore): Promise<void> {
  schemaReady ??= (async () => {
    await pool.query(`
       CREATE TABLE IF NOT EXISTS agent_keys (
          key_hash text PRIMARY KEY,
          key_prefix text NOT NULL,
          telegram_id text NOT NULL,
          label text,
          role text NOT NULL DEFAULT 'builder',
          created_at timestamptz NOT NULL DEFAULT now(),
          revoked boolean NOT NULL DEFAULT FALSE
        )
    `)
    await pool.query(
      'ALTER TABLE agent_keys ADD COLUMN IF NOT EXISTS role text'
    )
    await pool.query("UPDATE agent_keys SET role = 'owner' WHERE role IS NULL")
    await pool.query(
      "ALTER TABLE agent_keys ALTER COLUMN role SET DEFAULT 'builder'"
    )
    await pool.query('ALTER TABLE agent_keys ALTER COLUMN role SET NOT NULL')
  })()
  return schemaReady
}

interface KeyBody {
  label: string
  role: string
}

async function keyBody(req: IncomingMessage): Promise<KeyBody> {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > MAX_BODY) return { label: 'agent', role: 'builder' }
  }
  try {
    const parsed: unknown = JSON.parse(raw || '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      return { label: 'agent', role: 'builder' }
    const value = parsed as Json
    return {
      label: String(value.label ?? 'agent').slice(0, 60),
      role: isAgentRole(value.role) ? value.role : 'builder',
    }
  } catch {
    return { label: 'agent', role: 'builder' }
  }
}

/** `telegramId` is proven by the caller: a launch signature or a live session. */
export async function serveAgentKeys(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  pool: KeyStore
): Promise<void> {
  const json = (code: number, body: unknown) => {
    // The answer to POST holds the key itself.
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(body))
  }
  await ensureSchema(pool)
  const method = req.method || 'GET'

  if (method === 'POST') {
    const { label, role } = await keyBody(req)
    const key = 'tri_' + randomBytes(20).toString('hex')
    const prefix = key.slice(0, 12)
    await pool.query(
      `INSERT INTO agent_keys (key_hash, key_prefix, telegram_id, label, role)
       VALUES ($1, $2, $3, $4, $5)`,
      [keyHash(key), prefix, telegramId, label, role]
    )
    const hint =
      'Сохраните ключ — он показан ОДИН раз. Подключение: X-Agent-Key к ' +
      `POST /mcp или /a2a. Отзыв: DELETE /api/agent/keys/${prefix}`
    // The field names are the ones the clients already read.
    return json(200, {
      ok: true,
      ключ: key,
      роль: role,
      role,
      подсказка: hint,
    }) // cyrillic-ok
  }

  if (method === 'GET') {
    const r = await pool.query(
      `SELECT key_prefix, label, role, created_at::text, revoked
       FROM agent_keys WHERE telegram_id = $1 ORDER BY created_at DESC`,
      [telegramId]
    )
    return json(200, { ok: true, ключи: r.rows }) // cyrillic-ok: field name the clients read
  }

  if (method === 'DELETE') {
    const prefix = (req.url || '').split('?')[0].split('/').pop() || ''
    const r = await pool.query(
      `UPDATE agent_keys SET revoked = TRUE
       WHERE telegram_id = $1 AND key_prefix = $2 AND revoked = FALSE
       RETURNING key_prefix`,
      [telegramId, prefix]
    )
    return json(200, {
      ok: r.rows.length > 0,
      отозван: r.rows[0]?.key_prefix ?? null, // cyrillic-ok: field name the clients read
    })
  }

  return json(405, { ok: false, error: 'method_not_allowed' })
}
