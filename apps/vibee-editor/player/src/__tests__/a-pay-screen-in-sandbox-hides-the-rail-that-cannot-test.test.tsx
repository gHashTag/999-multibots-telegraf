/**
 * THE SANDBOX MARK ON THE PAY SCREEN (payment-sandbox.t27, the owner's ORDER
 * "payments: the sandbox", 2027-01-02).
 *
 * The owner must be able to walk a whole rail with test money and see that he
 * is doing it. Three things are checked on the drawn page:
 *
 *   1. a server answer that names the sandbox mode puts the mark on the
 *      screen, in words, above every method;
 *   2. the Stars rail is off that screen -- Telegram has no test payment
 *      (measured 2027-01-02: Bot API 7.0 removed sendInvoice's `test`,
 *      createInvoiceLink never had one), so a rail that takes real money must
 *      not stand where a person believes he is testing;
 *   3. a live answer, and an answer from a server that predates the mode word,
 *      draw the screen as it has always been: no mark, Stars offered.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from 'jotai'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({ t: (k: string) => k, lang: 'en' }),
}))

// The Stars rail is offered only inside Telegram; the screen's own gate must
// be open here, so the mode is the only thing left deciding the rail.
vi.mock('@/lib/telegram', () => ({ isTelegram: () => true }))

import Pay from '@/pages/Pay'

type Answer = Record<string, unknown>

const offerBody = (over: Answer = {}): Answer => ({
  on: true,
  rub: 1190,
  days: 30,
  stars: 500,
  usd: 5,
  rate: 91.2,
  rateDate: '2027.01.02',
  ton: { on: false },
  ...over,
})

const wire = (answers: Record<string, Answer>) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: { method?: string }) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      const path = new URL(url, 'http://local.test').pathname
      const body = answers[`${method} ${path}`] ??
        answers[path] ?? { ok: false, reason: 'network' }
      return { json: async () => body } as Response
    })
  )
}

describe('the pay screen carries the sandbox mark and hides the rail that cannot test', () => {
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

  it('a sandbox answer names the mark and takes the Stars rail off the page', async () => {
    wire({ 'GET /api/course/checkout': offerBody({ mode: 'sandbox' }) })
    await draw()
    const text = host.textContent ?? ''
    expect(text).toContain('pay.sandbox')
    expect(text).not.toContain('pay.stars_title')
    expect(
      Array.from(host.querySelectorAll('button')).map(n =>
        (n.textContent ?? '').trim()
      )
    ).not.toContain('pay.stars_pay')
    // The rails that CAN carry a test stay on the screen.
    expect(text).toContain('pay.rub_title')
  })

  it('a live answer says nothing of a sandbox and keeps Stars', async () => {
    wire({ 'GET /api/course/checkout': offerBody({ mode: 'live' }) })
    await draw()
    const text = host.textContent ?? ''
    expect(text).not.toContain('pay.sandbox')
    expect(text).toContain('pay.stars_title')
  })

  it('an answer without the mode word (an older server) draws the screen as it was', async () => {
    wire({ 'GET /api/course/checkout': offerBody() })
    await draw()
    const text = host.textContent ?? ''
    expect(text).not.toContain('pay.sandbox')
    expect(text).toContain('pay.stars_title')
  })
})
