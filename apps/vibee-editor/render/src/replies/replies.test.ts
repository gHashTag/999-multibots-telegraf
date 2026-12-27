import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  forgetReplyTables,
  handleReplies,
  replyTick,
  type ReplyDeps,
} from './replies'
import type { Waiting } from './telegram'

/* On a real Postgres: FILES_DB is an empty database. Telegram and the model are stand-ins. */
const DB = process.env.FILES_DB
const quote = (v: unknown) =>
  v === null || v === undefined
    ? 'NULL'
    : typeof v === 'number' || typeof v === 'boolean'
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
const answer = JSON.stringify({
  answer: true,
  reply: 'Hello. When do you need it?',
  title: 'A chip for a sensor',
  slides: [
    { head: 'Now', text: 'A sensor.' },
    { head: 'How', text: 'One spec.' },
    { head: 'Next', text: 'Tell the pins.' },
  ],
})
const deck = 'A'.repeat(40)
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 1]).toString('base64')

describe.skipIf(!DB)(
  'answers ready before they are asked for, on a real database',
  () => {
    let people: Waiting[] = []
    let says = answer
    const sent: { who: string; peer: string; text: string; picture: number }[] =
      []
    let moved = false
    const told: string[] = []
    const deps: ReplyDeps = {
      db: { query },
      who: r => String(r.headers['x-who'] ?? '') || null,
      think: async () => ({ ok: true, text: says }),
      tell: async (_w, t) => told.push(t),
      code: async () => 'abcdefgh',
      telegram: {
        waiting: async (_w, known, max) =>
          people.filter(p => !known(p)).slice(0, max),
        send: async (who, peer, _last, x) => {
          if (moved) return null
          sent.push({
            who,
            peer,
            text: x.text,
            picture: x.picture?.length ?? 0,
          })
          return 77
        },
      },
    }
    let base = ''
    const server = createServer((q, s) => void handleReplies(q, s, deps))
    beforeAll(async () => {
      forgetReplyTables()
      await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/replies`
    })
    afterAll(() => void server.close())
    const call = async (body?: unknown, who = '1') => {
      const r = await fetch(base, {
        method: body ? 'POST' : 'GET',
        headers: { 'x-who': who },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      return { status: r.status, ...((await r.json()) as any) }
    }
    const person = (peer: string, last: number): Waiting => ({
      peer,
      name: 'Ann',
      username: 'ann',
      last,
      lines: [{ out: false, text: 'How much is a chip?' }],
    })

    it('nobody is looked at before the owner starts it', async () => {
      people = [person('5', 10)]
      expect((await call(undefined, '')).status).toBe(401)
      await replyTick(deps)
      expect(await call()).toMatchObject({ on: false, drafts: [] })
    })
    it('a draft is made with a presentation, once for one word of theirs, and nothing is sent', async () => {
      await query(`INSERT INTO reply_desks (owner, is_on) VALUES ('1', true)`)
      await replyTick(deps)
      await replyTick(deps)
      const v = await call({ do: 'look' })
      expect(v.drafts).toHaveLength(1)
      expect(v.drafts[0]).toMatchObject({
        name: 'Ann',
        state: 'ready',
        title: 'A chip for a sensor',
      })
      expect(v.drafts[0].slides).toHaveLength(3)
      expect(told).toHaveLength(1)
      expect(sent).toEqual([])
    })
    it('their next word replaces the draft', async () => {
      people = [person('5', 11)]
      const v = await call({ do: 'look' })
      expect(v.drafts).toHaveLength(1)
    })
    it('a press sends one letter with the picture and a counted link, two presses do not send two', async () => {
      const id = (await call()).drafts[0].id
      expect(
        await call({ do: 'send', id, text: 'x', deck }, '2')
      ).toMatchObject({ status: 409 })
      const both = await Promise.all(
        [1, 2].map(() =>
          call({ do: 'send', id, text: 'My words', deck, picture: jpeg })
        )
      )
      expect(both.map(b => b.status).sort()).toEqual([200, 409])
      expect(sent).toHaveLength(1)
      expect(sent[0]).toMatchObject({ who: '1', peer: '5', picture: 4 })
      const url = sent[0].text.split('\n').pop()!
      expect(sent[0].text.startsWith('My words')).toBe(true)
      const open = (agent: string) =>
        fetch(base.replace('/api/replies', new URL(url).pathname), {
          redirect: 'manual',
          headers: { 'user-agent': agent },
        })
      expect((await open('Mozilla/5.0')).headers.get('location')).toBe(
        `https://app.t27.ai/gift.html?size=1080x1350&ref=abcdefgh#${deck}`
      )
      await open('TelegramBot (like TwitterBot)')
      expect((await call()).went[0]).toMatchObject({ state: 'sent', opens: 1 })
    })
    it('a talk that moved on is not answered with an old draft', async () => {
      people = [person('6', 20)]
      const id = (await call({ do: 'look' })).drafts[0].id
      moved = true
      expect(await call({ do: 'send', id, text: 'late', deck })).toMatchObject({
        ok: false,
        error: 'moved',
        drafts: [],
      })
      expect(sent).toHaveLength(1)
    })
    it('a family talk is left alone and is not asked about again', async () => {
      says = '{"answer": false, "why": "family"}'
      people = [person('7', 30)]
      expect(await call({ do: 'look' })).toMatchObject({ drafts: [] })
      says = answer
      expect(await call({ do: 'look' })).toMatchObject({ drafts: [] })
    })
  }
)
