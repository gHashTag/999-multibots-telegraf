/**
 * A PENDING SITE ORDER IS SETTLED BY ASKING ROBOKASSA (ORDER PAY_RECONCILE_GO).
 *
 * Five rules the money path lives by, over a fake pool and a fake OpStateExt:
 *   1. State.Code = 100 and IncSum equal to the order -> paid, one key;
 *   2. not paid -> nothing changes;
 *   3. amount differs -> nothing changes;
 *   4. repeated run -> still one key;
 *   5. Robokassa unreachable -> no state change.
 *
 * Plus the two guards: an order that is not ours (InvId < 1_900_000_000) is
 * never asked about, and a pending order past quote + grace is not asked about.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import * as SPEC from '../spec/course-access.gen'
import { courseKeySecret, readKey, type Queryable } from './course-access'
import {
  INV_START,
  payEnabled,
  resetPayHaltForTests,
} from './course-checkout'
import {
  forgetReconcileAuditForTests,
  reconcilePendingSiteOrders,
  ROUBLE_QUOTE_MS,
  RECONCILE_GRACE_MS,
} from './course-reconcile'

const LOGIN = 't27syntheticTEST'
const PASS1 = 'p1'.repeat(16)
const PASS2 = 'p2'.repeat(16)
const SIGNING = 'k'.repeat(40)
const RUB = 1290

const env: NodeJS.ProcessEnv = {
  ROBOKASSA_MERCHANT_LOGIN: LOGIN,
  ROBOKASSA_PASSWORD_1: PASS1,
  ROBOKASSA_PASSWORD_2: PASS2,
  SESSION_SIGNING_KEY: SIGNING,
  CLUB_RUB_PRICE: String(RUB),
  PAY_ENABLED: '1',
}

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

interface AuditRow {
  inv_id: number
  action: string
  state: number | null
  inc_sum: number | null
  order_rub: number | null
  key_issued: boolean
  actor: string
  detail: string | null
}

function fakeDb() {
  const orders: Row[] = []
  const learners: string[] = []
  const audit: AuditRow[] = []
  const pool = {
    query: vi.fn(async (sql: string, values: unknown[] = []) => {
      const s = sql.replace(/\s+/g, ' ').trim()
      if (s.includes('count(*)::int AS n')) {
        const n = orders.filter(
          o => o.status === 'paid' && o.key === null
        ).length
        return { rows: [{ n }], rowCount: 1 }
      }
      if (s.startsWith('INSERT INTO course_order_audit')) {
        audit.push({
          inv_id: Number(values[0]),
          action: String(values[1]),
          state: values[2] === null ? null : Number(values[2]),
          inc_sum: values[3] === null ? null : Number(values[3]),
          order_rub: values[4] === null ? null : Number(values[4]),
          key_issued: Boolean(values[5]),
          actor: String(values[6]),
          detail: values[7] === null ? null : String(values[7]),
        })
        return { rows: [], rowCount: 1 }
      }
      if (
        s.startsWith('SELECT inv_id, email, route, rub, status, key, pay_via') &&
        s.includes("status = 'pending'") &&
        s.includes('LIMIT $3')
      ) {
        const minInv = Number(values[0])
        const cutoff = String(values[1])
        const limit = Number(values[2])
        const hit = orders
          .filter(
            o =>
              o.status === 'pending' &&
              o.pay_via === 'robokassa' &&
              o.inv_id >= minInv &&
              o.created_at >= cutoff
          )
          .slice(0, limit)
        return { rows: hit, rowCount: hit.length }
      }
      if (s.startsWith('INSERT INTO course_learner ')) {
        learners.push(String(values[1]))
        return { rows: [], rowCount: 1 }
      }
      if (
        s.startsWith("UPDATE course_order SET status = 'paid'") &&
        s.includes("pay_via = 'robokassa'")
      ) {
        const hit = orders.filter(
          o =>
            o.inv_id === Number(values[0]) &&
            o.status === 'pending' &&
            o.pay_via === 'robokassa'
        )
        for (const o of hit) o.status = 'paid'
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
      return { rows: [], rowCount: 0 }
    }),
  }
  return { pool, orders, learners, audit }
}

function addOrder(
  db: ReturnType<typeof fakeDb>,
  over: Partial<Row> = {}
): Row {
  const row: Row = {
    id: `order${db.orders.length + 1}`,
    inv_id: INV_START + db.orders.length + 1,
    email: 'buyer@example.com',
    route: 'club',
    lang: 'ru',
    rub: RUB,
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
    ...over,
  }
  db.orders.push(row)
  return row
}

/** An OpStateExt XML answer with the provider's state code and paid sum. */
const xml = (state: number, incSum?: number) =>
  `<?xml version="1.0"?><OpStateExtResult>` +
  `<Result><Code>0</Code></Result>` +
  `<State><Code>${state}</Code>` +
  (incSum !== undefined ? `<IncSum>${incSum}</IncSum>` : '') +
  `</State></OpStateExtResult>`

const okFetch = (body: string) =>
  (async () =>
    ({ ok: true, status: 200, text: async () => body }) as never) as unknown as typeof fetch

const now = new Date()

describe('a pending site order is settled by asking Robokassa', () => {
  beforeEach(() => {
    resetPayHaltForTests()
  })

  it('pays at State.Code 100 when IncSum equals the order, and mints one key', async () => {
    forgetReconcileAuditForTests()
    const db = fakeDb()
    const row = addOrder(db)
    const fetchImpl = vi.fn(
      okFetch(xml(100, RUB))
    ) as unknown as typeof fetch
    const tellOwner = vi.fn(async () => {})

    const out = await reconcilePendingSiteOrders(db.pool as never, {
      env,
      fetchImpl,
      now: () => now,
      tellOwner,
    })

    expect(out).toMatchObject({ checked: 1, paid: 1 })
    expect(row.status).toBe('paid')
    expect(row.key).not.toBe(null)
    const opened = readKey(String(row.key), now, courseKeySecret(env))
    expect(opened.ok).toBe(true)
    expect(opened.step).toBe(SPEC.STEP_PAID)
    expect(opened.learnerId).toBe(row.learner_id)
    expect(db.learners).toHaveLength(1)
    expect(tellOwner).toHaveBeenCalledTimes(1)

    // The OpStateExt URL carries MD5(MerchantLogin:InvoiceID:Password#2).
    const asked = String((fetchImpl as unknown as vi.Mock).mock.calls[0][0])
    const sig = createHash('md5')
      .update(`${LOGIN}:${row.inv_id}:${PASS2}`, 'utf8')
      .digest('hex')
    expect(asked).toContain(`MerchantLogin=${encodeURIComponent(LOGIN)}`)
    expect(asked).toContain(`InvoiceID=${row.inv_id}`)
    expect(asked).toContain(`Signature=${sig}`)

    // One audit row, no secrets in it.
    expect(db.audit).toHaveLength(1)
    expect(db.audit[0]).toMatchObject({
      inv_id: row.inv_id,
      action: 'paid',
      state: 100,
      inc_sum: RUB,
      order_rub: RUB,
      key_issued: true,
      actor: 'reconcile',
    })
    expect(JSON.stringify(db.audit)).not.toContain(PASS2)
    expect(JSON.stringify(db.audit)).not.toContain(SIGNING)
  })

  it('not paid (State.Code 5) changes nothing', async () => {
    forgetReconcileAuditForTests()
    const db = fakeDb()
    const row = addOrder(db)
    const fetchImpl = vi.fn(okFetch(xml(5))) as unknown as typeof fetch

    const out = await reconcilePendingSiteOrders(db.pool as never, {
      env,
      fetchImpl,
      now: () => now,
      tellOwner: async () => {},
    })

    expect(out.checked).toBe(1)
    expect(out.paid).toBe(0)
    expect(row.status).toBe('pending')
    expect(row.key).toBe(null)
    expect(db.learners).toHaveLength(0)
    expect(db.audit).toHaveLength(0)
  })

  it('amount mismatch (State.Code 100, different IncSum) changes nothing', async () => {
    forgetReconcileAuditForTests()
    const db = fakeDb()
    const row = addOrder(db)
    const fetchImpl = vi.fn(okFetch(xml(100, RUB - 1))) as unknown as typeof fetch

    const out = await reconcilePendingSiteOrders(db.pool as never, {
      env,
      fetchImpl,
      now: () => now,
      tellOwner: async () => {},
    })

    expect(out.checked).toBe(1)
    expect(out.paid).toBe(0)
    expect(row.status).toBe('pending')
    expect(row.key).toBe(null)
    expect(db.learners).toHaveLength(0)
    expect(db.audit).toHaveLength(1)
    expect(db.audit[0]).toMatchObject({
      inv_id: row.inv_id,
      action: 'mismatch',
      state: 100,
      inc_sum: RUB - 1,
      order_rub: RUB,
      key_issued: false,
    })
  })

  it('repeated run still mints one key', async () => {
    forgetReconcileAuditForTests()
    const db = fakeDb()
    const row = addOrder(db)
    const fetchImpl = vi.fn(okFetch(xml(100, RUB))) as unknown as typeof fetch
    const deps = {
      env,
      fetchImpl,
      now: () => now,
      tellOwner: async () => {},
    }

    const first = await reconcilePendingSiteOrders(db.pool as never, deps)
    const key = row.key
    const second = await reconcilePendingSiteOrders(db.pool as never, deps)
    const third = await reconcilePendingSiteOrders(db.pool as never, deps)

    expect(first.paid).toBe(1)
    expect(second.checked).toBe(0)
    expect(third.checked).toBe(0)
    expect(row.key).toBe(key)
    expect(db.learners).toHaveLength(1)
    expect(
      db.orders.filter(o => o.status === 'paid' && o.key !== null)
    ).toHaveLength(1)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('Robokassa unreachable changes nothing', async () => {
    forgetReconcileAuditForTests()
    const db = fakeDb()
    const row = addOrder(db)
    const fetchImpl = vi.fn(async () => {
      throw new Error('connect ETIMEDOUT')
    }) as unknown as typeof fetch

    const out = await reconcilePendingSiteOrders(db.pool as never, {
      env,
      fetchImpl,
      now: () => now,
      tellOwner: async () => {},
    })

    expect(out.checked).toBe(1)
    expect(out.paid).toBe(0)
    expect(row.status).toBe('pending')
    expect(row.key).toBe(null)
    expect(db.learners).toHaveLength(0)
    expect(db.audit).toHaveLength(1)
    expect(db.audit[0]).toMatchObject({
      inv_id: row.inv_id,
      action: 'unknown',
      key_issued: false,
    })
  })

  it('never asks about an order that is not ours, or past quote + grace', async () => {
    forgetReconcileAuditForTests()
    const db = fakeDb()
    const foreign = addOrder(db, { inv_id: 12345 })
    const stale = addOrder(db, {
      created_at: new Date(
        now.getTime() - (ROUBLE_QUOTE_MS + RECONCILE_GRACE_MS) - 60_000
      ).toISOString(),
    })
    const fetchImpl = vi.fn(okFetch(xml(100, RUB))) as unknown as typeof fetch

    const out = await reconcilePendingSiteOrders(db.pool as never, {
      env,
      fetchImpl,
      now: () => now,
      tellOwner: async () => {},
    })

    expect(out.checked).toBe(0)
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(foreign.status).toBe('pending')
    expect(stale.status).toBe('pending')
    expect(db.audit).toHaveLength(0)
  })

  it('a paid order without a key closes checkout and tells the owner', async () => {
    forgetReconcileAuditForTests()
    const db = fakeDb()
    addOrder(db, { status: 'paid', key: null })
    const tellOwner = vi.fn(async () => {})

    expect(payEnabled(env)).toBe(true)
    const out = await reconcilePendingSiteOrders(db.pool as never, {
      env,
      fetchImpl: okFetch(xml(5)),
      now: () => now,
      tellOwner,
    })

    expect(out.checked).toBe(0)
    expect(payEnabled(env)).toBe(false)
    expect(tellOwner).toHaveBeenCalledTimes(1)
    expect(String((tellOwner as unknown as vi.Mock).mock.calls[0][0])).toContain(
      'PAY ALARM'
    )
  })
})
