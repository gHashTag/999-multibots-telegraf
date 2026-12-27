import letterPaths from './letterPaths.json'

/**
 * The Kit's letters as outlines, 1000 units to the em: Outfit 700 for Latin and
 * figures, JetBrains Mono 700 for Cyrillic, which Outfit does not have. Drawn
 * from outlines because a font inside an SVG image may not be ready when the
 * factory bakes it, and the word then comes out blank.
 */
const LETTERS = letterPaths as unknown as Record<string, [number, string]>
const SPACE = 300
export const wideOf = (row: string): number =>
  [...row].reduce((sum, ch) => sum + (LETTERS[ch]?.[0] ?? SPACE), 0)

/** One row of letters, centred on x, standing on y. */
export function rowOf(row: string, x: number, y: number, size: number): string {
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

/** A word under a mark, in a box of 100: the picture of a heading for the factory. */
export function wordInside(word: string, mark: string): string {
  const size = Math.min(20, (92 / wideOf(word)) * 1000)
  return `<g transform="translate(27 6) scale(1.9)">${mark}</g>${rowOf(word, 50, 78 + size * 0.36, size)}`
}
