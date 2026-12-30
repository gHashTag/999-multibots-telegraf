import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/components/Header', () => ({ Header: () => null }))
vi.mock('@/hooks/useAgentAvatars', () => ({ useAgentAvatars: () => ({}) }))
/* Keeper or not is the server's answer (#2957); the test sets it. */
let keeperAnswer: boolean | null = false
vi.mock('@/hooks/useIsKeeper', () => ({ useIsKeeper: () => keeperAnswer }))
/* The last acceptance verdicts come from the server; the test sets them. */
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
import { MARKETPLACE_AGENTS } from '../../../packages/vibee-atoms/src/agent-marketplace'

/**
 * How many listings are still training, read from the catalogue itself: the
 * count used to be written here as 3, and adding the job agent (#2940) broke
 * the player's image build on a number, not on behaviour.
 */
const TRAINING = MARKETPLACE_AGENTS.filter(a => a.status === 'training').length

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  keeperAnswer = false
  verdictsAnswer = null
  // The page asks the production render for the person's packages
  // (/api/agents/packages/status): here the server is out of reach, as it
  // always was in the cloud (apps/vibee-editor/packages/test-guard/no-network.mjs).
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

describe('agent labour market', () => {
  it('shows what can be opened today and one price, nothing in training', () => {
    act(() =>
      root.render(
        <MemoryRouter>
          <AgentsPage />
        </MemoryRouter>
      )
    )
    expect(
      host.querySelector('.agent-card a[href="/agents/blogger/work"]')
        ?.textContent
    ).toContain('Open')
    // Owner, 2026-12-26: "delete the old information, do not confuse people".
    expect(TRAINING).toBeGreaterThan(0)
    expect(host.querySelectorAll('.agent-card')).toHaveLength(
      MARKETPLACE_AGENTS.length - TRAINING
    )
    expect(host.textContent).not.toMatch(/70%|training|in design|escrow/i)
    // Owner, 2026-12-26: Hermes, DSH and TRI fly in their circles again.
    // chat-studio.t27 v5 (2026-12-30): the scientist joined the crew — four
    // fly now; the orbit is the spec's CREW, the marketplace cards are not.
    expect(
      [...host.querySelectorAll('[data-testid="crew-orbit"] a')].map(x =>
        x.getAttribute('href')
      )
    ).toEqual([
      '/chat?make=deck',
      '/chat?to=hermes',
      '/chat?to=dsh',
      '/chat?to=scientist',
    ])
    expect(host.querySelectorAll('[data-testid="all-agents"]')).toHaveLength(1)
    expect(
      host.querySelector<HTMLAnchorElement>('a[href="/agents/connect"]')
    ).not.toBeNull()
  })
})

describe('owner preview (#2957)', () => {
  const trainees = MARKETPLACE_AGENTS.filter(a => a.status !== 'live')
  const draw = () =>
    act(() =>
      root.render(
        <MemoryRouter>
          <AgentsPage />
        </MemoryRouter>
      )
    )

  it('a keeper gets a way into every trainee, and no disabled card', () => {
    keeperAnswer = true
    draw()
    for (const a of trainees) {
      const link = host.querySelector<HTMLAnchorElement>(
        `a.agent-card__cta--preview[href="/agents/${a.id}/work"]`
      )
      expect(link?.textContent, a.id).toContain('Open as the owner')
    }
    expect(host.querySelectorAll('.agent-card__cta--disabled')).toHaveLength(0)
  })

  it('anybody else, or an unknown answer, gets no preview link', () => {
    for (const answer of [false, null]) {
      keeperAnswer = answer
      draw()
      expect(host.querySelectorAll('.agent-card__cta--preview')).toHaveLength(0)
    }
  })
})

describe('what was measured, next to what is promised', () => {
  const draw = () =>
    act(() =>
      root.render(
        <MemoryRouter>
          <AgentsPage />
        </MemoryRouter>
      )
    )

  it('shows the last verdict and its day, a failure as plainly as a pass', () => {
    keeperAnswer = true // the failing one is a trainee, a keeper's card
    verdictsAnswer = {
      blogger: {
        agent: 'blogger',
        pass: true,
        at: '2026-09-24T07:14:00Z',
        tools: [],
        codes: [],
      },
      job: {
        agent: 'job',
        pass: false,
        at: '2026-09-24T07:15:00Z',
        tools: [],
        codes: ['no_answer'],
      },
    }
    draw()
    const lines = [...host.querySelectorAll('.agent-card__checked')]
    expect(lines).toHaveLength(2)
    const pass = lines.find(n => n.getAttribute('data-pass') === 'yes')
    const fail = lines.find(n => n.getAttribute('data-pass') === 'no')
    expect(pass?.textContent).toContain('Checked on a real account')
    expect(pass?.textContent).toContain('24 Sep')
    expect(fail?.textContent).toContain('Last check failed')
  })

  it('a check that is no longer current is not drawn as a pass', () => {
    verdictsAnswer = {
      blogger: {
        agent: 'blogger',
        pass: true,
        at: '2026-09-24T07:14:00Z',
        tools: [],
        codes: [],
        fresh: false,
      },
    }
    draw()
    const line = host.querySelector('.agent-card__checked')
    expect(line?.getAttribute('data-tone')).toBe('stale')
    expect(line?.textContent).toContain('Last check')
    expect(line?.textContent).not.toContain('Checked on a real account')
  })

  it('no answer from the server draws no line, never "unchecked"', () => {
    verdictsAnswer = null
    draw()
    expect(host.querySelectorAll('.agent-card__checked')).toHaveLength(0)
  })
})

describe('hire by evidence', () => {
  const draw = () =>
    act(() =>
      root.render(
        <MemoryRouter>
          <AgentsPage />
        </MemoryRouter>
      )
    )
  const verdict = (agent: string, streak: number) => ({
    agent,
    pass: true,
    at: '2026-10-01T08:00:00Z',
    tools: [],
    codes: [],
    streak,
    earned: streak >= 7,
  })

  it('a trainee with seven passing days can be hired by anybody', () => {
    keeperAnswer = false
    verdictsAnswer = { job: verdict('job', 7) }
    draw()
    const link = host.querySelector<HTMLAnchorElement>(
      'a.agent-card__cta[href="/agents/job/work"]'
    )
    expect(link?.textContent).toContain('Open')
  })

  it('short of seven it is not shown to people, and a keeper sees how far', () => {
    keeperAnswer = false
    verdictsAnswer = { job: verdict('job', 3) }
    draw()
    expect(host.querySelector('a[href="/agents/job/work"]')).toBeNull()
    keeperAnswer = true
    draw()
    expect(host.textContent).toContain('3 of 7')
  })
})
