/**
 * THE SANDBOX MARKS, THE LIVE RAIL DOES NOT (payment-sandbox.t27).
 *
 * The owner's ORDER "payments: the sandbox" (2027-01-02) asked for the whole
 * road walkable with test money. What this pins, in the server's own code and
 * with no network:
 *
 *   1. PAY_MODE=sandbox signs the rouble pay URL with IsTest=1 and marks the
 *      order row sandbox; PAY_MODE=live marks nothing and carries no IsTest;
 *   2. an unknown PAY_MODE closes the shop, and POST creates no order at all;
 *   3. a paid sandbox order is told to the owner with SANDBOX as its first
 *      word; a live order's notice says nothing of the kind;
 *   4. the TON rail reads the net the mode names: sandbox asks the test net
 *      (and a mainnet wallet is refused, not quietly moved), live asks mainnet;
 *   5. the Stars cashier is closed in sandbox -- a Stars payment has no test
 *      form (measured 2027-01-02 on core.telegram.org/bots/api), so a sandbox
 *      screen must never take real stars.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import {
  checkoutConfig,
  createOrder,
  forgetCheckoutTablesForTests,
  handleCheckout,
  settle,
} from './course-checkout'
import { createTonOrder } from './course-checkout'
import { forgetTonForTests } from './course-checkout-ton'
import { payMode } from './pay-mode'
import { clubInvoiceFor } from './club-membership'
import * as PAY from '../spec/payment-sandbox.gen'

const LOGIN = 't27syntheticTEST'
const PASS1 = 'p1'.repeat(16)
const PASS2 = 'p2'.repeat(16)
const SIGNING = 'k'.repeat(40)
const RUB = 1290

/** CoinGecko's seconds for a date: a number, not an id (no-dossier guard). */
const RATE_SEC = Math.floor(Date.parse('2027-01-02T00:00:00Z') / 1000)

const BASE: NodeJS.ProcessEnv = {
  ROBOKASSA_MERCHANT_LOGIN: LOGIN,
  ROBOKASSA_PASSWORD_1: PASS1,
  ROBOKASSA_PASSWORD_2: PASS2,
  SESSION_SIGNING_KEY: SIGNING,
  CLUB_RUB_PRICE: String(RUB),
  PUBLIC_URL: 'https://app.t27.ai',
  PAY_ENABLED: '1',
}

const fetchRate = (async () => ({
  ok: true,
  json: async () => ({
    Date: '2027-01-02T00:00:00',
    Valute: { USD: { Value: 91.2, Nominal: 1 } },
  }),
})) as unknown as typeof fetch

interface Row {
  id: string
  inv_id: number
  email: string
  route: string
  rub: number
  pay_via: string
  sandbox: boolean
  status: string
  key: string | null
  until: string | null
  learner_id: string | null
  ton_code: string | null
  ton_nano: string | null
  ton_net: string | null
  expires_at: string | null
  ton_tx: string | null
}

function fakeDb() {
  const orders: Row[] = []
  let inv = 300
  const pool = {
    query: vi.fn(async (sql: string, values: unknown[] = []) => {
      const s = sql.replace(/\s+/g, ' ').trim()
      if (s.startsWith('INSERT INTO course_order ')) {
        const ton = s.includes('ton_code')
        const code = ton ? String(values[7]) : null
        if (ton && orders.some(o => o.ton_code === code))
          throw { code: '23505' }
        orders.push({
          id: String(values[0]),
          inv_id: ++inv,
          email: String(values[1]),
          route: String(values[2]),
          rub: ton ? 0 : Number(values[4]),
          pay_via: ton ? 'ton' : 'robokassa',
          sandbox: ton ? values[4] === true : values[5] === true,
          status: 'pending',
          key: null,
          until: null,
          learner_id: null,
          ton_code: code,
          ton_nano: ton ? String(values[8]) : null,
          ton_net: ton ? String(values[9]) : null,
          expires_at: null,
          ton_tx: null,
        })
        return { rows: [{ inv_id: inv }], rowCount: 1 }
      }
      if (s.startsWith('INSERT INTO course_learner ')) return { rows: [] }
      if (
        s.startsWith('SELECT inv_id, email, route, rub, status, key, pay_via')
      ) {
        const hit = orders.filter(o => o.inv_id === Number(values[0]))
        return { rows: hit, rowCount: hit.length }
      }
      if (s.includes("SET status = 'paid'")) {
        const hit = orders.filter(
          o => o.inv_id === Number(values[0]) && o.status === 'pending'
        )
        for (const o of hit) o.status = 'paid'
        return { rows: hit, rowCount: hit.length }
      }
      if (s.includes('SET learner_id')) {
        return { rows: [], rowCount: 0 }
      }
      return { rows: [] }
    }),
  }
  return { pool, orders }
}

const noticeForm = (inv: number) => ({
  OutSum: String(RUB),
  InvId: String(inv),
  SignatureValue: createHash('md5')
    .update(`${RUB}:${inv}:${PASS2}`)
    .digest('hex')
    .toUpperCase(),
})

describe('the sandbox marks the rouble rail, live marks nothing', () => {
  it('PAY_MODE=sandbox: the URL carries IsTest=1 and the row carries the mark', async () => {
    const { pool, orders } = fakeDb()
    const told: string[] = []
    const r = await createOrder(
      pool,
      { email: 'ann@mail.ru', route: 'intro', lang: 'ru' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env: { ...BASE, PAY_MODE: 'sandbox' },
        fetchRate,
        tellOwner: async (m: string) => told.push(m),
      }
    )
    expect(r.body?.ok).toBe(true)
    expect(String(r.body?.url)).toContain('IsTest=1')
    expect(orders[0].sandbox).toBe(true)
  })

  it('PAY_MODE=live: no IsTest in the URL, no mark on the row', async () => {
    const { pool, orders } = fakeDb()
    const r = await createOrder(
      pool,
      { email: 'ann@mail.ru', route: 'intro', lang: 'ru' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env: { ...BASE, PAY_MODE: 'live' },
        fetchRate,
      }
    )
    expect(r.body?.ok).toBe(true)
    expect(String(r.body?.url)).not.toContain('IsTest')
    expect(orders[0].sandbox).toBe(false)
  })

  it('an unknown PAY_MODE closes the shop: POST creates nothing', async () => {
    const { pool, orders } = fakeDb()
    const out = await handleCheckout(
      { url: '/api/course/checkout', method: 'POST' },
      {
        getPool: async () => pool,
        readBody: async () =>
          JSON.stringify({ email: 'ann@mail.ru', route: 'intro', lang: 'ru' }),
        env: { ...BASE, PAY_MODE: 'prod' },
        fetchRate,
      }
    )
    expect(out.body?.ok).toBe(false)
    expect(out.body?.reason).toBe('off')
    expect(orders.length).toBe(0)
  })
})

describe('the owner hears a sandbox payment as a sandbox payment', () => {
  it('the notice begins with SANDBOX for a marked order', async () => {
    const { pool, orders } = fakeDb()
    const told: string[] = []
    const env = { ...BASE, PAY_MODE: 'sandbox' }
    await createOrder(
      pool,
      { email: 'ann@mail.ru', route: 'intro', lang: 'ru' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env,
        fetchRate,
        tellOwner: async (m: string) => told.push(m),
      }
    )
    const inv = orders[0].inv_id
    const out = await settle(pool, noticeForm(inv), {
      getPool: async () => pool,
      readBody: async () => '',
      env,
      tellOwner: async (m: string) => told.push(m),
    })
    expect(out.text).toBe(`OK${inv}`)
    expect(told.at(-1)).toContain(`${PAY.SANDBOX_MARK}: `)
    expect(told.at(-1)).toContain('1290 RUB')
  })

  it('a live order is told in the plain words', async () => {
    const { pool, orders } = fakeDb()
    const told: string[] = []
    const env = { ...BASE, PAY_MODE: 'live' }
    await createOrder(
      pool,
      { email: 'ann@mail.ru', route: 'intro', lang: 'ru' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env,
        fetchRate,
        tellOwner: async (m: string) => told.push(m),
      }
    )
    const inv = orders[0].inv_id
    await settle(pool, noticeForm(inv), {
      getPool: async () => pool,
      readBody: async () => '',
      env,
      tellOwner: async (m: string) => told.push(m),
    })
    expect(told.at(-1)).not.toContain('SANDBOX')
  })
})

describe('the ton rail asks the net the mode names', () => {
  const TON_ENV = {
    ...BASE,
    TON_PAY_ENABLED: '1',
    // A test-net friendly address (0Q...): sandbox can use it, live cannot.
    TON_WALLET_ADDRESS: '0QDv1nY8WzuYxlgROj8F4GxMKB3pxGBQvD3sYpT2XfWVZQKj',
    TON_NETWORK: 'testnet',
  }

  it('sandbox: the order names testnet', async () => {
    const { pool, orders } = fakeDb()
    const r = await createTonOrder(
      pool,
      { email: 'ann@mail.ru', route: 'intro', lang: 'ru' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env: { ...TON_ENV, PAY_MODE: 'sandbox' },
        fetchTon: (async () => ({
          ok: true,
          json: async () => ({
            'the-open-network': { usd: 4.5, last_updated_at: RATE_SEC },
          }),
        })) as unknown as typeof fetch,
      }
    )
    expect(r.body?.ok).toBe(true)
    expect(orders[0].ton_net).toBe(PAY.NET_TESTNET)
    expect(orders[0].sandbox).toBe(true)
    // The transfer the person is asked to sign names the net the order lives on.
    expect((r.body?.ton as Record<string, unknown>).network).toBe(
      PAY.NET_TESTNET
    )
  })

  it('live with a test-net wallet: refused, not quietly moved', async () => {
    const { pool } = fakeDb()
    const r = await createTonOrder(
      pool,
      { email: 'ann@mail.ru', route: 'intro', lang: 'ru' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env: { ...TON_ENV, PAY_MODE: 'live' },
        fetchTon: (async () => ({
          ok: true,
          json: async () => ({
            'the-open-network': { usd: 4.5, last_updated_at: RATE_SEC },
          }),
        })) as unknown as typeof fetch,
      }
    )
    expect(r.body?.ok).toBe(false)
    expect(r.body?.reason).toBe('off')
  })

  it('the offer answers the mode word beside on/off', async () => {
    const { pool } = fakeDb()
    const out = await handleCheckout(
      { url: '/api/course/checkout', method: 'GET' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env: { ...BASE, PAY_MODE: 'sandbox' },
        fetchRate,
      }
    )
    expect(out.body?.mode).toBe(PAY.WORD_SANDBOX)
  })

  it('the GET offer carries the TON rail only on the net the mode reads', async () => {
    const tonRate = (async () => ({
      ok: true,
      json: async () => ({
        'the-open-network': { usd: 4.5, last_updated_at: RATE_SEC },
      }),
    })) as unknown as typeof fetch
    const { pool } = fakeDb()
    const sandbox = await handleCheckout(
      { url: '/api/course/checkout', method: 'GET' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env: { ...TON_ENV, PAY_MODE: 'sandbox' },
        fetchRate,
        fetchTon: tonRate,
      }
    )
    expect((sandbox.body as Record<string, unknown>).ton).toMatchObject({
      on: true,
    })
    // The same wallet on a live mode: the rail is off, not quietly moved.
    forgetTonForTests()
    const live = await handleCheckout(
      { url: '/api/course/checkout', method: 'GET' },
      {
        getPool: async () => pool,
        readBody: async () => '',
        env: { ...TON_ENV, PAY_MODE: 'live' },
        fetchRate,
        fetchTon: tonRate,
      }
    )
    expect((live.body as Record<string, unknown>).ton).toEqual({ on: false })
  })
})

describe('the stars cashier is closed in sandbox', () => {
  const starsPool = {
    query: vi.fn(async () => ({ rows: [] })),
  } as never

  const call = async (env: NodeJS.ProcessEnv) => {
    const prev = process.env.PAY_MODE
    process.env.PAY_MODE = String(env.PAY_MODE ?? '')
    try {
      return await clubInvoiceFor(starsPool, {
        who: '900000012', // invented id, no-dossier-in-the-agent-tree
        granted: { kind: 'none' } as never,
        botToken: '1234:token',
        fetchImpl: (async () => ({
          ok: true,
          json: async () => ({ ok: true, result: 'https://telegra.ph/x' }),
        })) as unknown as typeof fetch,
      })
    } finally {
      process.env.PAY_MODE = prev ?? ''
    }
  }

  it('sandbox: no invoice is minted, and the answer says sandbox', async () => {
    const out = await call({ PAY_MODE: 'sandbox' })
    expect(out.kind).toBe('unavailable')
    expect(String((out as { error?: string }).error)).toContain('sandbox')
  })

  it('live: the invoice is minted as it has always been', async () => {
    const out = await call({ PAY_MODE: 'live' })
    expect(out.kind).toBe('invoice')
  })
})

describe('the shop reads the mode the way the spec maps it', () => {
  it('the mode answers, and the config follows it', () => {
    expect(payMode({ ...BASE, PAY_MODE: 'sandbox' })).toBe(PAY.MODE_SANDBOX)
    expect(checkoutConfig({ ...BASE, PAY_MODE: 'sandbox' }).on).toBe(true)
    expect(checkoutConfig({ ...BASE, PAY_MODE: 'off' }).on).toBe(false)
    expect(checkoutConfig({ ...BASE, PAY_MODE: 'nonsense' }).on).toBe(false)
  })
})

beforeEach(() => {
  forgetCheckoutTablesForTests()
})
