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

// T27 is JSON with looser brackets: trailing commas before ] or }, // and
// /* */ comments anywhere whitespace may be, single-quoted scalars, and whole
// lines starting with `;` that are prose. JSON.parse is strict about all of
// them, so the text is normalized first — outside strings, so a comma, quote
// or apostrophe inside a value is never touched — and the error names the
// constant that failed. A `;` line is masked to spaces (length and newlines
// kept) because an apostrophe in that prose must not start a string.
const maskSemicolonLines = text =>
  text
    .split('\n')
    .map(line => {
      const lead = line.length - line.trimStart().length
      if (line[lead] !== ';') return line
      return line.slice(0, lead + 1) + ' '.repeat(line.length - lead - 1)
    })
    .join('\n')

const normalizeT27 = text => {
  let out = ''
  let i = 0
  let before = ''
  while (i < text.length) {
    const c = text[i]
    if (c === '"') {
      // a JSON string: copy it verbatim, escapes included
      let j = i + 1
      while (j < text.length) {
        if (text[j] === '\\') j += 2
        else if (text[j] === '"') break
        else j++
      }
      out += text.slice(i, j + 1)
      before = '"'
      i = j + 1
      continue
    }
    if (c === "'" && (before === '' || /[=\[{,(:]/.test(before))) {
      // T27 writes scalars with single quotes; JSON needs double ones. An
      // apostrophe in prose (bot's) is not a quote and stays as it is.
      let j = i + 1
      let body = ''
      while (j < text.length && text[j] !== "'") {
        if (text[j] === '\\') {
          const next = text[j + 1]
          if (next === '"') body += '\\"'
          else if (next === "'") body += "'"
          else body += text.slice(j, j + 2)
          j += 2
          continue
        }
        body += text[j] === '"' ? '\\"' : text[j]
        j++
      }
      out += `"${body}"`
      before = '"'
      i = j + 1
      continue
    }
    if (c === '/' && text[i + 1] === '/') {
      // a line comment: drop it, keep the newline that ends it; comments are
      // whitespace, so the last real token before them stays in force
      const saved = before
      const nl = text.indexOf('\n', i)
      i = nl < 0 ? text.length : nl
      before = saved
      continue
    }
    if (c === '/' && text[i + 1] === '*') {
      // a block comment: drop it, keep a separator so tokens do not join
      const saved = before
      const end = text.indexOf('*/', i + 2)
      out += ' '
      before = saved
      i = end < 0 ? text.length : end + 2
      continue
    }
    if (c === ',') {
      // a trailing comma before ] or }: drop it
      let j = i + 1
      while (j < text.length && /\s/.test(text[j])) j++
      if (text[j] === ']' || text[j] === '}') {
        i++
        continue
      }
    }
    out += c
    if (!/\s/.test(c)) before = c
    i++
  }
  return out
}

export function readSpec(path) {
  const text = normalizeT27(readFileSync(path, 'utf8'))
  const out = {}
  for (const m of text.matchAll(HEADER)) {
    let value
    try {
      value = JSON.parse(valueAt(text, m.index + m[0].length))
    } catch (e) {
      throw new Error(`${m[1]}: not a T27 constant JSON value (${e.message})`)
    }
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
