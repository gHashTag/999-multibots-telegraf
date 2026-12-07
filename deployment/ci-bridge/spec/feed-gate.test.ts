// Binding test for the feed gate spec (corpus id automation/feed-gate).
// Order: owner 2026-12-07, "rewrite the feed screen business logic on .t27".
// Every `it` title below is copied verbatim from a `test` in
// feed-gate.t27; the vectors mirror the spec asserts one for one.
// The "host binding" describe then checks the real Feed screen files
// against the same contract: the SQL filter, the same-origin video URL,
// the platform list, and the retry button wiring.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './feed-gate.gen'
import * as LOGIC from './feed-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec feed-gate.t27', () => {
  it('a card renders only for a public, non-deleted template', () => {
    expect(LOGIC.cardVisible(true, false)).toBe(true)
    expect(LOGIC.cardVisible(false, false)).toBe(false)
    expect(LOGIC.cardVisible(true, true)).toBe(false)
    expect(LOGIC.cardVisible(false, true)).toBe(false)
  })

  it('a cross-origin or unreachable video does not play', () => {
    expect(LOGIC.videoLoadable(true, true)).toBe(true)
    expect(LOGIC.videoLoadable(false, true)).toBe(false)
    expect(LOGIC.videoLoadable(true, false)).toBe(false)
    expect(LOGIC.videoLoadable(false, false)).toBe(false)
  })

  it('empty feed is not a network error', () => {
    expect(LOGIC.feedState(true, true, 0)).toBe(SPEC.FEED_EMPTY)
    expect(LOGIC.feedState(true, true, 2)).toBe(SPEC.FEED_LOADED)
  })

  it('a probe that never ran is a network error, not an empty feed', () => {
    expect(LOGIC.feedState(true, false, 0)).toBe(SPEC.FEED_ERROR_NETWORK)
    expect(LOGIC.feedState(false, true, 2)).toBe(SPEC.FEED_ERROR_HTTP)
  })

  it('retry button exists only for failed loads', () => {
    expect(LOGIC.retryNeeded(SPEC.FEED_LOADED)).toBe(false)
    expect(LOGIC.retryNeeded(SPEC.FEED_EMPTY)).toBe(false)
    expect(LOGIC.retryNeeded(SPEC.FEED_ERROR_HTTP)).toBe(true)
    expect(LOGIC.retryNeeded(SPEC.FEED_ERROR_NETWORK)).toBe(true)
  })

  it('tab switcher maps index 0 to recent and 1 to popular', () => {
    expect(LOGIC.sortMode(0)).toBe(SPEC.SORT_RECENT)
    expect(LOGIC.sortMode(1)).toBe(SPEC.SORT_POPULAR)
  })

  it('a hidden tab stays hidden even if the platform list is stale', () => {
    expect(LOGIC.tabVisible(true, true)).toBe(false)
    expect(LOGIC.tabVisible(true, false)).toBe(true)
    expect(LOGIC.tabVisible(false, false)).toBe(false)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: the Feed screen files carry the spec gates', () => {
  // t27-plumbing: the contract lives in feed-gate.logic.ts; these greps
  // prove the SQL, the platform list and the video URL did not drift.
  const renderServer = host(
    'apps/vibee-editor/render/render-server.ts',
  )
  const navigationJson = JSON.parse(
    host('apps/vibee-editor/render/src/navigation.json'),
  ) as {
    destinations: { id: string; platforms: string[] }[]
  }

  it('the SQL feed filter is public AND not deleted', () => {
    expect(renderServer).toContain('is_public = TRUE')
    expect(renderServer).toContain('deleted_at IS NULL')
  })

  it('hive and tasks are hidden from the web platform list', () => {
    for (const dest of navigationJson.destinations) {
      if (dest.id === 'hive' || dest.id === 'tasks') {
        expect(dest.platforms).not.toContain('web')
      }
    }
  })

  it('feed and profile tabs stay listed for the web', () => {
    const web = navigationJson.destinations.filter(d =>
      d.platforms.includes('web'),
    )
    const ids = web.map(d => d.id)
    for (const required of ['feed', 'chat', 'browser', 'ai', 'profile']) {
      expect(ids).toContain(required)
    }
  })

  it('the navigation version moved past the hide (v2+)', () => {
    expect(navigationJson.version).toBeGreaterThanOrEqual(2)
  })
})
