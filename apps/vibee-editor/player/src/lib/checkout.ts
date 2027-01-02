/**
 * THE WEB TILL, CLIENT SIDE.
 *
 * The player talks to the render's own checkout routes, and every number on
 * the screen comes from the server, never from a constant written here. The
 * routes and their answers are written down in the server file they belong
 * to, `render/src/agent/course-checkout.ts` (its header lists them), and the
 * amount is frozen on the order row there: this side displays what it is
 * told and never recomputes a price of its own.
 *
 * Owner, 2026-12-30: the pay link offers Stars, roubles (Robokassa) and TON.
 * USDC is NOT offered while the server cannot settle it by itself
 * (X402_SETTLEMENT_IMPLEMENTED = false): taking money the server cannot
 * confirm would leave a payer with money gone and no club.
 *
 * No card data is handled here at any point. A rouble payment is a redirect
 * to the payment page the server has signed, so the card form belongs to the
 * provider and never to this app.
 */
import { API_BASE } from '@/config'

export type TonOffer =
  | { on: false }
  | {
      on: true
      amount: string
      address: string
      rate: number
      rateDate: string
    }

export interface CheckoutOffer {
  on: boolean
  /** The shop's mode as the server names it: off | sandbox | live (payment-sandbox.t27). */
  mode?: string
  rub?: number
  days?: number
  stars?: number
  usd?: number
  rate?: number
  rateDate?: string | null
  ton: TonOffer
}

export type RubOrder =
  | { ok: true; order: string; rub: number; url: string }
  | { ok: false; reason: string }

export interface TonTransfer {
  address: string
  amount: string
  nano: string
  comment: string
  network: string
  link: string | null
  expiresAt: string | null
}

export type TonOrder =
  | { ok: true; order: string; ton: TonTransfer }
  | { ok: false; reason: string }

export type OrderStatus =
  | { ok: true; status: 'pending'; ton?: Record<string, unknown> }
  | { ok: true; status: 'paid'; key: string; until: string }
  | { ok: true; status: 'expired' }
  | { ok: false; reason: string }

/** GET /api/course/checkout: the offer, with the server's own prices. */
export async function checkoutOffer(
  signal?: AbortSignal
): Promise<CheckoutOffer> {
  const r = await fetch(`${API_BASE}/api/course/checkout`, {
    method: 'GET',
    signal,
  })
  return (await r.json()) as CheckoutOffer
}

/**
 * POST /api/course/checkout: one rouble order and the signed Robokassa URL.
 * `lang` is sent as the screen speaks it; the server refuses a non-`ru`
 * rouble order with reason `lang` and says so (course-checkout.ts).
 */
export async function startRubOrder(
  input: { email: string; route: string; lang: string; from?: string },
  signal?: AbortSignal
): Promise<RubOrder> {
  const r = await fetch(`${API_BASE}/api/course/checkout`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email,
      route: input.route,
      lang: input.lang,
      ...(input.from ? { from: input.from } : {}),
    }),
  })
  const body = (await r.json()) as Record<string, unknown>
  if (body.ok !== true)
    return { ok: false, reason: String(body.reason ?? 'network') }
  return {
    ok: true,
    order: String(body.order ?? ''),
    rub: Number(body.rub ?? 0),
    url: String(body.url ?? ''),
  }
}

/** POST /api/course/checkout with pay:'ton': the order and its transfer. */
export async function startTonOrder(
  input: { email: string; route: string; lang: string; from?: string },
  signal?: AbortSignal
): Promise<TonOrder> {
  const r = await fetch(`${API_BASE}/api/course/checkout`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pay: 'ton',
      email: input.email,
      route: input.route,
      lang: input.lang,
      ...(input.from ? { from: input.from } : {}),
    }),
  })
  const body = (await r.json()) as Record<string, unknown>
  if (body.ok !== true)
    return { ok: false, reason: String(body.reason ?? 'network') }
  const t = (body.ton ?? {}) as Record<string, unknown>
  const text = (v: unknown): string | null =>
    v === null || v === undefined ? null : String(v)
  return {
    ok: true,
    order: String(body.order ?? ''),
    ton: {
      address: text(t.address) ?? '',
      amount: text(t.amount) ?? '',
      nano: text(t.nano) ?? '0',
      comment: text(t.comment) ?? '',
      network: text(t.network) ?? 'mainnet',
      link: text(t.link),
      expiresAt: text(t.expiresAt),
    },
  }
}

/**
 * GET /api/course/checkout/order: the poll. A key appears only once the
 * server has verified the payment and minted it -- a pending answer carries
 * no key, so this screen can never claim access on its own authority.
 */
export async function pollOrder(
  id: string,
  signal?: AbortSignal
): Promise<OrderStatus> {
  const q = new URLSearchParams({ id })
  const r = await fetch(
    `${API_BASE}/api/course/checkout/order?${q.toString()}`,
    {
      method: 'GET',
      signal,
    }
  )
  const body = (await r.json()) as Record<string, unknown>
  if (body.ok !== true)
    return { ok: false, reason: String(body.reason ?? 'network') }
  if (body.status === 'paid')
    return {
      ok: true,
      status: 'paid',
      key: String(body.key ?? ''),
      until: String(body.until ?? ''),
    }
  if (body.status === 'expired') return { ok: true, status: 'expired' }
  return {
    ok: true,
    status: 'pending',
    ton: body.ton as Record<string, unknown>,
  }
}
