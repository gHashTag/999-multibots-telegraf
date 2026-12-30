// Generated from specs/app-shell.t27 by scripts/generate-app-shell.mjs.
// Do not edit by hand -- change the spec and regenerate.
//
// Data tables (views/keys/codes, ladder/board/project groups, territory incl.
// dropped, colour law, conformance vectors) are read from the spec blocks.
// The algorithms below implement the spec's stated geometry rules:
//   rows = max(3, ceil(sqrt(count/1.1))), cols = rows + 2,
//   cellCount = rows*cols - floor(rows/2), spacing S = 150, HEX_R = 1.

export type HudView = "comb" | "specs" | "kanban" | "map" | "factory" | "research" | "skills" | "crons" | "agents" | "functions" | "tools" | "project" | "tri" | "passport" | "browser" | "roadmap" | "leaderboard" | "wars" | "token" | "providers" | "widgets" | "uikit";

export const HUD_VIEWS: readonly HudView[] = [
  "comb",
  "specs",
  "kanban",
  "map",
  "factory",
  "research",
  "skills",
  "crons",
  "agents",
  "functions",
  "tools",
  "project",
  "tri",
  "passport",
  "browser",
  "roadmap",
  "leaderboard",
  "wars",
  "token",
  "providers",
  "widgets",
  "uikit",
] as const;

export const HUD_KEYS: readonly string[] = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "0",
  "t",
  "p",
  "r",
  "b",
  "w",
  "m",
  "l",
  "x",
  "k",
  "g",
  "v",
  "u",
] as const;

export const HUD_CODES: readonly string[] = [
  "Digit1",
  "Digit2",
  "Digit3",
  "Digit4",
  "Digit5",
  "Digit6",
  "Digit7",
  "Digit8",
  "Digit9",
  "Digit0",
  "KeyT",
  "KeyP",
  "KeyR",
  "KeyB",
  "KeyW",
  "KeyM",
  "KeyL",
  "KeyX",
  "KeyK",
  "KeyG",
  "KeyV",
  "KeyU",
] as const;

export const hudKeyOf = (view: HudView): string =>
  HUD_KEYS[HUD_VIEWS.indexOf(view)] ?? '';

/** The HUD_KEYS index a key event means, or -1. A typed Latin letter or digit
 *  decides (the rail's badge); anything else falls back to the physical key:
 *  on a Russian layout key 'з' reports code KeyR. */
export function hudKeyIndex(event: { code?: string; key?: string }): number {
  const key = (event.key ?? '').toLowerCase();
  if (/^[a-z0-9]$/.test(key)) return HUD_KEYS.indexOf(key);
  const code = event.code ?? '';
  const pad = /^Numpad([0-9])$/.exec(code);
  return pad ? HUD_KEYS.indexOf(pad[1]) : HUD_CODES.indexOf(code);
}

export const SPEC_LAYERS = [
  "specs",
  "skills",
  "crons",
  "agents",
  "tools",
  "functions",
  "providers",
] as const;
export type SpecLayer = (typeof SPEC_LAYERS)[number];
export const isSpecLayer = (value: string): value is SpecLayer =>
  (SPEC_LAYERS as readonly string[]).includes(value);

export const BOARD_VIEWS = [
  "kanban",
  "map",
  "factory",
  "research",
] as const;
export type BoardView = (typeof BOARD_VIEWS)[number];
export const isBoardView = (value: string): value is BoardView =>
  (BOARD_VIEWS as readonly string[]).includes(value);

export const PROJECT_VIEWS = [
  "project",
  "passport",
] as const;
export type ProjectView = (typeof PROJECT_VIEWS)[number];
export const isProjectView = (value: string): value is ProjectView =>
  (PROJECT_VIEWS as readonly string[]).includes(value);

const isFolded = (view: HudView): boolean =>
  (isSpecLayer(view) && view !== SPEC_LAYERS[0]) ||
  (isBoardView(view) && view !== BOARD_VIEWS[0]) ||
  (isProjectView(view) && view !== PROJECT_VIEWS[0]);

/** The rail: views that hold no other, plus the doors SPECS/KANBAN/PROJECT. */
export const RAIL_VIEWS: readonly HudView[] = HUD_VIEWS.filter(
  view => !isFolded(view)
);

/** The rail button a view lights: a ladder layer lights SPECS, a board view KANBAN. */
export const railViewOf = (view: HudView): HudView =>
  isSpecLayer(view)
    ? SPEC_LAYERS[0]
    : isBoardView(view)
      ? BOARD_VIEWS[0]
      : isProjectView(view)
        ? PROJECT_VIEWS[0]
        : view;

export type Territory = 'held' | 'fog' | 'neutral';

const TERRITORY_BY_COLUMN: Record<string, Territory> = {
  "done": "held",
  "running": "held",
  "blocked": "fog",
  "dropped": "fog",
  "review": "neutral",
};
export const TERRITORY_DEFAULT: Territory = "neutral";

/** Which column means which ground: done/running held, blocked/dropped fog. */
export function territoryOf(column: string): Territory {
  return TERRITORY_BY_COLUMN[column] ?? TERRITORY_DEFAULT;
}

const RING_TONE: Record<Territory, string> = {
  "held": "#00FF88",
  "fog": "#FF6B6B",
  "neutral": "#64DCFF",
};

/** Colour role of a territory ring. */
export function ringTone(territory: Territory): string {
  return RING_TONE[territory];
}

/** The hive colour law (2026-09-06): yellow covered, cyan awaiting, red manual. */
export const HIVE_TONES = {
  "t27": "#FFD45A",
  "awaiting": "#64DCFF",
  "unknown": "#64DCFF",
  "manual": "#FF4D5E",
  "hover": "#FFC24D",
} as const;
export type HiveCover = keyof typeof HIVE_TONES;

export interface HudColumn {
  key: string;
  title: string;
  blurb: string;
}

export interface HudCard {
  number: number;
  title: string;
  column: string;
  criteria?: number;
  needs?: string[];
}

/** One row of the sectors panel: a board column as a territory with its share. */
export interface SectorRow {
  key: string;
  title: string;
  count: number;
  territory: Territory;
  /** count / total cards, 0..1; 0 when the board is empty. */
  share: number;
}

export function sectorRows(columns: HudColumn[], cards: HudCard[]): SectorRow[] {
  const total = cards.length;
  return columns.map(column => {
    const count = cards.filter(card => card.column === column.key).length;
    return {
      key: column.key,
      title: column.title,
      count,
      territory: territoryOf(column.key),
      share: total > 0 ? count / total : 0,
    };
  });
}

// ---- field and hex geometry: the spec's formulas ----------------------------

export interface FieldShape {
  rows: number;
  cols: number;
  cellCount: number;
}

/** rows = max(3, ceil(sqrt(count/1.1))), cols = rows + 2,
 *  cellCount = rows*cols - floor(rows/2). */
export function fieldShape(cardCount: number): FieldShape {
  const count = Math.max(27, cardCount);
  const rows = Math.max(3, Math.ceil(Math.sqrt(count / 1.1)));
  const cols = rows + 2;
  return { rows, cols, cellCount: rows * cols - Math.floor(rows / 2) };
}

const S = 150;
const HH = (S * Math.sqrt(3)) / 2;

/** One point per hex cell of the field, in the comb's screen space. */
export function cellGeometry(cardCount: number): Array<{ x: number; y: number }> {
  const { rows, cols } = fieldShape(cardCount);
  const out: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols * 2 - 1; c += 1) {
      if (((c + r) & 1) === 1) continue;
      out.push({
        x: (c - (cols * 2 - 2) / 2) * (S / 2),
        y: (r - rows / 2) * HH + HH / 3,
      });
    }
  }
  return out;
}

export type Axial = { q: number; r: number };

const HEX_R = 1;

/** Ring distance of an axial hex (hexRing({q:7,r:0}) == 7). */
export function hexRing(a: Axial): number {
  return (Math.abs(a.q) + Math.abs(a.q + a.r) + Math.abs(a.r)) / 2;
}

/** Cells inside n rings (center included): 1, 7, 19, 37, ... */
export function hexCellCount(rings: number): number {
  return 1 + 3 * rings * (rings + 1);
}

/** Rings needed to hold n cells. */
export function hexRingsFor(count: number): number {
  let rings = 0;
  while (hexCellCount(rings) < count) rings += 1;
  return rings;
}

/** The map field sized to a card count. */
export function hexField(count: number): { rings: number; cellCount: number } {
  const rings = hexRingsFor(count);
  return { rings, cellCount: hexCellCount(rings) };
}

/** Index where ring k starts in spiral order (ring 0 is the center). */
export function hexRingStart(k: number): number {
  return k === 0 ? 0 : 1 + 3 * (k - 1) * k;
}

/** Axial coordinates of ring k, clockwise from {q:k, r:0}. */
export function hexRingCells(k: number): Axial[] {
  if (k === 0) return [{ q: 0, r: 0 }];
  const dirs = [
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
    [1, 0],
  ];
  const out: Axial[] = [];
  let q = k;
  let r = 0;
  for (const [dq, dr] of dirs) {
    for (let i = 0; i < k; i += 1) {
      out.push({ q, r });
      q += dq;
      r += dr;
    }
  }
  return out;
}

/** Spiral order index -> axial coordinates: 0 is the center, 1-6 ring 1, ... */
export function spiralAxial(i: number): Axial {
  if (i === 0) return { q: 0, r: 0 };
  let k = 1;
  while (hexRingStart(k + 1) <= i) k += 1;
  const cells = hexRingCells(k);
  return cells[i - hexRingStart(k)];
}

/** Axial coordinates -> spiral order index. */
export function spiralIndex(a: Axial): number {
  if (a.q === 0 && a.r === 0) return 0;
  const k = hexRing(a);
  const cells = hexRingCells(k);
  const at = cells.findIndex(c => c.q === a.q && c.r === a.r);
  return at < 0 ? -1 : hexRingStart(k) + at;
}

export function hexToWorld(a: Axial, R = HEX_R): { x: number; y: number } {
  return { x: R * Math.sqrt(3) * (a.q + a.r / 2), y: R * 1.5 * a.r };
}

export function worldToHex(x: number, y: number, R = HEX_R): Axial {
  const q = (Math.sqrt(3) / 3 * x - 1 / 3 * y) / R;
  const r = (2 / 3 * y) / R;
  let rx = Math.round(q);
  let ry = Math.round(r);
  const rz = Math.round(-q - r);
  const dq = Math.abs(rx - q);
  const dr = Math.abs(ry - r);
  const dz = Math.abs(rz + q + r);
  if (dq > dr && dq > dz) rx = -ry - rz;
  else if (dr > dz) ry = -rx - rz;
  return { q: rx, r: ry };
}

/** Six corners of a hex cell (inset shrinks the ring). */
export function hexCorners(
  a: Axial,
  R = HEX_R,
  inset = 0
): Array<{ x: number; y: number }> {
  const c = hexToWorld(a, R);
  return Array.from({ length: 6 }, (_, k) => {
    const ang = Math.PI / 6 + (Math.PI / 3) * k;
    return {
      x: c.x + (R - inset) * Math.cos(ang),
      y: c.y + (R - inset) * Math.sin(ang),
    };
  });
}

/** Conformance vectors pinned by the spec (mirrored by the HUD tests). */
export const GEOMETRY_VECTORS: readonly string[] = [
  "fieldShape(27)      = { rows: 5,  cols: 7,  cellCount: 33 }",
  "fieldShape(100)     = { rows: 10, cols: 12, cellCount: 115 }",
  "fieldShape(40)      -> cellGeometry(40).length == fieldShape(40).cellCount == rows*cols-floor(rows/2)",
  "hexRing({q:7,r:0})  = 7",
  "hexField(200).cellCount > 200",
  "hexToWorld({q:1,r:0}) -> { x:number, y:number }; hexCorners({q:1,r:0}).length == 6",
  "sectorRows(cols,cards).count sum == cards.length",
  "territoryOf('done')    == 'held'",
  "territoryOf('running') == 'held'",
  "territoryOf('backlog') == 'neutral'",
  "territoryOf('blocked') == 'fog'",
  "territoryOf('dropped') == 'fog'",
  "ringTone('held')    == '#00FF88'",
  "ringTone('fog')     == '#FF6B6B'",
  "ringTone('neutral') == '#64DCFF'",
  "hudKeyIndex({key:'t',code:'KeyT'}) == 10; hudKeyIndex({key:'4'}) == 3; hudKeyIndex({key:'з',code:'KeyR'}) == 12",
] as const;
