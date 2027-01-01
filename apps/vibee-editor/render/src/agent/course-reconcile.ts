/**
 * SITE ORDERS PAID WITHOUT A NOTIFICATION: ASK ROBOKASSA.
 *
 * The owner cannot open the Robokassa cabinet right now, so the ResultURL
 * notification cannot be re-checked. Robokassa still knows whether an invoice
 * was paid: OpStateExt, signed MD5(MerchantLogin:InvoiceID:Password#2), with
 * State.Code = 100 and <IncSum> equal to the amount frozen on our order row.
 * This job asks about pending site orders (InvId >= 1_900_000_000) every
 * 90 seconds, and the admin command in scripts/mark-course-paid.ts asks about
 * one order by hand.
 *
 * The notification path in course-checkout.ts is unchanged and keeps running
 * beside this. Both end in the same claim-once UPDATE
 * (status = 'pending' -> 'paid') and the same fulfil(), so one order can
 * produce at most one key.
 *
 * Rules, from ORDER PAY_RECONCILE_GO (2027-01-01):
 *   - pay only when State.Code = 100 AND IncSum equals the order amount AND
 *     the order is ours (InvId >= 1_900_000_000, pay_via = 'robokassa');
 *   - idempotent via claim-once;
 *   - stop checking a pending order after the quote expires + a grace period;
 *   - any failure (network, unreadable body, unexpected state/Result code,
 *     missing amount, missing key secret) changes nothing.
 */
import crypto from 'node:crypto'
import { courseKeySecret, type Queryable } from './course-access'
import {
  INV_START,
  ensureCheckoutTables,
  fulfil,
  haltPay,
  paidNotice,
  tell,
  type CheckoutDeps,
} from './course-checkout'

/** How often the render server runs the sweep. */
export const RECONCILE_INTERVAL_MS = 90_000
/** How long a rouble order's frozen quote stands before extra checks stop. */
export const ROUBLE_QUOTE_MS = 24 * 60 * 60 * 1000
/** Extra time after the quote, so a slightly late crediting is still seen. */
export const RECONCILE_GRACE_MS = 60 * 60 * 1000
/** Most orders one sweep asks about; the next sweep takes the rest. */
export const RECONCILE_BATCH = 25
/** OpStateExt request timeout. */
const OPSTATE_TIMEOUT_MS = 8_000

export interface RobokassaCreds {
  login: string
  pass2: string
}

/** The merchant login and Password #2; null when they are not configured. */
export function robokassaCreds(
  env: NodeJS.ProcessEnv = process.env
): RobokassaCreds | null {
  const login = String(
    env.ROBOKASSA_MERCHANT_LOGIN || env.MERCHANT_LOGIN || ''
  ).trim()
  const pass2 = String(env.ROBOKASSA_PASSWORD_2 || '')
  if (!login || !pass2) return null
  return { login, pass2 }
}

const md5 = (s: string) =>
  crypto.createHash('md5').update(s, 'utf8').digest('hex')

/** MD5(login:invId:password2), the signature OpStateExt expects. */
export function opStateSignature(
  login: string,
  invId: string | number,
  password2: string
): string {
  return md5(`${login}:${invId}:${password2}`)
}

export type OpStateVerdict = 'PAID' | 'NOT_PAID' | 'UNKNOWN'

export interface OpStateAnswer {
  verdict: OpStateVerdict
  state?: number
  /** <IncSum>: what the buyer actually paid, when the provider gives it. */
  incSum?: number
  why?: string
}

/** Pull one integer out of <Parent><Code>N</Code>, tolerant of attributes. */
function readCode(xml: string, parent: string): number | null {
  const block = new RegExp(
    `<${parent}\\b[^>]*>([\\s\\S]*?)</${parent}>`,
    'i'
  ).exec(xml)
  if (!block) {
    const attr = new RegExp(
      `<${parent}\\b[^>]*\\bCode\\s*=\\s*"(\\d+)"`,
      'i'
    ).exec(xml)
    return attr ? Number(attr[1]) : null
  }
  const code = /<Code\b[^>]*>\s*(\d+)\s*<\/Code>/i.exec(block[1])
  if (code) return Number(code[1])
  const attr = /<Code\s*=\s*"(\d+)"/i.exec(block[1])
  return attr ? Number(attr[1]) : null
}

/**
 * What the provider's answer means. Only State.Code = 100 is PAID, as the
 * order specifies; anything unreadable or unexpected is UNKNOWN and changes
 * nothing.
 */
export function classifyOpState(xml: unknown): OpStateAnswer {
  if (typeof xml !== 'string' || !xml.trim())
    return { verdict: 'UNKNOWN', why: 'empty body' }
  const result = readCode(xml, 'Result')
  if (result === null)
    return { verdict: 'UNKNOWN', why: 'no Result.Code in body' }
  if (result !== 0) return { verdict: 'UNKNOWN', why: `Result.Code=${result}` }
  const state = readCode(xml, 'State')
  if (state === null)
    return { verdict: 'UNKNOWN', why: 'Result ok but no State.Code' }
  if (state === 100) {
    const inc = /<IncSum\b[^>]*>\s*([0-9.]+)\s*<\/IncSum>/i.exec(xml)
    const incSum = inc ? Number(inc[1]) : undefined
    const answer: OpStateAnswer = { verdict: 'PAID', state }
    if (Number.isFinite(incSum)) answer.incSum = incSum
    return answer
  }
  return { verdict: 'NOT_PAID', state }
}

/** Ask OpStateExt about one invoice. Never throws; failures are UNKNOWN. */
export async function askOpState(
  invId: string | number,
  creds: RobokassaCreds,
  fetchImpl: typeof fetch = fetch
): Promise<OpStateAnswer> {
  if (!creds.login || !creds.pass2)
    return { verdict: 'UNKNOWN', why: 'no merchant credentials' }
  const url =
    'https://auth.robokassa.ru/Merchant/WebService/Service.asmx/OpStateExt' +
    `?MerchantLogin=${encodeURIComponent(creds.login)}` +
    `&InvoiceID=${encodeURIComponent(String(invId))}` +
    `&Signature=${opStateSignature(creds.login, invId, creds.pass2)}`
  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(OPSTATE_TIMEOUT_MS),
    })
    const body = await res.text()
    if (!res.ok) return { verdict: 'UNKNOWN', why: `HTTP ${res.status}` }
    return classifyOpState(body)
  } catch (e) {
    return {
      verdict: 'UNKNOWN',
      why: e instanceof Error ? e.message.slice(0, 80) : 'request failed',
    }
  }
}

export interface ReconcileDeps {
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
  now?: () => Date
  tellOwner?: (text: string) => Promise<unknown>
  /** Who ran the check: 'reconcile' for the job, 'admin-cli' for the command. */
  actor?: string
}

export interface PendingSiteOrder {
  inv_id: number
  email: string
  route: string
  rub: number
  status: string
  key: string | null
  pay_via: string
  created_at: string | Date
}

export type ReconcileOutcome =
  | { action: 'paid'; keyIssued: boolean; until: string | null }
  | { action: 'not_paid'; state?: number }
  | { action: 'mismatch'; state?: number; incSum?: number }
  | { action: 'unknown'; why?: string }
  | { action: 'skipped'; reason: string }

/** Create the audit table (re-running is free). */
let auditEnsured: Promise<void> | null = null
export function forgetReconcileAuditForTests(): void {
  auditEnsured = null
}
export async function ensureReconcileAudit(pool: Queryable): Promise<void> {
  auditEnsured ??= (async () => {
    await pool.query(
      `CREATE TABLE IF NOT EXISTS course_order_audit (
        id bigserial PRIMARY KEY,
        inv_id integer NOT NULL,
        action text NOT NULL,
        state integer,
        inc_sum numeric,
        order_rub integer,
        key_issued boolean NOT NULL DEFAULT false,
        actor text NOT NULL,
        detail text,
        created_at timestamptz NOT NULL DEFAULT now())`
    )
  })().catch(e => {
    auditEnsured = null
    throw e
  })
  return auditEnsured
}

/** One audit row plus one log line; no secret values in either. */
async function audit(
  pool: Queryable,
  entry: {
    invId: number
    action: string
    state?: number
    incSum?: number
    orderRub?: number
    keyIssued: boolean
    actor: string
    detail?: string
  }
): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO course_order_audit
         (inv_id, action, state, inc_sum, order_rub, key_issued, actor, detail)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        entry.invId,
        entry.action,
        entry.state ?? null,
        entry.incSum ?? null,
        entry.orderRub ?? null,
        entry.keyIssued,
        entry.actor,
        entry.detail ?? null,
      ]
    )
  } catch {
    // The audit table is evidence, not a reason to lose a paid order.
  }
  console.log(
    `[reconcile] inv=${entry.invId} actor=${entry.actor} action=${entry.action}` +
      (entry.state !== undefined ? ` state=${entry.state}` : '') +
      (entry.incSum !== undefined ? ` incSum=${entry.incSum}` : '') +
      (entry.orderRub !== undefined ? ` orderRub=${entry.orderRub}` : '') +
      ` keyIssued=${entry.keyIssued}` +
      (entry.detail ? ` detail=${entry.detail}` : '')
  )
}

/**
 * Check one pending site order with OpStateExt and, only when it is fully
 * verified, claim it once and mint one key through the shared fulfil().
 */
export async function reconcileOrder(
  pool: Queryable,
  row: PendingSiteOrder,
  deps: ReconcileDeps = {}
): Promise<ReconcileOutcome> {
  const env = deps.env ?? process.env
  const actor = deps.actor ?? 'reconcile'
  const invId = Number(row.inv_id)
  if (!Number.isInteger(invId) || invId < INV_START) {
    await audit(pool, {
      invId: Number.isFinite(invId) ? invId : 0,
      action: 'skipped',
      orderRub: Number(row.rub),
      keyIssued: false,
      actor,
      detail: 'not a site order',
    })
    return { action: 'skipped', reason: 'not_a_site_order' }
  }
  if (row.pay_via !== 'robokassa') {
    return { action: 'skipped', reason: 'not_robokassa' }
  }
  if (row.status !== 'pending') {
    return { action: 'skipped', reason: 'not_pending' }
  }
  const creds = robokassaCreds(env)
  if (!creds) {
    await audit(pool, {
      invId,
      action: 'unknown',
      orderRub: Number(row.rub),
      keyIssued: false,
      actor,
      detail: 'no merchant credentials',
    })
    return { action: 'unknown', why: 'no merchant credentials' }
  }
  const ans = await askOpState(invId, creds, deps.fetchImpl)
  if (ans.verdict !== 'PAID' || ans.state !== 100) {
    // Not paid, processing, held or unreadable: nothing changes.
    if (ans.verdict === 'UNKNOWN') {
      await audit(pool, {
        invId,
        action: 'unknown',
        state: ans.state,
        orderRub: Number(row.rub),
        keyIssued: false,
        actor,
        detail: ans.why,
      })
      return { action: 'unknown', why: ans.why }
    }
    return { action: 'not_paid', state: ans.state }
  }
  const orderRub = Number(row.rub)
  const incSum = ans.incSum
  if (incSum === undefined || !Number.isFinite(incSum)) {
    await audit(pool, {
      invId,
      action: 'mismatch',
      state: ans.state,
      orderRub,
      keyIssued: false,
      actor,
      detail: 'provider gave no IncSum',
    })
    return { action: 'unknown', why: 'no IncSum' }
  }
  if (Math.abs(incSum - orderRub) > 0.005) {
    await audit(pool, {
      invId,
      action: 'mismatch',
      state: ans.state,
      incSum,
      orderRub,
      keyIssued: false,
      actor,
      detail: 'amount differs',
    })
    return { action: 'mismatch', state: ans.state, incSum }
  }
  const secret = courseKeySecret(env)
  if (!secret) {
    await audit(pool, {
      invId,
      action: 'unknown',
      state: ans.state,
      incSum: ans.incSum,
      orderRub,
      keyIssued: false,
      actor,
      detail: 'no key secret',
    })
    return { action: 'unknown', why: 'no key secret' }
  }
  const now = (deps.now ?? (() => new Date()))()
  const claim = await pool.query(
    `UPDATE course_order SET status = 'paid', paid_at = now()
      WHERE inv_id = $1 AND status = 'pending' AND pay_via = 'robokassa'
      RETURNING inv_id, email, route, rub, from_placement, source`,
    [invId]
  )
  if (!claim.rows.length) {
    // Another path (notification or an earlier run) already claimed it.
    await audit(pool, {
      invId,
      action: 'already_paid',
      state: ans.state,
      incSum: ans.incSum,
      orderRub,
      keyIssued: false,
      actor,
      detail: 'claim matched no pending row',
    })
    return { action: 'paid', keyIssued: false, until: null }
  }
  const won = claim.rows[0]
  const minted = await fulfil(pool, won, secret, now)
  await tell(
    { tellOwner: deps.tellOwner, env },
    paidNotice(won, `${won.rub} RUB`, minted)
  )
  await audit(pool, {
    invId,
    action: 'paid',
    state: ans.state,
    incSum: ans.incSum,
    orderRub,
    keyIssued: minted !== null,
    actor,
    detail: minted ? 'key minted' : 'claim won but coin not minted',
  })
  return {
    action: 'paid',
    keyIssued: minted !== null,
    until: minted ? minted.until : null,
  }
}

export interface ReconcileSummary {
  checked: number
  paid: number
  unknown: number
  skipped: number
}

/**
 * One sweep of pending site orders. Orders older than the quote window plus
 * the grace period are not asked about. A failure on one order never stops
 * the others and never changes its state.
 */
export async function reconcilePendingSiteOrders(
  pool: Queryable,
  deps: ReconcileDeps = {}
): Promise<ReconcileSummary> {
  await ensureCheckoutTables(pool)
  await ensureReconcileAudit(pool)
  const now = (deps.now ?? (() => new Date()))()
  const cutoff = new Date(
    now.getTime() - (ROUBLE_QUOTE_MS + RECONCILE_GRACE_MS)
  ).toISOString()
  const found = await pool.query(
    `SELECT inv_id, email, route, rub, status, key, pay_via, created_at
       FROM course_order
      WHERE status = 'pending' AND pay_via = 'robokassa'
        AND inv_id >= $1 AND created_at >= $2
      ORDER BY created_at ASC
      LIMIT $3`,
    [INV_START, cutoff, RECONCILE_BATCH]
  )
  const summary: ReconcileSummary = {
    checked: 0,
    paid: 0,
    unknown: 0,
    skipped: 0,
  }
  for (const row of found.rows as PendingSiteOrder[]) {
    summary.checked++
    try {
      const out = await reconcileOrder(pool, row, {
        ...deps,
        now: deps.now,
        actor: deps.actor ?? 'reconcile',
      })
      if (out.action === 'paid') summary.paid++
      else if (out.action === 'unknown') summary.unknown++
      else summary.skipped++
    } catch (e) {
      summary.unknown++
      console.warn(
        `[reconcile] inv=${row.inv_id} sweep error: ${String(e).slice(0, 120)}`
      )
    }
  }
  if (summary.checked > 0)
    console.log(
      `[reconcile] sweep checked=${summary.checked} paid=${summary.paid} ` +
        `unknown=${summary.unknown} skipped=${summary.skipped}`
    )
  /*
   * ORDER PAY_RECONCILE_GO, step 5: paid-without-key > 0 means a buyer paid
   * and has no key. Close the shop at once and tell the owner. The env file
   * is not edited here; the next sweep and any restart keep the counter in
   * front of the shop because haltPay is checked by payEnabled().
   */
  try {
    const broken = await pool.query(
      `SELECT count(*)::int AS n FROM course_order
        WHERE status = 'paid' AND key IS NULL`
    )
    const n = Number(broken.rows[0]?.n ?? 0)
    if (n > 0) {
      haltPay(`paid_without_key=${n}`)
      if (alarmLastCount !== n) {
        console.warn(
          `[pay-alarm] paid_without_key=${n} — checkout closed until fixed`
        )
        await tell(
          { tellOwner: deps.tellOwner, env: deps.env ?? process.env },
          `PAY ALARM: ${n} paid order(s) without a key. Checkout was closed (PAY_ENABLED=0 in memory). Check course_order now.`
        )
        alarmLastCount = n
      }
    } else {
      alarmLastCount = -1
    }
  } catch (e) {
    console.warn('[pay-alarm] check failed:', String(e).slice(0, 120))
  }
  return summary
}

/** Last paid-without-key count the owner was told about (once per change). */
let alarmLastCount = -1
