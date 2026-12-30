/*
 * THE CLUB, CLIENT SIDE.
 *
 * Owner, 2026-09-09: "this is the price of entering the club, a monthly
 * payment: 10 000 Stars per 30 days, 30% back in tokens on the balance".
 * The server (render/src/agent/club-membership.ts) owns every number; this
 * file only asks it and never hard-codes a price, so a change on the server
 * cannot leave the screen lying about what the person is about to pay.
 *
 * Three calls, all behind the owner's Telegram identity:
 *   GET  /api/club/status  — is the membership active, until when, and the
 *                            current price / period / tokens per period;
 *   POST /api/club/invoice — a Telegram Stars subscription invoice link;
 *   POST /api/club/verify  — after "paid": books the charge from the first
 *                            source (getStarTransactions) and credits tokens.
 *
 * Verification is retried a few times because Stars appear in the ledger
 * with a lag; a failure to see them is reported as "not yet", never as
 * "credited".
 */
import { atom } from 'jotai'
import { API_BASE } from '@/config'
import { apiFetch, authHeaders } from '@/lib/apiFetch'
import { openInvoice } from '@/lib/telegram'
import { reportPayOutcome } from '@/lib/payOutcome'

/** Why the club is open without a charge; null = paid (or not a member). */
export type ClubGrant = 'owner' | 'keeper' | 'guest' | null

export interface ClubStatus {
  /**
   * THE SERVER DOES NOT KNOW WHO IS ASKING.
   *
   * `/api/club/status` answers a visitor without identity with 200 and the
   * PRICE -- deliberately, because the price is public (club-membership.ts).
   * Everything else in that answer is zeroes, and this side used to read the
   * zeroes as fact: `active: false` became `!facts.club`, which
   * `welcomeStart` turns into the paywall. So a person whose session had
   * quietly expired was shown "join for 10 000 Stars" -- the same screen a
   * stranger sees -- with no hint that the app had simply stopped knowing
   * them. That is what @SamHold photographed and what he kept signing in
   * against, on 2026-09-21.
   *
   * Carried through so the screen can say the true thing instead.
   */
  /*
   * Also: the server did not know who asked (club-membership.ts answers the
   * public price to anyone). "Join" can only fail then -- invoice needs a
   * person -- so the paywall asks for a sign-in instead. (Two PRs added this
   * field the same day; the merge kept both, and the player's type gate went
   * red on main. One field, both reasons.)
   */
  anonymous: boolean
  active: boolean
  /**
   * A PAID period is live. `active` is also true for a free pass, and only
   * this says money changed hands -- which is what the admin badge reports
   * and what decides whether the till will still take a payment.
   */
  paid: boolean
  /**
   * Bot owners (their bots in `avatars`) and keepers enter without paying
   * (owner, 2026-09-10). The server decides; this side only shows it.
   */
  granted: ClubGrant
  /**
   * The caller is in the server's ADMIN_IDS. UX only: it draws the admin's
   * skip button on the welcome road and opens nothing on the server.
   */
  admin?: boolean
  /**
   * How the live paid period was paid: Telegram Stars, or cash the owner
   * took by hand and recorded (render/src/agent/club-cash.ts). Null when no
   * paid period is live.
   */
  paid_via: 'stars' | 'cash' | null
  /**
   * The person's guest pass ended at this moment (ISO) and nothing else lets
   * them in. The server decides (club-guests.ts); the paywall only says
   * "your invitation ended on <date>" above the price, so an invited person
   * whose time ran out is not shown the offer as if they were a stranger.
   */
  guest_ended: string | null
  until: string | null
  days_left: number
  periods: number
  stars: number
  period_days: number
  tokens_per_period: number
}

export type ClubBuyOutcome =
  | 'joined'
  | 'already_active'
  | 'cancelled'
  | 'failed'
  | 'unsupported'
  | 'pending'

/**
 * A club date as a person reads it, "29 September 2026" in the person's
 * language. In UTC, like the server that set it -- a pass that ends at
 * 00:00 UTC on the 29th must not read as the 28th in a western time zone.
 * Null when there is no readable date, so the caller says nothing.
 */
export function clubDay(
  iso: string | null | undefined,
  lang: 'ru' | 'en'
): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return null
  return d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * The line above the price for somebody whose invitation ran out -- only when
 * the club is closed to them; a member is never told about an old pass.
 */
export function guestEndedDate(
  status: Pick<ClubStatus, 'active' | 'guest_ended'> | null,
  lang: 'ru' | 'en'
): string | null {
  if (!status || status.active) return null
  return clubDay(status.guest_ended, lang)
}

/** null = not asked yet; the screen shows a skeleton until the first answer. */
export const clubStatusAtom = atom<ClubStatus | null>(null)
export const clubErrorAtom = atom<string | null>(null)
export const clubBusyAtom = atom(false)

const VERIFY_ATTEMPTS = 3
const VERIFY_PAUSE_MS = 25_000

function pause(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export const loadClubStatusAtom = atom(null, async (_get, set) => {
  set(clubErrorAtom, null)
  try {
    // Through the door, so an expired session is rotated and the call retried
    // instead of silently coming back as an anonymous visitor (lib/apiFetch).
    const d = await apiFetch<
      Partial<ClubStatus> & { ok?: boolean; error?: string }
    >(`${API_BASE}/api/club/status`)
    if (d.ok === false) throw new Error(String(d.error ?? 'club status failed'))
    set(clubStatusAtom, {
      anonymous: d.anonymous === true,
      active: !!d.active,
      paid: !!d.paid,
      admin: d.admin === true,
      granted:
        d.granted === 'owner' || d.granted === 'keeper' || d.granted === 'guest'
          ? d.granted
          : null,
      paid_via:
        d.paid_via === 'stars' || d.paid_via === 'cash' ? d.paid_via : null,
      guest_ended:
        !d.active && typeof d.guest_ended === 'string' ? d.guest_ended : null,
      until: d.until ?? null,
      days_left: Number(d.days_left ?? 0),
      periods: Number(d.periods ?? 0),
      stars: Number(d.stars ?? 0),
      period_days: Number(d.period_days ?? 0),
      tokens_per_period: Number(d.tokens_per_period ?? 0),
    })
  } catch (e) {
    set(clubErrorAtom, e instanceof Error ? e.message : String(e))
  }
})

/**
 * Buy a period. Resolves with what actually happened; the caller decides
 * what to say. `pending` means Telegram reported "paid" but the ledger did
 * not show the charge within the retry window — the hourly sweep on the
 * server will book it, and the status atom is left as it was.
 */
export const joinClubAtom = atom(
  null,
  async (_get, set): Promise<ClubBuyOutcome> => {
    set(clubBusyAtom, true)
    set(clubErrorAtom, null)
    try {
      const headers = authHeaders({ 'Content-Type': 'application/json' })
      const ir = await fetch(`${API_BASE}/api/club/invoice`, {
        method: 'POST',
        headers,
        body: '{}',
      })
      const inv = (await ir.json()) as {
        ok: boolean
        link?: string
        // The cashier's answer (club-membership.ts): the price it charged,
        // reported with the outcome so a failed payment says how much.
        stars?: number
        already_active?: boolean
        error?: string
      }
      if (!inv.ok) {
        if (inv.already_active) {
          await set(loadClubStatusAtom)
          return 'already_active'
        }
        throw new Error(String(inv.error ?? `HTTP ${ir.status}`))
      }
      if (!inv.link) throw new Error('no invoice link')

      const status = await openInvoice(inv.link)
      if (status !== 'paid') {
        // The keepers hear it too (payOutcome.ts): a closed cashier is a
        // note, a failed one is an alarm.
        reportPayOutcome('club', status, { stars: inv.stars })
        return status
      }

      for (let attempt = 0; attempt < VERIFY_ATTEMPTS; attempt++) {
        const vr = await fetch(`${API_BASE}/api/club/verify`, {
          method: 'POST',
          headers,
          body: '{}',
        })
        const vd = (await vr.json()) as { ok?: boolean; active?: boolean }
        if (vd.ok && vd.active) {
          await set(loadClubStatusAtom)
          return 'joined'
        }
        if (attempt < VERIFY_ATTEMPTS - 1) await pause(VERIFY_PAUSE_MS)
      }
      // Telegram said "paid", the ledger did not show it in time: alarm.
      reportPayOutcome('club', 'pending')
      return 'pending'
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set(clubErrorAtom, msg)
      reportPayOutcome('club', 'failed', { error: msg })
      return 'failed'
    } finally {
      set(clubBusyAtom, false)
    }
  }
)
