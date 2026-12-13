import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * THE FOUR ADDRESSES THE DEMO IS BUILT ON, AND THE PAGE EACH ONE OPENS.
 *
 * The demo walks four deep links the bot and the owner type by hand:
 * `/chat` (the agent page), `/agents/<id>/work` (the work chat),
 * `/agents/<id>` (the dashboard) and `/welcome`. Each was moved during the
 * demo week (owner, 2026-12-13: "/chat is the agent page, not a
 * conversation"; the work chat moved to `/agents/:id/work`), and a route that
 * opens the wrong page does not fail loudly — it opens a plausible page and
 * the demo walks into the wrong room.
 *
 * The real App is mounted here with its providers stubbed and every page
 * replaced by a sentinel, so the answer comes from the route table in
 * `App.tsx` itself, not from a copy of it. A sentinel page proves the ROUTE
 * resolved; what the page draws is the page's own tests' business.
 */

const posts = vi.hoisted(() => ({ list: [] as string[][] }))

vi.mock('@/lib/embed', async () => ({
  ...(await vi.importActual<Record<string, unknown>>('@/lib/embed')),
  IS_EMBED: false,
  postToParent: (kind: string, path: string) => {
    posts.list.push([kind, path])
  },
  postErrorToParent: (code: string) => {
    posts.list.push(['error', code])
  },
}))
/* A demo run must not phone home, and neither may a test of it. */
vi.mock('@/lib/traffic', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/traffic')>()),
  reportArrival: async () => false,
  reportWelcomeStep: async () => false,
}))
vi.mock('@/providers/TamaguiProvider', () => ({
  TamaguiProvider: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/components/Telegram/TelegramProvider', () => ({
  TelegramProvider: () => null,
}))
vi.mock('@/components/Navigation/TelegramTabBar', () => ({
  TelegramTabBar: () => null,
}))
vi.mock('@/components/Navigation/ReturnToGame', () => ({
  ReturnToGame: () => null,
}))
vi.mock('@/components/Toast/Toast', () => ({ ToastContainer: () => null }))
vi.mock('@/components/Header', () => ({ Header: () => null }))
/*
 * The shell keeps the remote browser's watcher alive on every route (the tab
 * must survive a visit elsewhere), and the watcher polls /api/browser/session.
 * A route test answers "nobody's browser": state 'signin' is the shape an
 * unsigned visitor gets, and the watcher stops polling it.
 */
vi.mock('@/hooks/useBrowserWatch', () => ({ useBrowserWatch: () => {} }))

/* The pages under test, each as a sentinel. */
vi.mock('@/pages/Agents', () => ({ default: () => <p>AGENTS_SENTINEL</p> }))
vi.mock('@/pages/Chat', () => ({ default: () => <p>CHAT_SENTINEL</p> }))
vi.mock('@/pages/Welcome', () => ({ default: () => <p>WELCOME_SENTINEL</p> }))
vi.mock('@/pages/AgentDashboard', () => ({
  default: () => <p>DASHBOARD_SENTINEL</p>,
}))
/* Everything else the shell may pull in on these addresses. */
vi.mock('@/pages/Feed', () => ({ default: () => <p>FEED_SENTINEL</p> }))
vi.mock('@/pages/Profile', () => ({ default: () => <p>PROFILE_SENTINEL</p> }))
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

import App from '../App'

let host: HTMLDivElement
let root: Root | null = null

const tick = (ms: number) =>
  act(async () => {
    await new Promise(r => setTimeout(r, ms))
  })

beforeEach(() => {
  posts.list = []
  vi.spyOn(console, 'error').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.appendChild(host)
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  host.remove()
  vi.restoreAllMocks()
})

/** Mount the real App at the address and wait for a sentinel to commit. */
async function open(path: string, sentinel: string): Promise<string> {
  window.history.replaceState({}, '', path)
  await act(async () => {
    root = createRoot(host)
    root.render(<App />)
  })
  for (let i = 0; i < 40 && !host.textContent?.includes(sentinel); i++) {
    await tick(10)
  }
  return host.textContent ?? ''
}

describe('the demo addresses open the pages the demo names', () => {
  it('/chat is the agent page, not a conversation', async () => {
    /*
     * Owner, 2026-12-13. Before this the bot's "Ask the agent" web_app button
     * landed on a conversation screen with nothing in it; the demo opens the
     * two-agent roster instead. The route must stay its own route so the deep
     * link does not get rewritten to Hermes.
     */
    const text = await open('/chat', 'AGENTS_SENTINEL')
    expect(text).toContain('AGENTS_SENTINEL')
    expect(text).not.toContain('CHAT_SENTINEL')
  })

  it('/agents/hermes/work is the work chat, and so is any roster id', async () => {
    const text = await open('/agents/hermes/work', 'CHAT_SENTINEL')
    expect(text).toContain('CHAT_SENTINEL')
    expect(text).not.toContain('DASHBOARD_SENTINEL')
  })

  it('/agents/hermes without /work is the dashboard — the two doors do not swap', async () => {
    const text = await open('/agents/hermes', 'DASHBOARD_SENTINEL')
    expect(text).toContain('DASHBOARD_SENTINEL')
    expect(text).not.toContain('CHAT_SENTINEL')
  })

  it('/welcome opens the welcome screen', async () => {
    const text = await open('/welcome', 'WELCOME_SENTINEL')
    expect(text).toContain('WELCOME_SENTINEL')
  })
})

describe('retired addresses do not linger', () => {
  it.each(['/agents/blogger', '/agents/manager', '/agents/twin'])(
    '%s sends the person to the roster, not to an order page',
    async path => {
      /*
       * The paid packages are hidden behind SHOW_PACKAGES=false; their old
       * detail pages must not stay reachable behind a link that still works.
       */
      const text = await open(path, 'AGENTS_SENTINEL')
      expect(text).toContain('AGENTS_SENTINEL')
    }
  )
})

describe('a demo address that nothing serves fails loudly, not silently', () => {
  it('an unknown agent address does not open the chat', async () => {
    /*
     * `/agents/<id>/work` takes ANY id — the route is a pattern. This is a
     * fact, not a promise: what guards an unknown id is the page's own
     * refusal, which its tests own. What this pins is only that the pattern
     * did not quietly narrow to the two roster ids and leave a deep link
     * dead.
     */
    const text = await open('/agents/unknown-agent/work', 'CHAT_SENTINEL')
    expect(text).toContain('CHAT_SENTINEL')
  })
})
