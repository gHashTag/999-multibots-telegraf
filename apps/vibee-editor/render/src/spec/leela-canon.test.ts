/**
 * leela-canon.t27, run against the host: the canon reader, the composition
 * that draws the board, and the graph that registers it.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as SPEC from './leela-canon.gen'
import {
  ARROWS,
  LEELA_BOT,
  LEELA_PLAY_EN,
  LEELA_TAGLINE_EN,
  LEELA_URL,
  ROWS,
  SNAKES,
  boardCell,
  planInfo,
} from '../agent/leela-canon'

const COMPOSITION = readFileSync(
  join(__dirname, '../compositions/LeelaPlanReel.tsx'),
  'utf8'
)
const ROOT = readFileSync(join(__dirname, '../Root.tsx'), 'utf8')

describe('leela-canon.t27, against the host', () => {
  it('the board is nine by eight, and sixty eight is its flower of life', () => {
    expect(SPEC.BOARD_COLUMNS).toBe(9)
    expect(SPEC.BOARD_ROWS).toBe(8)
    expect(SPEC.PLAN_COUNT).toBe(72)
    expect(SPEC.START_LOKA).toBe(6)
    expect(SPEC.WIN_LOKA).toBe(68)
    // 72 is top-left; 68 is the centre of the top row, four columns in.
    expect(boardCell(72)).toEqual({ col: 0, row: 7 })
    expect(boardCell(68)).toEqual({ col: 4, row: 7 })
  })

  it('the rows tile every plan, bottom to top', () => {
    expect(SPEC.ROW_COUNT).toBe(8)
    expect(ROWS.map(r => r.index)).toEqual(SPEC.ROW_INDEX)
    expect(ROWS.map(r => r.plans[0])).toEqual(SPEC.ROW_FROM)
    expect(ROWS.map(r => r.plans[1])).toEqual(SPEC.ROW_TO)
    expect(ROWS[0].plans).toEqual([SPEC.ROW_FROM[0], SPEC.ROW_TO[0]])
    expect(ROWS[7].plans).toEqual([SPEC.ROW_FROM[7], SPEC.ROW_TO[7]])
    expect(ROWS[1].plans[0]).toBe(ROWS[0].plans[1] + 1)
    expect(ROWS[7].plans[1] - ROWS[7].plans[0] + 1).toBe(SPEC.BOARD_COLUMNS)
  })

  it('a snake and an arrow are pairs of plans, and never the same cell', () => {
    expect(SNAKES[SPEC.SNAKE_FROM[1]]).toBe(SPEC.SNAKE_TO[1])
    expect(ARROWS[SPEC.ARROW_FROM[0]]).toBe(SPEC.ARROW_TO[0])
    expect(ARROWS[SPEC.ARROW_FROM[9]]).toBe(SPEC.WIN_LOKA)
    expect(SNAKES[SPEC.SNAKE_FROM[0]]).not.toBe(SPEC.SNAKE_FROM[0])
    expect(ARROWS[SPEC.ARROW_FROM[3]]).not.toBe(SPEC.ARROW_FROM[3])
    // The event the canon reads for the arrow that lands on 68.
    expect(planInfo(SPEC.ARROW_FROM[9]).event).toBe('arrow')
    expect(planInfo(SPEC.ARROW_FROM[9]).to).toBe(SPEC.WIN_LOKA)
  })

  it('green is the CTA alone, gold is the rule alone, and the board is black', () => {
    expect(SPEC.COLOR_BG).toBe('#000000')
    expect(SPEC.COLOR_ACCENT).toBe('#00ff88')
    expect(SPEC.COLOR_GOLDEN).toBe('#ffd700')
    expect(SPEC.COLOR_WIN).toBe('#e0b544')
    expect(SPEC.COLOR_HINT).toBe('#888888')
    // The composition imports the palette instead of restating it.
    expect(COMPOSITION).toContain(
      "import * as LEELA from '../spec/leela-canon.gen'"
    )
    expect(COMPOSITION).not.toContain('#000000')
    expect(COMPOSITION).not.toContain('#00ff88')
    expect(COMPOSITION).not.toContain('#ffd700')
  })

  it('the reel is a vertical twelve second frame with story safe areas', () => {
    expect(SPEC.FPS).toBe(30)
    expect(SPEC.FRAME_WIDTH).toBe(1080)
    expect(SPEC.FRAME_HEIGHT).toBe(1920)
    expect(SPEC.DURATION_SECONDS).toBe(12)
    expect(SPEC.DURATION_SECONDS * SPEC.FPS).toBe(360)
    expect(SPEC.SAFE_TOP).toBeGreaterThan(0)
    expect(SPEC.SAFE_BOTTOM).toBeGreaterThan(0)
    expect(SPEC.SAFE_RIGHT).toBeGreaterThan(0)
    expect(SPEC.SAFE_TOP + SPEC.SAFE_BOTTOM).toBeLessThan(SPEC.FRAME_HEIGHT)
    expect(SPEC.TITLE_BAND_TOP).toBeGreaterThan(SPEC.SAFE_TOP)
    expect(SPEC.BOARD_CENTER_Y).toBeGreaterThan(SPEC.TITLE_BAND_TOP)
    // The graph registers the frame from the spec, not a hand-written number.
    expect(ROOT).toContain(
      'durationInFrames={LEELA.DURATION_SECONDS * LEELA.FPS}'
    )
    expect(ROOT).toContain('width={LEELA.FRAME_WIDTH}')
    expect(ROOT).not.toMatch(/durationInFrames=\{360\}/)
  })

  it("the type scale rises, and never past the reel's own headline", () => {
    expect(SPEC.TYPE_F0).toBe(40)
    expect(SPEC.TYPE_F1).toBeGreaterThan(SPEC.TYPE_F0)
    expect(SPEC.TYPE_F2).toBeGreaterThan(SPEC.TYPE_F1)
    expect(SPEC.TYPE_F3).toBeGreaterThan(SPEC.TYPE_F2)
    expect(SPEC.TYPE_F4).toBeGreaterThan(SPEC.TYPE_F3)
    expect(SPEC.TYPE_F4).toBe(105)
    expect(COMPOSITION).toContain('const F0 = LEELA.TYPE_F0')
    expect(COMPOSITION).toContain('const F4 = LEELA.TYPE_F4')
    expect(COMPOSITION).not.toMatch(/const F4 = 105/)
  })

  it('the English labels name Leela, never a price', () => {
    expect(SPEC.URL).toBe('t27.ai/leela')
    expect(SPEC.BOT).toBe('@leela_chakra_ai_bot')
    expect(SPEC.PLAY_EN).toBe('Play Leela')
    expect(SPEC.TAGLINE_EN).toBe('The game of self-knowledge -- 72 plans')
    expect(SPEC.CTA_EN).toBe(
      'There is no right answer. Bring your own question to the board.'
    )
    expect(LEELA_URL).toBe(SPEC.URL)
    expect(LEELA_BOT).toBe(SPEC.BOT)
    expect(LEELA_PLAY_EN).toBe(SPEC.PLAY_EN)
    expect(LEELA_TAGLINE_EN).toBe(SPEC.TAGLINE_EN)
  })
})
