// Generated from specs/app-shell.t27 (GEOMETRY_VECTORS) by scripts/generate-app-shell.mjs.
// Do not edit by hand -- change the spec and regenerate.
//
// Conformance vectors from the spec (the parity cases of the 14 HUD tests):
//   fieldShape(27)      = { rows: 5,  cols: 7,  cellCount: 33 }
//   fieldShape(100)     = { rows: 10, cols: 12, cellCount: 115 }
//   fieldShape(40)      -> rows*cols-floor(rows/2) cells; cellGeometry(40) length == that count
//   hexRing({q:7,r:0})  = 7
//   hexToWorld({q:1,r:0}) -> { x:number, y:number }; hexCorners({q:1,r:0}).length == 6
//   sectorRows(cols,cards).count sum == cards.length
//   territoryOf('done')    == 'held'
//   territoryOf('running') == 'held'
//   territoryOf('backlog') == 'neutral'
//   territoryOf('blocked') == 'fog'
//   ringTone('held')    == '#00FF88'
//   ringTone('fog')     == '#FF6B6B'
//   ringTone('neutral') == '#64DCFF'

export interface FieldShape {
  rows: number
  cols: number
  cellCount: number
}

export function fieldShape(cardCount: number): FieldShape {
  const count = Math.max(27, cardCount)
  const rows = Math.max(3, Math.ceil(Math.sqrt(count / 1.1)))
  const cols = rows + 2
  return { rows, cols, cellCount: rows * cols - Math.floor(rows / 2) }
}

export function cellGeometry(
  cardCount: number
): Array<{ x: number; y: number }> {
  const { rows, cols } = fieldShape(cardCount)
  const S = 150
  const HH = (S * Math.sqrt(3)) / 2
  const out: Array<{ x: number; y: number }> = []
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols * 2 - 1; c += 1) {
      if (((c + r) & 1) === 1) continue
      out.push({
        x: (c - (cols * 2 - 2) / 2) * (S / 2),
        y: (r - rows / 2) * HH + HH / 3,
      })
    }
  }
  return out
}

export type Axial = { q: number; r: number }
const HEX_R = 1
const HEX_DIRS: Array<Axial> = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
]

export function hexRing(a: Axial): number {
  return Math.max(Math.abs(a.q), Math.abs(a.r), Math.abs(a.q + a.r))
}

export function hexCellCount(rings: number): number {
  return 3 * rings * (rings + 1) + 1
}

export function hexRingsFor(count: number): number {
  let n = 3
  while (hexCellCount(n) < count) n += 1
  return n
}

export function hexField(count: number): { rings: number; cellCount: number } {
  const rings = hexRingsFor(Math.max(1, count))
  return { rings, cellCount: hexCellCount(rings) }
}

export function hexRingStart(k: number): number {
  return k <= 0 ? 0 : 3 * k * (k - 1) + 1
}

export function hexRingCells(k: number): number[] {
  if (k <= 0) return [0]
  const start = hexRingStart(k)
  return Array.from({ length: 6 * k }, (_, i) => start + i)
}

export function spiralAxial(i: number): Axial {
  if (i <= 0) return { q: 0, r: 0 }
  const k = Math.floor((3 + Math.sqrt(12 * i - 3)) / 6)
  const p = i - hexRingStart(k)
  const j = Math.floor(p / k)
  const t = p - j * k
  const c = HEX_DIRS[j]
  const d = HEX_DIRS[(j + 2) % 6]
  return { q: c.q * k + d.q * t, r: c.r * k + d.r * t }
}

export function spiralIndex(a: Axial): number {
  const k = hexRing(a)
  if (k === 0) return 0
  for (let j = 0; j < 6; j += 1) {
    const c = { q: HEX_DIRS[j].q * k, r: HEX_DIRS[j].r * k }
    const d = HEX_DIRS[(j + 2) % 6]
    const t = d.q !== 0 ? (a.q - c.q) / d.q : (a.r - c.r) / d.r
    if (
      Number.isInteger(t) &&
      t >= 0 &&
      t < k &&
      c.q + d.q * t === a.q &&
      c.r + d.r * t === a.r
    )
      return hexRingStart(k) + j * k + t
  }
  return -1
}

export function hexToWorld(a: Axial, R = HEX_R): { x: number; y: number } {
  return {
    x: R * (Math.sqrt(3) * a.q + (Math.sqrt(3) / 2) * a.r),
    y: R * 1.5 * a.r,
  }
}

export function worldToHex(x: number, y: number, R = HEX_R): Axial {
  const q = ((Math.sqrt(3) / 3) * x - y / 3) / R
  const r = ((2 / 3) * y) / R
  const sv = -q - r
  let rq = Math.round(q)
  let rr = Math.round(r)
  const rs = Math.round(sv)
  const dq = Math.abs(rq - q)
  const dr = Math.abs(rr - r)
  const ds = Math.abs(rs - sv)
  if (dq > dr && dq > ds) rq = -rr - rs
  else if (dr > ds) rr = -rq - rs
  return { q: rq, r: rr }
}

export function hexCorners(
  a: Axial,
  R = HEX_R,
  inset = 0
): Array<{ x: number; y: number }> {
  const c = hexToWorld(a, R)
  return Array.from({ length: 6 }, (_, k) => {
    const ang = Math.PI / 6 + (Math.PI / 3) * k
    return {
      x: c.x + (R - inset) * Math.cos(ang),
      y: c.y + (R - inset) * Math.sin(ang),
    }
  })
}

export type Territory = 'held' | 'fog' | 'neutral'

export function territoryOf(column: string): Territory {
  if (column === 'done' || column === 'running') return 'held'
  if (column === 'blocked') return 'fog'
  return 'neutral'
}

export function ringTone(territory: Territory): string {
  if (territory === 'held') return '#00FF88'
  if (territory === 'fog') return '#FF6B6B'
  return '#64DCFF'
}

export const GEOMETRY_VECTORS: readonly string[] = [
  'fieldShape(27)      = { rows: 5,  cols: 7,  cellCount: 33 }',
  'fieldShape(100)     = { rows: 10, cols: 12, cellCount: 115 }',
  'fieldShape(40)      -> rows*cols-floor(rows/2) cells; cellGeometry(40) length == that count',
  'hexRing({q:7,r:0})  = 7',
  'hexToWorld({q:1,r:0}) -> { x:number, y:number }; hexCorners({q:1,r:0}).length == 6',
  'sectorRows(cols,cards).count sum == cards.length',
  "territoryOf('done')    == 'held'",
  "territoryOf('running') == 'held'",
  "territoryOf('backlog') == 'neutral'",
  "territoryOf('blocked') == 'fog'",
  "ringTone('held')    == '#00FF88'",
  "ringTone('fog')     == '#FF6B6B'",
  "ringTone('neutral') == '#64DCFF'",
]
