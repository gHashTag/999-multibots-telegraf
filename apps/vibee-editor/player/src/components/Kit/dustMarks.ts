import { MARK_BOX, MARK_PETALS } from './mark'

/** What the particles gather into: the agents, and the things the chat makes. */
export type DustMark =
  | 'tri'
  | 'hermes'
  | 'dsh'
  | 'deck'
  | 'reel'
  | 'face'
  | 'god'
  | 'builder'
  | 'telegram'
  | 'coin'

/** Lines in a box of 24 units, as an icon. */
const LINES: Record<Exclude<DustMark, 'tri'>, string> = {
  // The staff of Hermes: two wings, two snakes.
  hermes:
    'M12 2.6v18.8M12 6.6C9.6 3.4 5.4 3 1.6 4.4c1.7.5 2.6 1.3 3.2 2.5 2.6-.4 5 .4 7.2 2.3M12 6.6c2.4-3.2 6.6-3.6 10.4-2.2-1.7.5-2.6 1.3-3.2 2.5-2.6-.4-5 .4-7.2 2.3M8.4 10.6c0 2.6 7.2 2.2 7.2 4.6s-6 2-6 4.6M15.6 10.6c0 2.6-7.2 2.2-7.2 4.6s6 2 6 4.6',
  dsh: 'M5 3.5h14a2.5 2.5 0 0 1 2.5 2.5v12a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 18V6A2.5 2.5 0 0 1 5 3.5ZM6.8 8.4l3.6 3.6-3.6 3.6M12.8 15.8h4.6',
  deck: 'M2.5 4h19M4 4v11.5h16V4M12 15.5v3M8 21l4-3.5L16 21M8 11.8V9.6M12 11.8V7M16 11.8V8.4',
  reel: 'M8 2.5h8A2.5 2.5 0 0 1 18.5 5v14a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 19V5A2.5 2.5 0 0 1 8 2.5ZM10.2 8.8v6.4l5-3.2Z',
  // GODMODE: the road that does not end by itself.
  god: 'M7 7.8a4.2 4.2 0 1 0 0 8.4c4.2 0 5.8-8.4 10-8.4a4.2 4.2 0 1 1 0 8.4c-4.2 0-5.8-8.4-10-8.4Z',
  // Builder: a block that others are built of.
  telegram: 'M3 11.2L21 4l-3.4 16-5.2-4.1L9.6 19l-.8-5.3L21 4M3 11.2l5.8 2.5',
  coin: 'M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4ZM12 7l4.4 8.2H7.6Z',
  builder: 'M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4ZM4 7.4l8 4.6 8-4.6M12 12v9.2',
  face: 'M12 3.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6ZM3.6 21.2c.6-4.2 4-6 8.4-6s7.8 1.8 8.4 6',
}

/** The mark as the inside of an SVG of 24 by 24, in one colour. */
export const markInside = (mark: DustMark, width = 1.5): string => {
  if (mark !== 'tri')
    return `<path d="${LINES[mark]}" fill="none" stroke="#f8f8f8" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
  const [x, y, side] = MARK_BOX.split(' ').map(Number)
  const k = 24 / side
  return `<g transform="scale(${k}) translate(${-x} ${-y})" fill="#f8f8f8">${MARK_PETALS.map(d => `<path d="${d}"/>`).join('')}</g>`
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
