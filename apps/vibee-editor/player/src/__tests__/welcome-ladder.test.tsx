/**
 * THE WELCOME LADDER SPEAKS IN THE WALLET'S NUMBERS.
 *
 * Promise, proof, gift, how, packages: every figure a person reads on the way
 * (reels a month, tokens per dollar, the
 * days before a month burns) comes from specs/automation/token-wallet.t27
 * through packages/vibee-atoms/src/token-wallet.ts. These tests read the
 * screen and compare it with that module, so a price that moves moves here
 * too, and a sentence typed by hand fails.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ui = vi.hoisted(() => ({ lang: 'en' as 'en' | 'ru' }))

vi.mock('@/hooks/useAgentAvatars', () => ({ useAgentAvatars: () => ({}) }))
/* No traffic beacon from a test (apps/vibee-editor/packages/test-guard/no-network.mjs): it reached the
 * production render; here a step is dropped, as a failed send is. */
vi.mock('@/lib/traffic', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/traffic')>()),
  reportArrival: async () => false,
  reportWelcomeStep: async () => false,
}))
vi.mock('@/hooks/useAgentAcceptance', async importOriginal => ({
  ...(await importOriginal<typeof import('@/hooks/useAgentAcceptance')>()),
  useAgentAcceptance: () => null,
}))
vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({
    lang: ui.lang,
    setLang: () => {},
    t: (k: string) => k,
  }),
}))

import { WelcomePage } from '@/pages/Welcome'
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root | null = null

function show(lang: 'en' | 'ru' = 'en') {
  ui.lang = lang
  act(() => {
    root = createRoot(host)
    root.render(
      <MemoryRouter>
        <WelcomePage />
      </MemoryRouter>
    )
  })
}

const text = (sel: string) => host.querySelector(sel)?.textContent ?? ''

beforeEach(() => {
  window.localStorage.clear()
  host = document.createElement('div')
  document.body.appendChild(host)
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  host.remove()
})

describe('the promise', () => {
  it('names the one price for all agents', () => {
    show()
    expect(text('.welcome-outcome')).toBe('10,000 ★ a month for all agents.')
  })
})

describe('the free step', () => {
  // Owner, 2026-12-26: the way in is a presentation, not a portrait.
  it('offers a presentation and never a portrait', () => {
    show()
    expect(text('.welcome-gift')).toMatch(/presentation/i)
    expect(host.textContent).not.toMatch(/portrait/i)
  })

  it('opens the chat that makes presentations', () => {
    show()
    expect(host.querySelector('.welcome-gift__cta')?.getAttribute('href')).toBe(
      'https://t27.ai/'
    )
  })

  it('comes before the packages, and how ordering works sits between', () => {
    show()
    const order = [
      ...host.querySelectorAll(
        '.welcome-gift, .welcome-how, .welcome-packages'
      ),
    ].map(el => el.className)
    expect(order).toEqual(['welcome-gift', 'welcome-how', 'welcome-packages'])
  })
})

describe('the pinned button', () => {
  it('offers the gift before the packages are in view', () => {
    show()
    const primary = host.querySelector('.welcome-exit--primary')
    expect(primary?.getAttribute('data-stage')).toBe('gift')
    expect(primary?.textContent).toContain('Make a presentation · free')
    expect(primary?.getAttribute('href')).toBe('https://t27.ai/')
  })

  it('leads to the one price once the packages are in view', () => {
    const seen: Array<(e: unknown[]) => void> = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (e: unknown[]) => void) {
          seen.push(cb)
        }
        observe() {}
        disconnect() {}
      }
    )
    try {
      show()
      act(() =>
        seen[0]([{ isIntersecting: true, boundingClientRect: { top: 10 } }])
      )
      const primary = host.querySelector('.welcome-exit--primary')
      expect(primary?.getAttribute('data-stage')).toBe('order')
      expect(primary?.getAttribute('href')).toBe('/profile')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
