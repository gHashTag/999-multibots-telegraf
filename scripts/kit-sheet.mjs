#!/usr/bin/env node
/**
 * THE STYLESHEET OF THE KIT, WRITTEN FROM ITS SPEC.
 *
 *   node scripts/kit-sheet.mjs            write player/src/components/Kit/controls.css
 *   node scripts/kit-sheet.mjs --check    say whether the file is the spec's (exit 1 when not)
 *   node scripts/kit-sheet.mjs --kit-only --out F    the kit alone, for the UI Kit page of t27.ai
 *
 * The law is packages/vibee-atoms/src/spec/kit-controls.t27: names, the edge,
 * who wears a role, and every rule. This file only spells CSS.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import prettier from 'prettier'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SPEC = join(
  ROOT,
  'apps/vibee-editor/packages/vibee-atoms/src/spec/kit-controls.gen.ts'
)
export const SHEET = join(
  ROOT,
  'apps/vibee-editor/player/src/components/Kit/controls.css'
)
const HEAVY = ':is(#kit, body) '

/** A generated module holds constants and type notes; node reads it without the notes. */
export async function readGen(file) {
  const js = readFileSync(file, 'utf8')
    .replace(/ as const/g, '')
    .replace(/ satisfies [^;]+;/g, ';')
    .replace(/^export type .*$/gm, '')
  return import(`data:text/javascript,${encodeURIComponent(js)}`)
}

/** Split at the commas that stand outside brackets. */
const commas = text => {
  const out = ['']
  let deep = 0
  for (const ch of text) {
    if ('(['.includes(ch)) deep++
    if (')]'.includes(ch)) deep--
    if (ch === ',' && deep === 0) out.push('')
    else out[out.length - 1] += ch
  }
  return out.map(s => s.trim())
}

/** `kitOnly` leaves the app's own class names out: the sheet for a page that is not the app. */
export function sheetOf(spec, { kitOnly = false } = {}) {
  const wear = role => [
    `.kit-${role}`,
    ...(kitOnly ? [] : (spec[`WEAR_${role.toUpperCase()}`] ?? [])),
  ]
  const rule = ([, whom, how]) => {
    const heavy = whom.startsWith('^ ')
    const names = commas(heavy ? whom.slice(2) : whom).flatMap(one => {
      const role = /^%([a-z]+)/.exec(one)
      return role
        ? wear(role[1]).map(w => w + one.slice(role[0].length))
        : kitOnly && !one.startsWith('.kit-')
          ? []
          : [one]
    })
    return `${names.map(n => (heavy ? HEAVY : '') + n).join(',\n')} { ${how.replaceAll('{EDGE}', spec.EDGE)}; }`
  }
  const vars = spec.VARS.map(([name, value]) => `${name}: ${value};`).join('\n')
  const rules = spec.LOOKS.flatMap(name => spec[`LOOK_${name}`])
    .filter(r => !kitOnly || /^(\^ )?(%|\.kit-(?!sky))/.test(r[1]))
    .map(r => (r[0] ? `${r[0]} { ${rule(r)} }` : rule(r)))
    .join('\n\n')
  return prettier.format(
    `/* Written by scripts/kit-sheet.mjs from kit-controls.t27. Do not edit: change the spec. */\n:root { ${vars} }\n\n${spec.TURN}\n\n${rules}\n`,
    { parser: 'css', singleQuote: true }
  )
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const at = process.argv.indexOf('--out')
  const file = at > 0 ? process.argv[at + 1] : SHEET
  const text = await sheetOf(await readGen(SPEC), {
    kitOnly: process.argv.includes('--kit-only'),
  })
  if (process.argv.includes('--check')) {
    const same = readFileSync(file, 'utf8') === text
    console.log(
      same
        ? 'ok   controls.css is what kit-controls.t27 says'
        : 'RED  controls.css differs from kit-controls.t27: node scripts/kit-sheet.mjs'
    )
    process.exit(same ? 0 : 1)
  }
  writeFileSync(file, text)
  console.log(`${file}: ${text.split('\n').length} lines`)
}
