import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  claimInvite,
  forgetInviteTables,
  handleInvite,
  inviteView,
} from './invite'

/* On a real Postgres: FILES_DB is an empty database. */
const DB = process.env.FILES_DB
const quote = (v: unknown) =>
  v === null || v === undefined
    ? 'NULL'
    : typeof v === 'number'
      ? String(v)
      : `'${String(v).replace(/'/g, "''")}'`
const query = async (sql: string, params: unknown[] = []) => {
  const text = sql.replace(/\$(\d+)/g, (_, i) => quote(params[Number(i) - 1]))
  const gives = /^\s*select|returning/i.test(text)
  const out = execFileSync(
    'psql',
    [
      DB!,
      '-qAtX',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      gives ? `WITH q AS (${text}) SELECT json_agg(q) FROM q` : text,
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  ).toString()
  return { rows: gives ? (JSON.parse(out.trim() || 'null') ?? []) : [] }
}

describe.skipIf(!DB)('invitations, on a real database', () => {
  const db = { query }
  let base = ''
  const server = createServer(
    (q, s) =>
      void handleInvite(q, s, {
        db,
        who: r => String(r.headers['x-who'] ?? '') || null,
      })
  )
  beforeAll(async () => {
    forgetInviteTables()
    await query(
      'CREATE TABLE IF NOT EXISTS token_ledger (telegram_id text, delta int, kind text, created_at timestamptz DEFAULT now())'
    )
    await query(
      'CREATE TABLE users (telegram_id bigint, user_id text, inviter text, created_at timestamptz DEFAULT now())'
    )
    await query(
      `INSERT INTO users VALUES (1, 'u1', NULL, now() - interval '1 year'), (5, 'u5', 'u1', now() - interval '1 year'), (2, 'u2', NULL, now())`
    )
    await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => void server.close())
  const go = (path: string, agent = 'Mozilla/5.0 (iPhone)') =>
    fetch(base + path, { redirect: 'manual', headers: { 'user-agent': agent } })

  it('without a sign-in nobody sees a count and nobody is counted', async () => {
    expect((await fetch(`${base}/api/invite`)).status).toBe(401)
    expect(
      (await fetch(`${base}/api/invite/claim`, { method: 'POST', body: '{}' }))
        .status
    ).toBe(401)
  })
  it('a link leads into the app with its code, a person is counted and a machine is not', async () => {
    const { code, link } = await inviteView(db, '1')
    expect(link).toBe(`https://app.t27.ai/i/${code}`)
    const r = await go(`/i/${code}`)
    expect(r.headers.get('location')).toBe(
      `https://t.me/t27ai_bot?startapp=ref_${code}`
    )
    await go(`/i/${code}`, 'TelegramBot (like TwitterBot)')
    expect((await go('/i/zzzzzzzz')).headers.get('location')).toBe(
      'https://t.me/t27ai_bot'
    )
    expect((await inviteView(db, '1')).visits).toBe(1)
    expect((await inviteView(db, '1')).code).toBe(code)
  })
  it('one person is brought once, by one, and only a new one', async () => {
    const a = (await inviteView(db, '1')).code
    const b = (await inviteView(db, '9')).code
    expect(await claimInvite(db, '1', a)).toBe('own')
    expect(await claimInvite(db, '5', a)).toBe('not_new')
    expect(await claimInvite(db, '2', "x' OR 1=1")).toBe('unknown')
    const said = await fetch(`${base}/api/invite/claim`, {
      method: 'POST',
      headers: { 'x-who': '2' },
      body: JSON.stringify({ code: a }),
    })
    expect(await said.json()).toMatchObject({ claim: 'counted' })
    expect(await claimInvite(db, '2', b)).toBe('already')
  })
  it('a payment after the coming is counted, a gift is not', async () => {
    await query(
      `INSERT INTO token_ledger VALUES ('2', 10000, 'purchase'), ('2', 50, 'grant'), ('5', 700, 'purchase')`
    )
    expect(await inviteView(db, '1')).toMatchObject({
      people: 1,
      paid: 1,
      tokens: 10000,
      before: 1,
      reward: 0,
      last: [{ tokens: 10000 }],
    })
    expect(await inviteView(db, '9')).toMatchObject({
      people: 0,
      paid: 0,
      tokens: 0,
    })
  })
})
