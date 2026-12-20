import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { verifyDshInitData } from './dsh-gateway'

function makeInitData({
  userId = '144022504',
  authDate = Math.floor(Date.now() / 1000),
  botToken = '123456789:ABCdefGHIjklMNOpqrsTUVwxyz',
}: {
  userId?: string
  authDate?: number
  botToken?: string
} = {}): string {
  const webappDataKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest('hex')

  const params = new URLSearchParams()
  params.set('user', JSON.stringify({ id: userId, first_name: 'Test' }))
  params.set('auth_date', String(authDate))
  params.set('chat_instance', 'test-instance')
  params.set('chat_type', 'private')

  const checkString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')

  const hash = crypto
    .createHmac('sha256', webappDataKey)
    .update(checkString)
    .digest('hex')

  params.set('hash', hash)
  return params.toString()
}

import crypto from 'node:crypto'

const ALLOWED_ID = '144022504'
const FOREIGN_ID = '999999999'

const validTokenKey = crypto
  .createHmac('sha256', 'WebAppData')
  .update('123456789:ABCdefGHIjklMNOpqrsTUVwxyz')
  .digest('hex')

beforeEach(() => {
  process.env.DSH_WEBAPP_DATA_KEY = validTokenKey
  process.env.DSH_ALLOWED_TELEGRAM_IDS = ALLOWED_ID
})

afterEach(() => {
  delete process.env.DSH_WEBAPP_DATA_KEY
  delete process.env.DSH_ALLOWED_TELEGRAM_IDS
})

describe('DSH gateway', () => {
  it('accepts initData from an allowed Telegram ID with fresh auth_date', () => {
    const initData = makeInitData({ userId: ALLOWED_ID })
    const result = verifyDshInitData(initData)
    expect(result.ok).toBe(true)
    expect(result.telegramId).toBe(ALLOWED_ID)
  })

  it('rejects initData from a foreign Telegram ID', () => {
    const initData = makeInitData({ userId: FOREIGN_ID })
    const result = verifyDshInitData(initData)
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('telegram_id not in DSH allowlist')
  })

  it('rejects when DSH_WEBAPP_DATA_KEY is not configured', () => {
    delete process.env.DSH_WEBAPP_DATA_KEY
    const initData = makeInitData({ userId: ALLOWED_ID })
    const result = verifyDshInitData(initData)
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('DSH gateway key not configured')
  })

  it('rejects initData older than 1 hour', () => {
    const oldDate = Math.floor(Date.now() / 1000) - 2 * 3600
    const initData = makeInitData({ userId: ALLOWED_ID, authDate: oldDate })
    const result = verifyDshInitData(initData)
    expect(result.ok).toBe(false)
    expect(result.reason).toMatch(/initData is .*h old/)
  })

  it('rejects empty initData', () => {
    const result = verifyDshInitData('')
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('empty initData')
  })

  it('rejects initData with wrong hash', () => {
    const initData = makeInitData({ userId: ALLOWED_ID })
    const tampered = initData.replace(/hash=[a-f0-9]+$/, 'hash=deadbeef')
    const result = verifyDshInitData(tampered)
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('hash mismatch')
  })

  it('rejects when allowlist is empty', () => {
    process.env.DSH_ALLOWED_TELEGRAM_IDS = ''
    const initData = makeInitData({ userId: ALLOWED_ID })
    const result = verifyDshInitData(initData)
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('telegram_id not in DSH allowlist')
  })
})
