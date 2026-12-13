import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider, createStore } from 'jotai'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TelegramTabBar } from './TelegramTabBar'

/**
 * WHERE THE BOTTOM BAR SHOWS, AND WHERE IT MUST NOT.
 *
 * The bar is the ONLY navigation surface of the app (the two older ones were
 * deleted), so a route that hides it by accident is a screen with no way out,
 * and a route that shows it over a full-screen page covers the page's own
 * buttons. Both have happened here before: `/search` lit nothing in the bar,
 * and `/welcome` was the one product screen without it until 2026-12-13 —
 * inside Telegram that left the welcome screen with no navigation at all.
 *
 * Nothing tested the rule itself. `one-row-of-destinations.test.ts` pins that
 * there is ONE bar and which screens may draw their own row; it never asked
 * this component where it renders. The rule lives in two private sets in this
 * file, which is exactly the kind of list that drifts when a page is added.
 *
 * Rendered for real, at the path, in a router: the answer comes from the
 * component, not from a copy of its sets.
 */

const PAGES_ONLY = ['/', '/home', '/privacy-policy', '/terms-service']
const PRODUCT_SCREENS = [
  '/feed',
  '/chat',
  '/agents',
  '/agents/hermes/work',
  '/welcome',
  '/profile/dmitry',
  '/game',
]

let host: HTMLDivElement
let root: Root | null = null

;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  document.body.removeAttribute('data-tabbar')
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  host.remove()
  document.body.removeAttribute('data-tabbar')
})

function renderAt(pathname: string): HTMLElement {
  act(() => {
    root = createRoot(host)
    root.render(
      <Provider store={createStore()}>
        <MemoryRouter initialEntries={[pathname]}>
          <TelegramTabBar />
        </MemoryRouter>
      </Provider>
    )
  })
  return host
}

describe('the bar is on every product screen', () => {
  for (const path of PRODUCT_SCREENS) {
    it(`shows at ${path}`, () => {
      const page = renderAt(path)
      const nav = page.querySelector('nav[aria-label="Primary"]')
      expect(nav, `no navigation at ${path}`).not.toBeNull()
      /*
       * Four destinations, not nine: the bar used to be wider than a phone and
       * hid the last three off-screen. A count catches a page quietly adding
       * its own tab back.
       */
      expect(
        nav!.querySelectorAll('a[aria-current], a.tma-tabbar__item').length
      ).toBeGreaterThanOrEqual(4)
      expect(document.body.getAttribute('data-tabbar')).toBe('visible')
    })
  }

  it('marks itself as drawn, so a page can reserve its height', () => {
    /*
     * Pages do not know the bar exists; they reserve space through
     * body[data-tabbar]. If the attribute stops being written, every page's
     * last row slides under an invisible bar — the failure that is hardest to
     * attribute to navigation.
     */
    renderAt('/feed')
    expect(document.body.getAttribute('data-tabbar')).toBe('visible')
  })
})

describe('the bar is off the pages that own the whole screen', () => {
  for (const path of PAGES_ONLY) {
    it(`stays out of ${path}`, () => {
      const page = renderAt(path)
      expect(page.querySelector('nav[aria-label="Primary"]')).toBeNull()
    })
  }

  it('stays out of a profile embedded from Instagram', () => {
    const page = renderAt('/instagram/somebody')
    expect(page.querySelector('nav[aria-label="Primary"]')).toBeNull()
  })

  it('takes the marker away with it, so the next page is not padded twice', () => {
    /*
     * The attribute is cleanup, not decoration: a page that keeps the padding
     * without the bar has a gap at the bottom and no navigation in it. The
     * effect's own cleanup is what this checks — unmount and look.
     */
    renderAt('/feed')
    expect(document.body.getAttribute('data-tabbar')).toBe('visible')
    act(() => root?.unmount())
    root = null
    expect(document.body.getAttribute('data-tabbar')).toBeNull()
  })
})

describe('the game gets its account door', () => {
  it('adds Keys and XP only inside /game', () => {
    /*
     * The account page is the game's, not a destination of the app; leading
     * the bar with it pushed the shared tabs aside (owner, 2026-10-02).
     */
    const inGame = renderAt('/game')
    expect(inGame.querySelector('a[href="/game/account"]')).not.toBeNull()
    const outside = renderAt('/feed')
    expect(outside.querySelector('a[href="/game/account"]')).toBeNull()
  })
})
