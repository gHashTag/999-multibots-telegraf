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

export interface KeyStore {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}

/** SHA-256 hex: what the database holds in place of the key, as with a password. */
export function keyHash(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

const MAX_BODY = 4096 // t27-plumbing: a transport bound on a one-field body

/** The label is all a client sends, so a longer body is a mistake or an attack. */
async function labelOf(req: IncomingMessage): Promise<string> {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > MAX_BODY) return 'agent'
  }
  try {
    const label = JSON.parse(raw || '{}')?.label
    return String(label || 'agent').slice(0, 60)
  } catch {
    return 'agent'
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
  await pool.query(
    `CREATE TABLE IF NOT EXISTS agent_keys (
       key_hash text PRIMARY KEY,
       key_prefix text NOT NULL,
       telegram_id text NOT NULL,
       label text,
       created_at timestamptz NOT NULL DEFAULT now(),
       revoked boolean NOT NULL DEFAULT FALSE
     )`
  )
  const method = req.method || 'GET'

  if (method === 'POST') {
    const label = await labelOf(req)
    const key = 'tri_' + randomBytes(20).toString('hex')
    const prefix = key.slice(0, 12)
    await pool.query(
      `INSERT INTO agent_keys (key_hash, key_prefix, telegram_id, label)
       VALUES ($1, $2, $3, $4)`,
      [keyHash(key), prefix, telegramId, label]
    )
    const hint =
      'Сохраните ключ — он показан ОДИН раз. Подключение: X-Agent-Key к ' +
      `POST /mcp или /a2a. Отзыв: DELETE /api/agent/keys/${prefix}`
    // The field names are the ones the clients already read.
    return json(200, { ok: true, ключ: key, подсказка: hint }) // cyrillic-ok
  }

  if (method === 'GET') {
    const r = await pool.query(
      `SELECT key_prefix, label, created_at::text, revoked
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
