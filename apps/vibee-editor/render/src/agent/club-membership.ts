/**
 * THE CLUB: A TELEGRAM STARS SUBSCRIPTION, 10 000 STARS EVERY 30 DAYS,
 * THIRTY PERCENT BACK IN TOKENS.
 *
 * The owner's decision (2026-09-09, after the one-off shape was dropped): the
 * digital twin -- DMs, groups, reels, content plan, blog -- is entered by a
 * monthly subscription at the measured Telegram ceiling: 10 000 Stars per
 * period, the only period Telegram allows (30 days). Thirty percent of every
 * charge returns to the buyer as tokens on the top pack rate (2 571 tokens);
 * seventy percent is the owner's income. When the tokens run out the person
 * tops up through the ordinary packs.
 *
 * WHAT A SUBSCRIPTION CHANGES. Telegram charges again every 30 days WITHOUT
 * a new invoice from us, so the pending-row rail of /api/tokens/verify sees
 * only the FIRST charge. Renewals are found by scanning getStarTransactions
 * for transactions carrying `subscription_period` from a known member, and
 * every such transaction is booked exactly once (unique star_tx_id): tokens
 * credited, membership extended to the transaction's expiration. The scan
 * runs when the member opens the app (verify) and on an hourly sweep, so a
 * month that was charged but not credited is the failure this file exists
 * to prevent -- see `bookClubPeriods`.
 *
 * Cancelling is done by the person in Telegram settings; we never charge by
 * ourselves. Access simply ends at `until` if no renewal transaction arrives.
 *
 * BOT OWNERS ENTER FOR FREE (owner, 2026-09-10: "give every bot owner access
 * to the digital twin"). Somebody with bots in `avatars` -- the same source
 * of ownership as hive/roles.ts, and a keeper -- is a member without a
 * charge: /api/club/status answers `active: true, granted: 'owner'`, the
 * invoice route refuses to mint (nothing to sell them), and the welcome road
 * in the Mini App skips the paywall on that fact. The grant is computed at
 * read time from `avatars`, never written to club_period: a sold or removed
 * bot ends the grant by itself, and a paid month stays a paid month. See
 * `clubGrantFor`.
 *
 * AND THEY GET THE MONTHLY TOKENS (owner, 2026-09-10, later the same
 * morning: "add the monthly club tokens for bot owners"). A granted person
 * receives the same `clubTokensPerPeriod()` every 30 days that a paying
 * member gets back from a charge. There is no Stars transaction to book, so
 * the period is our own row: `club_grant_period`, one per person per 30
 * days, opened when the person comes to the app (status / verify) and by the
 * hourly sweep over every bot owner, so a month does not depend on a visit.
 * No back-fill: a period starts the day it is opened, never retroactively.
 * Credited through the ledger as kind 'grant', ref `club-grant:<id>:<day>`.
 * See `bookGrantPeriod` and `sweepClubGrants`.
 */

import { МАКС_ЗВЁЗД_ПОДПИСКА, ПЕРИОД_ПОДПИСКИ_С, СТУПЕНИ } from './token-packs' // cyrillic-ok: pre-existing export names
import { record } from '../hive/journal'
import { keepers } from '../hive/roles'
import { clubGuests, guestPassFor } from './club-guests'
import { noteCashierFailure, noteInvoiceMinted } from './payment-alarms'
import { telegramApiFor } from '../telegram-api'
import { PLATFORM_OWNER_FALLBACK } from '../platform-owner'
import { владелец as isAdminId } from './billing-shared' // cyrillic-ok: existing export name
import { payMode } from './pay-mode'
import { starsOffered } from '../spec/payment-sandbox.logic'

type Queryable = {
  query: (sql: string, params?: unknown[]) => Promise<any>
}

/** The monthly price. Exactly Telegram's measured subscription ceiling. */
export const CLUB_STARS = МАКС_ЗВЁЗД_ПОДПИСКА // cyrillic-ok: alias of the measured ceiling

/** Period in seconds -- the only value Telegram accepts. */
export const CLUB_PERIOD_S = ПЕРИОД_ПОДПИСКИ_С // cyrillic-ok: alias of the measured period

/** Share of each charge that returns to the buyer as tokens. */
export const CLUB_TOKEN_SHARE = 0.3

/**
 * Thirty percent of one charge, in tokens, on the top pack rate (175 Stars
 * for 150 tokens). Computed, not typed: 10000 * 0.3 * 150 / 175 = 2571.4.
 */
export function clubTokensPerPeriod(stars: number = CLUB_STARS): number {
  const { числитель: num, знаменатель: den } = СТУПЕНИ[0] // cyrillic-ok: pre-existing field names
  return Math.floor((stars * CLUB_TOKEN_SHARE * den) / num)
}

export function clubTitle(): string {
  return 'Trinity S³AI — клуб, 30 дней' // cyrillic-ok: invoice copy
}

/**
 * What membership opens. The invoice, the price list and the agent's prompt
 * all read this one string, so the product cannot be described three ways.
 */
export const CLUB_INSIDE =
  'цифровой двойник: личка, группы, рилсы, контент-план, блог' // cyrillic-ok: offer copy

export function clubDescription(): string {
  return (
    `${CLUB_INSIDE[0].toUpperCase()}${CLUB_INSIDE.slice(1)}. ` +
    `${clubTokensPerPeriod()} токенов на генерации зачисляются каждые 30 дней.` // cyrillic-ok: invoice copy
  )
}

/**
 * THE CLUB OFFER, ONE SOURCE FOR EVERY PLACE THE AGENT SPEAKS.
 *
 * Measured 2026-09-22: in thirty days the agent never once named the club's
 * price. Its `pricing` tool and that tool's description said "there is no
 * club" -- copy left from the 2026-09-08 tokens-only decision -- while the
 * system prompt, written a day later, told it to sell the club at 10 000
 * Stars. The prompt sent the agent to `pricing`, and `pricing` contradicted
 * the prompt. Four places carried their own copy of the offer and each was
 * right on a different day.
 *
 * So the numbers come from the constants above (the invoice charges by them),
 * the product from CLUB_INSIDE (the invoice describes itself by it), and the
 * pricing tool, its description and the prompt all read THIS. A price change
 * is one constant; nobody is left to forget a copy.
 */
export interface ClubOffer {
  stars: number
  periodDays: number
  /** Tokens credited back on every charge (30% on the top pack rate). */
  back: number
  sharePercent: number
  inside: string
  /**
   * Where membership is bought: the Mini App profile, or the link the agent
   * hands over with `club_invoice` (club-invoice-tool.ts) when the person
   * asked. Both are minted by `clubInvoiceFor` below.
   */
  join: string
  /** Who is let in without paying. */
  free: string
}

/** 10000 -> "10 000": the grouping every Russian surface already uses. */
export function spacedNumber(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export function clubOffer(): ClubOffer {
  return {
    stars: CLUB_STARS,
    periodDays: Math.round(CLUB_PERIOD_S / 86_400),
    back: clubTokensPerPeriod(),
    sharePercent: Math.round(CLUB_TOKEN_SHARE * 100),
    inside: CLUB_INSIDE,
    join:
      'в профиле мини-аппа или по ссылке на оплату в чате (club_invoice — только когда человек сам попросил), ' + // cyrillic-ok: offer copy
      'звёздами Telegram; отмена — в настройках Telegram', // cyrillic-ok: offer copy
    free:
      'владельцам ботов платформы и хранителям — без оплаты, и те же токены ' + // cyrillic-ok: offer copy
      'каждые 30 дней начисляются сами; счёт за клуб им не выставляют', // cyrillic-ok: offer copy
  }
}

/** The offer in one sentence, as the agent may say it. */
export function clubOfferLine(): string {
  const o = clubOffer()
  return (
    `Клуб — ${o.inside}: ${spacedNumber(o.stars)} звёзд за ${o.periodDays} дней, ` + // cyrillic-ok: offer copy
    `${o.sharePercent}% каждого платежа возвращается токенами на баланс ` + // cyrillic-ok: offer copy
    `(${spacedNumber(o.back)}).` // cyrillic-ok: offer copy
  )
}

/**
 * WHEN THE CLUB MAY BE NAMED. The owner's rule: the person has to want to buy
 * before anything is sold. A price, a purchase or the twin is that wish; a
 * greeting, a request for a picture or silence is not.
 */
export const CLUB_OFFER_WHEN =
  'Клуб называй, только когда человек сам спросил о цене, о покупке, о клубе ' + // cyrillic-ok: offer copy
  'или о своём цифровом двойнике; первым не предлагай.' // cyrillic-ok: offer copy

export const CLUB_PATHS = [
  '/api/club/invoice',
  '/api/club/status',
  '/api/club/verify',
] as const

export function isClubPath(path: string): boolean {
  return (CLUB_PATHS as readonly string[]).includes(path)
}

/**
 * WHO THE CLUB ROUTES ARE ABOUT: THE PERSON, OR THE BOT ACTING FOR ONE.
 *
 * The routes were built for the Mini App (signature, app session, agent key),
 * so the bot could not sell the club at all -- and the bot is where all 49
 * new people of the last thirty days registered, only 5 of whom ever opened
 * the app (measured 2026-09-22). It had no way to ask for an invoice on
 * somebody's behalf, and sold the retired pre-club tiers instead.
 *
 * The bot now asks with the SERVER key and names the person in
 * `?telegram_id=`, the same shape `/api/feed/pending` already accepts. The
 * name is read ONLY behind the server key: these paths are PUBLIC_EXACT in
 * auth.ts (they check identity themselves), so without that check anybody
 * could ask for anybody's membership by typing a number.
 *
 * A person's own proof always wins over the parameter: the Mini App cannot be
 * steered into another id by a query string.
 */
export function clubCaller(
  req: { url?: string },
  person: string | null,
  isServer: boolean
): string | null {
  if (person) return person
  if (!isServer) return null
  const named = new URL(req.url || '/', 'http://x').searchParams.get(
    'telegram_id'
  )
  return named && /^\d{5,15}$/.test(named) ? named : null
}

let tablesReady = false

/**
 * `club_period`: one row per Stars transaction that paid for 30 days. The
 * unique star_tx_id is the idempotency key for both the first charge and
 * every renewal. Membership = the latest `until` in the future.
 */
export async function ensureClubTables(pool: Queryable): Promise<void> {
  if (tablesReady) return
  await pool.query(
    `CREATE TABLE IF NOT EXISTS club_period (
       id serial PRIMARY KEY,
       telegram_id text NOT NULL,
       stars int NOT NULL,
       tokens_granted int NOT NULL,
       star_tx_id text NOT NULL UNIQUE,
       paid_at timestamptz NOT NULL,
       until timestamptz NOT NULL,
       created_at timestamptz NOT NULL DEFAULT now()
     )`
  )
  await pool.query(
    `CREATE INDEX IF NOT EXISTS club_period_who ON club_period (telegram_id, until DESC)`
  )
  // A free period of a bot owner / keeper. `period_start` is a DAY (UTC
  // midnight), and (telegram_id, period_start) is unique: two calls on the
  // same day cannot open two periods, so the credit cannot double.
  await pool.query(
    `CREATE TABLE IF NOT EXISTS club_grant_period (
       id serial PRIMARY KEY,
       telegram_id text NOT NULL,
       grant_kind text NOT NULL,
       tokens_granted int NOT NULL,
       credited boolean NOT NULL DEFAULT false,
       period_start timestamptz NOT NULL,
       until timestamptz NOT NULL,
       created_at timestamptz NOT NULL DEFAULT now(),
       UNIQUE (telegram_id, period_start)
     )`
  )
  await pool.query(
    `CREATE INDEX IF NOT EXISTS club_grant_period_who ON club_grant_period (telegram_id, until DESC)`
  )
  tablesReady = true
}

export function forgetClubTablesForTests(): void {
  tablesReady = false
}

/**
 * Why the club is open without a charge. `null` = no grant: membership, if
 * any, is a paid one. 'owner' = has bots in `avatars`; 'keeper' = the
 * platform's own keeper (hive/roles.ts).
 */
export type ClubGrant = 'owner' | 'keeper' | 'guest' | null
/** The grants that come with the month's tokens. A guest is not one of them. */
export type FundedGrant = 'owner' | 'keeper'

export interface ClubGrantSource {
  /** This person's bots according to `avatars`; an empty list means none. */
  botsOwnedBy: (telegramId: string) => Promise<string[]>
  /** Keepers of the hive; defaults to hive/roles.ts `keepers()`. */
  keepers?: () => string[]
  /** Every bot owner on the platform (distinct telegram_id in `avatars`); for the sweep. */
  allOwners?: () => Promise<string[]>
  /**
   * The verified @username of the person asking (auth.ts), for the guest
   * pass (club-guests.ts). Omitted or null = no name, only the id is tried.
   */
  usernameOf?: (req: unknown) => string | null
  /**
   * The @username we recorded for an ALREADY-VERIFIED telegram id, used only
   * when the signature carried no name.
   *
   * OUTSIDE THE MINI APP THERE IS NO NAME IN THE SIGNATURE. `usernameOf` reads
   * `x-telegram-init-data`, and a desktop browser or the iOS app never sends
   * that header -- so an invitation written as a name matched nothing there,
   * and an invited person met the paywall (measured 2026-09-21).
   *
   * This is not a weaker identity: the id was verified before we got here, and
   * this only asks our own users table what that id is called. Returns null
   * when unknown, and a throw is caught by the caller -- a stranger never
   * gains a grant from a failed lookup.
   */
  usernameById?: (telegramId: string) => Promise<string | null>
  /** The guest list; defaults to club-guests.ts `clubGuests()`. */
  guests?: () => string[]
}

/**
 * Everything the club knows about one person's free access, decided ONCE.
 *
 * `grant` is why the club is open without a charge (null = it is not). The
 * guest fields exist because a pass can now end (club-guests.ts): an active
 * guest's pass may carry an end, and somebody whose pass ended must be told
 * so -- "your invitation ended on 29 September" -- instead of being shown the
 * price as if they had never been invited.
 */
export interface ClubAccess {
  grant: ClubGrant
  /** A guest's pass end (ISO). Null for a pass without an end, and for everyone else. */
  guestUntil: string | null
  /** The pass this person held ended at this moment (ISO), and nothing else lets them in. */
  guestEnded: string | null
}

const NO_ACCESS: ClubAccess = {
  grant: null,
  guestUntil: null,
  guestEnded: null,
}

/**
 * Is the club open to `who` without paying? Fail-closed like roles.ts: when
 * ownership cannot be established the grant is absent and the paid path
 * decides, so a database hiccup costs a paywall, never a free month for a
 * stranger.
 *
 * THE ONE MEMBERSHIP DECISION FOR FREE ACCESS. handleClub asks this and hands
 * the answer to clubStatus; the bot and the app read that status and decide
 * nothing themselves. `clubGrantFor` below is this function's `grant`.
 */
export async function clubAccessFor(
  who: string,
  source: ClubGrantSource | undefined,
  req?: unknown,
  now: Date = new Date()
): Promise<ClubAccess> {
  const id = String(who ?? '').trim()
  if (!id || !source) return NO_ACCESS
  const keeperList = source.keepers ? source.keepers() : keepers()
  if (keeperList.includes(id)) return { ...NO_ACCESS, grant: 'keeper' }
  try {
    const bots = await source.botsOwnedBy(id)
    if (bots.length) return { ...NO_ACCESS, grant: 'owner' }
  } catch {
    // Ownership unknown: fall through to the guest list, which needs no
    // database. A stranger still gets null; an invited person is not locked
    // out by a Supabase hiccup.
  }
  // The guest pass: the owner's invitation by @username or id. The name comes
  // from the verified signature first; outside the Mini App there is none, so
  // the verified id is asked what it is called before giving up on a name.
  let username = req && source.usernameOf ? source.usernameOf(req) : null
  if (!username && source.usernameById) {
    try {
      username = await source.usernameById(id)
    } catch {
      // Unknown name is not a grant and not a refusal: the id below still
      // decides, exactly as before this lookup existed.
    }
  }
  const list = source.guests ? source.guests() : clubGuests()
  const pass = guestPassFor({ telegramId: id, username }, list, now)
  if (pass.kind === 'guest') {
    return { grant: 'guest', guestUntil: pass.until, guestEnded: null }
  }
  if (pass.kind === 'expired') {
    return { grant: null, guestUntil: null, guestEnded: pass.endedOn }
  }
  return NO_ACCESS
}

/** Why the club is open without a charge -- `clubAccessFor(...).grant`. */
export async function clubGrantFor(
  who: string,
  source: ClubGrantSource | undefined,
  req?: unknown,
  now: Date = new Date()
): Promise<ClubGrant> {
  return (await clubAccessFor(who, source, req, now)).grant
}

/**
 * A club month paid in cash is written to `club_period` like a Stars charge,
 * under a transaction id of its own shape (club-cash.ts). This prefix is how
 * status tells the two apart; a Telegram transaction id never carries it.
 */
export const CASH_TX_PREFIX = 'cash:'

export interface ClubStatus {
  active: boolean
  /**
   * A PAID period is live right now. NOT the same as `active`, which is also
   * true for a free pass, and the difference is what the cashier turns on.
   *
   * Measured 2026-09-22: the owner, testing from his second account, could
   * not buy a month. His account was on the guest list from the day before,
   * so `active` was true and the invoice route answered `already_active` --
   * telling a guest "the club is open to bot owners without payment", which
   * he is not. A pass is an invitation, not a purchase: it must not make the
   * till refuse money from somebody who is holding it out.
   */
  paid: boolean
  /** Set when the club is open without a charge (bot owner / keeper). */
  granted: ClubGrant
  /**
   * How the live paid period was paid: 'stars' (Telegram) or 'cash' (the
   * owner took the money by hand and recorded the month, club-cash.ts).
   * Null when no paid period is live.
   */
  paid_via: 'stars' | 'cash' | null
  /**
   * The guest pass this person held ended at this moment (ISO), and nothing
   * else lets them in: the join offer is shown with "your invitation ended on
   * <date>". Null for members and for people who were never invited.
   */
  guest_ended: string | null
  /**
   * End of the current period. A paid period when one is active; otherwise
   * the current free period of a granted person; null when neither exists.
   */
  until: string | null
  paid_at: string | null
  days_left: number
  periods: number
  stars: number
  period_days: number
  tokens_per_period: number
}

export async function clubStatus(
  pool: Queryable,
  telegramId: string,
  now: Date = new Date(),
  access: ClubGrant | ClubAccess = null
): Promise<ClubStatus> {
  await ensureClubTables(pool)
  // A bare grant is still accepted (bookkeeping callers, older tests);
  // handleClub passes the whole ClubAccess so the guest dates travel too.
  const acc: ClubAccess =
    access && typeof access === 'object'
      ? access
      : { ...NO_ACCESS, grant: access }
  const granted = acc.grant
  const r = await pool.query(
    `SELECT paid_at::text, until::text, star_tx_id, COUNT(*) OVER () AS periods
       FROM club_period WHERE telegram_id = $1 ORDER BY until DESC LIMIT 1`,
    [String(telegramId)]
  )
  const row = r.rows?.[0]
  const untilMs = row ? new Date(row.until).getTime() : NaN
  const paid = Number.isFinite(untilMs) && untilMs > now.getTime()
  const active = paid || granted !== null
  const paidVia: ClubStatus['paid_via'] = !paid
    ? null
    : String(row?.star_tx_id ?? '').startsWith(CASH_TX_PREFIX)
      ? 'cash'
      : 'stars'
  const dayMs = 24 * 60 * 60 * 1000
  // A granted person without an active paid month reads the free period, so
  // the screen can say when the next tokens come.
  let until: string | null = row ? String(row.until) : null
  let daysLeft = paid ? Math.ceil((untilMs - now.getTime()) / dayMs) : 0
  if (!paid && (granted === 'owner' || granted === 'keeper')) {
    const g = await latestGrantPeriod(pool, telegramId)
    const gUntil = g ? new Date(g.until).getTime() : NaN
    if (Number.isFinite(gUntil) && gUntil > now.getTime()) {
      until = g!.until
      daysLeft = Math.ceil((gUntil - now.getTime()) / dayMs)
    }
  }
  // A guest whose pass has an end: that end IS the period, so the card says
  // "until 29 September (7 days left)" rather than a stale paid date.
  if (!paid && granted === 'guest' && acc.guestUntil) {
    until = acc.guestUntil
    daysLeft = Math.ceil(
      (new Date(acc.guestUntil).getTime() - now.getTime()) / dayMs
    )
  }
  return {
    active,
    paid,
    granted,
    paid_via: paidVia,
    guest_ended: active ? null : acc.guestEnded,
    until,
    paid_at: row ? String(row.paid_at) : null,
    days_left: daysLeft,
    periods: row ? Number(row.periods) : 0,
    stars: CLUB_STARS,
    period_days: CLUB_PERIOD_S / (24 * 60 * 60),
    tokens_per_period: clubTokensPerPeriod(), // secret-guard-ok: token count, not a credential
  }
}

/**
 * THE CLUB HAS ONE CASHIER, AND IT IS NOT THE PERSON'S OWN BOT.
 *
 * Every token invoice in this service is minted by the person's own farm bot
 * (bot-farm.ts), and that is right for tokens: the bot's payment handler
 * credits a `tokens:` payload from any bot of the farm.
 *
 * The club cannot follow that rule. It is a SUBSCRIPTION: Telegram charges
 * every renewal into the Stars ledger of the bot that minted the first
 * invoice, and this file books club months by reading exactly ONE ledger --
 * this bot's, in `/api/club/verify` and in the hourly `sweepClubRenewals`.
 * A club invoice from any other bot would be a paid month, and every renewal
 * after it, that nobody ever credits. So the route, the sweep and the agent's
 * `club_invoice` all read the cashier from here, and the bot that mints is by
 * construction the bot whose ledger is read.
 */
export function clubCashierToken(env: NodeJS.ProcessEnv = process.env): string {
  return env.TOKENS_PAYMENT_BOT_TOKEN || ''
}

/**
 * A free pass that comes with the month's tokens (bot owner, keeper). A guest
 * pass does not: it is an invitation, not a budget (club-guests.ts).
 */
export function isFundedGrant(g: ClubGrant): g is FundedGrant {
  return g === 'owner' || g === 'keeper'
}

export interface MintClubInput {
  forTelegramId: string
  botToken: string
  fetchImpl?: typeof fetch
}

export interface MintedClubInvoice {
  url: string
  payload: string
  stars: number
  tokens: number
  period_s: number
}

/**
 * Issue the subscription invoice link. No pending row: a subscription is
 * reconciled from Telegram's own ledger (`subscription_period` on the
 * transaction), which is the only source that also knows about renewals.
 */
export async function mintClubInvoice(
  input: MintClubInput
): Promise<MintedClubInvoice> {
  if (!input.botToken) {
    throw new Error('касса не настроена: TOKENS_PAYMENT_BOT_TOKEN не задан') // cyrillic-ok: user-facing error
  }
  const forId = String(input.forTelegramId ?? '').trim()
  if (!/^\d{5,15}$/.test(forId)) {
    throw new Error('нужен числовой telegram_id получателя') // cyrillic-ok: user-facing error
  }
  const title = clubTitle()
  const payload = `club:${CLUB_STARS}:${forId}`
  const doFetch = input.fetchImpl ?? fetch
  const r = await doFetch(
    `${telegramApiFor(input.botToken)}/createInvoiceLink`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        description: clubDescription(),
        payload,
        currency: 'XTR',
        prices: [{ label: title, amount: CLUB_STARS }],
        subscription_period: CLUB_PERIOD_S,
      }),
    }
  )
  const d = (await r.json()) as {
    ok?: boolean
    result?: unknown
    description?: string
  }
  const url = typeof d.result === 'string' ? d.result : ''
  if (!d.ok || !url) {
    throw new Error(
      'Telegram не выдал инвойс: ' + String(d.description ?? '').slice(0, 120) // cyrillic-ok: user-facing error
    )
  }
  return {
    url,
    payload,
    stars: CLUB_STARS,
    tokens: clubTokensPerPeriod(), // secret-guard-ok: token count, not a credential
    period_s: CLUB_PERIOD_S,
  }
}

export type ClubInvoiceOutcome =
  /** Already in: nothing is minted. `status` says until when. */
  | { kind: 'member'; status: ClubStatus }
  /** Our side could not mint; already journaled as a cashier failure. */
  | { kind: 'unavailable'; code: 502 | 503; error: string }
  | { kind: 'invoice'; minted: MintedClubInvoice; status: ClubStatus }

export interface ClubInvoiceInput {
  /** The person the invoice is for; its id goes into the payload. */
  who: string
  /** Why the club is open without a charge, from `clubGrantFor`. */
  granted: ClubGrant
  botToken: string
  fetchImpl?: typeof fetch
  now?: Date
  /**
   * Treat a funded free pass (bot owner, keeper) as membership too.
   *
   * The route leaves this off: a person who opens the paywall and presses
   * "join" while holding a free pass is making their own choice (see the
   * comment in handleClub). The agent turns it on: it must not SELL the club
   * to somebody who already has it, with the month's tokens, for free -- the
   * prompt has said so since 2026-09-10, and now the till says it too.
   */
  fundedPassIsMembership?: boolean
}

/**
 * ONE DECISION FOR EVERY DOOR THAT MINTS A CLUB INVOICE.
 *
 * The Mini App's paywall and the bot's club card reach it through
 * `/api/club/invoice`; the agent's `club_invoice` calls it in process. The
 * refusal of a paid member, the cashier, the alarm when the cashier fails and
 * the journal line of a minted invoice live here once, so the three doors
 * cannot drift apart.
 */
export async function clubInvoiceFor(
  pool: Queryable,
  input: ClubInvoiceInput
): Promise<ClubInvoiceOutcome> {
  const who = input.who
  // Stars has no test payment (payment-sandbox.t27, measured 2027-01-02: Bot
  // API 7.0 removed sendInvoice's `test`, createInvoiceLink never had one), so
  // this rail opens only in live mode. In sandbox it is refused: a person who
  // believes he is testing must never pay real stars.
  if (!starsOffered(payMode(process.env))) {
    return {
      kind: 'unavailable',
      code: 503,
      error: 'sandbox: касса звёзд закрыта (PAY_MODE не live)', // cyrillic-ok: user-facing error
    }
  }
  if (!input.botToken) {
    // Our fault, not the person's: alarm at the point of failure.
    await noteCashierFailure(
      pool,
      who,
      'club',
      'TOKENS_PAYMENT_BOT_TOKEN not set'
    )
    return {
      kind: 'unavailable',
      code: 503,
      error: 'касса не настроена: TOKENS_PAYMENT_BOT_TOKEN не задан', // cyrillic-ok: user-facing error
    }
  }
  const current = await clubStatus(
    pool,
    who,
    input.now ?? new Date(),
    input.granted
  )
  /*
   * ONLY A PAID MONTH CLOSES THE TILL. It used to be `active`, which is
   * also true of a free pass -- so the owner, testing the cashier from his
   * second account after putting it on the guest list, was answered
   * `already_active` and could not pay at all (measured 2026-09-22). A
   * pass is an invitation; a person holding out money is not asking for
   * the pass. Selling a month to somebody who already has free access is
   * their decision to make, and a bot owner who never asks is never asked.
   */
  if (
    current.paid ||
    (input.fundedPassIsMembership && isFundedGrant(current.granted))
  ) {
    return { kind: 'member', status: current }
  }
  let minted: MintedClubInvoice
  try {
    minted = await mintClubInvoice({
      forTelegramId: who,
      botToken: input.botToken,
      fetchImpl: input.fetchImpl,
    })
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e)
    await noteCashierFailure(pool, who, 'club', reason)
    return {
      kind: 'unavailable',
      code: 502,
      error: `касса не выписала счёт: ${reason.slice(0, 120)}`, // cyrillic-ok: user-facing error
    }
  }
  // The sale was asked for: visible in the journal even if nothing follows.
  await noteInvoiceMinted(pool, who, 'club', minted.stars)
  return { kind: 'invoice', minted, status: current }
}

export type CreditGrant = (input: {
  telegramId: string
  tokens: number
  /** Idempotency / cross-reference for the ledger: `club-grant:<id>:<day>`. */
  ref: string
  grant: FundedGrant
}) => Promise<{ credited: boolean; reason?: string }>

export interface GrantPeriod {
  id: number
  telegram_id: string
  grant_kind: string
  tokens_granted: number
  credited: boolean
  period_start: string
  until: string
}

async function latestGrantPeriod(
  pool: Queryable,
  telegramId: string
): Promise<GrantPeriod | null> {
  await ensureClubTables(pool)
  const r = await pool.query(
    `SELECT id, telegram_id, grant_kind, tokens_granted, credited,
            period_start::text, until::text
       FROM club_grant_period WHERE telegram_id = $1
      ORDER BY until DESC LIMIT 1`,
    [String(telegramId)]
  )
  const row = r.rows?.[0]
  return row
    ? {
        id: Number(row.id),
        telegram_id: String(row.telegram_id),
        grant_kind: String(row.grant_kind),
        tokens_granted: Number(row.tokens_granted),
        credited: !!row.credited,
        period_start: String(row.period_start),
        until: String(row.until),
      }
    : null
}

/** UTC midnight of `now`, the day a free period starts. */
export function grantDay(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  )
}

export function grantRef(telegramId: string, start: Date): string {
  return `club-grant:${telegramId}:${start.toISOString().slice(0, 10)}`
}

export interface BookedGrant {
  telegramId: string
  grant: FundedGrant
  periodStart: string
  until: string
  tokens: number
  credited: boolean
  /** true when this call opened the period; false when it only repaired the credit. */
  opened: boolean
}

/**
 * Open the free period of a granted person if none is running, and credit
 * the month's tokens. Returns null when the current period is still running
 * and already credited -- the common case on every visit.
 *
 * Two doors, one lock: the INSERT on (telegram_id, period_start = today) is
 * the lock; only the caller whose insert landed credits. A period whose credit
 * failed (`credited = false`) is retried on the next call rather than
 * forgotten -- the same alarm-not-silence rule as `bookClubPeriods`.
 */
export async function bookGrantPeriod(
  pool: Queryable,
  telegramId: string,
  grant: FundedGrant,
  credit: CreditGrant,
  now: Date = new Date()
): Promise<BookedGrant | null> {
  await ensureClubTables(pool)
  const tid = String(telegramId ?? '').trim()
  if (!tid) return null
  const tokens = clubTokensPerPeriod() // secret-guard-ok: token count, not a credential

  const current = await latestGrantPeriod(pool, tid)
  const running =
    current && new Date(current.until).getTime() > now.getTime()
      ? current
      : null

  let period: GrantPeriod
  let opened = false
  if (running) {
    if (running.credited) return null
    period = running
  } else {
    const start = grantDay(now)
    const until = new Date(start.getTime() + CLUB_PERIOD_S * 1000)
    const ins = await pool.query(
      `INSERT INTO club_grant_period
         (telegram_id, grant_kind, tokens_granted, period_start, until)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (telegram_id, period_start) DO NOTHING
       RETURNING id`,
      [tid, grant, tokens, start.toISOString(), until.toISOString()]
    )
    if (!ins.rows?.length) return null // somebody else opened today's period
    opened = true
    period = {
      id: Number(ins.rows[0].id),
      telegram_id: tid,
      grant_kind: grant,
      tokens_granted: tokens,
      credited: false,
      period_start: start.toISOString(),
      until: until.toISOString(),
    }
  }

  const start = new Date(period.period_start)
  let c: { credited: boolean; reason?: string }
  try {
    c = await credit({
      telegramId: tid,
      tokens: period.tokens_granted,
      ref: grantRef(tid, start),
      grant,
    })
  } catch (e) {
    c = { credited: false, reason: String(e).slice(0, 160) }
  }
  if (c.credited) {
    await pool.query(
      `UPDATE club_grant_period SET credited = true WHERE id = $1`,
      [period.id]
    )
  }
  try {
    await record(pool, {
      kind: 'payment',
      who: tid,
      amount: 0,
      what: c.credited
        ? `клуб (${grant}): 30 дней до ${period.until.slice(0, 10)}, ${period.tokens_granted} токенов зачислено без оплаты` // cyrillic-ok: journal text
        : `клуб (${grant}): период открыт, токены НЕ зачислены: ${c.reason ?? ''}`, // cyrillic-ok: journal text
      severity: c.credited ? 'normal' : 'alarm',
    })
  } catch {
    // The period row is the record that matters; the journal is a courtesy.
  }
  return {
    telegramId: tid,
    grant,
    periodStart: period.period_start,
    until: period.until,
    tokens: period.tokens_granted,
    credited: c.credited,
    opened,
  }
}

/**
 * The hourly pass over every granted person: bot owners from `avatars` and
 * the keepers. Somebody who never opens the app still gets each month's
 * tokens. Fail-closed per person: one bad row does not stop the others, and
 * a failing owner list books nobody rather than guessing.
 */
export async function sweepClubGrants(
  pool: Queryable,
  source: ClubGrantSource,
  credit: CreditGrant,
  now: Date = new Date()
): Promise<BookedGrant[]> {
  const out: BookedGrant[] = []
  let owners: string[] = []
  try {
    owners = source.allOwners ? await source.allOwners() : []
  } catch (e) {
    console.error(
      '[club] grant sweep: owner list failed:',
      String(e).slice(0, 160)
    )
    return out
  }
  const keeperList = source.keepers ? source.keepers() : keepers()
  const seen = new Set<string>()
  const people: Array<[string, FundedGrant]> = []
  for (const k of keeperList)
    if (k && !seen.has(k)) (seen.add(k), people.push([k, 'keeper']))
  for (const o of owners)
    if (o && !seen.has(o)) (seen.add(o), people.push([o, 'owner']))
  for (const [who, grant] of people) {
    try {
      const b = await bookGrantPeriod(pool, who, grant, credit, now)
      if (b) out.push(b)
    } catch (e) {
      console.error(`[club] grant sweep ${who}:`, String(e).slice(0, 160))
    }
  }
  return out
}

/** The owner's live message; injectable so tests send nothing. */
export type TellOwner = (text: string) => Promise<unknown>

export interface ClubPaid {
  telegramId: string
  name?: string
  username?: string
  /** Stars charged; 0 for a cash month. */
  stars: number
  /** ISO end of the booked period. */
  until: string
  via: 'stars' | 'cash'
}

async function sendOwnerPayment(text: string): Promise<void> {
  const { sendToTelegram } = await import('../auth/telegram-sender')
  await sendToTelegram(
    String(process.env.OWNER_TELEGRAM_ID || PLATFORM_OWNER_FALLBACK),
    text,
    undefined,
    { event: 'payment' }
  )
}

/** The words the owner reads about one paid club period. */
export function clubPaidText(
  p: ClubPaid,
  activeMembers: number | null
): string {
  const who = [
    p.name || '',
    p.username ? `@${p.username}` : '',
    `id ${p.telegramId}`,
  ]
    .filter(Boolean)
    .join(' ')
  const paid = p.via === 'cash' ? 'cash' : `${spacedNumber(p.stars)} Stars`
  const members =
    activeMembers === null ? '' : `, active members now: ${activeMembers}`
  return `Club payment: ${who} paid ${paid}, member until ${p.until.slice(0, 10)}${members}.`
}

/**
 * Tell the owner a club period was paid. Called only right after the INSERT
 * that created the period row, so once per period. Never throws: a failed
 * count or a failed send must not undo or block the booking.
 */
export async function tellOwnerClubPaid(
  pool: Queryable,
  p: ClubPaid,
  tellOwner: TellOwner = sendOwnerPayment
): Promise<void> {
  let members: number | null = null
  let name = p.name
  let username = p.username
  try {
    const r = await pool.query(
      `SELECT count(DISTINCT telegram_id)::int AS n FROM club_period WHERE until > now()`
    )
    const n = Number(r?.rows?.[0]?.n)
    members = Number.isFinite(n) && r?.rows?.length ? n : null
  } catch {
    members = null
  }
  if (!name && !username) {
    try {
      const r = await pool.query(
        `SELECT first_name, last_name, username FROM crm_people
          WHERE owner_id = $1 AND lead_id = $2 LIMIT 1`,
        [
          String(process.env.OWNER_TELEGRAM_ID || PLATFORM_OWNER_FALLBACK),
          p.telegramId,
        ]
      )
      const row = r?.rows?.[0]
      if (row) {
        name = [row.first_name, row.last_name].filter(Boolean).join(' ').trim()
        username = row.username || undefined
      }
    } catch {
      // No CRM row is fine: the id alone still names the payer.
    }
  }
  try {
    await tellOwner(clubPaidText({ ...p, name, username }, members))
  } catch (e) {
    console.warn(
      '[club] owner payment notice not sent:',
      String(e).slice(0, 160)
    )
  }
}

/** The slice of a Bot API StarTransaction this file reads. */
export interface StarTx {
  id: string
  amount: number
  date: number
  source?: {
    type?: string
    user?: {
      id?: number
      first_name?: string
      last_name?: string
      username?: string
    }
    subscription_period?: number
    invoice_payload?: string
  }
}

/** Is this transaction one charge of OUR club subscription by `who`? */
export function isClubCharge(t: StarTx, who?: string): boolean {
  if (!t?.source?.user?.id) return false
  if (Number(t.amount) !== CLUB_STARS) return false
  if (Number(t.source.subscription_period) !== CLUB_PERIOD_S) return false
  if (who !== undefined && String(t.source.user.id) !== String(who))
    return false
  return true
}

export type Credit = (input: {
  telegramId: string
  tokens: number
  chargeId: string
  /**
   * What the person reads in their own history. Absent for a Stars charge
   * (the ledger says "Telegram Stars"); a cash month says cash (club-cash.ts).
   */
  reason?: string
}) => Promise<{ credited: boolean; reason?: string }>

export interface BookedPeriod {
  telegramId: string
  starTxId: string
  until: string
  tokens: number
  credited: boolean
}

/**
 * Book every club charge in `txs` that is not yet on file: credit the
 * tokens (through the caller's ledger-backed `credit`, so user_tokens keeps
 * its one door) and write the period. Idempotent on star_tx_id; a second
 * pass over the same transactions books nothing.
 *
 * `until` is the charge date plus one period -- Telegram bills at the
 * boundary, so consecutive charges chain without a gap. When `who` is given
 * only that person's charges are booked (the verify route); without it the
 * hourly sweep books everyone's.
 */
export async function bookClubPeriods(
  pool: Queryable,
  txs: StarTx[],
  credit: Credit,
  who?: string,
  opts: { tellOwner?: TellOwner } = {}
): Promise<BookedPeriod[]> {
  await ensureClubTables(pool)
  const out: BookedPeriod[] = []
  const charges = txs.filter(t => isClubCharge(t, who))
  for (const t of charges) {
    const seen = await pool.query(
      `SELECT id FROM club_period WHERE star_tx_id = $1 LIMIT 1`,
      [String(t.id)]
    )
    if (seen.rows?.length) continue
    const tid = String(t.source!.user!.id)
    const tokens = clubTokensPerPeriod(Number(t.amount)) // secret-guard-ok: token count, not a credential
    const paidAt = new Date(Number(t.date) * 1000)
    const until = new Date(paidAt.getTime() + CLUB_PERIOD_S * 1000)
    const ins = await pool.query(
      `INSERT INTO club_period (telegram_id, stars, tokens_granted, star_tx_id, paid_at, until)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (star_tx_id) DO NOTHING RETURNING id`,
      [
        tid,
        Number(t.amount),
        tokens,
        String(t.id),
        paidAt.toISOString(),
        until.toISOString(),
      ]
    )
    if (!ins.rows?.length) continue
    const c = await credit({
      telegramId: tid,
      tokens,
      chargeId: `club:${t.id}`,
    })
    try {
      await record(pool as never, {
        kind: c.credited ? 'payment' : 'payment-lost',
        who: tid,
        amount: Number(t.amount),
        what: c.credited
          ? `клуб: 30 дней до ${until.toISOString().slice(0, 10)}, ${tokens} токенов зачислено` // cyrillic-ok: journal text
          : `клуб: период записан, токены НЕ зачислены: ${c.reason ?? ''}`, // cyrillic-ok: journal text
        severity: c.credited ? 'normal' : 'alarm',
      })
    } catch {
      // The period row is the record that matters; the journal is a courtesy.
    }
    // Only here, after the INSERT created the row: once per paid period.
    const u = t.source!.user!
    await tellOwnerClubPaid(
      pool,
      {
        telegramId: tid,
        name: [u.first_name, u.last_name].filter(Boolean).join(' ').trim(),
        username: u.username,
        stars: Number(t.amount),
        until: until.toISOString(),
        via: 'stars',
      },
      opts.tellOwner
    )
    out.push({
      telegramId: tid,
      starTxId: String(t.id),
      until: until.toISOString(),
      tokens,
      credited: c.credited,
    })
  }
  return out
}

/** Recent transactions of the cashier bot, newest first. */
export async function fetchStarTransactions(
  botToken: string,
  fetchImpl: typeof fetch = fetch,
  limit = 100
): Promise<StarTx[]> {
  const r = await fetchImpl(
    `${telegramApiFor(botToken)}/getStarTransactions?limit=${limit}`
  )
  const d = (await r.json()) as {
    ok?: boolean
    result?: { transactions?: StarTx[] }
  }
  return d?.ok ? (d.result?.transactions ?? []) : []
}

export interface ClubDeps {
  getPool: () => Promise<Queryable>
  identity: (req: { url?: string; method?: string }) => string | null
  botToken: string
  credit: Credit
  fetchImpl?: typeof fetch
  now?: () => Date
  /** Who enters without paying (bot owners, keepers). Omitted = nobody. */
  grant?: ClubGrantSource
  /** Credits a granted person's monthly tokens (ledger kind 'grant'). Omitted = access only, no tokens. */
  creditGrant?: CreditGrant
}

/**
 * HTTP surface. All three routes check identity themselves (listed as
 * PUBLIC_EXACT in auth.ts for exactly that reason, like /api/tokens/*).
 */
export async function handleClub(
  req: { url?: string; method?: string },
  deps: ClubDeps
): Promise<{ status: number; body: Record<string, unknown> }> {
  const path = (req.url || '').split('?')[0]
  const who = deps.identity(req)
  if (!who) {
    /*
     * THE PRICE IS PUBLIC; ONLY THE MEMBERSHIP IS PERSONAL.
     *
     * Seen on app.t27.ai/t27_dev, 2026-09-13 18:00: the paywall showed the
     * "signature or agent key required" error and a dead "Join for 0 Stars"
     * button. The web session had lapsed, so identity() was null and the
     * whole status -- including the constant price -- was refused. The price
     * does not depend on who asks (CLUB_STARS, CLUB_PERIOD_S, tokens per
     * period are process constants), so a visitor without identity gets the
     * price and an inactive membership; only invoice and verify still need a
     * person.
     */
    if (path === '/api/club/status' && req.method === 'GET') {
      return {
        status: 200,
        body: {
          ok: true,
          anonymous: true,
          active: false,
          paid: false,
          granted: null,
          paid_via: null,
          guest_ended: null,
          until: null,
          paid_at: null,
          days_left: 0,
          periods: 0,
          stars: CLUB_STARS,
          period_days: CLUB_PERIOD_S / (24 * 60 * 60),
          tokens_per_period: clubTokensPerPeriod(), // secret-guard-ok: token count, not a credential
        },
      }
    }
    return {
      status: 401,
      body: {
        ok: false,
        error: 'нужна подпись, сессия приложения или ключ агента',
      }, // cyrillic-ok: user-facing error
    }
  }
  if (/^-/.test(who)) {
    return {
      status: 400,
      body: { ok: false, error: 'клуб оформляется человеку, не чату' }, // cyrillic-ok: user-facing error
    }
  }
  const pool = await deps.getPool()
  const now = deps.now ? deps.now() : new Date()
  // THE one decision about free access, guest dates included; every answer
  // below reads it through clubStatus.
  const access = await clubAccessFor(who, deps.grant, req, now)
  const granted = access.grant
  // A granted person's visit opens their free period and credits the month.
  // A guest is let in, not paid: the invitation opens the avatar setup, it is
  // not a token budget (club-guests.ts).
  if (
    (granted === 'owner' || granted === 'keeper') &&
    deps.creditGrant &&
    (path === '/api/club/status' || path === '/api/club/verify')
  ) {
    await bookGrantPeriod(pool, who, granted, deps.creditGrant, now)
  }

  if (path === '/api/club/status' && req.method === 'GET') {
    return {
      status: 200,
      body: {
        ok: true,
        ...(await clubStatus(pool, who, now, access)),
        // ADMIN_IDS on this host, checked against the VERIFIED caller. The
        // screen uses it only to draw the admin's skip button.
        admin: isAdminId(who),
      },
    }
  }

  if (path === '/api/club/verify' && req.method === 'POST') {
    if (!deps.botToken) {
      return { status: 503, body: { ok: false, error: 'касса не настроена' } } // cyrillic-ok: user-facing error
    }
    const txs = await fetchStarTransactions(deps.botToken, deps.fetchImpl)
    const booked = await bookClubPeriods(pool, txs, deps.credit, who)
    const status = await clubStatus(pool, who, now, access)
    const creditedTokens = booked.reduce(
      (sum, b) => sum + (b.credited ? b.tokens : 0),
      0
    )
    return {
      status: 200,
      body: {
        ok: status.active,
        booked: booked.length,
        ['зачислено_токенов']: creditedTokens,
        ...status,
        ...(status.active
          ? {}
          : { причина: 'оплаты пока не видно — попробуй через минуту' }), // cyrillic-ok: same wording as /api/tokens/verify
      },
    }
  }

  if (path === '/api/club/invoice' && req.method === 'POST') {
    const out = await clubInvoiceFor(pool, {
      who,
      granted,
      botToken: deps.botToken,
      fetchImpl: deps.fetchImpl,
      now,
    })
    if (out.kind === 'unavailable') {
      return { status: out.code, body: { ok: false, error: out.error } }
    }
    if (out.kind === 'member') {
      return {
        status: 200,
        body: {
          ok: false,
          already_active: true,
          granted: out.status.granted,
          until: out.status.until,
          days_left: out.status.days_left,
          error: 'клуб уже оплачен', // cyrillic-ok: user-facing error
        },
      }
    }
    return {
      status: 200,
      body: {
        ok: true,
        link: out.minted.url,
        stars: out.minted.stars,
        tokens: out.minted.tokens,
        period_days: out.minted.period_s / (24 * 60 * 60),
      },
    }
  }

  return { status: 404, body: { ok: false, error: 'нет такого пути' } } // cyrillic-ok: user-facing error
}

/**
 * The hourly sweep: books renewals for members who did not open the app.
 * Returns what it booked so the caller can log it. Never throws -- a failed
 * sweep is logged and retried next hour.
 */
export async function sweepClubRenewals(
  pool: Queryable,
  botToken: string,
  credit: Credit,
  fetchImpl: typeof fetch = fetch
): Promise<BookedPeriod[]> {
  if (!botToken) return []
  try {
    const txs = await fetchStarTransactions(botToken, fetchImpl)
    return await bookClubPeriods(pool, txs, credit)
  } catch (e) {
    console.error('[club] sweep failed:', String(e).slice(0, 160))
    return []
  }
}
