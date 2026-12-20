/**
 * TOKEN LEDGER — every movement of a person's tokens, written once, next to the
 * balance it changed.
 *
 * Owner, 2026-09-09: "the new project starts from zero on the platform database;
 * every payment must be tracked; we must know exactly what each expense was
 * for." The old bot ledger (Supabase payments_v2) is the archive; this file is
 * the new project's book of record.
 *
 * WHY A SEPARATE TABLE. `user_tokens` is one integer per person. It answers
 * "how much" and nothing else: seven writers in three files added and
 * subtracted from it with `UPDATE ... balance = balance ± $2`, and after the
 * fact nobody could say which generation, refund or purchase produced the
 * number. That is exactly the question the owner asked about the old ledger
 * the same day, where 56 % of the expense rows said only "Payment operation".
 *
 * HOW. `moveTokens` is the ONLY way tokens move: it applies the delta to
 * `user_tokens` (refusing an overdraft in the same statement, so two parallel
 * spends cannot both pass) and appends one `token_ledger` row with the balance
 * after the move, the kind, a human reason and an optional reference (a Stars
 * charge id, a job id). Both statements run in one transaction when the pool
 * can lend a connection, so a crash between them cannot move money without a
 * record. A structural test pins that no other file writes `user_tokens`.
 *
 * OPENING ROW. Balances existed before this ledger. The first movement of a
 * person whose balance is non-zero and whose ledger is empty writes an
 * `adjustment` row equal to that balance, so that from the first entry on
 * `SUM(delta) = balance` holds for everyone — `ledgerDrift` checks it.
 */

export type Queryable = {
  query: (
    sql: string,
    params?: unknown[]
  ) => Promise<{ rows: any[]; rowCount?: number | null }>
}
type Client = Queryable & { release: () => void }
type MaybePool = Queryable & { connect?: () => Promise<Client> }

export type MoveKind =
  | 'purchase'
  | 'grant'
  | 'spend'
  | 'refund'
  | 'adjustment'
  /** Unspent tokens of one batch, burned a month after they landed (token-burn.ts). */
  | 'expire'

export interface Move {
  telegramId: string
  /** Positive credits, negative debits. Never zero. Integer tokens. */
  delta: number
  kind: MoveKind
  /** For a person: "Telegram Stars", "image_generate kie/flux", "welcome tokens". */
  reason: string
  /** Idempotency / cross-reference: a Stars charge id, a job id. */
  ref?: string | null
  /**
   * WRITE THIS MOVEMENT AT MOST ONCE, keyed by `kind` + `ref`.
   *
   * A refund is the case that needs it. `refundByTid` was an unconditional
   * credit: whatever path reached it gave the tokens back again, so a retried
   * request, a redelivered webhook or a second pass over the same error branch
   * minted tokens out of nothing — and the ledger recorded each one as a
   * legitimate refund, which is worse than not recording it, because the book
   * then agrees with the inflated balance.
   *
   * The guard is the unique index, not the lookup: two concurrent transactions
   * both pass the SELECT, and the second INSERT is the one the database
   * refuses. The lookup only exists so the ordinary duplicate gets a calm
   * `duplicate` answer instead of a raised error.
   */
  once?: boolean
  meta?: Record<string, unknown>
}

export type MoveOutcome =
  | { ok: true; balance: number; id?: number }
  | {
      ok: false
      balance: number
      reason: 'insufficient' | 'invalid delta' | 'duplicate'
    }

export const OPENING_REASON = 'opening balance before the ledger'

let tablesReady = false

export async function ensureTokenLedger(q: Queryable): Promise<void> {
  if (tablesReady) return
  await q.query(
    `CREATE TABLE IF NOT EXISTS user_tokens (
       telegram_id text PRIMARY KEY,
       balance int NOT NULL,
       updated_at timestamptz NOT NULL DEFAULT now()
     )`,
    []
  )
  await q.query(
    `CREATE TABLE IF NOT EXISTS token_ledger (
       id bigserial PRIMARY KEY,
       telegram_id text NOT NULL,
       delta int NOT NULL CHECK (delta <> 0),
       balance_after int NOT NULL,
       kind text NOT NULL CHECK (kind IN ('purchase','grant','spend','refund','adjustment','expire')),
       reason text NOT NULL,
       ref text,
       meta jsonb NOT NULL DEFAULT '{}'::jsonb,
       created_at timestamptz NOT NULL DEFAULT now()
     )`,
    []
  )
  await q.query(
    `CREATE INDEX IF NOT EXISTS token_ledger_person_time
       ON token_ledger (telegram_id, created_at DESC)`,
    []
  )
  // The idempotency guard behind `Move.once`. Partial, so the movements that
  // legitimately have no reference (every spend) are untouched. Checked
  // against live data before it was added: no (kind, ref) pair repeats.
  await q.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS token_ledger_once
       ON token_ledger (kind, ref) WHERE ref IS NOT NULL`,
    []
  )
  tablesReady = true
}

/** Tests only: forget that the tables were created. */
export function forgetTokenLedgerTables(): void {
  tablesReady = false
}

/**
 * A CONNECTION ALREADY BORROWED FROM A POOL IS NOT A POOL.
 *
 * This decided "pool or plain client" by asking whether `connect` is a
 * function -- and a pg PoolClient HAS one. pg-pool's _acquireClient only
 * attaches `release`; Client.prototype.connect is untouched. So when
 * creditStarsPayment borrowed a client, opened its transaction and handed
 * that client here, this called connect() on it a second time, and pg
 * refuses: "Client has already been connected. You cannot reuse a client."
 *
 * The whole credit then rolled back. Not an edge case: EVERY Stars payment on
 * both routes. The person was charged, no tokens arrived, no row reached
 * star_payments, and the bot told them "the payment went through but
 * crediting failed". On the mini-app route it is worse, because the invoice is
 * marked redeemed before the credit, so a later verify can no longer find it.
 *
 * `release` is the honest signal: a Pool does not have one, a borrowed client
 * does. A borrowed connection means somebody else owns the transaction, so the
 * work runs on it directly -- which is exactly what the caller intended when
 * it passed its own client in.
 */
function isBorrowedConnection(pool: MaybePool): boolean {
  return typeof (pool as { release?: unknown })?.release === 'function'
}

async function inTransaction<T>(
  pool: MaybePool,
  work: (q: Queryable) => Promise<T>
): Promise<T> {
  if (isBorrowedConnection(pool)) return work(pool)
  if (typeof pool.connect !== 'function') return work(pool)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const out = await work(client)
    await client.query('COMMIT')
    return out
  } catch (e) {
    try {
      await client.query('ROLLBACK')
    } catch {
      // The connection is already gone; the server rolls back for us.
    }
    throw e
  } finally {
    client.release()
  }
}

async function currentBalance(q: Queryable, tid: string): Promise<number> {
  const r = await q.query(
    `SELECT balance FROM user_tokens WHERE telegram_id = $1`,
    [tid]
  )
  return Number(r.rows[0]?.balance ?? 0)
}

async function writeOpeningRowIfNeeded(
  q: Queryable,
  tid: string
): Promise<void> {
  const seen = await q.query(
    `SELECT 1 FROM token_ledger WHERE telegram_id = $1 LIMIT 1`,
    [tid]
  )
  if (seen.rows.length > 0) return
  const before = await currentBalance(q, tid)
  if (before === 0) return
  await q.query(
    `INSERT INTO token_ledger (telegram_id, delta, balance_after, kind, reason, ref, meta)
     VALUES ($1, $2, $3, 'adjustment', $4, NULL, '{}'::jsonb)`,
    [tid, before, before, OPENING_REASON]
  )
}

export async function moveTokens(
  pool: MaybePool,
  m: Move
): Promise<MoveOutcome> {
  const tid = String(m.telegramId ?? '').trim()
  if (!tid || !Number.isSafeInteger(m.delta) || m.delta === 0) {
    return { ok: false, balance: 0, reason: 'invalid delta' }
  }
  await ensureTokenLedger(pool)
  try {
    return await inTransaction(pool, async q => {
      return await applyMove(q, tid, m)
    })
  } catch (e) {
    // The unique index refused a second movement with the same (kind, ref).
    // That is the guard doing its job, not a failure: report it as such.
    if (isDuplicateMove(e)) {
      return {
        ok: false,
        balance: await currentBalance(pool, tid).catch(() => 0),
        reason: 'duplicate',
      }
    }
    throw e
  }
}

function isDuplicateMove(e: unknown): boolean {
  const code = (e as { code?: string })?.code
  const constraint = (e as { constraint?: string })?.constraint
  return code === '23505' && constraint === 'token_ledger_once'
}

async function applyMove(
  q: Queryable,
  tid: string,
  m: Move
): Promise<MoveOutcome> {
  if (m.once && m.ref) {
    const seen = await q.query(
      `SELECT 1 FROM token_ledger WHERE kind = $1 AND ref = $2 LIMIT 1`,
      [m.kind, String(m.ref)]
    )
    if (seen.rows.length > 0) {
      return {
        ok: false,
        balance: await currentBalance(q, tid),
        reason: 'duplicate',
      }
    }
  }
  await writeOpeningRowIfNeeded(q, tid)
  let after: number | null = null
  if (m.delta < 0) {
    // Check and debit in ONE statement: two parallel spends cannot both pass.
    // Same statement shape the writers used before the ledger existed, so
    // every fake pool in the test suite still recognises it.
    const r = await q.query(
      `UPDATE user_tokens SET balance = balance - $2, updated_at = now()
         WHERE telegram_id = $1 AND balance >= $2 RETURNING balance`,
      [tid, -m.delta]
    )
    if (r.rows.length === 0) {
      return {
        ok: false,
        balance: await currentBalance(q, tid),
        reason: 'insufficient',
      }
    }
    after = Number(r.rows[0].balance)
  } else {
    // The credit statement the refund writers always used; a person with no
    // row yet (a first purchase) gets the upsert instead.
    const upd = await q.query(
      `UPDATE user_tokens SET balance = balance + $2, updated_at = now()
         WHERE telegram_id = $1 RETURNING balance`,
      [tid, m.delta]
    )
    if (upd.rows.length > 0) {
      after = Number(upd.rows[0].balance)
    } else {
      const ins = await q.query(
        `INSERT INTO user_tokens (telegram_id, balance)
           VALUES ($1, $2)
           ON CONFLICT (telegram_id)
           DO UPDATE SET balance = user_tokens.balance + $2, updated_at = now()
           RETURNING balance`,
        [tid, m.delta]
      )
      after = ins.rows[0]?.balance != null ? Number(ins.rows[0].balance) : null
    }
  }
  const wrote = await q.query(
    `INSERT INTO token_ledger (telegram_id, delta, balance_after, kind, reason, ref, meta)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb) RETURNING id`,
    [
      tid,
      m.delta,
      after,
      m.kind,
      String(m.reason).slice(0, 200),
      m.ref ? String(m.ref) : null,
      JSON.stringify(m.meta ?? {}),
    ]
  )
  // The row id is what a refund refers back to, so the money can only be
  // given back once for one charge. See `Move.once`.
  const id = wrote.rows[0]?.id
  return {
    ok: true,
    balance: after ?? 0,
    id: id == null ? undefined : Number(id),
  }
}

/**
 * The welcome grant, recorded. Inserts the row with `amount` tokens only when
 * the person has none yet; returns the current balance either way.
 */
export async function grantWelcomeIfNew(
  pool: MaybePool,
  telegramId: string,
  amount: number
): Promise<number> {
  const tid = String(telegramId)
  await ensureTokenLedger(pool)
  return inTransaction(pool, async q => {
    const ins = await q.query(
      `INSERT INTO user_tokens (telegram_id, balance)
       VALUES ($1, $2) ON CONFLICT (telegram_id) DO NOTHING RETURNING balance`,
      [tid, amount]
    )
    if (ins.rows.length > 0 && amount > 0) {
      await q.query(
        `INSERT INTO token_ledger (telegram_id, delta, balance_after, kind, reason, ref, meta)
         VALUES ($1, $2, $2, 'grant', 'welcome tokens', NULL, '{}'::jsonb)`,
        [tid, amount]
      )
      return amount
    }
    return currentBalance(q, tid)
  })
}

export interface LedgerRow {
  id: number
  delta: number
  balance_after: number
  kind: MoveKind
  reason: string
  ref: string | null
  meta: Record<string, unknown>
  created_at: string
}

/** Newest first. This is what answers "what were my expenses for". */
export async function tokenHistory(
  q: Queryable,
  telegramId: string,
  limit = 50
): Promise<LedgerRow[]> {
  await ensureTokenLedger(q)
  const r = await q.query(
    `SELECT id, delta, balance_after, kind, reason, ref, meta, created_at
       FROM token_ledger WHERE telegram_id = $1
       ORDER BY id DESC LIMIT $2`,
    [String(telegramId), Math.max(1, Math.min(500, limit))]
  )
  return r.rows
}

/**
 * People whose balance no longer equals the sum of their ledger. Empty means
 * the book is whole. Anything here is a writer that bypassed moveTokens.
 */
export async function ledgerDrift(
  q: Queryable
): Promise<
  Array<{ telegram_id: string; balance: number; ledger_sum: number }>
> {
  await ensureTokenLedger(q)
  // Two plain statements, compared here: a join would name columns of one
  // table inside a statement about the other, which the column census reads
  // as a column nobody created.
  const balances = await q.query(
    `SELECT telegram_id, balance FROM user_tokens`,
    []
  )
  const sums = await q.query(
    `SELECT telegram_id, SUM(delta) AS delta FROM token_ledger GROUP BY telegram_id`,
    []
  )
  const byId = new Map<string, number>()
  for (const x of sums.rows) byId.set(String(x.telegram_id), Number(x.delta))
  return balances.rows
    .map((x: any) => ({
      telegram_id: String(x.telegram_id),
      balance: Number(x.balance),
      ledger_sum: byId.get(String(x.telegram_id)) ?? 0,
    }))
    .filter(x => x.balance !== x.ledger_sum)
}

export const RECONCILE_REASON = 'balance written outside the ledger'

/**
 * WRITE THE MISSING HISTORY DOWN ONCE, SO DRIFT CAN BECOME AN ALARM.
 *
 * `ledgerDrift` was written to be checked and then never was, and it could not
 * have been: 96 wallets carried 100 286 tokens of drift, so its answer was
 * never empty and nothing could be raised on it. The drift had one cause, in
 * two shapes -- balances written straight into `user_tokens` before the ledger
 * existed, and the 2026-09-20 carry from the archive, which did the same
 * thing. Both are honest money; neither left a row.
 *
 * The opening-row rule in `moveTokens` cannot clear this. It fires only when
 * the ledger is EMPTY, so the ten wallets that already had a club grant would
 * have stayed adrift for good.
 *
 * So each drifting wallet gets ONE `adjustment` row for exactly its drift,
 * saying where the tokens came from. The balance is not touched -- it is the
 * number the person already has, and the book is what was wrong. Keyed on
 * `reconcile:<id>:<stamp>` with `once`, so running it twice writes nothing the
 * second time; `stamp` is passed in rather than read from the clock so a rerun
 * of the same reconciliation is recognisably the same one.
 *
 * After this, drift means what its name says: somebody wrote the balance
 * behind the ledger's back, today.
 */
export async function reconcileLedgerDrift(
  pool: MaybePool,
  stamp: string,
  opts: { dryRun?: boolean } = {}
): Promise<Array<{ telegram_id: string; delta: number; balance: number }>> {
  await ensureTokenLedger(pool)
  const drifting = await ledgerDrift(pool)
  const planned = drifting.map(d => ({
    telegram_id: d.telegram_id,
    delta: d.balance - d.ledger_sum,
    balance: d.balance,
  }))
  if (opts.dryRun) return planned
  const written: typeof planned = []
  for (const row of planned) {
    try {
      const r = await pool.query(
        `INSERT INTO token_ledger (telegram_id, delta, balance_after, kind, reason, ref, meta)
         VALUES ($1, $2, $3, 'adjustment', $4, $5, $6::jsonb)`,
        [
          row.telegram_id,
          row.delta,
          row.balance,
          RECONCILE_REASON,
          `reconcile:${row.telegram_id}:${stamp}`,
          JSON.stringify({ stamp, was_missing: row.delta }),
        ]
      )
      if ((r.rowCount ?? 0) > 0) written.push(row)
    } catch (e) {
      // The unique index refusing a rerun is the expected outcome, not a
      // failure. Anything else is somebody else's problem and must be seen.
      if (!isDuplicateMove(e)) throw e
    }
  }
  return written
}
