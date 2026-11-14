import { describe, expect, it } from 'bun:test'
import {
  checkManagerAccess,
  managerIdsFromEnv,
} from './manager-gate'

const verify = (req: { headers: Record<string, unknown> }) => {
  const h = req.headers['x-telegram-init-data']
  if (typeof h !== 'string') return null
  const m = h.match(/id=(\d+)/)
  /* "valid" = signed (the test does not exercise HMAC; the gate is downstream
     of verification and only judges the RESULT of it). */
  return h.includes('sig=valid') && m ? m[1] : null
}
const agentKey = (req: { headers: Record<string, unknown> }) =>
  req.headers['x-agent-key'] !== undefined
const managers = managerIdsFromEnv({ BROWSER_MANAGER_IDS: '144022504, 777' })

describe('managerIdsFromEnv', () => {
  it('empty env denies everyone (fail closed)', () => {
    expect(managerIdsFromEnv({}).size).toBe(0)
    expect(managerIdsFromEnv({ BROWSER_MANAGER_IDS: '  ' }).size).toBe(0)
  })
  it('parses comma-separated ids and drops junk', () => {
    const s = managerIdsFromEnv({ BROWSER_MANAGER_IDS: '12, abc, 7777,,' })
    expect([...s]).toEqual(['12', '7777'])
  })
})

describe('checkManagerAccess', () => {
  const req = (initData?: string, agentKeyHeader?: string) => ({
    headers: {
      ...(initData ? { 'x-telegram-init-data': initData } : {}),
      ...(agentKeyHeader ? { 'x-agent-key': agentKeyHeader } : {}),
    },
  })

  it('manager passes', () => {
    const r = checkManagerAccess(req('id=144022504&sig=valid'), verify, agentKey, managers)
    expect(r.allowed).toBe(true)
    expect(r.telegramId).toBe('144022504')
  })

  it('ordinary user: 403, no pod, refusal names the id', () => {
    const r = checkManagerAccess(req('id=999999&sig=valid'), verify, agentKey, managers)
    expect(r.allowed).toBe(false)
    expect(r.status).toBe(403)
    expect(r.telegramId).toBe('999999')
  })

  it('tampered initData: 401 (verification, not role)', () => {
    const r = checkManagerAccess(req('id=144022504&sig=forged'), verify, agentKey, managers)
    expect(r.allowed).toBe(false)
    expect(r.status).toBe(401)
  })

  it('no initData and no agent key: 401', () => {
    const r = checkManagerAccess(req(), verify, agentKey, managers)
    expect(r.allowed).toBe(false)
    expect(r.status).toBe(401)
  })

  it('agent key passes even when the id list is empty', () => {
    const r = checkManagerAccess(req(undefined, 'k'), verify, agentKey, new Set())
    expect(r.allowed).toBe(true)
  })

  it('empty manager list denies a verified person (fail closed)', () => {
    const r = checkManagerAccess(req('id=144022504&sig=valid'), verify, agentKey, new Set())
    expect(r.allowed).toBe(false)
    expect(r.status).toBe(403)
  })
})
