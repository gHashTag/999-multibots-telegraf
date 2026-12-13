import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({
    lang: 'en',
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

describe('the first screen', () => {
  it('renders only the two roster circles', () => {
    act(() => {
      root = createRoot(host)
      root.render(
        <MemoryRouter>
          <WelcomePage />
        </MemoryRouter>
      )
    })
    expect(host.querySelectorAll('.agent-orb')).toHaveLength(2)
    expect(host.querySelector('.agent-orb__logo')).not.toBeNull()
  })

  it('has no agent action or pending surface', () => {
    act(() => {
      root = createRoot(host)
      root.render(
        <MemoryRouter>
          <WelcomePage />
        </MemoryRouter>
      )
    })
    expect(host.querySelector('.agent-card__cta')).toBeNull()
    expect(host.querySelector('.agent-card__checked')).toBeNull()
    expect(host.querySelector('.command-card__pending')).toBeNull()
  })

  it('does not render a verdict or a pending card', () => {
    act(() => {
      root = createRoot(host)
      root.render(
        <MemoryRouter>
          <WelcomePage />
        </MemoryRouter>
      )
    })
    expect(host.querySelector('.agent-card__checked')).toBeNull()
    expect(host.querySelector('.command-card__pending')).toBeNull()
  })
})
