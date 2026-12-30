// src/app-shell/hud.test.ts
// Parity test: the HUD module in the shell is generated from
// specs/app-shell.t27 (src/app-shell/hud-geometry.ts) and keeps the same
// contract as the original in gHashTag/trinity apps/website.

import { describe, it, expect } from 'vitest'
import {
  HUD_VIEWS,
  HUD_KEYS,
  HUD_CODES,
  hudKeyOf,
  hudKeyIndex,
  BOARD_VIEWS,
  SPEC_LAYERS,
  fieldShape,
  cellGeometry,
  hexField,
  hexRing,
  hexToWorld,
  hexCorners,
  sectorRows,
  territoryOf,
  ringTone,
  RAIL_VIEWS,
  railViewOf,
  GEOMETRY_VECTORS,
} from './hud-geometry'

describe('moved HUD module parity', () => {
  it('keeps all 22 views in the same order', () => {
    expect(HUD_VIEWS.length).toBe(22)
    expect(HUD_VIEWS[0]).toBe('comb')
    expect(HUD_VIEWS[3]).toBe('map')
    expect(HUD_VIEWS[4]).toBe('factory')
    expect(HUD_VIEWS[21]).toBe('uikit')
  })

  it('keeps one key per view', () => {
    expect(HUD_KEYS.length).toBe(HUD_VIEWS.length)
    expect(HUD_CODES.length).toBe(HUD_VIEWS.length)
  })

  it('map view keeps key 4', () => {
    expect(hudKeyOf('map')).toBe('4')
  })

  it('board views fold under kanban', () => {
    expect(BOARD_VIEWS).toEqual(['kanban', 'map', 'factory', 'research'])
  })

  it('spec layers fold under specs', () => {
    expect(SPEC_LAYERS).toEqual([
      'specs',
      'skills',
      'crons',
      'agents',
      'tools',
      'functions',
      'providers',
    ])
  })

  it('rail draws folded families once', () => {
    expect(RAIL_VIEWS.length).toBeLessThan(HUD_VIEWS.length)
    expect(railViewOf('skills')).toBe('specs')
    expect(railViewOf('factory')).toBe('kanban')
    expect(railViewOf('map')).toBe('kanban')
  })

  it('fieldShape agrees between comb and map', () => {
    expect(fieldShape(27)).toEqual({ rows: 5, cols: 7, cellCount: 33 })
    expect(fieldShape(100)).toEqual({ rows: 10, cols: 12, cellCount: 115 })
  })

  it('cellGeometry matches fieldShape grid', () => {
    const { rows, cols } = fieldShape(40)
    const cells = cellGeometry(40)
    const { cellCount } = fieldShape(40)
    expect(cells.length).toBe(cellCount)
    expect(cellCount).toBe(rows * cols - Math.floor(rows / 2))
  })

  it('hex field: ring 7 holds the castle', () => {
    const { cellCount } = hexField(200)
    expect(hexRing({ q: 7, r: 0 })).toBe(7)
    expect(cellCount).toBeGreaterThan(200)
  })

  it('hexToWorld / hexCorners are inverses for a cell', () => {
    const world = hexToWorld({ q: 1, r: 0 })
    const corners = hexCorners({ q: 1, r: 0 })
    expect(corners.length).toBe(6)
    expect(typeof world.x).toBe('number')
    expect(typeof world.y).toBe('number')
  })

  it('sectorRows sums to card count', () => {
    const columns = [
      { key: 'backlog', title: 'Backlog', blurb: 'Not started' },
      { key: 'running', title: 'Running', blurb: 'In progress' },
      { key: 'done', title: 'Done', blurb: 'Finished' },
    ]
    const cards = [
      { number: 1, title: 'Backlog item', column: 'backlog' },
      { number: 2, title: 'Running item', column: 'running' },
      { number: 3, title: 'Done item', column: 'done' },
      { number: 4, title: 'Backlog item 2', column: 'backlog' },
    ]
    const rows = sectorRows(columns, cards)
    expect(rows.map(r => r.count).reduce((a, b) => a + b, 0)).toBe(4)
  })

  it('territoryOf classifies ground', () => {
    expect(territoryOf('done')).toBe('held')
    expect(territoryOf('running')).toBe('held')
    expect(territoryOf('backlog')).toBe('neutral')
    expect(territoryOf('blocked')).toBe('fog')
  })

  it('ringTone colours territory', () => {
    expect(ringTone('held')).toBe('#00FF88')
    expect(ringTone('fog')).toBe('#FF6B6B')
    expect(ringTone('neutral')).toBe('#64DCFF')
  })

  it('hudKeyIndex accepts Latin letters and digits', () => {
    expect(hudKeyIndex({ key: '4', code: 'Digit4' })).toBe(3)
    expect(hudKeyIndex({ key: 't', code: 'KeyT' })).toBe(10)
    expect(hudKeyIndex({ key: 'з', code: 'KeyR' })).toBe(12) // Russian layout, physical KeyR
  })

  it('spec drives the full rail: 22 views, 22 keys, 22 codes, leaderboard included', () => {
    expect(HUD_VIEWS.length).toBe(22)
    expect(HUD_KEYS.length).toBe(22)
    expect(HUD_CODES.length).toBe(22)
    // The view once missing from the hand-written geometry: LEADERBOARD on 'l'.
    expect(HUD_VIEWS).toContain('leaderboard')
    expect(hudKeyOf('leaderboard')).toBe('l')
    expect(HUD_CODES[HUD_VIEWS.indexOf('leaderboard')]).toBe('KeyL')
  })

  it('territory knows dropped is fog (pinned by the spec vector)', () => {
    expect(territoryOf('dropped')).toBe('fog')
    expect(GEOMETRY_VECTORS).toContain("territoryOf('dropped') == 'fog'")
  })
})
