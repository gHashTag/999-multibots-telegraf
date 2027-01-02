/**
 * THE GENERATED WELCOME PAGE, RUNNING. Its own script runs in a fresh window,
 * with Telegram, the network and the screen stood in, and is held to what the
 * React page offered: the same events with the same fields, the measured
 * verdicts and faces, Telegram links opened by Telegram, and the in-app route
 * that leads to it.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
// @ts-expect-error jsdom ships no types in this workspace
import { JSDOM } from 'jsdom'
import { act, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  agentPackageById,
  agentPackageOrderUrl,
} from '../../../packages/vibee-atoms/src/agent-packages'
import { MARKETPLACE_AGENTS } from '../../../packages/vibee-atoms/src/agent-marketplace'
import { verdictLine } from '@/hooks/useAgentAcceptance'
import { checkedTools, failReasons } from '@/components/Agents/checkWords'
import { AppRoutes } from '../App'
import { byName, EVENTS } from './welcomeEvents'

const html = readFileSync(
  join(__dirname, '../../public/generated/welcome-givel.html'),
  'utf8'
)
const live = MARKETPLACE_AGENTS.filter(agent => agent.status === 'live')
const [first] = live

interface Answers {
  verdicts?: unknown
  avatars?: unknown
}

/** The window the page runs in: all the test stands in, all the page calls. */
type RunWin = {
  eval: (code: string | null) => unknown
  fetch: (url: string, init?: { body?: string }) => Promise<unknown>
  localStorage: Storage
  matchMedia: (query: string) => { matches: boolean }
  navigator: Navigator
  scrollTo: (x: number, y: number) => void
  IntersectionObserver: unknown
  Telegram: unknown
}
async function run({
  answers = {} as Answers | null,
  telegram = false,
  language = 'en-US',
  search = '',
} = {}) {
  const dom = new JSDOM(html, {
    url: `https://app.t27.ai/welcome/givel${search}`,
    runScripts: 'outside-only',
  })
  const win = dom.window as unknown as RunWin
  const posts: Array<{ path: string; body: Record<string, unknown> }> = []
  const asked: string[] = []
  const opened: string[] = []
  const watchers: Array<(there: boolean) => void> = []
  Object.defineProperty(win.navigator, 'language', { value: language })
  win.matchMedia = () => ({ matches: true })
  win.scrollTo = () => {}
  win.IntersectionObserver = class {
    constructor(private seen: (e: unknown[]) => void) {}
    observe(el: unknown) {
      watchers.push(there =>
        this.seen([
          {
            target: el,
            isIntersecting: there,
            boundingClientRect: { top: there ? 0 : 900 },
          },
        ])
      )
    }
    disconnect() {}
  }
  win.fetch = async (url: string, init?: { body?: string }) => {
    const path = new URL(url).pathname
    if (init?.body) posts.push({ path, body: JSON.parse(init.body) })
    else asked.push(path)
    if (!answers) throw new Error('offline')
    return {
      ok: true,
      json: async () =>
        path.endsWith('avatars')
          ? { avatars: answers.avatars ?? {} }
          : { verdicts: answers.verdicts ?? [] },
    }
  }
  if (telegram)
    win.Telegram = {
      WebApp: {
        platform: 'ios',
        openTelegramLink: (u: string) => opened.push(u),
      },
    }
  for (const script of dom.window.document.querySelectorAll('script'))
    if (!script.src) win.eval(script.textContent)
  const doc = dom.window.document
  const all = (q: string) => [...doc.querySelectorAll<HTMLElement>(q)]
  const tick = () => new Promise(done => setTimeout(done, 20))
  const view = async () => {
    watchers.forEach(w => w(true))
    await tick()
  }
  // Nothing may leave the window that the test did not ask for.
  doc.addEventListener('click', (e: Event) => e.preventDefault())
  const events = () =>
    posts.filter(p => p.path === '/api/traffic/welcome').map(p => p.body)
  return { doc, all, posts, asked, opened, view, tick, events, win }
}

describe('the events of the generated page', () => {
  it('are the old ones, with the same fields', async () => {
    const page = await run()
    await page.view()
    for (const el of page.all('[data-step]')) el.click()
    for (const el of page.all('[data-lang]')) el.click()
    expect(byName(page.events())).toEqual(byName(EVENTS))
  })
})

describe('the measured verdicts and the faces', () => {
  const passed = {
    agent: first.id,
    pass: true,
    fresh: true,
    at: '2026-12-20T00:00:00Z',
    tools: ['crm_search', 'crm_search'],
    codes: [],
    streak: 3,
  }
  const failed = {
    agent: first.id,
    pass: false,
    fresh: true,
    at: '2026-12-21T00:00:00Z',
    tools: [],
    codes: ['no_answer'],
  }

  it('are asked for only when the agents come into view', async () => {
    const page = await run()
    expect(page.asked).toEqual([])
    await page.view()
    expect(page.asked.sort()).toEqual([
      '/api/agents/acceptance',
      '/api/agents/avatars',
    ])
  })

  it('say what the check found, a failure included, in both languages', async () => {
    for (const verdict of [passed, failed]) {
      const page = await run({
        answers: {
          verdicts: [verdict],
          avatars:
            verdict === passed
              ? { [first.id]: 'https://app.t27.ai/a.png' }
              : {},
        },
      })
      await page.view()
      const card = () => page.doc.querySelector(`[data-agent="${first.id}"]`)!
      for (const lang of ['en', 'ru'] as const) {
        expect(card().textContent).toContain(
          verdictLine(verdict, lang, true).text
        )
        for (const tool of checkedTools(verdict.tools, lang))
          expect(card().textContent).toContain(tool.label)
        for (const why of failReasons(verdict.codes, lang))
          expect(card().textContent).toContain(why)
        page.doc.querySelector<HTMLElement>('[data-lang]')!.click()
        await page.tick()
      }
      expect(card().querySelector('img')?.getAttribute('src') ?? null).toBe(
        verdict === passed ? 'https://app.t27.ai/a.png' : null
      )
    }
  })

  it('say so when there is no answer, and never a pass', async () => {
    const offline = await run({ answers: null })
    await offline.view()
    expect(offline.doc.body.textContent).toContain(
      'The latest check could not be loaded'
    )
    const empty = await run()
    await empty.view()
    expect(empty.doc.body.textContent).toContain('No check to show yet')
  })
})

describe('Telegram', () => {
  it('opens "Ask the team" itself when the page is inside it', async () => {
    const page = await run({ telegram: true })
    page.doc.querySelector<HTMLElement>('[data-step="package_order"]')!.click()
    expect(page.opened).toEqual([
      agentPackageOrderUrl(agentPackageById('blogger')!),
    ])
  })
})

describe('the address inside the app', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    ['/welcome/givel', '/welcome/givel'],
    ['/welcome', '/welcome'],
    ['/welcome/nobody', '/welcome'],
  ])('%s loads %s, keeping the query and the launch data', async (from, to) => {
    const replace = vi.fn()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({}) }))
    )
    vi.stubGlobal('location', {
      ...window.location,
      search: '?a=1',
      hash: '#tgWebAppData=x',
      replace,
    })
    const host = document.createElement('div')
    const root = createRoot(host)
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={[from]}>
          <Suspense>
            <AppRoutes />
          </Suspense>
        </MemoryRouter>
      )
    })
    expect(replace).toHaveBeenCalledWith(`${to}?a=1#tgWebAppData=x`)
    act(() => root.unmount())
  })
})

describe('the bare address', () => {
  it('gives way to the door kept before, and keeps none itself', async () => {
    const bare = readFileSync(
      join(__dirname, '../../public/generated/welcome.html'),
      'utf8'
    )
    const dom = new JSDOM(bare, {
      url: 'https://app.t27.ai/welcome',
      runScripts: 'outside-only',
    })
    const win = dom.window as unknown as RunWin
    win.matchMedia = () => ({ matches: true })
    win.fetch = async () => ({ ok: true, json: async () => ({}) })
    for (const script of dom.window.document.querySelectorAll('script'))
      if (!script.src) win.eval(script.textContent)
    expect(win.localStorage.getItem('welcome:door')).toBeNull()
    expect(win.localStorage.getItem('vibee-welcome-seen')).toBe('1')
  })
})
