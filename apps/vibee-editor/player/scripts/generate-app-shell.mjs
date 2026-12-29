#!/usr/bin/env node
// scripts/generate-app-shell.mjs
// Parses specs/app-shell.t27 and emits:
//   src/app-shell/routes.ts   (route table + 301 redirect map)
//   src/app-shell/links.ts    (canonical addresses)
//   reports parity vs the current route table in src/App.tsx

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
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

const ok = missing.length === 0
process.exit(ok ? 0 : 1)
