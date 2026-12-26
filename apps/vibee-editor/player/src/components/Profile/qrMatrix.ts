import qrcode from 'qrcode-generator'

/**
 * THE QR CODE, AS A GRID AND AS ONE SVG PATH.
 *
 * Drawn by us rather than by the library's own `createSvgTag()`: that returns
 * a string of markup, and the only way to put a string of markup on a React
 * screen is `dangerouslySetInnerHTML`. A grid of booleans becomes one <path>,
 * and nothing on the login screen is ever parsed as HTML.
 *
 * Error correction M: a login link is about seventy characters, the code is
 * shown on a lit screen and scanned from a hand's distance, so the quarter of
 * the modules that level H spends on recovery only makes them smaller.
 */

/** Light border around the code, in modules. Scanners need it to find the */
/** finder patterns; four is what the standard asks for. */
export const QUIET_ZONE = 4

export function qrModules(text: string): boolean[][] {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const n = qr.getModuleCount()
  return Array.from({ length: n }, (_, row) =>
    Array.from({ length: n }, (_, col) => qr.isDark(row, col))
  )
}

/** One sub-path per dark module, offset by the quiet zone. */
export function qrPath(modules: boolean[][]): string {
  let d = ''
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) d += `M${x + QUIET_ZONE} ${y + QUIET_ZONE}h1v1h-1z`
    })
  )
  return d
}

export interface QrDrawing {
  /** Modules on a side, without a quiet zone. */
  size: number
  /** Round dots, all but the three corners. */
  dots: string
  /** The three corner marks: a rounded ring and its core. Fill rule: evenodd. */
  eyes: string
}

const rounded = (x: number, y: number, side: number, r: number) =>
  `M${x + r} ${y}h${side - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${side - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - side}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - side}a${r} ${r} 0 0 1 ${r} ${-r}z`

/**
 * The passport's code: light on the card's own black, without a white plate.
 * The caller keeps QUIET_ZONE modules of empty card around it. A module is
 * drawn whole and loses a corner only where nothing touches it: shapes flow
 * into each other, and a camera still finds every module full. The corner
 * marks keep the centre of each of their modules for the same reason.
 */
export function qrDrawing(modules: boolean[][]): QrDrawing {
  const n = modules.length
  const eye = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)
  const dark = (x: number, y: number) => !!modules[y]?.[x] && !eye(x, y)
  let dots = ''
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!dark(x, y)) continue
      const up = dark(x, y - 1)
      const right = dark(x + 1, y)
      const down = dark(x, y + 1)
      const left = dark(x - 1, y)
      const r = (touched: boolean) => (touched ? 0 : 0.5)
      const [a, b, c, d] = [
        r(up || left),
        r(up || right),
        r(down || right),
        r(down || left),
      ]
      dots +=
        `M${x + a} ${y}H${x + 1 - b}` +
        (b ? `a${b} ${b} 0 0 1 ${b} ${b}` : '') +
        `V${y + 1 - c}` +
        (c ? `a${c} ${c} 0 0 1 ${-c} ${c}` : '') +
        `H${x + d}` +
        (d ? `a${d} ${d} 0 0 1 ${-d} ${-d}` : '') +
        `V${y + a}` +
        (a ? `a${a} ${a} 0 0 1 ${a} ${-a}` : '') +
        'z'
    }
  const eyes = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ]
    .map(
      ([x, y]) =>
        rounded(x, y, 7, 1.5) +
        rounded(x + 1, y + 1, 5, 0.8) +
        rounded(x + 2, y + 2, 3, 0.7)
    )
    .join('')
  return { size: n, dots, eyes }
}
