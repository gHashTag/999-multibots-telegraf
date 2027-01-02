import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/*
 * The player is a built page, so its way of flying is lifted out of it and run
 * here. The engine eases by itself between 15% and 85% of the way and stands
 * outside of it (measured, #4224): a second ease made the slides jerk.
 */
const page = readFileSync(
  join(__dirname, '../../public/kit/deck/deck.html'),
  'utf8'
)
const law = /const EASE_FROM = [\s\S]*?\n}\n/.exec(page)?.[0] ?? ''
const way = new Function(`${law}; return way`)() as (
  from: number,
  to: number,
  x: number
) => number
const FRAMES = 90
const walk = (from: number, to: number) =>
  Array.from({ length: FRAMES + 1 }, (_, i) => way(from, to, i / FRAMES))
const moves = (f: number) => f % 1 > 0.15 && f % 1 < 0.85

describe('a slide flies into the next one', () => {
  it('the grains move for nearly the whole flight, there and back', () => {
    for (const [a, b] of [
      [0, 1],
      [3, 2],
    ])
      expect(walk(a, b).filter(moves).length / FRAMES).toBeGreaterThan(0.9)
  })
  it('the steps are even: no dash in the middle', () => {
    const p = walk(1, 2).slice(1, -1)
    const steps = p.slice(1).map((v, i) => v - p[i])
    expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.01)
  })
  it('it comes exactly to the slide and never turns back', () => {
    for (const [a, b] of [
      [0, 1],
      [0, 3],
      [3, 0],
      [1.4, 2],
      [1.4, 1],
    ]) {
      const p = walk(a, b)
      expect(p[FRAMES]).toBe(b)
      const dir = Math.sign(b - a)
      // From the middle of a flight the first step is not a leap.
      if (a % 1) expect(Math.abs(p[0] - a)).toBeLessThan(1e-9)
      expect(p.slice(1).every((v, i) => (v - p[i]) * dir >= -1e-9)).toBe(true)
    }
  })
  it('the chat and the film fly the same way, and a new deck needs no reload', () => {
    expect(page).toContain('path.push(way(i, i + 1, k / (MOVE * FPS)))')
    expect(page).toContain('law.place(way(from, to, x)')
    expect(page).toContain("'t27-deck:deck'")
  })
})

// The same lift for the change that comes by message (a deck translated in the chat).
const take = /async function take_\(\) \{[\s\S]*?\n}\n/.exec(page)?.[0] ?? ''

describe('a deck changed in place', () => {
  it('takes the language of the new deck for its buttons', async () => {
    const run = new Function(
      'next',
      'read_',
      `let up_ = true, taking_ = false, next_ = next, code_ = 'old', deck_, lang = 'ru', flight = false, slide = 0
       const D = { words: { en: {}, ru: {} } }, shelve_ = () => {}, open = async () => {}
       ${take}
       return take_().then(() => lang)`
    ) as (
      next: string,
      read: () => Promise<{ lang: string }>
    ) => Promise<string>
    expect(await run('new', async () => ({ lang: 'en' }))).toBe('en')
  })
})
