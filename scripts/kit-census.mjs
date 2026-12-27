#!/usr/bin/env node
/**
 * WHICH SCREENS STILL DRAW THEIR OWN CONTROLS.
 *
 *   tri kit                 the census, the biggest debts first
 *   tri kit --check         exit 1 when somebody draws a new control by hand
 *   tri kit --write         put the smaller numbers into the spec (it never raises them)
 *
 * The law is scripts/spec/kit-census.t27. A component of the app is
 *   kit        it draws no control of its own;
 *   dogfood    it places the kit's controls and still draws some by hand;
 *   refactor   it draws controls by hand and places none of the kit's;
 *   unreached  nothing that starts from the app's entrance imports it.
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readGen } from './kit-sheet.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const SRC = join(ROOT, 'apps/vibee-editor/player/src')
const SPEC = join(ROOT, 'scripts/spec/kit-census.t27')
const GEN = join(ROOT, 'scripts/spec/kit-census.gen.ts')

const bare = text =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const walk = dir =>
  readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  )

export function census(spec, src = SRC) {
  const files = walk(src).filter(
    f => /\.tsx?$/.test(f) && !/\.test\.|__tests__|\.d\.ts$/.test(f)
  )
  const text = new Map(files.map(f => [f, bare(readFileSync(f, 'utf8'))]))
  const at = (from, to) => {
    const base = to.startsWith('@/')
      ? join(src, to.slice(2))
      : to.startsWith('.')
        ? normalize(join(dirname(from), to))
        : null
    return (
      base &&
      ['', '.tsx', '.ts', '/index.ts', '/index.tsx']
        .map(end => base + end)
        .find(f => text.has(f))
    )
  }
  const reached = new Set()
  const next = files.filter(f =>
    spec.ENTRANCES.some(e =>
      e.endsWith('/') ? relative(src, f).startsWith(e) : relative(src, f) === e
    )
  )
  while (next.length) {
    const f = next.pop()
    if (!f || reached.has(f) || !text.has(f)) continue
    reached.add(f)
    for (const m of text
      .get(f)
      .matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g))
      next.push(at(f, m[1]))
  }
  const tag = new RegExp(`<(?:${spec.TAGS.join('|')})(?=[\\s>/])`, 'g')
  const placed = new RegExp(`<(?:${spec.KIT_PARTS.join('|')})(?=[\\s>/])`)
  const rows = files
    .filter(f => f.endsWith('.tsx'))
    .map(f => ({ path: relative(src, f), file: f }))
    .filter(r => !spec.KIT_HOMES.some(h => r.path.startsWith(h)))
    .map(({ path, file }) => {
      const own = [...text.get(file).matchAll(tag)].length
      const state = !reached.has(file)
        ? 'unreached'
        : own === 0
          ? 'kit'
          : placed.test(text.get(file))
            ? 'dogfood'
            : 'refactor'
      return { path, own, state }
    })
    .sort((a, b) => b.own - a.own || a.path.localeCompare(b.path))
  const of = state => rows.filter(r => r.state === state)
  return {
    rows,
    kit: of('kit'),
    dogfood: of('dogfood'),
    refactor: of('refactor'),
    unreached: of('unreached'),
    own: rows
      .filter(r => r.state !== 'unreached')
      .reduce((sum, r) => sum + r.own, 0),
  }
}

/** What is worse than the spec allows: nothing, when the debt only shrank. */
export function growth(now, spec) {
  const listed = {
    dogfood: spec.DOGFOOD,
    refactor: [...spec.REFACTOR, ...spec.DOGFOOD],
  }
  const out = ['refactor', 'dogfood'].flatMap(state =>
    now[state]
      .filter(r => ![...listed.refactor].includes(r.path))
      .map(r => `${r.path}: draws ${r.own} controls by hand (${state})`)
  )
  if (now.own > spec.OWN_MAX)
    out.push(
      `${now.own} controls drawn by hand, the spec allows ${spec.OWN_MAX}`
    )
  return out
}

const array = (name, list) =>
  `pub const ${name} : [${list.length}]str = [\n${list.map(p => `        "${p}"`).join(',\n')}\n    ];`

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const spec = await readGen(GEN)
  const now = census(spec)
  const worse = growth(now, spec)
  if (process.argv.includes('--write')) {
    if (worse.length && spec.OWN_MAX > 0) {
      console.error(`RED  the debt only shrinks:\n  ${worse.join('\n  ')}`)
      process.exit(1)
    }
    let t = readFileSync(SPEC, 'utf8')
    for (const [name, state] of [
      ['DOGFOOD', 'dogfood'],
      ['REFACTOR', 'refactor'],
      ['UNREACHED', 'unreached'],
    ])
      t = t.replace(
        new RegExp(`pub const ${name} : \\[\\d+\\]str = \\[[^\\]]*\\];`),
        () => array(name, now[state].map(r => r.path).sort())
      )
    t = t.replace(/(OWN_MAX : u32 = )\d+/, `$1${now.own}`)
    writeFileSync(SPEC, t)
    const t27c = process.env.T27C ?? 't27c'
    writeFileSync(GEN, execFileSync(t27c, ['gen-ts', SPEC]))
    console.log('kit-census.t27 and its generated constants are written')
  }
  console.log(
    `kit ${now.kit.length}   dogfood ${now.dogfood.length}   refactor ${now.refactor.length}   unreached ${now.unreached.length}   controls drawn by hand ${now.own}`
  )
  if (!process.argv.includes('--check'))
    for (const r of [...now.refactor, ...now.dogfood]
      .sort((a, b) => b.own - a.own)
      .slice(0, 25))
      console.log(
        `  ${String(r.own).padStart(3)}  ${r.state.padEnd(9)} ${r.path}`
      )
  if (worse.length && !process.argv.includes('--write')) {
    console.error(
      `RED  place KitButton, KitInput, KitArea, KitSelect or KitCard (components/Kit/controls.tsx):\n  ${worse.join('\n  ')}`
    )
    process.exit(1)
  }
}
