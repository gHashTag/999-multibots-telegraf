#!/usr/bin/env node
// scripts/generate-app-shell.mjs
// Parses specs/app-shell.t27 and emits:
//   src/app-shell/routes.ts   (route table + 301 redirect map)
//   src/app-shell/links.ts    (canonical addresses)
//   reports parity vs the current route table in src/App.tsx

import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const SPEC = join(ROOT, 'specs', 'app-shell.t27')
const OUT_DIR = join(ROOT, 'src', 'app-shell')

const text = readFileSync(SPEC, 'utf8')

/** Extract a `[N]str = [...]` block (multi-line, allows trailing comments). */
function block(name) {
  const re = new RegExp(
    `pub const ${name} : \\[\\d+\\]str = \\[([\\s\\S]*?)\\];`,
    'm'
  )
  const m = re.exec(text)
  if (!m) throw new Error(`spec block ${name} not found`)
  return m[1]
}

/** Parse records: `path | kind | target | chunk | note` per line, strip `;` comments and surrounding quotes. */
function records(blockText) {
  return blockText
    .split('\n')
    .map(line => {
      const c = line.indexOf(';')
      const clean = c >= 0 ? line.slice(0, c) : line
      return clean.trim()
    })
    .filter(line => line.length > 0 && line.includes('|'))
    .map(line => line.split('|').map(s => s.trim().replace(/^["']|["']$/g, '')))
}

const routes = records(block('ROUTES'))
const links = records(block('LINKS'))
const redirects = records(block('REDIRECTS_301'))

function tsSafe(name) {
  return name.replace(/[^a-zA-Z0-9_$]/g, '_').replace(/^[0-9]/, '_$&')
}

// ---- emit routes.ts --------------------------------------------------------
const routeLines = routes.map(r => {
  const [path, kind, target, chunk, note] = r
  const lazy = chunk.length ? `lazyChunk: '${chunk}'` : `lazyChunk: undefined`
  return `  { path: ${JSON.stringify(path)}, kind: '${kind}', target: ${JSON.stringify(target)}, ${lazy}, note: ${JSON.stringify(note)} },`
})

const redirectLines = redirects.map(r => {
  const [from, to, code, note] = r
  return `  { from: ${JSON.stringify(from)}, to: ${JSON.stringify(to)}, code: ${JSON.stringify(code)}, note: ${JSON.stringify(note)} },`
})

const routesTs = `// Generated from specs/app-shell.t27 by scripts/generate-app-shell.mjs.
// Do not edit by hand -- change the spec and regenerate.

export type RouteKind = 'page' | 'redirect';

export interface Route {
  path: string;
  kind: RouteKind;
  target: string;
  lazyChunk: string | undefined;
  note: string;
}

export interface Redirect301 {
  from: string;
  to: string;
  code: string;
  note: string;
}

/** Single source of truth for the app shell routes. */
export const ROUTES: readonly Route[] = [
${routeLines.join('\n')}
] as const;

/** Permanent (301) redirects from old addresses, applied by the server (Caddy / nginx). */
export const REDIRECTS_301: readonly Redirect301[] = [
${redirectLines.join('\n')}
] as const;

/** Canonical addresses the site, bots and docs link to. */
export const LINKS: readonly { section: string; url: string; note: string }[] = [
${links.map(([section, url, note]) => `  { section: ${JSON.stringify(section)}, url: ${JSON.stringify(url)}, note: ${JSON.stringify(note)} },`).join('\n')}
] as const;

/** Origin this shell serves. */
export const ORIGIN = 'https://app.t27.ai';

/** Shell parts shared by every route. */
export const SHELL_PARTS: readonly string[] = ['header', 'nav', 'theme', 'session-state'];

/** Shell theme. */
export const THEME = 'black-metal';
`

writeFileSync(join(OUT_DIR, 'routes.ts'), routesTs)
writeFileSync(
  join(OUT_DIR, 'links.ts'),
  `// Generated from specs/app-shell.t27 by scripts/generate-app-shell.mjs.
// Do not edit by hand -- change the spec and regenerate.

export interface Link { section: string; url: string; note: string; }

export const LINKS: readonly Link[] = [
${links.map(([section, url, note]) => `  { section: ${JSON.stringify(section)}, url: ${JSON.stringify(url)}, note: ${JSON.stringify(note)} },`).join('\n')}
] as const;

export const ORIGIN = 'https://app.t27.ai';
`
)


// ---- HUD contract from the spec --------------------------------------------
// The generator emits src/app-shell/hud-geometry.ts (the moved HUD module) and
// deploy/app-shell-301.caddy (the server 301 map) from this same spec. The
// module header states the truth: it is generated; algorithms implemented here
// are the spec's stated formulas; all data tables come from the spec blocks.
const hudRows = records(block('HUD_VIEWS'))
const specLayers = records(block('SPEC_LAYERS'))[0]
const boardViews = records(block('BOARD_VIEWS'))[0]
const projectViews = records(block('PROJECT_VIEWS'))[0]
const territoryRows = records(block('TERRITORY_BY_COLUMN'))
const ringToneRows = records(block('RING_TONES'))
const hiveToneRows = records(block('HIVE_TONES'))
const territoryDefault =
  (/pub const TERRITORY_DEFAULT : str = "([^"]+)"/.exec(text) || [, 'neutral'])[1]
const geometryVectors = block('GEOMETRY_VECTORS')
  .split('\n')
  .map(l => l.trim().replace(/^["']|["']$/g, '').trim())
  .filter(l => l.length > 0)

const J = JSON.stringify
const list = xs => xs.map(x => `  ${J(x)},`).join('\n')

const hudViews = hudRows.map(r => r[0])
const hudKeys = hudRows.map(r => r[1])
const hudCodes = hudRows.map(r => r[2])

const hudGeometryTs = `// Generated from specs/app-shell.t27 by scripts/generate-app-shell.mjs.
// Do not edit by hand -- change the spec and regenerate.
//
// Data tables (views/keys/codes, ladder/board/project groups, territory incl.
// dropped, colour law, conformance vectors) are read from the spec blocks.
// The algorithms below implement the spec's stated geometry rules:
//   rows = max(3, ceil(sqrt(count/1.1))), cols = rows + 2,
//   cellCount = rows*cols - floor(rows/2), spacing S = 150, HEX_R = 1.

export type HudView = ${hudViews.map(J).join(' | ')};

export const HUD_VIEWS: readonly HudView[] = [
${list(hudViews)}
] as const;

export const HUD_KEYS: readonly string[] = [
${list(hudKeys)}
] as const;

export const HUD_CODES: readonly string[] = [
${list(hudCodes)}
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
${list(specLayers)}
] as const;
export type SpecLayer = (typeof SPEC_LAYERS)[number];
export const isSpecLayer = (value: string): value is SpecLayer =>
  (SPEC_LAYERS as readonly string[]).includes(value);

export const BOARD_VIEWS = [
${list(boardViews)}
] as const;
export type BoardView = (typeof BOARD_VIEWS)[number];
export const isBoardView = (value: string): value is BoardView =>
  (BOARD_VIEWS as readonly string[]).includes(value);

export const PROJECT_VIEWS = [
${list(projectViews)}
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
${territoryRows.map(([c, t]) => `  ${J(c)}: ${J(t)},`).join('\n')}
};
export const TERRITORY_DEFAULT: Territory = ${J(territoryDefault)};

/** Which column means which ground: done/running held, blocked/dropped fog. */
export function territoryOf(column: string): Territory {
  return TERRITORY_BY_COLUMN[column] ?? TERRITORY_DEFAULT;
}

const RING_TONE: Record<Territory, string> = {
${ringToneRows.map(([t, hex]) => `  ${J(t)}: ${J(hex)},`).join('\n')}
};

/** Colour role of a territory ring. */
export function ringTone(territory: Territory): string {
  return RING_TONE[territory];
}

/** The hive colour law (2026-09-06): yellow covered, cyan awaiting, red manual. */
export const HIVE_TONES = {
${hiveToneRows.map(([k, hex]) => `  ${J(k)}: ${J(hex)},`).join('\n')}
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
${list(geometryVectors)}
] as const;
`

writeFileSync(join(OUT_DIR, 'hud-geometry.ts'), hudGeometryTs)

// ---- emit deploy/app-shell-301.caddy ---------------------------------------
// One Caddy directive pair per REDIRECTS_301 record, derived from its shape:
//   /x            -> exact path match
//   /x/:part      -> single-segment regexp, target keeps the segment
//   /x/*         -> prefix match (fallback)
const caddyLines = redirects.map(([from, to, code]) => {
  const base = from.replace(/^\/+/, '').replace(/\/\*$/, '').replace(/:[^/]+$/, '')
  const shape = from.endsWith('/*') ? '_deep' : from.includes(':') ? '_tab' : ''
  const name = 'old' + base.replace(/[^a-zA-Z0-9]+/g, '_') + shape
  if (from.includes(':')) {
    const re = '^' + from.replace(/:[^/]+$/, '[^/]+$')
    const dest = to.replace(/:[^/]+$/, '{regexp.' + name + '.1}')
    return [
      `@${name} path_regexp ${name} ${re}`,
      `redir @${name} ${dest} ${code}`,
    ]
  }
  return [`@${name} path ${from}`, `redir @${name} ${to} ${code}`]
})

const caddyFile = `# Generated from specs/app-shell.t27 (REDIRECTS_301) by scripts/generate-app-shell.mjs.
# Do not edit by hand -- change the spec and regenerate.
#
# Add inside the app.t27.ai site block of /etc/caddy/Caddyfile on the VPS,
# before the reverse_proxy to the player container (127.0.0.1:8099).
# /queen/ (trailing slash + path) serves the built-in board copy -- untouched.
# Hash fragments (/queen/#/queen?...) never reach the server; the client-side
# Navigate in src/App.tsx covers those.

${caddyLines.map(l => l.join('\n')).join('\n\n')}
`

mkdirSync(join(ROOT, 'deploy'), { recursive: true })
writeFileSync(join(ROOT, 'deploy', 'app-shell-301.caddy'), caddyFile)

// ---- parity report vs src/App.tsx -----------------------------------------
const appTsx = readFileSync(join(ROOT, 'src', 'App.tsx'), 'utf8')

// Routes declared in App.tsx RouteTable
const appRoutes = []
for (const m of appTsx.matchAll(/path=["']([^"']+)["']/g)) appRoutes.push(m[1])

// Lazy page imports in App.tsx
const lazyImports = []
for (const m of appTsx.matchAll(
  /const (\w+) = lazy\(\(\) => import\(['"]([^'"]+)['"]\)\)/g
))
  lazyImports.push(`${m[1]} <- ${m[2]}`)

const specPaths = routes.map(r => r[0]).filter(p => p !== '/')
const specPages = routes.filter(r => r[1] === 'page').map(r => r[0])

console.log(`=== app-shell generator ===`)
console.log(`spec routes:      ${routes.length}`)
console.log(`spec pages:       ${specPages.length}`)
console.log(`spec redirects:   ${redirects.length}`)
console.log(`spec links:       ${links.length}`)
console.log()
console.log(`App.tsx path declarations: ${appRoutes.length}`)
console.log(appRoutes.map(p => `  ${p}`).join('\n'))
console.log()
console.log(`App.tsx lazy page imports: ${lazyImports.length}`)
console.log(lazyImports.map(i => `  ${i}`).join('\n'))
console.log()

// Parity: every spec page path should appear as a path in App.tsx (or be a redirect)
const missing = specPages.filter(
  p => !appRoutes.includes(p) && !appRoutes.includes(p.replace('/*', ''))
)
const extra = appRoutes.filter(
  p =>
    !specPaths.includes(p) &&
    !specPaths.includes(p.replace('/*', '')) &&
    p !== '/game' &&
    !p.startsWith('/:')
)

console.log(`=== parity ===`)
console.log(`spec page paths missing from App.tsx: ${missing.length}`)
missing.forEach(p => console.log(`  MISSING: ${p}`))
console.log(`App.tsx paths missing from spec: ${extra.length}`)
extra.forEach(p => console.log(`  EXTRA: ${p}`))
console.log()
console.log(`redirects from spec: ${redirects.length}`)
redirects.forEach(r => console.log(`  ${r[0]} -> ${r[1]} (${r[2]})`))

console.log(`HUD views: ${hudViews.length} | keys: ${hudKeys.length} | codes: ${hudCodes.length}`)
console.log(`caddy rules: ${redirects.length}`)

const ok = missing.length === 0 && hudViews.length === hudKeys.length && hudKeys.length === hudCodes.length
process.exit(ok ? 0 : 1)
