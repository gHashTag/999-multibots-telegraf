import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/components/Header', () => ({ Header: () => null }))
vi.mock('@/hooks/useAgentAvatars', () => ({ useAgentAvatars: () => ({}) }))

let verdictsAnswer: Record<string, unknown> | null = null
vi.mock('@/hooks/useAgentAcceptance', async importOriginal => ({
  ...(await importOriginal<typeof import('@/hooks/useAgentAcceptance')>()),
  useAgentAcceptance: () => verdictsAnswer,
}))
vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({ lang: 'en', t: (key: string) => key }),
}))
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

import { AgentsPage } from './Agents'
import { AGENT_MARKET_ROSTER } from '../../../packages/vibee-atoms/src/agent-marketplace'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  verdictsAnswer = null
  // The page asks the production render for acceptance; here it is unreachable.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new TypeError('fetch failed')
    })
  )
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

const draw = () =>
  act(() => {
    root.render(
      <MemoryRouter>
        <AgentsPage />
      </MemoryRouter>
    )
  })

const orbs = () => [...host.querySelectorAll('.agent-orb')]

describe('the public agent market', () => {
  it('shows exactly Hermes, DeepSeek Harness and TRI CLAW', () => {
    draw()
    expect(orbs()).toHaveLength(3)
    expect(
      orbs().map(orb => orb.querySelector('.agent-orb__name')?.textContent)
    ).toEqual(AGENT_MARKET_ROSTER.map(agent => agent.name.en))
    expect(orbs().map(orb => orb.getAttribute('href'))).toEqual(
      AGENT_MARKET_ROSTER.map(agent => `/agents/${agent.id}`)
    )
    expect(host.textContent).toContain('TRI CLAW')
  })

  it('keeps the paid packages and old agent routes off the page', () => {
    draw()
    expect(host.querySelectorAll('[data-testid^="package-"]')).toHaveLength(0)
    expect(host.textContent).not.toMatch(/\$|reel|face|voice|20 tokens/i)
    expect(host.textContent).not.toMatch(/designed, not active yet/i)
    expect(host.textContent).not.toMatch(/Connect a harness/i)
    const links = [...host.querySelectorAll('a')].map(a =>
      a.getAttribute('href')
    )
    expect(links).not.toContain('/agents/blogger/work')
    expect(links).not.toContain('/agents/manager/work')
    expect(links).not.toContain('/agents/twin/work')
    expect(links).not.toContain('/agents/manager')
    expect(links).not.toContain('/agents/twin')
  })

  it('shows no pending cards without a verdict', () => {
    draw()
    expect(host.querySelectorAll('.command-card__pending')).toHaveLength(0)
    expect(host.querySelectorAll('.agent-card__checked')).toHaveLength(0)
  })

  it('does not print a verdict for a not-live roster entry', () => {
    verdictsAnswer = {
      hermes: {
        agent: 'hermes',
        pass: true,
        at: '2026-09-30T07:14:00Z',
        tools: [],
        codes: [],
      },
      'deepseek-harness': {
        agent: 'deepseek-harness',
        pass: false,
        at: '2026-09-30T07:15:00Z',
        tools: [],
        codes: ['no_answer'],
      },
    }
    draw()
    // The roster is "soon"; a verdict cannot promote it without status=live.
    expect(host.querySelectorAll('.agent-card__checked')).toHaveLength(0)
    expect(host.querySelectorAll('.command-card__pending')).toHaveLength(0)
  })
})
