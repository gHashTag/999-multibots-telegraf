/**
 * ADMIN-ONLY: settle one site order by hand after checking Robokassa.
 *
 * This is a server-side command, not a public endpoint. Run it inside the
 * render container (or with the same environment):
 *
 *   docker exec t27ai-render npx tsx scripts/mark-course-paid.ts <invId>
 *
 * It never trusts the operator's word: it asks Robokassa's OpStateExt for the
 * invoice first, and marks the order paid only when State.Code = 100 AND the
 * paid sum equals the amount frozen on the order row. The claim is claim-once
 * and mints at most one key through the same fulfil() as the normal
 * notification. Every run writes one course_order_audit row and one log line
 * with no secret values.
 *
 * Exit code: 0 when the order is now paid (or was already paid), 1 otherwise.
 */
import { Pool } from 'pg'
import {
  ensureCheckoutTables,
  INV_START,
} from '../src/agent/course-checkout'
import {
  ensureReconcileAudit,
  reconcileOrder,
  type PendingSiteOrder,
} from '../src/agent/course-reconcile'

async function main(): Promise<number> {
  const raw = process.argv[2] || ''
  if (!/^\d{1,10}$/.test(raw)) {
    console.error('usage: mark-course-paid.ts <invId>')
    return 1
  }
  const invId = Number(raw)
  if (!Number.isInteger(invId) || invId < INV_START) {
    console.error(`refused: ${invId} is not a site order (InvId < ${INV_START})`)
    return 1
  }
  const url = process.env.DATABASE_URL
  if (!url) {
    console.error('DATABASE_URL is not set')
    return 1
  }
  const pool = new Pool({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  })
  try {
    await ensureCheckoutTables(pool)
    await ensureReconcileAudit(pool)
    const found = await pool.query(
      `SELECT inv_id, email, route, rub, status, key, pay_via, created_at
         FROM course_order WHERE inv_id = $1`,
      [invId]
    )
    const row = found.rows[0] as PendingSiteOrder | undefined
    if (!row) {
      console.error(`order ${invId} not found`)
      return 1
    }
    if (row.status === 'paid') {
      console.log(
        `inv=${invId} action=already_paid keyIssued=${row.key !== null}`
      )
      return 0
    }
    const out = await reconcileOrder(pool, row, { actor: 'admin-cli' })
    console.log(
      `inv=${invId} action=${out.action}` +
        ('keyIssued' in out ? ` keyIssued=${out.keyIssued}` : '') +
        ('until' in out && out.until ? ` until=${out.until.slice(0, 10)}` : '') +
        ('state' in out && out.state !== undefined ? ` state=${out.state}` : '') +
        ('why' in out && out.why ? ` why=${out.why}` : '')
    )
    return out.action === 'paid' ? 0 : 1
  } finally {
    await pool.end().catch(() => {})
  }
}

main()
  .then(code => {
    process.exitCode = code
  })
  .catch(e => {
    console.error('mark-course-paid failed:', String(e).slice(0, 200))
    process.exitCode = 1
  })
