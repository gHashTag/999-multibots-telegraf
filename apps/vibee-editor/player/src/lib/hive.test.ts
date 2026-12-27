import { describe, expect, it } from 'vitest'
import {
  boardHash,
  frameHashFor,
  gamePathFor,
  queenPage,
  queenPublicPage,
} from './hive'
import { PRIMARY_NAV_ITEMS, TAB_ROUTE_PATTERNS } from './primaryNavigation'

describe('the hive tab is her page, whole', () => {
  it('points at the board built into THIS origin, hash route included', () => {
    // Owner, 2026-09-26: "embed the Queen's board into the app". The board is
    // served at /queen/ by this server; the frame holds that copy.
    expect(queenPage('en')).toBe('/queen/?lang=en#/queen')
    expect(queenPage('ru')).toBe('/queen/?lang=ru#/queen')
    expect(queenPage('fr')).toBe('/queen/?lang=en#/queen')
    // The way out when the frame is blank is the public site.
    expect(queenPublicPage('ru')).toBe('https://t27.ai/?lang=ru#/queen')
  })

  it('opens the view the app address asked for, and only her own views', () => {
    expect(queenPage('ru', '#/queen?tab=tri&screen=chat')).toBe(
      '/queen/?lang=ru#/queen?tab=tri&screen=chat'
    )
    expect(boardHash('#/queen/specs')).toBe('#/queen/specs')
    // Anything that is not her #/queen route opens her front page.
    expect(boardHash('')).toBe('#/queen')
    expect(boardHash('#/profile')).toBe('#/queen')
    expect(boardHash('#/queenx')).toBe('#/queen')
    expect(boardHash('#/queen?x="><script>')).toBe('#/queen')
  })

  /*
   * The bar of the web has five tabs, none of them hers: navigation.json gives
   * `hive` and `tasks` to iOS only. Her addresses still open here, so what a
   * route means is held to TAB_ROUTE_PATTERNS, not to the bar.
   */
  it('any old sub-tab address is still hers', () => {
    const hive = TAB_ROUTE_PATTERNS.hive
    for (const path of ['/game', '/game/specs', '/hive', '/queen'])
      expect(hive.test(path), path).toBe(true)
    // Links to the former sub-tabs (`/hive/comb`) may still be out there in
    // chats; they must land on the hive, not on a blank screen.
    expect(hive.test('/hive/comb')).toBe(true)
    for (const path of ['/game/kanban', '/gamer', '/queenly'])
      expect(hive.test(path), path).toBe(false)
  })

  it('the kanban has an address of its own, and one address means one place', () => {
    // Owner, 2026-10-01: "make a tab with the tasks" -- app.t27.ai/game/kanban.
    // The route is the board's own kanban view, not a second kanban.
    expect(frameHashFor('/game/kanban', '')).toBe('#/queen?tab=kanban')
    expect(TAB_ROUTE_PATTERNS.tasks.test('/game/kanbanx')).toBe(false)
    for (const path of [
      '/game',
      '/game/kanban',
      '/game/specs',
      '/hive',
      '/queen',
    ])
      expect(
        Object.values(TAB_ROUTE_PATTERNS).filter(x => x.test(path)),
        path
      ).toHaveLength(1)
  })

  it('the bar of the web holds the five tabs of the shared list', () => {
    expect(PRIMARY_NAV_ITEMS.map(x => x.id)).toEqual([
      'feed',
      'chat',
      'browser',
      'ai',
      'profile',
    ])
  })
})
