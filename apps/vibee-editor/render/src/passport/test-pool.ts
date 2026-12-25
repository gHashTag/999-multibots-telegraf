/**
 * A database for the passport tests that reads the SQL it is given.
 *
 * It holds no copy of any rule: the owner, the token and the switches filter
 * rows only because the statement names them, so dropping a condition from the
 * code changes what comes back here too. A statement it cannot read throws.
 *
 * PASSPORT_TEST_DATABASE_URL swaps it for a real Postgres; the same tests run.
 */
import type { Pool, Row } from './store'

type Test = (row: Row) => boolean

const defaults: Record<string, () => Row> = {
  digital_passports: () => ({
    issued_at: new Date(),
    paused: false,
    is_public: false,
    show_face: false,
    show_voice: false,
  }),
  passport_files: () => ({ created_at: new Date() }),
  passport_consents: () => ({
    id: Math.random(),
    granted_at: new Date(),
    revoked_at: null,
  }),
  passport_identity: () => ({ copied_url: null }),
  user_soul: () => ({ updated_at: new Date() }),
  users: () => ({}),
  lead_voices: () => ({}),
  assets: () => ({}),
}

/** What the unique indexes of the real tables refuse. */
const unique: Record<string, Array<(a: Row, b: Row) => boolean>> = {
  digital_passports: ['telegram_id', 'number', 'public_token'].map(
    c => (a: Row, b: Row) => a[c] === b[c]
  ),
  passport_files: [
    (a, b) => a.telegram_id === b.telegram_id && a.kind === b.kind,
  ],
  passport_consents: [
    (a, b) =>
      a.telegram_id === b.telegram_id &&
      a.kind === b.kind &&
      !a.revoked_at &&
      !b.revoked_at,
  ],
  passport_identity: [(a, b) => a.telegram_id === b.telegram_id],
}

function where(clause: string | undefined, params: unknown[]): Test {
  if (!clause) return () => true
  const tests = clause.split(/\s+AND\s+/).map((part): Test => {
    let m = /^(\w+)(?:::text)? = \$(\d+)$/.exec(part)
    if (m) {
      const [, col, n] = m
      return r => String(r[col]) === String(params[Number(n) - 1])
    }
    m = /^(\w+) = '([^']*)'$/.exec(part)
    if (m) {
      const [, col, value] = m
      return r => r[col] === value
    }
    m = /^(\w+) IS NULL$/.exec(part)
    if (m) {
      const [, col] = m
      return r => r[col] == null
    }
    m = /^(\w+)$/.exec(part)
    if (m) {
      const [, col] = m
      return r => Boolean(r[col])
    }
    throw new Error(`test pool cannot read the condition: ${part}`)
  })
  return r => tests.every(t => t(r))
}

function memoryPool(): Pool {
  const tables: Record<string, Row[]> = {}
  for (const t of Object.keys(defaults)) tables[t] = []
  return {
    async query(raw, params = []) {
      const sql = raw.replace(/\s+/g, ' ').trim()
      if (/^CREATE /.test(sql)) return { rows: [] }
      let m =
        /^INSERT INTO (\w+) \(([^)]+)\) VALUES \(([^)]+)\)(?: ON CONFLICT(?: \([^)]+\))? DO (NOTHING|UPDATE SET (.+)))?$/.exec(
          sql
        )
      if (m) {
        const [, table, cols, , action] = m
        const row = defaults[table]()
        cols.split(', ').forEach((c, i) => (row[c] = params[i]))
        const clash = tables[table].find(r =>
          (unique[table] ?? []).some(same => same(r, row))
        )
        if (!clash) tables[table].push(row)
        else if (!action) throw new Error('duplicate key')
        else if (action !== 'NOTHING') Object.assign(clash, row)
        return { rows: [] }
      }
      m =
        /^SELECT (.+?) FROM (\w+)(?: WHERE (.+?))?(?: ORDER BY granted_at DESC, id DESC)?(?: LIMIT 1)?$/.exec(
          sql
        )
      if (m) {
        const rows = tables[m[2]].filter(where(m[3], params))
        return { rows: rows.map(r => ({ ...r })) }
      }
      m = /^DELETE FROM (\w+) WHERE (.+)$/.exec(sql)
      if (m) {
        const test = where(m[2], params)
        tables[m[1]] = tables[m[1]].filter(r => !test(r))
        return { rows: [] }
      }
      m = /^UPDATE (\w+) SET (.+) WHERE (.+)$/.exec(sql)
      if (m) {
        const sets = m[2].split(/, (?=\w+ +=)/).map(s => {
          const [col, value] = s.split(/ += /)
          return [col.trim(), value] as const
        })
        for (const r of tables[m[1]].filter(where(m[3], params)))
          for (const [col, value] of sets) {
            const p = /^(?:COALESCE\()?\$(\d+)/.exec(value)
            if (value === 'NULL') r[col] = null
            else if (value === 'now()') r[col] = new Date()
            else if (p && value.startsWith('COALESCE'))
              r[col] = params[Number(p[1]) - 1] ?? r[col]
            else if (p) r[col] = params[Number(p[1]) - 1]
            else throw new Error(`test pool cannot read the value: ${value}`)
          }
        return { rows: [] }
      }
      throw new Error(`test pool cannot read: ${sql}`)
    },
  }
}

/** The tables other services own, as the passport meets them. */
export async function passportTestPool(): Promise<{
  pool: Pool
  close: () => Promise<void>
}> {
  const url = process.env.PASSPORT_TEST_DATABASE_URL
  if (!url) return { pool: memoryPool(), close: async () => undefined }
  const { Client } = (await import('pg')).default
  const client = new Client({ connectionString: url })
  await client.connect()
  // A temporary schema: nothing survives the connection.
  await client.query(`SET search_path TO pg_temp`)
  await client.query(`
    CREATE TEMP TABLE users (telegram_id bigint, voice_id_elevenlabs text);
    CREATE TEMP TABLE lead_voices (owner_id text, lead_id text, voice_id text);
    CREATE TEMP TABLE assets (telegram_id bigint, type text, public_url text)`)
  return { pool: client as unknown as Pool, close: () => client.end() }
}
