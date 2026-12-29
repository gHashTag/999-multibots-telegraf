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

// A constant can be a table spread over lines (`[3][3]str`), and the old
// pattern only read a single line, so every two-dimensional constant vanished
// from the spec and the runner then evaluated an assert against a name it did
// not have ("LOOK_PRIMARY is not defined"). The header is matched; the value
// is scanned, tracking bracket depth and quotes, so it may run to its own `;`.
const HEADER =
  /^\s*pub const (\w+)\s*:\s*(\[(?:\d+\])(?:\[\d+\])*)?\w+\s*=\s*/gm

const valueAt = (text, start) => {
  let depth = 0
  let quote = null
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = null
      continue
    }
    if (c === '"' || c === "'") quote = c
    else if (c === '[' || c === '{' || c === '(') depth++
    else if (c === ']' || c === '}' || c === ')') depth--
    else if (c === ';' && depth === 0) return text.slice(start, i)
  }
  throw new Error('unclosed constant value')
}

const fits = (value, dims) => {
  if (dims.length === 0) return true
  if (!Array.isArray(value) || value.length !== dims[0]) return false
  return dims.length === 1 || value.every(v => fits(v, dims.slice(1)))
}

export function readSpec(path) {
  const text = readFileSync(path, 'utf8')
  const out = {}
  for (const m of text.matchAll(HEADER)) {
    const value = JSON.parse(valueAt(text, m.index + m[0].length))
    const dims = m[2]
      ? [...m[2].matchAll(/\[(\d+)\]/g)].map(d => Number(d[1]))
      : []
    if (dims.length && !fits(value, dims))
      throw new Error(
        `${m[1]}: declared ${dims.join('×')}, holds ${
          dims.length === 1 ? value.length : `${value.length} rows`
        }`
      )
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
