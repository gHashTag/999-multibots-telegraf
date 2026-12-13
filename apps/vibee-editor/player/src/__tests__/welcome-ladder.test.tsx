/**
 * THE WELCOME SCREEN SHOWS THE AGENT TEAM AND NOT THE OLD CATALOGUE.
 *
 * The old ladder tests read packages, the portrait gift and the ordering
 * flow. That content is now hidden behind SHOW_PACKAGES=false; these tests
 * pin the public screen instead: two cards, no prices, no gift, no old
 * package pages, and a working language switch.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ui = vi.hoisted(() => ({ lang: 'en' as 'en' | 'ru' }))

vi.mock('@/hooks/useAgentAvatars', () => ({ useAgentAvatars: () => ({}) }))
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
    setLang: (next: 'en' | 'ru') => {
      ui.lang = next
    },
    t: (key: string) => key,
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

const text = () => host.textContent ?? ''
const cards = () => [...host.querySelectorAll('.agent-command .agent-card')]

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

describe('the agent team welcome', () => {
  it('shows exactly Hermes and DeepSeek Harness', () => {
    show()
    expect(cards()).toHaveLength(2)
    const names = cards().map(card => card.querySelector('h2')?.textContent)
    expect(names).toEqual(['Hermes', 'DeepSeek Harness'])
  })

  it('keeps the paid packages, gift and old claims off the public page', () => {
    show()
    expect(host.querySelector('.welcome-gift')).toBeNull()
    expect(host.querySelector('.welcome-packages')).toBeNull()
    expect(host.querySelector('.welcome-how')).toBeNull()
    expect(host.querySelectorAll('[data-testid^="package-"]')).toHaveLength(0)
    expect(text()).not.toMatch(/\$|reel|face|voice|20 tokens/i)
    expect(text()).not.toMatch(/Блогер|Менеджер|Разработчик/i) // cyrillic-ok
    expect(text()).not.toMatch(/клон лица|клон голоса|70%|20 токенов/i) // cyrillic-ok
  })

  it('links to both agents and keeps the market/feed exits', () => {
    show()
    const links = [...host.querySelectorAll('a')].map(a =>
      a.getAttribute('href')
    )
    expect(links).toContain('/agents/hermes/work')
    expect(links).toContain('/agents/deepseek-harness/work')
    expect(links).toContain('/agents')
    expect(links).toContain('/feed')
    expect(links).not.toContain('/agents/blogger/work')
  })

  it('says the cards are not confirmed yet without a verdict', () => {
    show()
    expect(cards()).toHaveLength(2)
    expect(host.querySelectorAll('.command-card__pending')).toHaveLength(2)
    expect(host.querySelectorAll('.agent-card__checked')).toHaveLength(0)
    expect(text()).toContain('Soon')
  })

  it('switches language and keeps the same two cards', () => {
    show('ru')
    expect(cards()).toHaveLength(2)
    expect(text()).toContain('DeepSeek Harness')
    expect(text()).toContain('Скоро')

    show('en')
    expect(cards()).toHaveLength(2)
    expect(text()).toContain('DeepSeek Harness')
    expect(text()).toContain('Soon')
  })
})
