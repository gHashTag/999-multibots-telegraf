import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  PLAN_DAYS,
  topicAt,
} from '../../../packages/vibee-atoms/src/promo-factory'
import {
  choose,
  forgetPromoTables,
  handlePromo,
  promoTick,
  target,
  type PromoDeps,
} from './promo'
import { BUTTON, SUBJECTS, lessonSubject, type Lesson } from './words'

const DAY = 86_400_000
const lessons: Lesson[] = Array.from({ length: 90 }, (_, i) => ({
  id: `l${i}`,
  view: 'course',
  kind: 'lesson',
  t: `Lesson ${i}`,
  g: 'What you will know.',
  i: 'First thought. Second thought.',
  p: `course/l${i}`,
}))

describe('what is said', () => {
  it('every subject has three slides, a button, an address of ours and fits a caption', () => {
    for (const x of [...SUBJECTS, lessonSubject(lessons[0])]) {
      expect(x.slides).toHaveLength(3)
      expect(BUTTON[x.topic]).toBeTruthy()
      expect(x.to).toMatch(/^https:\/\/(t27\.ai|app\.t27\.ai|t\.me)\//)
      // A caption of Telegram without Premium holds 1024.
      expect(x.text.length).toBeLessThan(900)
    }
    expect(new Set(SUBJECTS.map(x => x.id)).size).toBe(SUBJECTS.length)
  })
  it('a month of turns repeats no lesson and keeps to the topic of the turn', () => {
    const said = new Map<string, number>()
    for (let n = 0; n < 150; n++) {
      const at = 1e12 + Math.floor(n / 5) * DAY
      const x = choose(n, at, said, lessons)
      expect(x.topic).toBe(topicAt(n))
      if (x.id.startsWith('lesson:')) expect(said.has(x.id)).toBe(false)
      said.set(x.id, at)
    }
  })
  it('a link of ours is tagged with its network, its kind and its post', () => {
    const u = new URL(
      target('https://t27.ai/ru/?lesson=a#v-b', {
        id: 7,
        kind: 'story',
        subject: 'lesson:a/b',
        from: 'telegram',
      })
    )
    expect(u.searchParams.get('utm_source')).toBe('telegram')
    expect(u.searchParams.get('utm_medium')).toBe('story')
    expect(u.searchParams.get('utm_campaign')).toBe('lesson-a-b')
    expect(u.searchParams.get('utm_content')).toBe('promo-7')
    expect(u.hash).toBe('#v-b')
  })
})

/* On a real Postgres, as chats.test.ts: PROMO_DB is an empty database. */
const DB = process.env.PROMO_DB
const quote = (v: unknown) =>
  v === null || v === undefined
    ? 'NULL'
    : typeof v === 'number' || typeof v === 'boolean'
      ? String(v)
      : Buffer.isBuffer(v)
        ? `'\\x${v.toString('hex')}'::bytea`
        : `'${String(v).replace(/'/g, "''")}'`
const query: PromoDeps['db']['query'] = async (sql, params = []) => {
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
    { stdio: ['ignore', 'pipe', 'pipe'] }
  ).toString()
  const rows = gives ? (JSON.parse(out.trim() || 'null') ?? []) : []
  for (const r of rows)
    if (typeof r.bytes === 'string')
      r.bytes = Buffer.from(r.bytes.slice(2), 'hex')
  return { rows }
}

describe.skipIf(!DB)('the factory on a real database', () => {
  let base = ''
  let now = Date.UTC(2027, 0, 5, 6, 0)
  const sent: { how: string; place: string; text: string; link: string }[] = []
  let refuse = ''
  const deps: PromoDeps = {
    db: { query },
    who: r => String(r.headers['x-who'] ?? '') || null,
    isAdmin: async w => w === '1',
    lessons: async () => lessons,
    now: () => now,
    telegram: {
      places: async () => [
        {
          id: '-1001',
          title: 'Trinity',
          username: '',
          kind: 'group',
          people: 900,
        },
        {
          id: '-1002',
          title: 'Other',
          username: '',
          kind: 'channel',
          people: 5,
        },
      ],
      post: async (_w, place, x) => {
        if (refuse)
          throw Object.assign(new Error('x'), { errorMessage: refuse })
        return sent.push({ how: 'post', place, text: x.text, link: x.link })
      },
      story: async (_w, x) =>
        sent.push({ how: 'story', place: '', text: x.text, link: x.link }),
      join: async () => 'https://t.me/leela_chakra_ai_bot?start=_tgr_abc',
    },
    instagram: { account: async () => null, publish: async () => 'ig1' },
  }
  const server = createServer((req, res) => void handlePromo(req, res, deps))
  beforeAll(async () => {
    forgetPromoTables()
    await query('CREATE TABLE users (telegram_id TEXT, username TEXT)')
    await query(`INSERT INTO users VALUES ('2', 'Masha_T'), ('3', 'stranger')`)
    await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => void server.close())
  const call = async (who: string, path = '/api/promo', body?: unknown) => {
    const r = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: who ? { 'x-who': who } : {},
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    })
    const text = await r.text()
    return {
      status: r.status,
      to: r.headers.get('location'),
      ...(text.startsWith('{') ? JSON.parse(text) : {}),
    } as any
  }
  const film = async (who: string, x: any) => {
    const parts = x.kind === 'post' ? 3 : 1
    for (let n = 0; n < parts; n++) {
      const r = await fetch(
        `${base}/api/promo/media?s=${encodeURIComponent(x.subject)}&k=${x.kind}&n=${n}`,
        {
          method: 'PUT',
          headers: { 'x-who': who },
          body:
            x.kind === 'post'
              ? Buffer.from([0xff, 0xd8, n])
              : Buffer.from('0000ftypisom'),
        }
      )
      expect(r.status).toBe(200)
    }
  }

  it('is closed to a stranger, open to an admin with a plan for the week', async () => {
    expect((await call('')).status).toBe(401)
    expect((await call('3')).status).toBe(403)
    const v = await call('1')
    expect(v.running).toBe(false)
    expect(v.plan).toHaveLength(PLAN_DAYS * 5)
    expect((await call('1')).plan).toHaveLength(PLAN_DAYS * 5)
  })
  it('nothing goes out before the press', async () => {
    for (const x of (await call('1')).plan.slice(0, 3)) await film('1', x)
    now += 70 * 60_000
    await promoTick(deps)
    expect(sent).toHaveLength(0)
    const first = (await call('1')).plan[0]
    expect(
      (await call('1', undefined, { do: 'now', id: first.id })).status
    ).toBe(409)
  })
  it('after it, what is due goes once, only to the chosen place', async () => {
    const v = await call('1', undefined, {
      do: 'start',
      places: ['-1001', '-666'],
      stories: true,
    })
    expect(v.places.map((p: any) => p.id)).toEqual(['-1001'])
    await promoTick(deps)
    await promoTick(deps)
    expect(sent.map(x => [x.how, x.place])).toEqual([['post', '-1001']])
    const gone = (await call('1')).plan[0]
    expect(gone.state).toBe('sent')
    expect(sent[0].link).toContain(`/api/promo/go?p=${gone.id}`)
  })
  it('the story goes at its own hour', async () => {
    now = Date.UTC(2027, 0, 5, 9, 1)
    await promoTick(deps)
    expect(sent[1].how).toBe('story')
  })
  it('what was refused is told and not tried again', async () => {
    refuse = 'CHAT_WRITE_FORBIDDEN'
    now = Date.UTC(2027, 0, 5, 12, 1)
    await promoTick(deps)
    await promoTick(deps)
    refuse = ''
    const x = (await call('1')).plan[2]
    expect(x.state).toBe('failed')
    expect(x.went[0].error).toBe('CHAT_WRITE_FORBIDDEN')
  })
  it('what has no pictures or is late is skipped, never sent in a heap', async () => {
    now = Date.UTC(2027, 0, 7, 7, 1)
    await promoTick(deps)
    await promoTick(deps)
    expect(sent).toHaveLength(2)
    const states = (await call('1')).plan
      .filter((p: any) => p.at < now)
      .map((p: any) => p.state)
    expect(states).toEqual([
      'sent',
      'sent',
      'failed',
      ...Array(states.length - 3).fill('skipped'),
    ])
  })
  it('a click is counted and goes on with its tags', async () => {
    const id = (await call('1')).plan[0].id
    const r = await call('', `/api/promo/go?p=${id}`)
    expect(r.status).toBe(302)
    expect(r.to).toMatch(/^https:\/\/(t27|app\.t27)\.ai|^https:\/\/t\.me/)
    expect((await call('1')).plan[0].clicks).toBe(1)
    expect((await call('', '/api/promo/go?p=zzz')).to).toBe('https://t27.ai/')
  })
  it('a manager has a factory of their own and cannot touch another', async () => {
    expect((await call('2')).status).toBe(403)
    expect(
      (await call('1', undefined, { do: 'manager', name: '@masha_t' })).managers
    ).toEqual(['masha_t'])
    const theirs = await call('2')
    expect(theirs.admin).toBe(false)
    expect(theirs.running).toBe(false)
    const mine = (await call('1')).plan.find((p: any) => p.state === 'planned')
    await call('2', undefined, { do: 'skip', id: mine.id })
    expect(
      (await call('1')).plan.find((p: any) => p.id === mine.id).state
    ).toBe('planned')
    expect(
      (await call('2', undefined, { do: 'manager', name: 'stranger' })).status
    ).toBe(403)
  })
  it('an affiliate link takes the place of the plain one', async () => {
    await call('1', undefined, { do: 'join', name: 'leela_chakra_ai_bot' })
    const x = (await call('1')).plan.find((p: any) => p.topic === 'leela')
    expect((await call('', `/api/promo/go?p=${x.id}`)).to).toContain('_tgr_abc')
  })
  it('a paused factory is silent', async () => {
    await call('1', undefined, { do: 'pause' })
    now = Date.UTC(2027, 0, 8, 7, 1)
    await promoTick(deps)
    expect(sent).toHaveLength(2)
  })
})
