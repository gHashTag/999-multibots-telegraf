import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ui = vi.hoisted(() => ({ lang: 'en' as 'en' | 'ru' }))

vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({
    lang: ui.lang,
    setLang: () => {},
    t: (key: string) => key,
  }),
}))
vi.mock('@/components/Header', () => ({ Header: () => null }))

import { WelcomePage } from '@/pages/Welcome'
import { AGENT_MARKET_ROSTER } from '../../../packages/vibee-atoms/src/agent-marketplace'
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

const orbs = () => [...host.querySelectorAll('.agent-orb')]
const names = () =>
  orbs().map(orb => orb.querySelector('.agent-orb__name')?.textContent ?? '')
const text = () => host.textContent ?? ''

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

describe('the public agent page', () => {
  it('renders exactly the two roster logos as circles', () => {
    show('en')
    expect(orbs()).toHaveLength(2)
    expect(names()).toEqual(AGENT_MARKET_ROSTER.map(agent => agent.name.en))
    expect(names()).toEqual(['Hermes', 'DeepSeek Harness'])
  })

  it('shows no catalogue, price, face or voice copy', () => {
    show('en')
    expect(text()).not.toMatch(/\$|reel|face|voice|20 tokens/i)
    expect(text()).not.toMatch(/Блогер|Менеджер|Разработчик/i) // cyrillic-ok
    expect(
      host.querySelector('.agent-card, .welcome-gift, .welcome-packages')
    ).toBeNull()
  })

  it('links both agents to their work and hides old packages', () => {
    show('en')
    const links = [...host.querySelectorAll('a')].map(a =>
      a.getAttribute('href')
    )
    expect(links).toContain('/agents/hermes/work')
    expect(links).toContain('/agents/deepseek-harness/work')
    expect(links).not.toContain('/agents/blogger/work')
    expect(host.querySelector('.agent-card__cta')).toBeNull()
    expect(
      host.querySelector(
        '.agent-card, .command-card__pending, .agent-card__checked'
      )
    ).toBeNull()
  })

  it('keeps the same two names in both languages', () => {
    show('ru')
    expect(orbs()).toHaveLength(2)
    expect(names()).toEqual(['Hermes', 'DeepSeek Harness'])

    show('en')
    expect(orbs()).toHaveLength(2)
    expect(names()).toEqual(['Hermes', 'DeepSeek Harness'])
  })
})
