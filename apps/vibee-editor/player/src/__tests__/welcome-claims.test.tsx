/**
 * THE PUBLIC PAGE'S CLAIMS MATCH THE REGISTER AND THE CODE.
 *
 * The old welcome-claims suite tied every sentence to the paid package
 * catalogue and the live Blogger card. The public page now shows the two
 * agent roster entries; these tests pin that the hero and cards make no
 * package/price/face/voice claims, that the two cards are pending until the
 * acceptance API has a verdict for a live entry, and that the only links are
 * the two agent chats and the market/feed exits.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ui = vi.hoisted(() => ({
  lang: 'en' as 'en' | 'ru',
  verdicts: null as Record<string, unknown> | null,
}))

vi.mock('@/hooks/useAgentAvatars', () => ({ useAgentAvatars: () => ({}) }))
/* No traffic beacon from a test (apps/vibee-editor/packages/test-guard/no-network.mjs). */
vi.mock('@/lib/traffic', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/traffic')>()),
  reportArrival: async () => false,
  reportWelcomeStep: async () => false,
}))
vi.mock('@/hooks/useAgentAcceptance', async importOriginal => ({
  ...(await importOriginal<typeof import('@/hooks/useAgentAcceptance')>()),
  useAgentAcceptance: () => ui.verdicts,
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
import { AGENT_MARKET_ROSTER } from '../../../packages/vibee-atoms/src/agent-marketplace'
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root | null = null

function points(lang: 'en' | 'ru'): string[] {
  ui.lang = lang
  act(() => {
    root = createRoot(host)
    root.render(
      <MemoryRouter>
        <WelcomePage />
      </MemoryRouter>
    )
  })
  return [...host.querySelectorAll('.welcome-points li')].map(
    li => li.textContent ?? ''
  )
}

beforeEach(() => {
  ui.lang = 'en'
  ui.verdicts = null
  window.localStorage.clear()
  host = document.createElement('div')
  document.body.appendChild(host)
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  host.remove()
})

const cards = () => [...host.querySelectorAll('.agent-command .agent-card')]
const text = () => host.textContent ?? ''

describe('the public agent page', () => {
  it('names only the two roster agents', () => {
    points('en')
    expect(cards()).toHaveLength(2)
    expect(cards().map(card => card.querySelector('h2')?.textContent)).toEqual(
      AGENT_MARKET_ROSTER.map(agent => agent.name.en)
    )
    expect(text()).not.toMatch(/Блогер|Менеджер|Разработчик/i) // cyrillic-ok
  })

  it('makes no package, price, face or voice promise', () => {
    points('en')
    expect(text()).not.toMatch(/\$|reel|face|voice|20 tokens/i)
    expect(text()).not.toMatch(/клон лица|клон голоса|70%|20 токенов/i) // cyrillic-ok
    expect(host.querySelector('.welcome-gift')).toBeNull()
    expect(host.querySelector('.welcome-packages')).toBeNull()
  })

  it('says the own-bot point without claiming an ordered package', () => {
    const en = points('en')
    const ru = points('ru')
    expect(en[2]).toMatch(/own bot/i)
    expect(ru[2]).toMatch(/Свой бот/) // cyrillic-ok
    expect(en.join(' ')).not.toMatch(/\border\b/i)
    expect(ru.join(' ')).not.toMatch(/заказанный/)
  })

  it('keeps both cards pending until a live entry has a verdict', () => {
    ui.verdicts = {
      hermes: {
        agent: 'hermes',
        pass: true,
        at: '2026-09-30T15:22:07.000Z',
        tools: [],
        codes: [],
      },
      'deepseek-harness': {
        agent: 'deepseek-harness',
        pass: false,
        at: '2026-09-30T15:22:07.000Z',
        tools: [],
        codes: ['no_answer'],
      },
    }
    points('en')
    // The roster is "soon"; a verdict cannot promote it without status=live.
    expect(host.querySelectorAll('.command-card__pending')).toHaveLength(2)
    expect(host.querySelectorAll('.agent-card__checked')).toHaveLength(0)
    expect(text()).toContain('Source: Code:')
  })

  it('links only to the two agent chats and the market/feed exits', () => {
    points('en')
    const links = [...host.querySelectorAll('a')].map(a =>
      a.getAttribute('href')
    )
    expect(links).toContain('/agents/hermes/work')
    expect(links).toContain('/agents/deepseek-harness/work')
    expect(links).toContain('/agents')
    expect(links).toContain('/feed')
    expect(links).not.toContain('/agents/blogger/work')
    expect(links.some(href => href?.startsWith('/agents/manager'))).toBe(false)
    expect(links.some(href => href?.startsWith('/agents/twin'))).toBe(false)
  })

  it('switches language and keeps the two cards', () => {
    points('ru')
    expect(cards()).toHaveLength(2)
    expect(text()).toContain('Скоро')

    points('en')
    expect(cards()).toHaveLength(2)
    expect(text()).toContain('Soon')
  })
})
