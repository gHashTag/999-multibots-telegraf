import * as DUST from '../../spec/kit-dust.gen'
import { MARK_BOX, MARK_PETALS } from './mark'

/** What the particles gather into (kit-dust.t27): the agents, and the things the chat makes. */
export type DustMark = 'tri' | (typeof DUST.MARKS)[number][0]

/** The mark as the inside of an SVG of 24 by 24, in one colour. */
export const markInside = (
  mark: DustMark,
  width = DUST.PEN_E2 / 100
): string => {
  if (mark !== 'tri')
    return `<path d="${DUST.MARKS.find(m => m[0] === mark)![2]}" fill="none" stroke="${DUST.INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
  const [x, y, side] = MARK_BOX.split(' ').map(Number)
  const k = DUST.MARK_SIDE / side
  return `<g transform="scale(${k}) translate(${-x} ${-y})" fill="${DUST.INK}">${MARK_PETALS.map(d => `<path d="${d}"/>`).join('')}</g>`
}

/** The mark as a whole picture for the factory; `share` is its part of the board. */
export const markPicture = (
  mark: DustMark,
  side: number,
  share: number,
  width?: number
): string => {
  const pad = (24 / share - 24) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="${-pad} ${-pad} ${24 / share} ${24 / share}">${markInside(mark, width)}</svg>`
}
