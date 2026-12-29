/**
 * An in-memory stand-in for the one table of a person's provider keys. It
 * understands exactly the statements contributor-keys-route.ts sends and
 * throws on any other, so a statement that forgets the person is noticed.
 */
export type KeyRow = {
  person: string
  provider: string
  sealed: string
  mask: string
  enabled: boolean
  state: string
  created_at: Date
  checked_at: Date | null
}

export function personKeysDb() {
  const rows: KeyRow[] = []
  const statements: Array<{ sql: string; params: unknown[] }> = []
  const find = (person: unknown, provider: unknown) =>
    rows.find(r => r.person === person && r.provider === provider)
  return {
    rows,
    statements,
    async query(sql: string, params: any[] = []) {
      statements.push({ sql, params })
      const text = sql.replace(/\s+/g, ' ').trim()
      if (!text.includes('person_provider_keys')) return { rows: [] as any[] }
      if (text.startsWith('CREATE TABLE')) return { rows: [] as any[] }
      if (text.startsWith('INSERT')) {
        const [person, provider, sealed, mask, state] = params
        const next = {
          person,
          provider,
          sealed,
          mask,
          state,
          enabled: true,
          created_at: new Date(),
          checked_at: new Date(),
        }
        const old = find(person, provider)
        if (old) Object.assign(old, next, { created_at: old.created_at })
        else rows.push(next)
        return { rows: [{ ...find(person, provider)! }] }
      }
      if (!/WHERE person = \$1/.test(text))
        throw new Error(`a statement without its person: ${text}`)
      if (text.startsWith('SELECT'))
        return {
          rows: rows.filter(r => r.person === params[0]).map(r => ({ ...r })),
        }
      const row = find(params[0], params[1])
      if (!row) return { rows: [] as any[] }
      if (text.startsWith('DELETE')) {
        rows.splice(rows.indexOf(row), 1)
      } else if (text.includes('SET enabled = $3')) {
        row.enabled = params[2]
      } else if (text.includes('SET state = $3')) {
        if (row.sealed !== params[3]) return { rows: [] as any[] }
        row.state = params[2]
        row.checked_at = new Date()
      } else throw new Error(`unknown statement: ${text}`)
      return { rows: [{ ...row }] }
    },
  }
}
