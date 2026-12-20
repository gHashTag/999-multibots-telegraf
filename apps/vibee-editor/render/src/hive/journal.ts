/**
 * THE HIVE JOURNAL -- WHAT HAPPENS, AND WHO GETS TO SEE IT.
 *
 * Owner, 2026-09-07: "the Queen should see every event and I am the
 * super-admin", and "show me the bot logs right in the agent chat -- the pulse
 * of the project, so I can react in time".
 *
 * MEASURED BEFORE CREATING A NEW TABLE
 *
 * On 2026-09-07 every write path in both repositories was surveyed. Result:
 *
 *   - There is NO general event log. Of the 19 tables that actually exist in
 *     Supabase, not one is one. Names such as `ai_requests` and
 *     `bot_skills_log` appear in code but are absent from the database, so
 *     `skillManager.ts:41` writes into nothing.
 *
 *   - `payments_v2` is the only cross-cutting stream, but it covers money
 *     alone, and it is NOT append-only: `status` is rewritten in six places.
 *     As evidence of what happened it does not qualify.
 *
 *   - trios has `gardener_decisions` and `platform_audit_events`. Both are
 *     append-only, and both have zero readers. That is how this kind of work
 *     dies: the journal is written, nobody looks at it, and a month later it
 *     is just occupying space.
 *
 * Hence the rule of this file: the reader (`feed`) is written together with the
 * writer and wired to the pulse the same day. A journal without a screen is not
 * started here.
 *
 * THE VISIBILITY BORDER -- THE MAIN THING IN THIS FILE
 *
 * By construction the journal holds the events of ALL clients. That makes it
 * the most dangerous place in the system: one unfiltered read, and a bot owner
 * sees a neighbour's revenue.
 *
 * So it may be read ONLY through `visibilityOf` from `roles.ts`:
 *
 *   keeper -- the whole farm;
 *   owner  -- events of THEIR bots plus their own;
 *   bee    -- their own only.
 *
 * An event with no `bot_name` is visible to its subject and to the keeper. That
 * is neither a detail nor a rare case: the survey found the tenant knowable at
 * only 8 sites out of 31. A rejected Robokassa signature knows only the invoice
 * id; a refused pairing claim knows nobody at all. An unknown tenant is a
 * reason to hide, not to show widely.
 *
 * WHAT DOES NOT GO IN HERE
 *
 * No message text, no prompts, no phone numbers, no tokens, no file links. The
 * journal answers "what happened and to whom", not "what the person wrote".
 * Otherwise it becomes a second store of personal data -- with the same duties
 * and nobody's consent.
 */

import { type Visibility, botFilter } from './roles'

export interface JournalPool {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}

/**
 * What happened. A closed list: a free-form string turns the feed into noise,
 * and in six months into forty spellings of the same thing.
 *
 * Kinds are named after the RESULT, not the route: `sign-in`, not
 * `POST /api/auth/telegram`. Routes get renamed; the event stays the same.
 */
export type EventKind =
  // access
  | 'sign-in'
  | 'sign-in-refused'
  | 'code-issued'
  | 'code-claimed'
  | 'code-refused'
  | 'sign-out'
  | 'telegram-connected'
  | 'telegram-disconnected'
  // money
  | 'payment'
  /** An invoice left the cashier; nothing has followed yet. */
  | 'invoice'
  /** Telegram or the cashier refused; the person did not pay. */
  | 'payment-failed'
  /** The person closed the cashier without paying. */
  | 'payment-cancelled'
  | 'payment-lost'
  /**
   * THE MONEY ARRIVED AND NOBODY EVER CREDITED IT.
   *
   * Written by the bot's hourly TON watch. That channel credits when the PAYER
   * presses "check payment": the coins carry the invoice id in their comment,
   * the scene looks at the chain, finds them and completes the row. Nothing
   * else ever looks -- so a person who pays and closes the app leaves coins on
   * a public chain against a row that says PENDING, with no watcher at all.
   *
   * Measured on the other channel first: five people, 822 stars, found only
   * because somebody ran a reconcile by hand (docs/audit/paid-and-never-
   * credited.md). This kind is the standing version of that question.
   *
   * It is never written by whatever credits: crediting is the owner's
   * decision, and a watcher that also acted would be deciding it.
   */
  | 'payment-unclaimed'
  /**
   * A MONEY WATCH SAYING IT LOOKED AND FOUND NOTHING.
   *
   * The two unclaimed-money watches (TON hourly, Robokassa daily) write only
   * when they find something, which makes a working watch and a dead one
   * exactly the same silence -- the mistake this journal already learned once
   * with `sweep-held`, and which I repeated the day after writing it down.
   *
   * Rate-limited by the bot to one per channel per twenty hours: frequent
   * enough that a gap is evidence, rare enough not to bury the days when money
   * was actually owed.
   */
  | 'watch-quiet'
  /**
   * EVERY ERROR OF EVERY BOT, ONE LINE PER WINDOW.
   *
   * Owner, 2026-09-20: the bots' errors must reach the board with the highest
   * priority. Before this they went to a platform log nobody reads and, for the
   * few that survive the alert throttle, to a push -- neither of which is a
   * record, so "what has been breaking this week" had no answer anywhere.
   *
   * Rolled up by the BOT, not here (hiveErrors.ts): one broken dependency in a
   * shared handler fails on every update, and one note per error would make a
   * storm a wall that buries the unrelated failure that mattered.
   */
  | 'bot-errors'
  /**
   * SOMEBODY WROTE, AND NOBODY ANSWERED.
   *
   * The fault report that appears in no log: from the code's side nothing
   * failed, a person simply said something is broken, or asked and was left.
   * Written with the person, because the point is to go back to them -- and
   * never with their words, which live in Postgres and Zep and stay there.
   */
  | 'client-unanswered'
  /**
   * A CLIENT SAID SOMETHING IS BROKEN, AND IT IS NOW A NUMBERED DEFECT.
   * Written by report_defect (agent/client-defects.ts) with the owner, the
   * lead and `#id` -- never the words, which stay in client_defects and
   * crm_messages under the owner's id.
   */
  | 'client-defect'
  /** The owner closed one of those defects; the client hears it in the DM. */
  | 'defect-fixed'
  | 'payment-forged'
  | 'tokens-spent'
  | 'tokens-refunded'
  // content
  | 'created'
  | 'published'
  | 'unpublished'
  | 'approved'
  // the seller's proactive sweep (bot service, via /api/hive/note)
  | 'sweep-idle'
  | 'sweep-card'
  | 'sweep-failed'
  /** A busy provider: the seller deferred the client to the next tick. */
  | 'sweep-deferred'
  /**
   * THE SELLER SAYING IT IS ALIVE WHILE IT DELIBERATELY DOES NOTHING.
   *
   * A sweep that holds -- a card is still pressable, so drawing another would
   * evict it -- writes nothing, on purpose: a line every half hour would bury
   * the days when something happened. The cost of that silence is that a hold
   * and a dead cron look identical, and for fifteen cycles the only way to
   * tell them apart was to reason about backoff arithmetic.
   *
   * So: at most one of these per HEARTBEAT, and only while holding. Rare
   * enough not to be noise, frequent enough that silence becomes evidence.
   */
  | 'sweep-held'
  /**
   * NOBODY HAS SWEPT FOR HALF A DAY, AND THAT IS NOT A PAUSE ANY MORE.
   *
   * Written by the render, not by the sweep -- a seller that has stopped
   * cannot report that it stopped. The render is a different service on a
   * different process, so it survives exactly the failure this is for.
   *
   * Depends on `sweep-held` existing: without a heartbeat a legitimate hold
   * is silent for twelve hours and this would cry wolf every night. The two
   * ship together or not at all.
   */
  | 'seller-silent'
  /*
   * THE PRESS ITSELF. The central act of this product left no trace anywhere.
   *
   * A confirmed card wrote a `written` touch only when the draft carried a
   * lead, the log line for a successful press does not exist, and the journal
   * had nothing for it. So "how often does the owner press" -- the number the
   * whole design's throughput IS -- could not be answered from production at
   * all. An investigation on 2026-09-16 named it as the one thing it could
   * not establish, and it was right: there was nothing to read.
   */
  | 'card-pressed'
  /*
   * A CARD THAT LEFT WITH NOBODY PRESSING ANYTHING.
   *
   * The bot has been posting this kind since AUTO shipped, and the door did
   * not know the word: every automatic send was refused with 400 and written
   * nowhere. So the one number a person asks of an assistant -- "how much did
   * it do without me?" -- read zero by construction, and read zero the
   * louder the better AUTO worked. `crm_autopilot.sent_today` is not the
   * memory: it resets at midnight and exists to bound the day.
   */
  | 'card-auto-sent'
  /*
   * A DRAWING NOBODY SENT IS A COST, NOT A FAILURE.
   *
   * One draft per owner, so a later proposal -- including the owner's own
   * next question -- replaces a waiting card, and a picture that was already
   * paid for at the provider goes unseen. That is expected behaviour with a
   * price, and it was being written as `failure`.
   *
   * Measured 2026-09-16: FORTY-ONE of the forty-one failures in the journal's
   * window were this one line. A channel where every entry is the same entry
   * is not a channel -- and the thing it was burying is the one that matters,
   * `tokens-refunded` turning into `failure` when a refund does NOT go
   * through. Somebody's money not coming back must not sit in a list of
   * eight-a-day expected events.
   */
  | 'draft-unsent'
  /** The lead magnet refused to be made, and why. */
  | 'gift-refused'
  /**
   * The lead magnet was accepted and paid for at the provider, but was still
   * drawing when the turn stopped waiting. NOT a refusal: its task id is kept
   * with the debt and the picture comes later (late-picture.ts).
   */
  | 'gift-late'
  /** A late portrait finished and was copied to our storage for its person. */
  | 'gift-recovered'
  // other
  | 'failure'

/**
 * How urgent this is FOR A PERSON, not for a log.
 *
 * Not a "log level": the pulse has a different job. `alarm` means "look now, or
 * we lose money or let a stranger in". Everything else is read when there is
 * time.
 */
export type Severity = 'normal' | 'attention' | 'alarm'

export interface HiveEvent {
  kind: EventKind
  /** Whose event this is. Empty means nobody's, and only a keeper may see it. */
  who?: string | null
  /** Whose bot. Empty means outside a tenant: subject and keeper only. */
  bot?: string | null
  amount?: number | null
  /** A short human note: "video, 6 scenes" -- NOT a prompt and not a link. */
  what?: string | null
  /**
   * WHICH CLIENT THIS WAS ABOUT -- an id, never a name and never a word they
   * wrote. Without it the journal can say "he stepped in thirteen times" and
   * not "with whom", which is the only half of that sentence worth acting on.
   * Optional by design: most kinds are about nobody in particular.
   */
  lead?: string | null
  severity?: Severity
}

let tableReady = false
/**
 * Whether this database took the lead_id column.
 *
 * False means the notes lose one field; it must never mean the notes are
 * lost. `record` asks for the narrow INSERT instead -- writing a row with a
 * column the table does not have would refuse the whole write, and `record`
 * swallows refusals by design, so the journal would go quiet with nothing
 * saying why.
 */
let leadColumn = false

export async function ensureJournalTable(pool: JournalPool): Promise<void> {
  if (tableReady) return
  await pool.query(
    `CREATE TABLE IF NOT EXISTS hive_events (
       id bigserial PRIMARY KEY,
       kind text NOT NULL,
       who text,
       bot text,
       amount numeric,
       what text,
       severity text NOT NULL DEFAULT 'normal',
       at timestamptz NOT NULL DEFAULT now()
     )`
  )
  /*
   * Added after the table existed in production, so it is an ALTER and not a
   * column in the CREATE above: the CREATE never runs again there.
   *
   * IN ITS OWN try, and this is not defensive habit -- it was measured. The
   * whole schema step shares one failure path with `record`, so a database
   * that cannot do this ALTER (no rights, an older engine, a stand-in that
   * does not know the word) stopped recording EVERYTHING, not just the
   * column. Three unrelated suites went red the hour this shipped, and in
   * production the same shape would have been silent: `record` swallows its
   * failures on purpose, because a journal that is down must not hold up the
   * act it is recording.
   *
   * The column is an improvement to a note, never a condition for writing
   * one. `record` passes lead_id anyway; a database without the column
   * refuses that INSERT and the write is lost -- so a deployment that cannot
   * add the column must be seen in the logs rather than guessed at here.
   */
  try {
    await pool.query(
      `ALTER TABLE hive_events ADD COLUMN IF NOT EXISTS lead_id text`
    )
    leadColumn = true
  } catch (e) {
    leadColumn = false
    console.warn(
      '[hive] lead_id column not added; notes will carry no client',
      e instanceof Error ? e.message : String(e)
    )
  }
  // The feed is always read as "the latest", and almost always filtered by
  // subject or by bot. Without these indexes it gets slow at the first ten
  // thousand rows -- exactly where people start looking at it.
  await pool.query(
    `CREATE INDEX IF NOT EXISTS hive_events_recent ON hive_events (at DESC, id DESC)`
  )
  await pool.query(
    `CREATE INDEX IF NOT EXISTS hive_events_who ON hive_events (who, at DESC)`
  )
  await pool.query(
    `CREATE INDEX IF NOT EXISTS hive_events_bot ON hive_events (bot, at DESC)`
  )
  tableReady = true
}

/** For tests only. */
export function forgetTable(): void {
  leadColumn = false
  tableReady = false
}

/**
 * Record an event. NEVER throws and never waits long.
 *
 * The journal is observation, not part of the deed. A failed write must not
 * cancel a payment, a publish or a sign-in: an event for whose sake the action
 * was broken is no longer observation, it is interference. For the same reason
 * callers are free not to await it (`void record(...)`).
 */
export async function record(
  pool: JournalPool,
  e: HiveEvent
): Promise<'recorded' | 'not recorded'> {
  try {
    await ensureJournalTable(pool)
    await pool.query(
      leadColumn
        ? `INSERT INTO hive_events (kind, who, bot, amount, what, severity, lead_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`
        : `INSERT INTO hive_events (kind, who, bot, amount, what, severity)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        e.kind,
        (e.who ?? '').toString().trim() || null,
        (e.bot ?? '').toString().trim() || null,
        e.amount ?? null,
        // Trimmed: a note for a person, not a place for a prompt.
        e.what ? String(e.what).slice(0, 200) : null,
        e.severity ?? 'normal',
        ...(leadColumn ? [(e.lead ?? '').toString().trim() || null] : []),
      ]
    )
    return 'recorded'
  } catch {
    return 'not recorded'
  }
}

export interface JournalRow {
  id: number
  kind: string
  who: string | null
  bot: string | null
  amount: number | null
  what: string | null
  severity: string
  at: string
}

/**
 * The event feed WITHIN THE SCOPE OF VISIBILITY.
 *
 * The only way to read the journal. There is deliberately no "unfiltered
 * reader" here, and there must not be one: it would immediately end up in some
 * route, and the border between clients would disappear silently.
 */
export async function feed(
  pool: JournalPool,
  v: Visibility,
  { limit = 50, before }: { limit?: number; before?: number } = {}
): Promise<JournalRow[]> {
  await ensureJournalTable(pool)
  const cap = Math.min(Math.max(1, Math.trunc(limit) || 1), 200)
  const bots = botFilter(v)
  const cursor = Number.isFinite(before as number) ? Number(before) : null
  const cols = `id, kind, who, bot, amount, what, severity, at`
  const slice = cursor === null ? '' : ' AND id < $C'

  if (bots === null) {
    // Keeper: the whole farm, including events with no subject (a forged
    // signature, a refused pairing claim) -- nobody else can see those.
    const r = await pool.query(
      `SELECT ${cols} FROM hive_events
        WHERE true${slice.replace('$C', '$2')}
        ORDER BY at DESC, id DESC LIMIT $1`,
      cursor === null ? [cap] : [cap, cursor]
    )
    return r.rows as JournalRow[]
  }

  /*
   * Owner and bee: their own events PLUS the events of their bots.
   *
   * `who = $2` is required for an owner too: their own sign-ins and payments
   * often carry no `bot_name` (by the survey, most of them), and without this
   * condition they would not even see themselves.
   *
   * An empty bot list is a legitimate case (a bee). Then only `who = $2`
   * remains, and that is correct.
   *
   * `who IS NOT NULL` is implied by the equality: an event with no subject can
   * never match `$2`, so nobody's events do not leak in here.
   */
  const r = await pool.query(
    `SELECT ${cols} FROM hive_events
      WHERE (who = $2 OR (bot IS NOT NULL AND bot = ANY($3)))${slice.replace('$C', '$4')}
      ORDER BY at DESC, id DESC LIMIT $1`,
    cursor === null ? [cap, v.who, bots] : [cap, v.who, bots, cursor]
  )
  return r.rows as JournalRow[]
}

/**
 * The pulse: a short summary over a time window, also within the scope.
 *
 * Separate from the feed because "what is happening" and "how much of it" are
 * different questions. The agent chat gets the summary: nobody reads a hundred
 * feed lines, but everybody reads "12 sign-ins, 3 payments, 1 alarm".
 */
export interface Pulse {
  hours: number
  total: number
  alarms: number
  byKind: Array<{ kind: string; count: number }>
}

export async function pulse(
  pool: JournalPool,
  v: Visibility,
  { hours = 24 }: { hours?: number } = {}
): Promise<Pulse> {
  const window = Math.min(Math.max(1, Math.trunc(hours) || 1), 24 * 30)
  // Counted from the same feed rather than a separate query: two different
  // visibility conditions over the same data will drift one day, and they will
  // drift towards "showed too much".
  const rows = await feed(pool, v, { limit: 200 })
  const edge = Date.now() - window * 3600_000
  const fresh = rows.filter(r => {
    const t = new Date(r.at).getTime()
    return Number.isFinite(t) ? t >= edge : true
  })
  const tally = new Map<string, number>()
  for (const r of fresh) tally.set(r.kind, (tally.get(r.kind) ?? 0) + 1)
  return {
    hours: window,
    total: fresh.length,
    alarms: fresh.filter(r => r.severity === 'alarm').length,
    byKind: [...tally.entries()]
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => b.count - a.count),
  }
}
