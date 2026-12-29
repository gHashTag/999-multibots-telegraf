import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as SPEC from '../spec/onboarding-road.gen'
import { stepsOf, walkBot, type WalkClient } from './bot-walk'
import { callFor } from './calls'
import { GATE_TOOLS, handleMcp } from './mcp-gate'
import { median, roadMap, stepOf, whyNotCalled, type EventRow } from './road'
import { handleRoad, type RoadDeps } from './routes'
import { collect, draftOf, voiceOf } from './soul-draft'
import { methodOf, plain } from './tg-api'

const T0 = Date.parse('2026-12-26T10:00:00Z')
const row = (
  id: string,
  event: string,
  step: string | null,
  min: number,
  more: Partial<EventRow> = {}
): EventRow => ({
  telegram_id: id,
  event,
  step,
  at: new Date(T0 + min * 60_000).toISOString(),
  ...more,
})

describe('where people stand', () => {
  const rows = [
    row('1', 'start', null, 0),
    row('2', 'start', null, 0),
    row('1', 'road_seen', 'value', 1),
    row('1', 'road_done', 'value', 2),
    row('1', 'road_seen', 'club', 2),
    row('1', 'road_trouble', 'club', 3, { note: 'failed' }),
    row('2', 'road_seen', 'value', 1),
    row('2', 'road_done', 'value', 4),
    row('2', 'road_seen', 'done', 5),
    row('9', 'road_seen', 'soul', 1, { admin: 'true' }),
  ]
  it('counts who reached, passed and stopped, without admins', () => {
    const m = roadMap(rows)
    expect(m.steps[0]).toMatchObject({ seen: 2, done: 2, here: 0 })
    expect(m.steps[0].medianSeconds).toBe(120)
    expect(m.steps[2]).toMatchObject({ step: 'club', here: 1, trouble: 1 })
    expect(m.steps[7]).toMatchObject({ step: 'done', done: 1, here: 0 })
    expect(m.standing.map(p => p.id)).toEqual(['1'])
    expect(m.standing[0].trouble).toBe('failed')
    expect(m.bot[0]).toEqual({ event: 'start', people: 2 })
    expect(roadMap(rows, true).standing.map(p => p.id)).toContain('9')
  })
  it('calls at most once a day and three times, never one still on the step', () => {
    const p = roadMap(rows).standing[0]
    expect(whyNotCalled(p, T0 + 5 * 60_000)).toBe('on_the_step')
    expect(whyNotCalled(p, T0 + 60 * 60_000)).toBeNull()
    const called = { ...p, calls: 1, calledAt: new Date(T0).toISOString() }
    expect(whyNotCalled(called, T0 + 3_600_000)).toBe('called_today')
    expect(whyNotCalled({ ...p, calls: 3 }, T0 + 9e8)).toBe('called_enough')
  })
  it('tells the entrances of the client bots apart', () => {
    const mixed = [
      row('1', 'road_seen', 'value', 1),
      row('3', 'road_seen', 'value', 1, { door: 'givel' }),
      row('4', 'road_seen', 'club', 1, { door: 'goodtime' }),
    ]
    expect(roadMap(mixed).standing).toHaveLength(3)
    expect(roadMap(mixed, false, 'givel').standing.map(p => p.id)).toEqual([
      '3',
    ])
    expect(roadMap(mixed, false, 't27').standing.map(p => p.id)).toEqual(['1'])
    expect(stepOf({ step: 'club', state: 'seen', door: 'givel' })?.door).toBe(
      'givel'
    )
    expect(
      stepOf({ step: 'club', state: 'seen', door: 'x' })?.door
    ).toBeUndefined()
  })
  it('writes down only what is on the lists', () => {
    expect(stepOf({ step: 'soul', state: 'seen' })).toEqual({
      step: 'soul',
      state: 'seen',
    })
    expect(stepOf({ step: 'called', state: 'seen' })).toBeNull()
    expect(stepOf({ step: 'soul', state: 'called' })).toBeNull()
    expect(stepOf(null)).toBeNull()
    expect(median([])).toBeNull()
  })
  it('has a text and a button for every step in both languages', () => {
    for (const s of SPEC.ROAD_STEPS) {
      expect(callFor(s, 'ru').text).toMatch(/[А-я]/) // cyrillic-ok: the Russian text is there
      expect(callFor(s, 'en').text).not.toMatch(/[А-я]/) // cyrillic-ok: and not in English
    }
  })
})

/** A bot that answers /start with a menu and Balance with a number. */
function fakeBot(isBot = true) {
  const box: any[] = []
  const pressed: string[] = []
  let t = 0
  const c: WalkClient = {
    isBot: async () => isBot,
    send: async (_b, text) => {
      if (text === '/start')
        box.push({
          id: box.length + 1,
          text: 'Menu',
          buttons: ['Balance', 'Pay'],
          edited: 0,
        })
      return 1
    },
    read: async () => box.map(m => ({ ...m })),
    press: async (_b, _id, text) => {
      pressed.push(text)
      if (text === 'Pay') return 'a payment button: a person pays, not a test'
      box[0].text = 'You have 40 tokens'
      box[0].edited += 1
      return null
    },
    sleep: async ms => {
      t += ms
    },
  }
  return { c, pressed, now: () => t }
}

describe('a walk through a bot', () => {
  it('writes, presses, sees an edited answer and checks it', async () => {
    const f = fakeBot()
    const r = await walkBot(
      f.c,
      '@x_bot',
      stepsOf([
        { send: '/start' },
        { expect: 'menu' },
        { press: 'bal' },
        { expect: '40 tokens' },
      ]),
      f.now
    )
    expect(r.ok).toBe(true)
    expect(r.done).toBe(4)
    expect(f.pressed).toEqual(['Balance'])
  })
  it('refuses a person before a word is sent', async () => {
    const f = fakeBot(false)
    await expect(
      walkBot(f.c, '@ann', stepsOf([{ send: 'hi' }]), f.now)
    ).rejects.toThrow('not a bot')
    expect(await f.c.read('@ann')).toEqual([])
  })
  it('stops at a payment, at silence and at a wrong answer', async () => {
    const f = fakeBot()
    const pay = await walkBot(
      f.c,
      '@x_bot',
      stepsOf([{ send: '/start' }, { press: 'Pay' }]),
      f.now
    )
    expect(pay).toMatchObject({ ok: false, done: 2 })
    const g = fakeBot()
    const quiet = await walkBot(
      g.c,
      '@x_bot',
      stepsOf([{ send: 'hello' }, { expect: 'x' }]),
      g.now
    )
    expect(quiet).toMatchObject({ ok: false, done: 1 })
  })
  it('takes one action per step and not more than the spec allows', () => {
    expect(() => stepsOf([{ send: 'a', press: 'b' }])).toThrow('exactly one')
    expect(() =>
      stepsOf(Array(SPEC.TALK_STEPS_MAX + 1).fill({ send: 'a' }))
    ).toThrow('at most')
  })
})

describe('SOUL.md written ahead', () => {
  const POSTS = [
    'Сегодня собрали новый станок. Работает тихо. А ты бы такой взял?', // cyrillic-ok: a Russian post
    'Показываю, как точим вал. Это быстро. Тебе понравится?', // cyrillic-ok: a Russian post
    'Три ошибки новичка в цехе. Смотри и не повторяй. Что у тебя?', // cyrillic-ok: a Russian post
  ]
  it('uses the words of the person and counts how they write', () => {
    const d = draftOf(
      {
        name: 'Ann Lee',
        username: 'ann',
        bio: 'I make lathes',
        position: 'Founder',
        channel: {
          title: 'Lathes',
          username: 'lathes',
          about: 'Lathes to order',
        },
        posts: POSTS,
      },
      'ru'
    )
    expect(d.who).toBe('Ann Lee (@ann). Founder. I make lathes')
    expect(d.sell).toContain('Lathes to order')
    expect(d.voice).toContain('на ты') // cyrillic-ok: the informal address was found
    expect(d.voice).toContain('без эмодзи') // cyrillic-ok: and no emoji
    expect(d.from).toEqual(
      expect.arrayContaining(['profile', 'channel', 'bot'])
    )
  })
  it('invents nothing about the work of a person it knows nothing about', () => {
    const d = draftOf({}, 'en')
    expect(d).toMatchObject({ who: '', sell: '', from: [] })
    expect(d.forbidden).toBeTruthy()
    expect(voiceOf(POSTS.slice(0, 1), 'ru')).toBe('')
  })
  it('asks the Bot API and the public page of the channel, about the caller only', async () => {
    process.env.BOT_TOKEN_1 = '1:a'
    const asked: string[] = []
    const send = (async (u: string) => {
      asked.push(String(u).replace(/bot[^/]+/, 'bot'))
      if (String(u).includes('t.me/s/'))
        return new Response(
          POSTS.map(
            p =>
              `<div class="tgme_widget_message_text js-message_text" dir="auto">${p}<br/>&amp;</div>`
          ).join('')
        )
      const channel = String(u).includes('%40lathes')
      return Response.json({
        ok: true,
        result: channel
          ? { type: 'channel', title: 'Lathes', description: 'To order' }
          : { first_name: 'Ann', bio: 'see @lathes' },
      })
    }) as typeof fetch
    const f = await collect(
      { query: async () => ({ rows: [{ company: 'Lee' }] }) },
      '55',
      send
    )
    delete process.env.BOT_TOKEN_1
    expect(f).toMatchObject({
      name: 'Ann',
      company: 'Lee',
      channel: { title: 'Lathes', about: 'To order' },
    })
    expect(f.posts).toHaveLength(3)
    expect(f.posts?.[0]).toMatch(/&$/)
    expect(asked.some(a => a.includes('chat_id=55'))).toBe(true)
  })
})

describe('tg_api', () => {
  it('reads, and refuses to write, sign in, pay or press', () => {
    expect(methodOf('messages.getHistory')).toEqual(['messages', 'GetHistory'])
    for (const m of [
      'messages.sendMessage',
      'account.getAuthorizations',
      'auth.exportLoginToken',
      'payments.getStarsStatus',
      'messages.getBotCallbackAnswer',
      'channels.deleteChannel',
    ])
      expect(() => methodOf(m)).toThrow()
  })
  it('gives nothing of the service chat, no phone and no bytes', () => {
    expect(
      plain({
        messages: [
          {
            className: 'Message',
            message: 'Login code: 12345',
            peerId: { userId: 777000n },
          },
          { className: 'Message', message: 'hi', peerId: { userId: 5n } },
        ],
        users: [{ phone: '7999', firstName: 'A', photo: Buffer.from('x') }],
      })
    ).toEqual({
      messages: [{ _: 'Message', message: 'hi', peerId: { userId: '5' } }],
      users: [{ firstName: 'A' }],
    })
  })
})

describe('the doors', () => {
  const log: any[] = []
  const store: EventRow[] = []
  let keyRole = 'owner'
  const db = {
    query: async (sql: string, p: any[] = []) => {
      if (sql.startsWith('INSERT')) {
        const d = JSON.parse(p[2])
        store.push({
          telegram_id: p[0],
          event: p[1],
          step: d.step,
          admin: d.admin ? 'true' : null,
          at: new Date(T0),
        })
      }
      if (sql.includes('FROM agent_keys'))
        return { rows: [{ telegram_id: '1', role: keyRole }] }
      if (sql.includes('FROM user_events'))
        return {
          rows: p[2] ? store.filter(r => r.telegram_id === p[2]) : store,
        }
      return { rows: [] }
    },
  }
  const deps: RoadDeps = {
    db,
    who: req => (req.headers['x-who'] as string) ?? null,
    isAdmin: async id => id === '1',
    call: async (_d, id, step) => {
      log.push([id, step])
      return 'sent'
    },
    now: () => T0 + 3_600_000,
  }
  const upstream = createServer((req, res) => {
    let raw = ''
    req.on('data', d => (raw += d))
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json')
      if (!req.headers['x-agent-key']) {
        res.statusCode = 401
        return res.end('{"error":"no key"}')
      }
      const m = JSON.parse(raw)
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: m.id,
          result:
            m.method === 'tools/list'
              ? { tools: [{ name: 'tg_dialogs' }] }
              : { echo: m.params },
        })
      )
    })
  })
  let base = ''
  const server = createServer((req, res) => {
    if (req.url === '/mcp')
      void handleMcp(req, res, {
        ...deps,
        upstream: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
      })
    else void handleRoad(req, res, deps)
  })
  beforeAll(async () => {
    await new Promise<void>(r => upstream.listen(0, '127.0.0.1', () => r()))
    await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => {
    upstream.close()
    server.close()
  })
  const post = (
    path: string,
    body: unknown,
    headers: Record<string, string> = {}
  ) =>
    fetch(base + path, { method: 'POST', headers, body: JSON.stringify(body) })

  it('takes a step only from a known person and only about themselves', async () => {
    expect(
      (await post('/api/onboarding/step', { step: 'soul', state: 'seen' }))
        .status
    ).toBe(401)
    expect(
      (
        await post(
          '/api/onboarding/step',
          { step: 'soul', state: 'seen', id: '1' },
          { 'x-who': '22222' }
        )
      ).status
    ).toBe(200)
    expect(
      (
        await post(
          '/api/onboarding/step',
          { step: 'x', state: 'seen' },
          { 'x-who': '22222' }
        )
      ).status
    ).toBe(400)
    expect(store).toHaveLength(1)
    expect(store[0].telegram_id).toBe('22222')
    const next = await (
      await fetch(`${base}/api/onboarding/next`, {
        headers: { 'x-who': '22222' },
      })
    ).json()
    expect(next).toMatchObject({ step: 'soul', index: 5, total: 8 })
  })
  it('shows the map and calls people for admins only, once', async () => {
    expect(
      (
        await fetch(`${base}/api/onboarding/map`, {
          headers: { 'x-who': '22222' },
        })
      ).status
    ).toBe(403)
    expect(
      (
        await post(
          '/api/onboarding/call',
          { step: 'soul' },
          { 'x-who': '22222' }
        )
      ).status
    ).toBe(403)
    const map = await (
      await fetch(`${base}/api/onboarding/map`, { headers: { 'x-who': '1' } })
    ).json()
    expect(map.standing).toHaveLength(1)
    expect(map.texts.soul).toBeTruthy()
    const first = await (
      await post('/api/onboarding/call', { step: 'soul' }, { 'x-who': '1' })
    ).json()
    expect(first).toMatchObject({ sent: 1 })
    const again = await (
      await post('/api/onboarding/call', { id: '22222' }, { 'x-who': '1' })
    ).json()
    expect(again).toMatchObject({ sent: 0, waiting: 1 })
    expect(log).toEqual([['22222', 'soul']])
  })
  it('the gate adds our tools and passes everything else through', async () => {
    keyRole = 'owner'
    const rpc = (method: string, params?: unknown) => ({
      jsonrpc: '2.0',
      id: 7,
      method,
      params,
    })
    expect((await post('/mcp', rpc('tools/list'))).status).toBe(401)
    expect(
      (await post('/mcp', rpc('tools/call', { name: 'bot_walk' }))).status
    ).toBe(401)
    const key = { 'x-agent-key': 'k' }
    const list = await (await post('/mcp', rpc('tools/list'), key)).json()
    expect(list.result.tools.map((t: any) => t.name)).toEqual([
      'tg_dialogs',
      ...GATE_TOOLS,
    ])
    const other = await (
      await post('/mcp', rpc('tools/call', { name: 'whoami' }), key)
    ).json()
    expect(other.result.echo).toEqual({ name: 'whoami' })
    const father = await (
      await post(
        '/mcp',
        rpc('tools/call', {
          name: 'bot_walk',
          arguments: { bot: '@BotFather', steps: [{ send: '/token' }] },
        }),
        key
      )
    ).json()
    expect(father.result.isError).toBe(true)
    const map = await (
      await post(
        '/mcp',
        rpc('tools/call', { name: 'onboarding_map', arguments: {} }),
        key
      )
    ).json()
    expect(map.result.structuredContent.steps).toHaveLength(8)
  })

  it('a builder key sees only its groups and is refused the rest', async () => {
    keyRole = 'builder'
    const rpc = (method: string, params?: unknown) => ({
      jsonrpc: '2.0',
      id: 8,
      method,
      params,
    })
    const key = { 'x-agent-key': 'k' }
    const list = await (await post('/mcp', rpc('tools/list'), key)).json()
    const names = list.result.tools.map((t: any) => t.name)
    expect(names).toContain('file_from_url') // files
    expect(names).toContain('file_put') // files
    expect(names).not.toContain('tg_send') // telegram
    expect(names).not.toContain('providers_status') // money
    expect(names).not.toContain('passport_get') // account

    const forbidden = await post(
      '/mcp',
      rpc('tools/call', { name: 'bot_walk' }),
      key
    )
    expect(forbidden.status).toBe(403)
    expect((await forbidden.json()).error).toBe('role_forbidden')
    keyRole = 'owner'
  })
})
