import { Readable } from 'node:stream'
import type { IncomingMessage } from 'node:http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  signAccessToken,
  signGameToken,
  setRevokedSessions,
} from '../../session'
import { personKeysDb } from '../../test-support/person-keys-db'
import {
  contributorRequestIdentity,
  handleContributorKeys,
  ownKeys,
  readContributorBody,
} from './contributor-keys-route'

/** Made up; no provider ever issued it. */
const CANARY = 'canary-made-up-key-0123456789abcdWXYZ'
const env = { META_TOKEN_KEY: 'test-only-sealing-secret' } // secret-guard-ok: made-up test fixture
const person = (telegramId: string) => () => ({
  via: 'session',
  allowed: true,
  telegramId,
})

function request(
  path: string,
  method = 'GET',
  body?: unknown
): IncomingMessage {
  const raw =
    body === undefined
      ? []
      : [typeof body === 'string' ? body : JSON.stringify(body)]
  const req = Readable.from(raw) as unknown as IncomingMessage
  req.url = path
  req.method = method
  req.headers = { 'content-type': 'application/json' }
  return req
}

const answers = (status: number, body = '{}') =>
  vi.fn(async () => new Response(body, { status })) as any

let db: ReturnType<typeof personKeysDb>
let logs: string[]

beforeEach(() => {
  vi.stubEnv('SESSION_SIGNING_KEY', 'test-only-'.padEnd(48, 'k'))
  db = personKeysDb()
  logs = []
  for (const level of ['log', 'warn', 'error', 'info', 'debug'] as const)
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logs.push(args.map(a => String((a as Error)?.stack ?? a)).join(' '))
    })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  setRevokedSessions([])
})

const call = (
  path: string,
  method: string,
  body?: unknown,
  more: Record<string, unknown> = {}
) =>
  handleContributorKeys(request(path, method, body), {
    identity: person('111'),
    db: async () => db,
    env,
    fetchImpl: answers(200),
    ...more,
  })

const add = (provider = 'nvidia', apiKey = CANARY, more = {}) =>
  call('/api/hive/keys', 'POST', { provider, apiKey }, more)

const nothingLeaked = (...out: unknown[]) => {
  expect(JSON.stringify(out)).not.toContain(CANARY)
  expect(logs.join('\n')).not.toContain(CANARY)
  expect(JSON.stringify(db.rows)).not.toContain(CANARY)
  expect(JSON.stringify(db.statements)).not.toContain(CANARY)
}

describe('the person’s keys are held by the render', () => {
  it('adds, lists, replaces, switches, checks and deletes one row per provider', async () => {
    const added = await add('nvidia', CANARY, {
      fetchImpl: answers(400),
    })
    expect(added.status).toBe(200)
    expect(Object.keys((added.body as any).key).sort()).toEqual(
      ['checkedAt', 'createdAt', 'enabled', 'mask', 'provider', 'state'].sort()
    )
    expect((added.body as any).key).toMatchObject({
      provider: 'nvidia',
      mask: 'WXYZ',
      state: 'ok',
      enabled: true,
    })
    const replaced = await add('nvidia', `${CANARY}-second-9999`)
    expect((replaced.body as any).key.mask).toBe('9999')
    expect(db.rows).toHaveLength(1)
    await add('zai')
    const off = await call('/api/hive/keys/zai/disable', 'POST', {})
    expect((off.body as any).key.enabled).toBe(false)
    const on = await call('/api/hive/keys/zai/enable', 'POST', {})
    expect((on.body as any).key.enabled).toBe(true)
    const checked = await call(
      '/api/hive/keys/zai/check',
      'POST',
      {},
      {
        fetchImpl: answers(401),
      }
    )
    expect((checked.body as any).key.state).toBe('refused')
    const listed = await call('/api/hive/keys', 'GET')
    expect((listed.body as any).keys.map((k: any) => k.provider)).toEqual([
      'nvidia',
      'zai',
    ])
    expect((listed.body as any).providers.map((p: any) => p.id)).toEqual([
      'nvidia',
      'zai',
      'kie',
    ])
    const gone = await call('/api/hive/keys/zai', 'DELETE')
    expect(gone.status).toBe(200)
    expect(db.rows.map(r => r.provider)).toEqual(['nvidia'])
    nothingLeaked(added, replaced, off, on, checked, listed, gone)
  })

  it('a key of another person is not found, and no body chooses the person', async () => {
    await add()
    const other = { identity: person('222') }
    for (const [path, method] of [
      ['/api/hive/keys/nvidia/enable', 'POST'],
      ['/api/hive/keys/nvidia/disable', 'POST'],
      ['/api/hive/keys/nvidia/check', 'POST'],
      ['/api/hive/keys/nvidia', 'DELETE'],
    ]) {
      const out = await call(path, method, {}, other)
      expect(out.status).toBe(404)
    }
    expect(
      ((await call('/api/hive/keys', 'GET', undefined, other)).body as any).keys
    ).toEqual([])
    for (const field of ['person', 'telegramId', 'subject', 'url', 'base']) {
      const out = await call(
        '/api/hive/keys?telegram_id=222',
        'POST',
        { provider: 'nvidia', apiKey: CANARY, [field]: '222' },
        {}
      )
      expect(out.status).toBe(400)
    }
    expect(db.rows.map(r => r.person)).toEqual(['111'])
  })

  it('without the sealing secret it saves nothing and says not_configured', async () => {
    const fetchImpl = answers(200)
    for (const [path, method] of [
      ['/api/hive/keys', 'POST'],
      ['/api/hive/keys', 'GET'],
    ]) {
      const out = await call(
        path,
        method,
        { provider: 'nvidia', apiKey: CANARY },
        { env: {}, fetchImpl }
      )
      expect(out).toEqual({ status: 503, body: { error: 'not_configured' } })
    }
    const noDb = await call('/api/hive/keys', 'GET', undefined, {
      db: async () => null,
    })
    expect(noDb.status).toBe(503)
    expect(db.statements).toEqual([])
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('a sealed value copied to another person or provider does not open', async () => {
    await add('nvidia')
    const [mine] = db.rows
    db.rows.push({ ...mine, person: '222' }, { ...mine, provider: 'zai' })
    expect((await ownKeys(db, '111', env)).providers.map(p => p.own)).toEqual([
      'nvidia',
    ])
    expect((await ownKeys(db, '222', env)).providers).toEqual([])
    const moved = await call(
      '/api/hive/keys/nvidia/check',
      'POST',
      {},
      {
        identity: person('222'),
      }
    )
    // The row is there for 222 by name, but what it holds is not theirs.
    expect(moved).toEqual({ status: 409, body: { error: 'key_unreadable' } })
  })

  it('a check asks the catalogue address, generates nothing and tells refused from unreachable', async () => {
    const asked: Array<{ url: string; init: RequestInit }> = []
    const ask = (reply: () => Response | Promise<Response>) =>
      (async (url: unknown, init: RequestInit) => {
        asked.push({ url: String(url), init })
        return reply()
      }) as any
    const state = async (provider: string, reply: () => Response) =>
      ((await add(provider, CANARY, { fetchImpl: ask(reply) })).body as any).key
        .state
    const echo = (status: number) => () =>
      new Response(`{"error":"bad key ${CANARY}"}`, { status })
    expect(await state('nvidia', echo(400))).toBe('ok')
    expect(await state('nvidia', echo(401))).toBe('refused')
    expect(await state('zai', echo(200))).toBe('ok')
    expect(await state('zai', echo(500))).toBe('unreachable')
    expect(
      await state('kie', () => new Response('{"code":401,"msg":"no"}'))
    ).toBe('refused')
    expect(
      await state('kie', () => new Response('{"code":200,"data":1}'))
    ).toBe('ok')
    expect(
      await state('zai', () => {
        throw new Error(`socket said ${CANARY}`)
      })
    ).toBe('unreachable')
    expect([asked[0].url, asked[0].init.method]).toEqual([
      'https://integrate.api.nvidia.com/v1/chat/completions',
      'POST',
    ])
    expect(JSON.parse(String(asked[0].init.body)).messages).toEqual([])
    expect([asked[2].url, asked[2].init.method]).toEqual([
      'https://api.z.ai/api/coding/paas/v4/models',
      'GET',
    ])
    expect(asked[4].url).toBe('https://api.kie.ai/api/v1/chat/credit')
    for (const { init } of asked) {
      expect(init.redirect).toBe('error')
      expect(init.signal).toBeInstanceOf(AbortSignal)
    }
    nothingLeaked()
  })

  it('a database failure answers without its words', async () => {
    const out = await call('/api/hive/keys', 'GET', undefined, {
      db: async () => ({
        query: async () => {
          throw new Error(`relation broke near ${CANARY}`)
        },
      }),
    })
    expect(out).toEqual({ status: 503, body: { error: 'store_unavailable' } })
    nothingLeaked(out)
  })
})

const signed = () =>
  signAccessToken({
    telegramId: '123',
    sessionId: 'test-contributor-session',
    deviceKeyThumbprint: 'test-device-thumbprint',
  })
const bearing = (token: string) => {
  const req = request('/api/hive/keys')
  req.headers = { authorization: `Bearer ${token}` }
  return req
}

describe('only the person’s own session manages keys', () => {
  it('uses the verified app session, ignoring spoofed headers and query', async () => {
    const req = bearing(signed())
    req.url = '/api/hive/keys?telegram_id=999'
    req.headers['x-telegram-id'] = '999'
    const out = await handleContributorKeys(req, { db: async () => db, env })
    expect(out.status).toBe(200)
    expect(db.statements.at(-1)!.params).toEqual(['123'])
  })

  it('refuses a game token, a forged and a revoked session before anything', async () => {
    const game = signGameToken({
      telegramId: '123',
      audience: 'https://t27.ai',
    })
    const forged = `${signed().slice(0, -3)}aaa`
    for (const token of [game, forged, 'nonsense']) {
      const out = await handleContributorKeys(bearing(token), {
        db: async () => db,
        env,
      })
      expect(out.status).toBe(401)
    }
    const token = signed()
    setRevokedSessions(['test-contributor-session'])
    expect(contributorRequestIdentity(bearing(token)).allowed).toBe(false)
    expect(db.statements).toEqual([])
  })

  it('the body is read to its bound only', async () => {
    await expect(
      readContributorBody(request('/x', 'POST', 'x'.repeat(8193)))
    ).rejects.toThrow('body_too_large')
  })
})
