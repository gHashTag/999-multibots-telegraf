/**
 * A person's own provider key is asked first in that person's own turn, and
 * nowhere else; a refused one changes nothing on the common route, and its
 * value reaches no event, log line, journal row or model context.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { personKeysDb } from '../../test-support/person-keys-db'
import { seal } from './meta-connect'
import { runAgent } from './chat'
import { forgetKeyRotationForTests, keyChain } from './provider'
import { breakerSnapshot, forgetBreakersForTests } from './provider-breaker'
import { forgetProviderChoiceForTests } from './provider-choice'

const CANARY = 'canary-made-up-key-0123456789abcdWXYZ'
const SECRET = 'test-only-sealing-secret' // secret-guard-ok: made-up test fixture

const sse = (text: string) =>
  new Response(
    [
      `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}`,
      'data: [DONE]',
      '',
    ].join('\n'),
    { status: 200 }
  )

let db: ReturnType<typeof personKeysDb>
let asked: Array<{ url: string; auth: string; body: string }>
let logs: string[]
let ownReply: () => Response

function hold(personId: string, more: Record<string, unknown> = {}) {
  db.rows.push({
    person: personId,
    provider: 'nvidia',
    sealed: seal(
      JSON.stringify({ person: personId, provider: 'nvidia', key: CANARY }),
      { META_TOKEN_KEY: SECRET }
    ),
    mask: 'WXYZ',
    enabled: true,
    state: 'ok',
    created_at: new Date(),
    checked_at: null,
    ...more,
  })
}

async function turn(telegramId: string, opts: Record<string, unknown> = {}) {
  const events: any[] = []
  for await (const ev of runAgent(
    [{ role: 'user', content: 'hi' }],
    { telegramId, pool: db } as any,
    { surface: 'miniapp', ownKey: true, ...opts }
  ))
    events.push(ev)
  return events
}

const said = (events: any[]) =>
  events
    .map(e =>
      typeof e['текст'] === 'string' && e['тип'] === 'текст' ? e['текст'] : ''
    )
    .join('')

beforeEach(() => {
  db = personKeysDb()
  asked = []
  logs = []
  ownReply = () => sse('from her own key')
  for (const level of ['log', 'warn', 'error', 'info', 'debug'] as const)
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(' '))
    })
  for (const name of [
    'KIE_AI_API_KEY',
    'NVIDIA_API_KEY',
    'RESERVE_API_KEY',
    'OLLAMA_BASE_URL',
    'ZAI_LITE_API_KEY',
  ])
    vi.stubEnv(name, '')
  vi.stubEnv('META_TOKEN_KEY', SECRET)
  vi.stubEnv('GLM_API_KEY', 'common-1,common-2')
  vi.stubEnv('AGENT_PROVIDER', 'zai')
  vi.stubGlobal('fetch', async (url: unknown, init: any) => {
    const auth = String(init?.headers?.Authorization ?? '')
    asked.push({ url: String(url), auth, body: String(init?.body ?? '') })
    return auth === `Bearer ${CANARY}` ? ownReply() : sse('from the common key')
  })
  forgetKeyRotationForTests()
  forgetBreakersForTests()
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  forgetProviderChoiceForTests()
  forgetKeyRotationForTests()
  forgetBreakersForTests()
})

const usedOwn = () => asked.some(a => a.auth === `Bearer ${CANARY}`)
const noCanaryBut = (events: any[]) => {
  expect(JSON.stringify(events)).not.toContain(CANARY)
  expect(logs.join('\n')).not.toContain(CANARY)
  expect(asked.map(a => a.body).join('\n')).not.toContain(CANARY)
  expect(JSON.stringify(db.statements)).not.toContain(CANARY)
}

describe('her own key, in her own turn', () => {
  it('is asked first', async () => {
    hold('900000001')
    const events = await turn('900000001')
    expect(said(events)).toBe('from her own key')
    expect(asked[0].auth).toBe(`Bearer ${CANARY}`)
    expect(asked[0].url).toBe(
      'https://integrate.api.nvidia.com/v1/chat/completions'
    )
    noCanaryBut(events)
  })

  it('is never used for another person, a business chat, a sweep or an unnamed caller', async () => {
    hold('900000001')
    for (const [who, opts] of [
      ['900000002', {}],
      ['900000001', { surface: 'business', seller: '900000003' }],
      ['900000001', { toolsOnly: true }],
      ['900000001', { ownKey: undefined }],
    ] as const) {
      asked = []
      await turn(who, opts)
      expect(usedOwn()).toBe(false)
      expect(asked.length).toBeGreaterThan(0)
    }
  })

  it('is left alone when disabled, refused, or no longer openable', async () => {
    for (const more of [
      { enabled: false },
      { state: 'refused' },
      { sealed: 'aaaa.bbbb.cccc' },
    ]) {
      db = personKeysDb()
      asked = []
      hold('900000001', more)
      await turn('900000001')
      expect(usedOwn()).toBe(false)
    }
  })

  it('a refused key is marked, the common route answers, and nothing common moves', async () => {
    for (const reply of [
      () => new Response(`{"detail":"bad key ${CANARY}"}`, { status: 401 }),
      () => new Response(`{"code":403,"msg":"${CANARY}"}`, { status: 200 }),
    ]) {
      db = personKeysDb()
      asked = []
      hold('900000001')
      ownReply = reply
      const before = keyChain('zai')
      const events = await turn('900000001')
      expect(said(events)).toBe('from the common key')
      expect(db.rows[0].state).toBe('refused')
      expect(keyChain('zai')).toEqual(before)
      expect(breakerSnapshot()).toEqual([])
      noCanaryBut(events)
    }
  })

  it('a failing provider that echoes the key opens no common breaker and leaks nothing', async () => {
    for (const reply of [
      () => new Response(`upstream saw ${CANARY}`, { status: 500 }),
      () =>
        new Response(`data: {"error":{"message":"${CANARY}"}}\n\n`, {
          status: 200,
        }),
      () => new Response(`{"code":500,"msg":"${CANARY}"}`, { status: 200 }),
      () => {
        throw new Error(`socket said ${CANARY}`)
      },
    ]) {
      db = personKeysDb()
      asked = []
      hold('900000001')
      ownReply = reply
      // Several turns in a row: enough failures to open a common breaker.
      let events: any[] = []
      for (let i = 0; i < 4; i++) {
        events = await turn('900000001')
        expect(said(events)).toBe('from the common key')
      }
      expect(db.rows[0].state).toBe('ok')
      expect(breakerSnapshot()).toEqual([])
      noCanaryBut(events)
    }
  })

  it('with every route down the turn’s error names no key', async () => {
    hold('900000001')
    ownReply = () => new Response(`no ${CANARY}`, { status: 500 })
    vi.stubEnv('GLM_API_KEY', '')
    const events = await turn('900000001')
    expect(events.some(e => e['тип'] === 'ошибка')).toBe(true)
    noCanaryBut(events)
  })

  it('an empty answer from her key opens no common breaker', async () => {
    hold('900000001')
    ownReply = () => sse('')
    const events = await turn('900000001')
    expect(said(events)).toBe('from the common key')
    expect(breakerSnapshot()).toEqual([])
  })
})
