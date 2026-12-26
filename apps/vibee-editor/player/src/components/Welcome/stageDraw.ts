/**
 * WHAT A FIRST SCREEN SAYS AND HOW THE FACTORY IS ASKED TO DRAW IT. No React
 * here: the app's CosmicStage and the one-file door for the apps of clients
 * (src/embed/door.ts) both stand on this, so they cannot drift apart.
 */
import {
  STAGE_HOLD_PCT,
  STAGE_LETTER_MAX,
  STAGE_LETTER_MIN,
} from '../../../../packages/vibee-atoms/src/spec/welcome-doors.gen'
import type { Door } from '../../../../packages/vibee-atoms/src/welcome-doors'
import letterPaths from '@/components/Kit/letterPaths.json'
import type { DustSlide } from '@/components/Kit/dustDeck'

/**
 * The Kit's letters as outlines, 1000 units to the em: Outfit 700 for Latin and
 * figures, JetBrains Mono 700 for Cyrillic, which Outfit does not have. Drawn
 * from outlines because a font inside an SVG image may not be ready when the
 * factory bakes it, and the word then comes out blank.
 */
const LETTERS = letterPaths as unknown as Record<string, [number, string]>
const SPACE = 300
const wideOf = (row: string): number =>
  [...row].reduce((sum, ch) => sum + (LETTERS[ch]?.[0] ?? SPACE), 0)

/** One row of letters, centred on x, standing on y. */
function rowOf(row: string, x: number, y: number, size: number): string {
  const k = size / 1000
  let pen = -wideOf(row) / 2
  const marks = [...row].map(ch => {
    const glyph = LETTERS[ch]
    const mark = glyph
      ? `<path transform="translate(${pen} 0)" d="${glyph[1]}"/>`
      : ''
    pen += glyph?.[0] ?? SPACE
    return mark
  })
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="#f8f8f8">${marks.join('')}</g>`
}

export interface Slide {
  /** Written in particles. */
  word: string
  /** Read under it. */
  text: string
  icon: string
  /** The drawing of the icon, 24 units square, read from the page. */
  mark?: string
  /** The first slide carries the engraving of the door around its icon. */
  rings?: string[]
}

/** Cover, the four beats of the door, the price. */
export function slidesOf(
  door: Door,
  l: 'en' | 'ru',
  price: string,
  priceNote: string
): Slide[] {
  return [
    { word: door.cover[l], text: door.lead[l], icon: door.icon, rings: [] },
    ...door.beats.map((b, i) => ({
      word: b.text[l],
      text: door.lines[i][l],
      icon: b.icon,
    })),
    { word: price, text: priceNote, icon: 'star' },
  ]
}

/** Breaks a word into lines and finds the largest letters that fit the box. */
function setWord(
  word: string,
  wide: number,
  high: number
): { rows: string[]; size: number } {
  const parts = word.split(' ')
  let best = { rows: [word], size: STAGE_LETTER_MIN as number }
  const splits: string[][] = [[word]]
  for (let i = 1; i < parts.length; i++) {
    splits.push([parts.slice(0, i).join(' '), parts.slice(i).join(' ')])
    for (let k = i + 1; k < parts.length; k++)
      splits.push([
        parts.slice(0, i).join(' '),
        parts.slice(i, k).join(' '),
        parts.slice(k).join(' '),
      ])
  }
  let top = 0
  for (const rows of splits) {
    const widest = Math.max(...rows.map(r => wideOf(r)))
    const size = Math.min(
      STAGE_LETTER_MAX,
      (wide / widest) * 1000,
      high / (rows.length * 1.12)
    )
    if (size > top + 0.5) {
      top = size
      best = { rows, size: Math.max(size, STAGE_LETTER_MIN) }
    }
  }
  return best
}

/** The slides as drawings for the factory, in the pixels of this screen. */
export function draw(
  slides: Slide[],
  W: number,
  H: number,
  /** Where the readable words begin. */
  floor: number
): DustSlide[] {
  const ceiling = 84
  const room = floor - ceiling
  const art = Math.min(room * 0.56, W * 0.62, 420)
  const viewBox = `0 0 ${W} ${H}`
  return slides.map(slide => {
    const { rows, size } = setWord(slide.word, W * 0.82, room - art - 24)
    const block = rows.length * size * 1.12
    const top = ceiling + (room - art - 24 - block) / 2
    const cx = W / 2
    const cy = top + art / 2
    const k = art / 2 / 100
    const icon = slide.rings ? art * 0.24 : art * 0.62
    const rings = (slide.rings ?? [])
      .filter((_, i) => i % 2 === 0)
      .map(d => `<path d="${d}"/>`)
      .join('')
    return {
      viewBox,
      figure:
        (rings
          ? `<g transform="translate(${cx} ${cy}) scale(${k})" fill="none" stroke="#b0b0b0" stroke-width="${0.9 / k}">${rings}</g>`
          : '') +
        `<g transform="translate(${cx - icon / 2} ${cy - icon / 2}) scale(${icon / 24})" fill="none" stroke="#f8f8f8" stroke-width="${slide.rings ? 1.6 : 1.1}" stroke-linecap="round" stroke-linejoin="round">${slide.mark ?? ''}</g>`,
      letters: rows
        .map((row, i) =>
          rowOf(row, cx, top + art + 24 + size * (0.86 + i * 1.12), size)
        )
        .join(''),
    }
  })
}

/** Stands still around every slide, eases between two. */
export function rest(x: number): number {
  const base = Math.floor(x)
  const hold = STAGE_HOLD_PCT / 100
  const t = Math.min(1, Math.max(0, (x - base - hold) / (1 - 2 * hold)))
  return base + t * t * (3 - 2 * t)
}
