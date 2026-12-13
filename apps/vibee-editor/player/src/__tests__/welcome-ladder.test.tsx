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

describe('the agent team welcome', () => {
  it('shows exactly two logo circles', () => {
    show()
    expect(orbs()).toHaveLength(2)
    expect(orbs().every(orb => orb.querySelector('.agent-orb__logo'))).toBe(
      true
    )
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

  it('has no agent action or pending surface', () => {
    show()
    expect(host.querySelector('.agent-card__cta')).toBeNull()
    expect(host.querySelector('.command-card__pending')).toBeNull()
    expect(host.querySelector('.agent-card__checked')).toBeNull()
  })

  it('keeps the same two names in both languages', () => {
    show('ru')
    expect(orbs()).toHaveLength(2)
    expect(text()).toContain('DeepSeek Harness')

    show('en')
    expect(orbs()).toHaveLength(2)
    expect(text()).toContain('DeepSeek Harness')
  })
})
