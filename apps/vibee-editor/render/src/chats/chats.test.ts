import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { forgetChatTable, handleChats, itemOf, type ChatDeps } from './chats'

const item = (id: string, rev: number, more = {}) => ({
  id,
  kind: 'talk',
  at: 1000,
  rev,
  said: `asked ${id}`,
  text: `answer ${rev}`,
  after: 0,
  ...more,
})

describe('what may be kept', () => {
  it('an item of a known kind, with its time, and not a book', () => {
    expect(itemOf(item('a', 1))).not.toBeNull()
    expect(itemOf(item('a', 1, { kind: 'shell' }))).toBeNull()
    expect(itemOf(item('a b', 1))).toBeNull()
    expect(itemOf(item('a', 1, { at: 'now' }))).toBeNull()
    expect(itemOf(item('a', 1, { text: 'x'.repeat(400_001) }))).toBeNull()
  })
})

/* On a real Postgres, as rooms.test.ts: CHATS_DB is an empty database. */
const DB = process.env.CHATS_DB
const quote = (v: unknown) =>
  v === null || v === undefined
    ? 'NULL'
    : typeof v === 'number'
      ? String(v)
      : `'${String(v).replace(/'/g, "''")}'`
const query: ChatDeps['db']['query'] = async (sql, params = []) => {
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
    { stdio: ['ignore', 'pipe', 'ignore'] }
  ).toString()
  return { rows: gives ? (JSON.parse(out.trim() || 'null') ?? []) : [] }
}

describe.skipIf(!DB)(
  'chats are there after leaving, on a real database',
  () => {
    let base = ''
    const server = createServer((req, res) => {
      void handleChats(req, res, {
        db: { query },
        who: r => String(r.headers['x-who'] ?? '') || null,
      })
    })
    beforeAll(async () => {
      forgetChatTable()
      await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/chats`
    })
    afterAll(() => void server.close())
    const call = async (who: string, path = '', body?: unknown) => {
      const r = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        headers: who ? { 'x-who': who } : {},
        body: body ? JSON.stringify(body) : undefined,
      })
      return { status: r.status, ...((await r.json()) as any) }
    }
    const T = 'self~abcd1234'

    it('wrote, left, came back: the item is there, on another device too', async () => {
      expect((await call('')).status).toBe(401)
      await call('1', '', { thread: T, items: [item('a', 5)] })
      expect((await call('1', `?thread=${T}`)).items).toEqual([item('a', 5)])
      const { chats } = await call('1')
      expect(chats).toHaveLength(1)
      expect(chats[0]).toMatchObject({ thread: T, items: 1, title: 'asked a' })
    })
    it('the later change wins and an older device changes nothing', async () => {
      expect(
        (await call('1', '', { thread: T, items: [item('a', 3)] })).kept
      ).toBe(0)
      expect(
        (await call('1', '', { thread: T, items: [item('a', 9)] })).kept
      ).toBe(1)
      expect((await call('1', `?thread=${T}`)).items[0].text).toBe('answer 9')
    })
    it('nobody reads the chat of another person', async () => {
      expect((await call('2')).chats).toEqual([])
      expect((await call('2', `?thread=${T}`)).items).toEqual([])
      await call('2', '', { thread: T, do: 'hide' })
      expect((await call('1', `?thread=${T}`)).items).toHaveLength(1)
    })
    it('a run nobody shows gets a chat of its own, once', async () => {
      await query(
        'CREATE TABLE agent_runs (id TEXT PRIMARY KEY, owner TEXT, state TEXT, run JSONB, updated_at TIMESTAMPTZ DEFAULT now())'
      )
      await query(
        `INSERT INTO agent_runs (id, owner, state, run) VALUES ('0123456789abcdef01', '1', 'waiting', '{"goal":"ship it","lead":"tri"}')`
      )
      for (let i = 0; i < 2; i++) await call('1')
      const run = (await call('1')).chats.filter(
        (c: any) => c.title === 'ship it'
      )
      expect(run).toHaveLength(1)
      expect(run[0].thread).toBe('self~run0123456789ab')
      const [card] = (await call('1', `?thread=${run[0].thread}`)).items
      expect(card).toMatchObject({
        kind: 'run',
        run: '0123456789abcdef01',
        crew: 'tri',
      })
      expect((await call('2')).chats).toEqual([])
    })
    it('the card the device already had takes the place of the one made here', async () => {
      const mine = item('m', 7, { kind: 'run', run: '0123456789abcdef01' })
      await call('1', '', { thread: 'self~mine1', items: [mine] })
      const cards = (await call('1')).chats.map((c: any) => c.thread)
      expect(cards).toContain('self~mine1')
      expect(cards).not.toContain('self~run0123456789ab')
    })
    it('clearing hides and deletes nothing', async () => {
      await call('1', '', { thread: T, do: 'hide' })
      expect((await call('1', `?thread=${T}`)).items).toEqual([])
      const { rows } = await query(
        `SELECT count(*)::int AS n FROM chat_items WHERE thread = $1`,
        [T]
      )
      expect(rows[0].n).toBe(1)
    })
    it('a thread of a client, or a made up one, is refused', async () => {
      for (const thread of ['client:123', "self'--", 'self~A'])
        expect((await call('1', '', { thread, items: [] })).status).toBe(400)
    })
  }
)
