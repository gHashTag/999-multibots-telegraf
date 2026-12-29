import { describe, expect, it, vi } from 'vitest'
import { Readable } from 'node:stream'
import { personKeysDb } from '../../test-support/person-keys-db'
import {
  handleContributorKeys,
  isContributorIdentity,
  ownKeys,
  safeContributionBody,
} from '../hive/contributor-keys-route'
import { seal } from '../agent/meta-connect'
import * as SPEC from './hive-contributor-keys.gen'
import * as RULES from './hive-contributor-keys.logic'

// Each spec test below exercises the render's own store, or the compiled rule
// the host runs. The turn's side is proven by
// agent/a-persons-own-key-serves-only-her-turn.test.ts.
const subject = '900000001'
const key = 'test-fixture-made-up-key-0001'
const env = { META_TOKEN_KEY: 'test-only-sealing-secret' } // secret-guard-ok: made-up test fixture
const payload = (apiKey = key) => JSON.stringify({ provider: 'nvidia', apiKey })

const call = (path: string, method: string, body = '', more = {}) =>
  handleContributorKeys(
    Object.assign(Readable.from(body ? [body] : []), {
      url: path,
      method,
      headers: { 'content-type': 'application/json' },
    }) as any,
    {
      identity: () => ({ via: 'session', allowed: true, telegramId: subject }),
      db: async () => personKeysDb(),
      env,
      fetchImpl: (async () => new Response('{}')) as any,
      ...more,
    }
  )

describe('hive contributor key spec binds to the render boundary', () => {
  it('only an allowed person session with a verified subject can manage keys', () => {
    for (const via of ['session', 'telegram']) {
      expect(isContributorIdentity(via, true, subject)).toBe(
        `telegram:${subject}`
      )
      expect(isContributorIdentity(via, false, subject)).toBeNull()
      expect(isContributorIdentity(via, true, null)).toBeNull()
    }
    for (const via of ['game', 'service', 'agent', '', 'unknown']) {
      expect(isContributorIdentity(via, true, subject)).toBeNull()
    }
  })

  it('the trusted subject is positive decimal within the digit limit', () => {
    for (const id of ['1', '9'.repeat(SPEC.MAX_SUBJECT_DIGITS)]) {
      expect(isContributorIdentity('session', true, id)).toBe(`telegram:${id}`)
    }
    for (const id of [
      '',
      '0',
      '00',
      '-1',
      '+1',
      '1e5',
      '12.3',
      ' 9',
      '9\n',
      '9'.repeat(SPEC.MAX_SUBJECT_DIGITS + 1),
    ]) {
      expect(isContributorIdentity('session', true, id)).toBeNull()
    }
  })

  it('the request body is bounded by UTF8 bytes including JSON whitespace', () => {
    for (const bytes of [SPEC.BODY_MAX_BYTES - 1, SPEC.BODY_MAX_BYTES]) {
      expect(safeContributionBody(payload().padEnd(bytes))).toEqual({
        provider: 'nvidia',
        apiKey: key,
      })
    }
    expect(
      safeContributionBody(payload().padEnd(SPEC.BODY_MAX_BYTES + 1))
    ).toBeNull()
  })

  it('a secret is printable, without spaces, and long enough to be masked', () => {
    for (const secret of [
      'x'.repeat(SPEC.MIN_SECRET_CHARS),
      'x'.repeat(SPEC.MAX_SECRET_CHARS),
    ]) {
      expect(safeContributionBody(payload(secret))?.apiKey).toBe(secret)
    }
    for (const secret of [
      '',
      'x'.repeat(SPEC.MIN_SECRET_CHARS - 1),
      'x'.repeat(SPEC.MAX_SECRET_CHARS + 1),
      `${key} y`,
      ` ${key}`,
      `${key}\n`,
      `${key}\u0000`,
      `${key}\u00e9`,
    ]) {
      expect(safeContributionBody(payload(secret))).toBeNull()
    }
    expect(SPEC.MASK_CHARS * 4).toBeLessThanOrEqual(SPEC.MIN_SECRET_CHARS)
  })

  it('only a provider and a key cross the boundary', () => {
    for (const provider of SPEC.PROVIDERS.split(',')) {
      const value = { provider, apiKey: key }
      expect(safeContributionBody(JSON.stringify(value))).toEqual(value)
    }
    for (const raw of [
      'null',
      '[]',
      'true',
      '"secret"',
      '{',
      JSON.stringify({ provider: 'openai', apiKey: key }),
      JSON.stringify({ provider: 'nvidia', apiKey: 1 }),
    ]) {
      expect(safeContributionBody(raw)).toBeNull()
    }
    for (const field of ['owner', 'url', 'subject', 'telegramId', 'label']) {
      const value = { provider: 'nvidia', apiKey: key, [field]: 'untrusted' }
      expect(safeContributionBody(JSON.stringify(value))).toBeNull()
    }
  })

  it('key actions require the exact route, a catalogue provider and a known action', async () => {
    // A known route of an absent row answers 404 from the store; an unknown one
    // never reaches it.
    for (const provider of SPEC.PROVIDERS.split(',')) {
      for (const action of SPEC.ACTIONS.split(',')) {
        const db = personKeysDb()
        await call(`/api/hive/keys/${provider}/${action}`, 'POST', '{}', {
          db: async () => db,
        })
        expect(db.statements.length).toBeGreaterThan(0)
      }
    }
    for (const path of [
      '/api/hive/keys/',
      '/api/hive/keys/openai/check',
      '/api/hive/keys/nvidia/delete',
      '/api/hive/keys/nvidia/check/extra',
      '/api/hive/keys/../check',
      '/api/hive/keys/1/probe',
      '/api/other/keys/nvidia/check',
    ]) {
      const db = personKeysDb()
      const out = await call(path, 'POST', '{}', { db: async () => db })
      expect(out.status).toBe(404)
      expect(db.statements).toEqual([])
    }
  })

  it('without the sealing secret or a database nothing is saved', async () => {
    const db = personKeysDb()
    for (const more of [
      { env: {}, db: async () => db },
      { db: async () => null },
    ]) {
      const out = await call('/api/hive/keys', 'POST', payload(), more)
      expect(out.status).toBe(SPEC.STORE_OFF_STATUS)
    }
    expect(db.rows).toEqual([])
  })

  it('a check tells a refused key from a provider that did not answer', async () => {
    for (const [status, state] of [
      [200, SPEC.STATE_OK],
      [401, SPEC.STATE_REFUSED],
      [503, SPEC.STATE_UNREACHABLE],
    ] as const) {
      const out = await call(
        '/api/hive/keys',
        'POST',
        JSON.stringify({ provider: 'zai', apiKey: key }),
        { fetchImpl: async () => new Response('{}', { status }) }
      )
      expect((out.body as any).key.state).toBe(state)
    }
  })

  it('only an authentication answer marks a key refused', () => {
    expect([401, 403].map(RULES.refusesKey)).toEqual([true, true])
    expect([0, 402, 429, 500].map(RULES.refusesKey)).toEqual([
      false,
      false,
      false,
      false,
    ])
  })

  it('a turn uses only an enabled key that opens and was not refused', async () => {
    const db = personKeysDb()
    const row = {
      person: subject,
      provider: 'zai',
      sealed: seal(
        JSON.stringify({ person: subject, provider: 'zai', key }),
        env
      ),
      mask: '0001',
      enabled: true,
      state: 'ok',
      created_at: new Date(),
      checked_at: null,
    }
    const used = async (more: Partial<typeof row>) => {
      db.rows.splice(0, db.rows.length, { ...row, ...more })
      return (await ownKeys(db, subject, env)).providers.length
    }
    expect(await used({})).toBe(1)
    expect(await used({ state: 'unreachable' })).toBe(1)
    expect(await used({ enabled: false })).toBe(0)
    expect(await used({ state: 'refused' })).toBe(0)
    expect(await used({ sealed: 'a.b.c' })).toBe(0)
  })

  it('a business chat and an unattended sweep never spend a personal key', () => {
    expect(RULES.ownKeyTurn(false, false)).toBe(true)
    expect(RULES.ownKeyTurn(true, false)).toBe(false)
    expect(RULES.ownKeyTurn(false, true)).toBe(false)
  })

  it('a personal key moves no common state and pays for no picture', () => {
    expect(SPEC.PERSONAL_MOVES_COMMON_STATE).toBe(false)
    expect(SPEC.PERSONAL_SERVES_MEDIA).toBe(false)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(4)
  })
})
