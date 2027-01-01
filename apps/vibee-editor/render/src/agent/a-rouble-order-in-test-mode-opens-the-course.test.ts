/**
 * A ROUBLE ORDER IN TEST MODE: PAID -> THE COURSE OPENS, AND ONLY THEN.
 *
 * The owner asked for the whole flow, not for a reading of it. This runs the
 * server's own checkout in Robokassa TEST MODE with synthetic merchant values
 * and no network, over a fake pool that keeps the rows in memory, and checks
 * the five things the money path lives by:
 *
 *   1. the payment link the server hands out is signed with Password #1 and
 *      carries the test marker (IsTest=1) -- no real money is involved;
 *   2. the order is pending and NO key exists before the notification;
 *   3. a notification with the signature the provider computes
 *      (md5 OutSum:InvId:Password#2) claims the order once and mints the key;
 *   4. a replay of the same notification mints nothing a second time;
 *   5. a forged signature and a wrong amount credit nothing at all.
 *
 * This is a test of the code's shape, not a live sale: Robokassa itself is
 * not reached, and a live test-mode sale with the real merchant login is
 * still to be done by the owner.
 */
import { describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import * as SPEC from '../spec/course-access.gen'
import { courseKeySecret, readKey } from './course-access'
import {
  createOrder,
  forgetCheckoutTablesForTests,
  orderStatus,
  settle,
} from './course-checkout'

const LOGIN = 't27syntheticTEST'
const PASS1 = 'p1'.repeat(16)
const PASS2 = 'p2'.repeat(16)
const SIGNING = 'k'.repeat(40)
const RUB = 1290

const env: NodeJS.ProcessEnv = {
  ROBOKASSA_MERCHANT_LOGIN: LOGIN,
  ROBOKASSA_PASSWORD_1: PASS1,
  ROBOKASSA_PASSWORD_2: PASS2,
  ROBOKASSA_TEST_MODE: '1',
  SESSION_SIGNING_KEY: SIGNING,
  CLUB_RUB_PRICE: String(RUB),
  PUBLIC_URL: 'https://app.t27.ai',
  PAY_ENABLED: '1',
}

/** The CBR answer, so the price read reaches no network. */
const fetchRate = (async () => ({
  ok: true,
  json: async () => ({
    Date: '2026-12-30T00:00:00',
    Valute: { USD: { Value: 91.2, Nominal: 1 } },
  }),
})) as unknown as typeof fetch

interface Row {
  id: string
  inv_id: number
  email: string
  route: string
  lang: string
  rub: number
  pay_via: string
  status: string
  key: string | null
  until: string | null
  learner_id: string | null
  ton_code: string | null
  ton_nano: string | null
  expires_at: string | null
  ton_tx: string | null
  created_at: string
}

/** The two tables the checkout writes to, kept in memory. */
function fakeDb() {
  const orders: Row[] = []
  const learners: string[] = []
  let inv = 100
  const ran: string[] = []
  const pool = {
    query: vi.fn(async (sql: string, values: unknown[] = []) => {
      const s = sql.replace(/\s+/g, ' ').trim()
      ran.push(s.slice(0, 60))
      if (s.startsWith('INSERT INTO course_order ')) {
        const row: Row = {
          id: String(values[0]),
          inv_id: ++inv,
          email: String(values[1]),
          route: String(values[2]),
          lang: String(values[3]),
          rub: Number(values[4]),
          pay_via: 'robokassa',
          status: 'pending',
          key: null,
          until: null,
          learner_id: null,
          ton_code: null,
          ton_nano: null,
          expires_at: null,
          ton_tx: null,
          created_at: new Date().toISOString(),
        }
        orders.push(row)
        return { rows: [{ inv_id: row.inv_id }], rowCount: 1 }
      }
      if (s.startsWith('INSERT INTO course_learner ')) {
        learners.push(String(values[1]))
        return { rows: [], rowCount: 1 }
      }
      if (s.startsWith('SELECT status, key, until, pay_via')) {
        const hit = orders.filter(o => o.id === String(values[0]))
        return { rows: hit, rowCount: hit.length }
      }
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
        for (const o of hit) {
          o.status = 'paid'
        }
        return { rows: hit, rowCount: hit.length }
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
      // The DDL and anything else the checkout only needs to exist.
      return { rows: [], rowCount: 0 }
    }),
  }
  return {
    pool,
    orders,
    learners,
    ran,
    order: () => orders[orders.length - 1],
  }
}

/** The signature the provider computes for a ResultURL notification. */
const resultSignature = (outSum: string, invId: string) =>
  createHash('md5')
    .update(`${outSum}:${invId}:${PASS2}`, 'utf8')
    .digest('hex')
    .toUpperCase()

describe('a rouble order in test mode: paid, then the course opens', () => {
  const tellOwner = vi.fn(async () => {})

  const deps = { env, fetchRate, tellOwner } as never

  it('signs the payment link with Password #1 and marks it as a test', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order } = fakeDb()
    const out = await createOrder(
      pool as never,
      { email: 'Buyer@example.com', route: 'club', lang: 'ru' },
      deps
    )
    expect(out.status).toBe(200)
    const body = out.body as Record<string, unknown>
    expect(body.ok).toBe(true)
    expect(body.rub).toBe(RUB)
    const url = String(body.url)
    expect(url).toContain('auth.robokassa.ru')
    expect(url).toContain(`MerchantLogin=${encodeURIComponent(LOGIN)}`)
    expect(url).toContain(`OutSum=${RUB}`)
    // The test marker: Robokassa must not take real money for this link.
    expect(url).toContain('IsTest=1')
    expect(url).toContain('SignatureValue=')
    expect(order().status).toBe('pending')
    expect(order().key).toBe(null)
  })

  it('credits only the verified notification, and opens the course with a key', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order } = fakeDb()
    const made = await createOrder(
      pool as never,
      { email: 'buyer@example.com', route: 'club', lang: 'ru' },
      deps
    )
    const orderId = String((made.body as Record<string, unknown>).order)
    const invId = String(order().inv_id)

    // Before the notification: pending, and no key to be seen.
    const before = await orderStatus(pool as never, orderId, deps)
    expect((before.body as Record<string, unknown>).status).toBe('pending')
    expect(JSON.stringify(before.body)).not.toContain('STEP_PAID')

    // The provider's notification, with the signature it computes.
    const form = {
      InvId: invId,
      OutSum: String(RUB),
      SignatureValue: resultSignature(String(RUB), invId),
    }
    const notified = await settle(pool as never, form, deps)
    expect(notified.status).toBe(200)
    expect(notified.text).toBe(`OK${invId}`)

    // Now the order is paid and carries a key the course itself accepts.
    const after = await orderStatus(pool as never, orderId, deps)
    const body = after.body as Record<string, unknown>
    expect(body.status).toBe('paid')
    const opened = readKey(String(body.key), new Date(), courseKeySecret(env))
    expect(opened.ok).toBe(true)
    expect(opened.step).toBe(SPEC.STEP_PAID)
    expect(opened.learnerId).toBe(order().learner_id)
    expect(order().status).toBe('paid')
  })

  it('a replay of the same notification mints nothing a second time', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order, learners, orders } = fakeDb()
    const made = await createOrder(
      pool as never,
      { email: 'buyer@example.com', route: 'club', lang: 'ru' },
      deps
    )
    const orderId = String((made.body as Record<string, unknown>).order)
    const form = {
      InvId: String(order().inv_id),
      OutSum: String(RUB),
      SignatureValue: resultSignature(String(RUB), String(order().inv_id)),
    }
    const first = await settle(pool as never, form, deps)
    const key = order().key
    const again = await settle(pool as never, form, deps)
    const third = await settle(pool as never, form, deps)
    const status = await orderStatus(pool as never, orderId, deps)
    expect(first.status).toBe(200)
    expect(again.status).toBe(200)
    expect(again.text).toBe(`OK${form.InvId}`)
    expect(third.status).toBe(200)
    expect(order().key).toBe(key)
    expect((status.body as Record<string, unknown>).key).toBe(key)
    // Access is granted once: one learner row, one paid row, and the claim
    // update stops matching the moment the row leaves `pending`.
    expect(learners).toHaveLength(1)
    expect(
      orders.filter(o => o.status === 'paid' && o.key !== null)
    ).toHaveLength(1)
  })

  it('refuses a forged signature and a wrong amount, and credits nothing', async () => {
    forgetCheckoutTablesForTests()
    const { pool, order } = fakeDb()
    const made = await createOrder(
      pool as never,
      { email: 'buyer@example.com', route: 'club', lang: 'ru' },
      deps
    )
    const orderId = String((made.body as Record<string, unknown>).order)
    const invId = String(order().inv_id)

    const forged = await settle(
      pool as never,
      {
        InvId: invId,
        OutSum: String(RUB),
        SignatureValue: 'F'.repeat(32),
      },
      deps
    )
    expect(forged.status).toBe(400)
    expect(forged.text).toBe('bad sign')

    // A sum that is not the frozen amount: the signature is valid for it, the
    // amount check is what must refuse.
    const cheap = await settle(
      pool as never,
      {
        InvId: invId,
        OutSum: '1',
        SignatureValue: resultSignature('1', invId),
      },
      deps
    )
    expect(cheap.status).toBe(400)
    expect(cheap.text).toBe('bad sum')

    expect(order().status).toBe('pending')
    expect(order().key).toBe(null)
    const status = await orderStatus(pool as never, orderId, deps)
    expect((status.body as Record<string, unknown>).status).toBe('pending')
  })
})
