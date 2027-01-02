// Reads the constants of a .t27 file: the rule lives there, this side only carries it.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The look has one home, the UI Kit of the app: a copy here would grow old in silence.
const HOMES = {
  'kit-controls': '../../../apps/vibee-editor/packages/vibee-atoms/src/spec/',
}
export const specPath = name =>
  fileURLToPath(
    new URL(`${HOMES[name] ?? '../specs/'}${name}.t27`, import.meta.url)
  )

export function readSpec(path) {
  const text = readFileSync(path, 'utf8')
  const out = {}
  for (const m of text.matchAll(
    /^\s*pub const (\w+)\s*:\s*(\[(\d+)\])?(?:\[\d+\])*\w+\s*=\s*(\[[\s\S]*?\]|[^\n]+);\s*$/gm
  )) {
    // A list may stand on several lines, with a comma after its last one.
    const value = JSON.parse(m[4].replace(/,(\s*\])/g, '$1'))
    if (m[3] && value.length !== Number(m[3]))
      throw new Error(`${m[1]}: declared ${m[3]}, holds ${value.length}`)
    out[m[1]] = value
  }
  if (!Object.keys(out).length) throw new Error(`no constants in ${path}`)
  return Object.freeze(out)
}

/** Runs the `test` blocks of our own spec files; not a compiler, only `assert(expression);`. */
export function runSpecTests(path) {
  const spec = readSpec(path)
  const results = []
  for (const t of readFileSync(path, 'utf8').matchAll(
    /^\s*test "([^"]+)" \{([\s\S]*?)^\s*\}/gm
  )) {
    for (const a of t[2].matchAll(/assert\((.+)\);/g)) {
      const code = a[1].replaceAll('.len', '.length')
      const ok = new Function(...Object.keys(spec), `return (${code})`)(
        ...Object.values(spec)
      )
      results.push({ test: t[1], assert: a[1], ok: ok === true })
    }
  }
  return results
}

export const LAW = readSpec(specPath('crew-desk'))
export const GODMODE = readSpec(specPath('godmode-invariants'))
