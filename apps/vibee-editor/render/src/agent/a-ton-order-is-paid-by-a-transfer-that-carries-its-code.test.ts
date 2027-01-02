/**
 * A TON ORDER IS PAID BY A TRANSFER THAT CARRIES ITS CODE (testnet path).
 *
 * The same shape as the rouble flow, with the chain read standing in for the
 * payer. The wallet address here is a synthetic 48-character address and the
 * chain answer is written by this test: nothing real is paid, and no real
 * wallet is involved. What is proved is the machine the site depends on:
 *
 *   1. a TON order is made with a frozen nanoton amount, a transfer comment
 *      (the order code) and an expiry, and it starts pending with no key;
 *   2. an empty chain leaves it pending;
 *   3. a transfer whose comment is the order's code and whose value reaches
 *      the frozen amount, landing inside the order's window, claims the order
 *      once and mints a key the course itself accepts (`readKey`);
 *   4. a transfer with the wrong comment, a transfer under the frozen amount
 *      and a transfer outside the window pay nothing;
 *   5. a chain that cannot be read leaves the order pending -- "I could not
 *      look" is never answered as "nobody paid" (src/core/ton/chainRead.ts);
 *   6. an order past its window and the late look is expired, not paid.
 */
import { describe, expect, it, vi } from 'vitest'
import * as SPEC from '../spec/course-access.gen'
import { courseKeySecret, readKey } from './course-access'
import {
  createTonOrder,
  forgetCheckoutTablesForTests,
  orderStatus,
} from './course-checkout'

/** A synthetic wallet: 48 characters, the shape `tonConfig` accepts. */
const WALLET = `UQ0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJ`
expect(WALLET).toHaveLength(48)

/** Mutable clock: the tests move it so the caches expire when they should. */
let clockMs = Date.parse('2026-12-30T10:00:00.000Z')
const now = () => new Date(clockMs)
const advance = (ms: number) => {
  clockMs += ms
}

const env: NodeJS.ProcessEnv = {
  TON_WALLET_ADDRESS: WALLET,
  TON_NETWORK: 'mainnet',
  SESSION_SIGNING_KEY: 'k'.repeat(40),
  PUBLIC_URL: 'https://app.t27.ai',
  PAY_ENABLED: '1',
  TON_PAY_ENABLED: '1',
}

interface ChainTx {
  hash: string
  utime: number
  value: string
  comment: string
}
/** What the chain answers on the next read. */
let chain: ChainTx[] = []
let chainBroken = false

const fetchFake = (async (url: string) => {
  if (String(url).includes('getTransactions')) {
    if (chainBroken) throw new Error('toncenter is down')
    return {
      ok: true,
      json: async () => ({
        ok: true,
        result: chain.map(t => ({
          transaction_id: { hash: t.hash },
          utime: t.utime,
          in_msg: { source: 'EQ-sender', value: t.value, message: t.comment },
        })),
      }),
    } as Response
  }
  // CoinGecko's TON/USD, so the price read reaches no network.
  return {
    ok: true,
    json: async () => ({
      'the-open-network': {
        usd: 2.1,
        last_updated_at: Math.floor(clockMs / 1000),
      },
    }),
  } as Response
}) as unknown as typeof fetch

interface Row {
  id: string
  inv_id: number
  email: string
  route: string
  rub: number
  pay_via: string
  status: string
  key: string | null
  until: string | null
  learner_id: string | null
  ton_code: string | null
  ton_nano: string | null
  ton_net: string | null
  sandbox: boolean
  created_at: string
  expires_at: string | null
  ton_tx: string | null
}

/** The in-memory tables, with the unique indexes the code leans on. */
function fakeDb() {
  const orders: Row[] = []
  const learners: string[] = []
  let inv = 200
  const pool = {
    query: vi.fn(async (sql: string, values: unknown[] = []) => {
      const s = sql.replace(/\s+/g, ' ').trim()
      if (s.startsWith('INSERT INTO course_order ')) {
        const ton = s.includes('ton_code')
        // Column order (course-checkout.ts): id, email, route, lang,
        // [rub | sandbox], pay_via, [sandbox | from, source], ton_code,
        // ton_nano, ton_net, created_at, expires_at.
        const code = ton ? String(values[7]) : null
        if (ton && orders.some(o => o.ton_code === code)) {
          throw { code: '23505' } // the unique ton_code index
        }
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
          created_at: ton
            ? String(values[10])
            : new Date(clockMs).toISOString(),
          expires_at: ton ? String(values[11]) : null,
          ton_tx: null,
        })
        return { rows: [{ inv_id: inv }], rowCount: 1 }
      }
      if (s.startsWith('INSERT INTO course_learner ')) {
        learners.push(String(values[1]))
        return { rows: [], rowCount: 1 }
      }
      if (s.startsWith('SELECT status, key, until, pay_via')) {
        const hit = orders.filter(o => o.id === String(values[0]))
        return { rows: hit, rowCount: hit.length }
      }
      if (s.includes("SET status = 'paid', paid_at = now(), ton_tx = $2")) {
        const hit = orders.filter(
          o =>
            o.id === String(values[0]) &&
            o.status === 'pending' &&
            o.pay_via === 'ton'
        )
        // One transfer never pays two orders: ton_tx is unique.
        if (orders.some(o => o.ton_tx === String(values[1])))
          throw { code: '23505' }
        for (const o of hit) {
          o.status = 'paid'
          o.ton_tx = String(values[1])
        }
        return { rows: hit.map(o => ({ ...o })), rowCount: hit.length }
      }
      if (s.includes("SET status = 'paid'")) {
        const hit = orders.filter(
          o => o.inv_id === Number(values[0]) && o.status === 'pending'
        )
        for (const o of hit) o.status = 'paid'
        return { rows: hit.map(o => ({ ...o })), rowCount: hit.length }
      }
      if (s.includes('SET learner_id = $2, key = $3, until = $4')) {
        const hit = orders.filter(
          o => o.inv_id === Number(values[0]) && o.key === null
        )
        for (const o of hit) {
          o.learner_id = String(values[1])
          o.key = String(values[2])
          o.until = String(values[3])
        }
        return {
          rows: hit.map(o => ({ inv_id: o.inv_id })),
          rowCount: hit.length,
        }
      }
      return { rows: [], rowCount: 0 }
    }),
  }
  return { pool, orders, learners, order: () => orders[orders.length - 1] }
}

const deps = {
  env,
  now,
  fetchTon: fetchFake,
  tellOwner: vi.fn(async () => {}),
} as never

const make = async (pool: unknown) =>
  await createTonOrder(
    pool as never,
    { email: 'buyer@example.com', route: 'club', lang: 'en' },
    deps
  )

describe('a TON order is paid by the transfer that carries its code', () => {
  it('starts pending with a frozen amount, a comment and an expiry, and no key', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order } = fakeDb()
    const out = await make(pool)
    const body = out.body as Record<string, unknown>
    expect(body.ok).toBe(true)
    const ton = body.ton as Record<string, unknown>
    expect(ton.address).toBe(WALLET)
    expect(String(ton.comment)).toMatch(
      /^T27-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/
    )
    expect(Number(ton.amount)).toBeGreaterThan(0)
    expect(ton.link).toContain(WALLET)
    expect(order().status).toBe('pending')
    expect(order().key).toBe(null)

    // An empty chain: still pending, and no key leaks.
    chain = []
    advance(20_000)
    const seen = await orderStatus(pool as never, String(body.order), deps)
    expect((seen.body as Record<string, unknown>).status).toBe('pending')
    expect(JSON.stringify(seen.body)).not.toContain('STEP_PAID')
  })

  it('credits the transfer that carries the code and opens the course', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order } = fakeDb()
    const made = await make(pool)
    const orderId = String((made.body as Record<string, unknown>).order)
    const created = Math.floor(clockMs / 1000)
    chain = [
      {
        hash: 'a'.repeat(64),
        utime: created + 30,
        value: order().ton_nano as string,
        comment: order().ton_code as string,
      },
    ]
    advance(20_000)
    const seen = await orderStatus(pool as never, orderId, deps)
    const body = seen.body as Record<string, unknown>
    expect(body.status).toBe('paid')
    const opened = readKey(String(body.key), now(), courseKeySecret(env))
    expect(opened.ok).toBe(true)
    expect(opened.step).toBe(SPEC.STEP_PAID)
    expect(order().status).toBe('paid')
    expect(order().ton_tx).toBe('a'.repeat(64))
  })

  it('grants nothing new on a second confirmation of the same transfer', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order, learners, orders } = fakeDb()
    const made = await make(pool)
    const orderId = String((made.body as Record<string, unknown>).order)
    const created = Math.floor(clockMs / 1000)
    chain = [
      {
        hash: 'e'.repeat(64),
        utime: created + 30,
        value: order().ton_nano as string,
        comment: order().ton_code as string,
      },
    ]
    advance(20_000)
    const first = await orderStatus(pool as never, orderId, deps)
    const key = (first.body as Record<string, unknown>).key
    // The same transfer, read twice more: the row left `pending`, so the claim
    // matches nobody, and the mint stops at `key IS NULL`.
    advance(20_000)
    const second = await orderStatus(pool as never, orderId, deps)
    advance(20_000)
    const third = await orderStatus(pool as never, orderId, deps)
    expect((second.body as Record<string, unknown>).key).toBe(key)
    expect((third.body as Record<string, unknown>).key).toBe(key)
    expect((third.body as Record<string, unknown>).status).toBe('paid')
    expect(learners).toHaveLength(1)
    expect(
      orders.filter(o => o.status === 'paid' && o.key !== null)
    ).toHaveLength(1)
    expect(order().ton_tx).toBe('e'.repeat(64))
  })

  it('pays nothing for a foreign comment, a short amount or a late transfer', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order } = fakeDb()
    const made = await make(pool)
    const orderId = String((made.body as Record<string, unknown>).order)
    const created = Math.floor(clockMs / 1000)
    const nano = order().ton_nano as string
    const code = order().ton_code as string

    // The comment names someone else's order.
    chain = [
      {
        hash: 'b'.repeat(64),
        utime: created + 30,
        value: nano,
        comment: 'WRONG1',
      },
    ]
    advance(20_000)
    expect(
      (await orderStatus(pool as never, orderId, deps)).body
    ).toMatchObject({ status: 'pending' })

    // The right comment, half the frozen amount.
    chain = [
      {
        hash: 'c'.repeat(64),
        utime: created + 30,
        value: (BigInt(nano) / 2n).toString(),
        comment: code,
      },
    ]
    advance(20_000)
    expect(
      (await orderStatus(pool as never, orderId, deps)).body
    ).toMatchObject({ status: 'pending' })

    // The right money, before the order existed.
    chain = [
      {
        hash: 'd'.repeat(64),
        utime: created - 3600,
        value: nano,
        comment: code,
      },
    ]
    advance(20_000)
    const late = await orderStatus(pool as never, orderId, deps)
    expect((late.body as Record<string, unknown>).status).toBe('pending')
    expect(order().key).toBe(null)
  })

  it('leaves the order pending when the chain cannot be read', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order } = fakeDb()
    const made = await make(pool)
    const orderId = String((made.body as Record<string, unknown>).order)
    chainBroken = true
    advance(20_000)
    const seen = await orderStatus(pool as never, orderId, deps)
    chainBroken = false
    expect((seen.body as Record<string, unknown>).status).toBe('pending')
    expect(order().status).toBe('pending')
  })

  it('calls an order past its window and the late look expired, not paid', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order } = fakeDb()
    const made = await make(pool)
    const orderId = String((made.body as Record<string, unknown>).order)
    // The window is 60 minutes, the late look 15 more; jump past both.
    advance(90 * 60 * 1000)
    chain = []
    const seen = await orderStatus(pool as never, orderId, deps)
    expect((seen.body as Record<string, unknown>).status).toBe('expired')
    expect(order().status).toBe('pending') // the row is not written by a poll
  })
})
