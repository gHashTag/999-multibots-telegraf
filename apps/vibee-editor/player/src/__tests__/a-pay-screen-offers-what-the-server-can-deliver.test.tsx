/**
 * THE PAY SCREEN OFFERS ONLY WHAT THE SERVER CAN DELIVER (owner, 2026-12-30).
 *
 * The owner's rule for money: a screen may offer a method only when the
 * server can confirm the money and open the club by itself. Four things are
 * checked here, all of them visible on the drawn page:
 *
 *   1. USDC is not offered while X402_SETTLEMENT_IMPLEMENTED is false: no
 *      button, no link, and the screen says why in words.
 *   2. Every number on the page comes from `GET /api/course/checkout`. The
 *      test answers with one price, then with another, and the screen must
 *      follow -- a number written into the page would not move.
 *   3. While the order is pending, the screen shows a waiting line and no
 *      key: a pay screen must never claim access on its own authority.
 *   4. There is no card field anywhere. The rouble payment leaves the app
 *      for the provider's signed page, so card data never enters this code.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from 'jotai'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks/useLanguage', () => ({
  // The key plus the values that were interpolated into the line: a number
  // the page made up itself would never show up in this string.
  useLanguage: () => ({
    t: (k: string, vars?: Record<string, unknown>) =>
      vars ? `${k} ${Object.values(vars).join(' ')}` : k,
    lang: 'ru',
  }),
}))

import Pay from '@/pages/Pay'

type Answer = Record<string, unknown>

const offerBody = (over: Answer = {}): Answer => ({
  on: true,
  rub: 1190,
  days: 30,
  stars: 500,
  usd: 5,
  rate: 91.2,
  rateDate: '2026.12.30',
  ton: {
    on: true,
    amount: '1.00',
    address: 'UQ-test',
    rate: 2.1,
    rateDate: '2026.12.30',
  },
  ...over,
})

/** Answers the routes the way the render answers, and records the calls. */
const wire = (answers: Record<string, Answer>) => {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: { method?: string }) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      calls.push(`${method} ${url}`)
      const path = new URL(url, 'http://local.test').pathname
      const body = answers[`${method} ${path}`] ??
        answers[path] ?? { ok: false, reason: 'network' }
      return { json: async () => body } as Response
    })
  )
  return calls
}

describe('the pay screen offers only what the server can deliver', () => {
  let host: HTMLDivElement
  let root: Root | null = null

  const draw = async () => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    await act(async () => {
      root?.render(
        <Provider>
          <MemoryRouter initialEntries={['/pay?course=club']}>
            <Pay />
          </MemoryRouter>
        </Provider>
      )
    })
  }

  afterEach(() => {
    act(() => root?.unmount())
    root = null
    host?.remove()
    vi.unstubAllGlobals()
  })

  it('offers no USDC, and says the reason in words', async () => {
    wire({ '/api/course/checkout': offerBody() })
    await draw()
    const text = host.textContent ?? ''
    // No control takes the person to a USDC payment.
    expect(
      Array.from(host.querySelectorAll('button, a')).map(n =>
        (n.textContent ?? '').trim()
      )
    ).not.toContain('pay.usdc')
    // The reason is on the page, not hidden.
    expect(text).toContain('pay.usdc_note')
  })

  it('shows the server price, and follows it when the server says another', async () => {
    const calls = wire({ 'GET /api/course/checkout': offerBody({ rub: 1190 }) })
    await draw()
    expect(calls.some(u => u.endsWith('/api/course/checkout'))).toBe(true)
    expect(host.textContent).toContain('1190')

    // The same screen with a different answer from the server.
    act(() => root?.unmount())
    root = null
    host.remove()
    wire({ 'GET /api/course/checkout': offerBody({ rub: 2400 }) })
    await draw()
    expect(host.textContent).toContain('2400')
    expect(host.textContent).not.toContain('1190')
  })

  it('waits on a pending order and shows no key', async () => {
    wire({
      'GET /api/course/checkout': offerBody(),
      'POST /api/course/checkout': {
        ok: true,
        order: 'T-1',
        ton: {
          address: 'UQ-test',
          amount: '1.00',
          nano: '1000000000',
          comment: 'T-1',
          link: 'ton://transfer/UQ-test?amount=1',
          expiresAt: '2026-12-30T12:00:00.000Z',
        },
      },
      'GET /api/course/checkout/order': { ok: true, status: 'pending' },
    })
    await draw()
    // The TON form: the last form that asks for an email.
    const forms = Array.from(host.querySelectorAll('form')).filter(f =>
      f.querySelector('input[type="email"]')
    )
    const tonForm = forms[forms.length - 1]
    expect(tonForm).toBeTruthy()
    await act(async () => {
      tonForm?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      )
    })
    const text = host.textContent ?? ''
    expect(text).toContain('pay.pending')
    expect(text).not.toContain('pay.paid')
    expect(text).not.toMatch(/STEP_PAID/)
  })

  it('has no card field: a rouble order hands the person to the provider', async () => {
    const calls = wire({
      '/api/course/checkout': offerBody(),
    })
    await draw()
    const names = Array.from(host.querySelectorAll('input')).map(
      n => `${n.getAttribute('name')}|${n.getAttribute('type')}`
    )
    // Only emails are asked for: no card number, no expiry, no CVC.
    expect([...new Set(names)]).toEqual(['email|email'])
    // Words that would mean a card form (whole words, so <span> is not one).
    expect(host.innerHTML).not.toMatch(/\b(card|cvc|pan|expire|expiry)\b/i)
    expect(calls.some(u => u.endsWith('/api/course/checkout'))).toBe(true)
  })

  it('offers NOTHING when the server says payments are off: the flag is the owner', async () => {
    // The default state of the shop: no merchant credentials on the server,
    // so `GET /api/course/checkout` answers on:false with the TON offer off.
    wire({
      '/api/course/checkout': offerBody({
        on: false,
        rub: 0,
        ton: { on: false },
      }),
    })
    await draw()
    const text = host.textContent ?? ''
    // The page says the shop is closed, in words.
    expect(text).toContain('pay.closed')
    // No method is offered at all -- not Stars, not roubles, not TON, and the
    // USDC note is off the page too: with the flag off the screen offers
    // nothing, so nobody can be led to a payment the owner has not opened.
    expect(text).not.toContain('pay.stars_title')
    expect(text).not.toContain('pay.rub_title')
    expect(text).not.toContain('pay.ton_title')
    expect(text).not.toContain('pay.usdc_note')
    expect(host.querySelectorAll('form')).toHaveLength(0)
    expect(
      Array.from(host.querySelectorAll('button')).map(n =>
        (n.textContent ?? '').trim()
      )
    ).not.toContain('pay.stars_pay')
  })
})
