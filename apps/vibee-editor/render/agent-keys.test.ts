/**
 * A person's agent keys: what is stored, what is shown, whose they are.
 */
import { describe, expect, it } from 'vitest'
import { Readable } from 'node:stream'
import { keyHash, serveAgentKeys } from './src/agent/agent-keys'

type Row = {
  key_hash: string
  key_prefix: string
  telegram_id: string
  label: string
  revoked: boolean
}

/** Answers by the clauses of the query it is given, not by its own copy of the rule. */
function store() {
  const rows: Row[] = []
  return {
    rows,
    async query(sql: string, p: unknown[] = []) {
      if (/^\s*INSERT/.test(sql)) {
        const [key_hash, key_prefix, telegram_id, label] = p as string[]
        rows.push({ key_hash, key_prefix, telegram_id, label, revoked: false })
        return { rows: [] }
      }
      if (/^\s*CREATE/.test(sql)) return { rows: [] }
      const mine = /telegram_id = \$1/.test(sql)
      const named = /key_prefix = \$2/.test(sql)
      const hit = rows.filter(
        r =>
          (!mine || r.telegram_id === p[0]) && (!named || r.key_prefix === p[1])
      )
      if (/^\s*UPDATE/.test(sql)) hit.forEach(r => (r.revoked = true))
      return { rows: hit }
    },
  }
}

async function call(
  db: ReturnType<typeof store>,
  who: string,
  method: string,
  url = '/api/agent/keys',
  body = ''
) {
  const req = Object.assign(Readable.from(body ? [body] : []), { method, url })
  let status = 0
  let headers: Record<string, string> = {}
  let text = ''
  const res = {
    writeHead: (s: number, h: Record<string, string>) => {
      status = s
      headers = h
    },
    end: (t: string) => (text = t),
  }
  await serveAgentKeys(req as never, res as never, who, db)
  return { status, headers, text, body: JSON.parse(text) }
}

describe('agent keys', () => {
  it('shows a key once and stores only its hash', async () => {
    const db = store()
    const made = await call(db, '1', 'POST', undefined, '{"label":"my cursor"}')
    const key = made.body['ключ'] // cyrillic-ok: the wire field
    expect(key).toMatch(/^tri_[0-9a-f]{40}$/)
    expect(made.headers['Cache-Control']).toBe('no-store')
    expect(db.rows[0].key_hash).toBe(keyHash(key))
    expect(db.rows[0].label).toBe('my cursor')
    expect(JSON.stringify(db.rows)).not.toContain(key)
    expect((await call(db, '1', 'GET')).text).not.toContain(key)
  })

  it('lists and revokes only the keys of the person who asks', async () => {
    const db = store()
    await call(db, '1', 'POST')
    await call(db, '2', 'POST')
    const list = await call(db, '1', 'GET')
    expect(list.body['ключи']).toHaveLength(1) // cyrillic-ok: the wire field
    const foreign = db.rows[1].key_prefix
    const no = await call(db, '1', 'DELETE', `/api/agent/keys/${foreign}`)
    expect(no.body.ok).toBe(false)
    expect(db.rows[1].revoked).toBe(false)
    const yes = await call(db, '2', 'DELETE', `/api/agent/keys/${foreign}`)
    expect(yes.body.ok).toBe(true)
    expect(db.rows[1].revoked).toBe(true)
  })

  it('refuses other methods and survives a body that is not JSON', async () => {
    const db = store()
    expect((await call(db, '1', 'PUT')).status).toBe(405)
    await call(db, '1', 'POST', undefined, 'not json')
    expect(db.rows[0].label).toBe('agent')
  })
})
