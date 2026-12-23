#!/usr/bin/env node
/**
 * SPECS OF RECORD, CHECKED STRICTLY.
 *
 * Owner, 2026-09-27: "make the specs the standard by default; create skills
 * and scripts where .t27 is checked strictly". t27 is the language this
 * project is being rewritten in. A vertical is on that road when its numbers
 * live in a .t27 spec in gHashTag/t27, the spec is vendored into the host
 * beside its `t27c gen-ts` output, the host IMPORTS the numbers, and a test
 * runs the spec's own vectors against the host. This script is the part of
 * that which a machine can hold, for every vendored spec at once, so nobody
 * has to remember it.
 *
 * WITHOUT a compiler (pre-commit, CI, `bun run verify`):
 *   ascii          the spec is ASCII only (t27 law)
 *   footer         `phi^2 + 1/phi^2 = 3 | TRINITY` in the header, and as the last line
 *   header-path    line 2 names the spec's path in gHashTag/t27
 *   module         one `module <kind>::<id>` agreeing with KIND and ID
 *   frame          KIND, ID, REPO ("999-multibots-telegraf") and VERSION are declared
 *   version-note   a header with dated notes (`// v15 (2026-...)`) and VERSION
 *                  name the same version: crm-story-reel carried notes v12,
 *                  v13 and v14 while VERSION still said 11 (27.09.2026)
 *   braced-tests   every `test "..."` opens a brace; at least one test; each asserts
 *   gen-header     the generated file says it is the compiler's, from this spec
 *   gen-values     every `pub const` has the same value in the generated file
 *   gen-extra      the generated file declares nothing else and left nothing out
 *   gen-ignored    the generated file is in .prettierignore (the compiler's bytes)
 *   binding-test   <id>.test.ts sits beside it and imports ./<id>.gen
 *   binding-titles every spec `test` title appears in that test, word for word
 *   host-imports   some host file imports the generated module (bound, not just kept)
 *   restated       a host file bound to the spec restates none of its values
 *   logic-required a spec with fns runs from <id>.logic.ts (its compiled bodies),
 *                  unless named in "mirrored" (debt that only shrinks)
 *   bare-mirror    a "mirrored" path that is not a vendored spec (line 2 is
 *                  the checkout's own header, a `;` comment -- a job card):
 *                  the host keeps its bytes of record and binds nothing, so
 *                  the vendored laws (gen, test, frame, host) do not apply;
 *                  the laws are ASCII offline, and with the checkout,
 *                  byte-identity to specs/<path>.t27 there (law `t27-same`)
 *   logic-hash     <id>.logic.ts was compiled from exactly this spec
 *   mirror         no host file retypes a spec fn: every one has a compiled
 *                  body, the str ones too (#3941); a fn the logic file still
 *                  names in __NOT_LOWERED__ is lowered, never retyped
 *   cited          every spec a code comment cites is bound, or named in the
 *                  manifest (scripts/t27-specs.json) as known debt
 *
 * WITH a t27 checkout (`--t27 <dir>`), also:
 *   t27-same       the vendored copy is byte-identical to the checkout's
 *   t27c-gen       `t27c gen-ts` of it is byte-identical to the generated file
 *   ratchet        every spec in the checkout whose REPO is this repo is bound or
 *                  listed as unbound; a listed one that got bound, or vanished,
 *                  must leave the list -- the list only shrinks
 * and with `--run`, `t27c test-report` of each vendored spec (needs zig on PATH).
 *
 * Exit: 0 clean, 1 a law broken, 2 could not judge (a named input missing).
 *
 *   node scripts/check-t27-specs.mjs
 *   node scripts/check-t27-specs.mjs --t27 ../t27 [--run]
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const FOOTER = 'phi^2 + 1/phi^2 = 3 | TRINITY'
export const REPO = '999-multibots-telegraf'
/** Every spec has these; a host may well have its own VERSION. */
const FRAME = ['KIND', 'ID', 'REPO', 'VERSION']
const CITE = /specs\/([a-z0-9_-]+(?:\/[a-z0-9_.-]+)+)\.t27/g

// ---- parsing ------------------------------------------------------------------

/** `pub const NAME : TYPE = VALUE;` as values, in declaration order. */
export function specConsts(text) {
  const out = new Map()
  // A string literal is read whole: a `;` inside it does not end the const.
  // An array const (`: [6]str = ["a", "b"]`) is read whole too: its literal
  // is JSON, and a `;` inside one of its strings does not end it either.
  const re =
    /^\s*pub const (\w+)\s*:\s*(\[\d+\]\w+|\w+)\s*=\s*("(?:[^"\\]|\\.)*"|\[(?:"(?:[^"\\]|\\.)*"|[^\]";])*\]|[^;]+?)\s*;/gm
  for (const [, name, type, raw] of text.matchAll(re)) {
    const v = raw.trim()
    let value
    try {
      value =
        type === 'str' || type.startsWith('[')
          ? JSON.parse(v)
          : type === 'bool'
            ? v === 'true'
            : Number(v)
    } catch {
      value = v
    }
    out.set(name, value)
  }
  return out
}

/** The `test "..."` blocks: title, the line that opens it, and its body. */
export function specTests(text) {
  const lines = text.split('\n')
  const tests = []
  for (let i = 0; i < lines.length; i++) {
    const m = /^\s*test\s+"([^"]*)"\s*(.*)$/.exec(lines[i])
    if (!m) continue
    const braced = m[2].trim() === '{'
    let body = ''
    if (braced) {
      let depth = 1
      for (let j = i + 1; j < lines.length && depth > 0; j++) {
        for (const ch of lines[j]) depth += ch === '{' ? 1 : ch === '}' ? -1 : 0
        body += lines[j] + '\n'
      }
    }
    tests.push({ title: m[1], line: i + 1, braced, body })
  }
  return tests
}

/** `export const NAME = <literal> satisfies T;` of a gen-ts file, and its lists. */
export function genModule(text) {
  const consts = new Map()
  const re = /^export const (\w+) = (.+?) satisfies \w+;$/gm
  for (const [, name, raw] of text.matchAll(re))
    consts.set(name, JSON.parse(raw))
  // gen-ts prints an array const as `[...] as const satisfies readonly [...]`,
  // or `readonly T[]` past 32 elements, where it drops the length from the type.
  const arrays =
    /^export const (\w+) = (\[.*\]) as const satisfies readonly (?:\[.*\]|\w+\[\]);$/gm
  for (const [, name, raw] of text.matchAll(arrays))
    consts.set(name, JSON.parse(raw))
  const list = name => {
    const m = new RegExp(
      `^export const ${name} = (?:Object\\.freeze\\()?(\\[.*?\\]) as const`,
      'm'
    ).exec(text)
    return m ? JSON.parse(m[1]) : null
  }
  return {
    header: text.split('\n', 1)[0],
    consts,
    declOrder: list('__DECL_ORDER__'),
    structOrder: list('__STRUCT_ORDER__'),
    notEmitted: list('__NOT_EMITTED__'),
  }
}

/** A string or number literal as its value, or undefined when it is not one. */
function literal(raw) {
  const v = raw
    .trim()
    .replace(/;$/, '')
    .replace(/ as const$/, '')
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v)
  const q = /^(['"`])([^'"`\\$]*)\1$/.exec(v)
  return q ? q[2] : undefined
}

// ---- the laws of one vendored spec -------------------------------------------------

/**
 * Every law that needs no compiler, over texts only (tests build fixtures).
 * `hostFiles`: [{ path, text }] of the host's own code, tests excluded.
 */
export function checkSpec({
  file,
  spec,
  gen,
  test,
  hostFiles = [],
  ignore = '',
  logic = null,
  mirrored = false,
  bare = false,
}) {
  const bad = []
  const say = (law, what) => bad.push({ spec: file, law, what })
  const lines = spec.split('\n')
  // A bare mirror keeps the checkout's bytes; the vendored laws are about a
  // spec the host BINDS, and a job card binds nothing. Its honesty lives in
  // the byte-compare (checkAgainstT27), its law here is ASCII alone.
  if (bare) {
    const nonAscii = spec.search(/[^\x00-\x7f]/)
    if (nonAscii >= 0)
      say('ascii', `a non-ASCII character at offset ${nonAscii}`)
    return bad
  }
  const consts = specConsts(spec)
  const id = consts.get('ID')

  // One scan, no array of the spec's characters (26% of a repo check did that).
  const nonAscii = spec.search(/[^\x00-\x7f]/)
  if (nonAscii >= 0) say('ascii', `a non-ASCII character at offset ${nonAscii}`)
  const head = lines.slice(
    0,
    lines.findIndex(l => !l.startsWith('//'))
  )
  if (!head.some(l => l.includes(FOOTER)))
    say('footer', 'the header block does not carry the TRINITY line')
  const last = lines.filter(l => l.trim()).pop() ?? ''
  if (last.trim() !== `// ${FOOTER}`)
    say('footer', `the last line is not "// ${FOOTER}"`)
  const pathLine = /^\/\/ specs\/([a-z0-9_/-]+)\.t27\b/.exec(lines[1] ?? '')
  if (!pathLine) say('header-path', 'line 2 does not name specs/<path>.t27')
  else if (basename(pathLine[1]) !== basename(file, '.t27'))
    say(
      'header-path',
      `line 2 names ${pathLine[1]}, the file is ${basename(file)}`
    )

  for (const f of FRAME) if (!consts.has(f)) say('frame', `no pub const ${f}`)
  if (consts.has('REPO') && consts.get('REPO') !== REPO)
    say('frame', `REPO is "${consts.get('REPO')}", not "${REPO}"`)
  if (
    consts.has('VERSION') &&
    !(Number.isInteger(consts.get('VERSION')) && consts.get('VERSION') >= 1)
  )
    say('frame', 'VERSION is not a whole number from 1')
  if (id !== undefined && id !== basename(file, '.t27'))
    say('frame', `ID "${id}" is not the file name`)
  // Only where the header keeps dated notes: a spec without them has no
  // second place to disagree with.
  const notes = head
    .map(l => /^\/\/ v(\d+) \(/.exec(l))
    .filter(m => m !== null)
    .map(m => Number(m[1]))
  if (notes.length && consts.has('VERSION')) {
    const last = Math.max(...notes)
    if (last !== consts.get('VERSION'))
      say(
        'version-note',
        `the header's last note is v${last}, VERSION says ${consts.get('VERSION')}`
      )
  }
  const modules = [...spec.matchAll(/^module\s+(\w+)::(\w+)\s*\{/gm)]
  if (modules.length !== 1)
    say('module', `${modules.length} module declarations`)
  else if (consts.has('KIND') && id) {
    const [, kind, name] = modules[0]
    if (kind !== consts.get('KIND') || name !== String(id).replace(/-/g, '_'))
      say('module', `module ${kind}::${name} does not agree with KIND and ID`)
  }

  const tests = specTests(spec)
  if (!tests.length) say('braced-tests', 'the spec has no test')
  for (const t of tests) {
    if (!t.braced)
      say('braced-tests', `line ${t.line}: test "${t.title}" opens no brace`)
    else if (!/\bassert\s*\(/.test(t.body))
      say('braced-tests', `line ${t.line}: test "${t.title}" asserts nothing`)
  }

  if (gen === null) say('gen-header', 'no generated module beside the spec')
  else {
    const g = genModule(gen)
    const want = `// Generated by \`t27c gen-ts\` from ${basename(file)}. Do not edit.`
    if (g.header !== want) say('gen-header', `the first line is not "${want}"`)
    for (const [name, value] of consts) {
      if (!g.consts.has(name))
        say('gen-values', `${name} is missing from the generated module`)
      else if (JSON.stringify(g.consts.get(name)) !== JSON.stringify(value))
        say(
          'gen-values',
          `${name} is ${JSON.stringify(g.consts.get(name))} there, ${JSON.stringify(value)} in the spec`
        )
    }
    const declared = (g.declOrder ?? []).filter(
      n => !(g.structOrder ?? []).includes(n)
    )
    if (JSON.stringify(declared) !== JSON.stringify([...consts.keys()]))
      say(
        'gen-extra',
        'the declared names are not the spec constants, in order'
      )
    if (!g.notEmitted || g.notEmitted.length)
      say('gen-extra', 'the compiler left declarations out (__NOT_EMITTED__)')
    const genPath = file.replace(/\.t27$/, '.gen.ts')
    const dir = dirname(genPath)
    const ignored = ignore
      .split('\n')
      .map(l => l.trim())
      .some(l => l === genPath || l === `${dir}/*.gen.ts`)
    if (!ignored) say('gen-ignored', `${genPath} is not in .prettierignore`)
  }

  const genImport = `./${basename(file, '.t27')}.gen`
  if (test === null)
    say('binding-test', `no ${basename(file, '.t27')}.test.ts beside the spec`)
  else {
    if (!test.includes(`'${genImport}'`))
      say('binding-test', `the test does not import ${genImport}`)
    for (const t of tests)
      if (!test.includes(t.title))
        say(
          'binding-titles',
          `spec test "${t.title}" is not run against the host`
        )
  }

  const genName = `spec/${basename(file, '.t27')}.gen'`
  // The compiled logic binds the host as surely as the constants do: it IS
  // the spec's body (scripts/t27-logic.mjs).
  const logicImport = `spec/${basename(file, '.t27')}.logic'`
  // A host that runs on Node itself (deployment/ci-bridge, types stripped)
  // names the module with its extension: spec/<id>.gen.ts'.
  const withExt = name => name.replace(/'$/, ".ts'")
  const bound = hostFiles.filter(f =>
    [genName, logicImport, withExt(genName), withExt(logicImport)].some(n =>
      f.text.includes(n)
    )
  )
  if (!bound.length)
    say('host-imports', 'no host file imports the generated module')
  // A file of this vertical: it imports the module or cites the spec.
  const cite = `${pathLine?.[1] ?? basename(file, '.t27')}.t27`
  for (const f of hostFiles) {
    if (
      !f.text.includes(genName) &&
      !f.text.includes(withExt(genName)) &&
      !f.text.includes(cite)
    )
      continue
    for (const [, name, raw] of f.text.matchAll(
      /^export const (\w+)(?:\s*:\s*[^=]+)?\s*=\s*(.+)$/gm
    )) {
      const v = literal(raw)
      if (v === undefined) continue
      for (const [c, value] of consts) {
        if (FRAME.includes(c) || typeof value === 'boolean') continue
        if ((name === c || name.endsWith(`_${c}`)) && v === value)
          say(
            'restated',
            `${f.path}: ${name} = ${JSON.stringify(v)} restates ${c}; import it from the spec`
          )
      }
    }
  }
  // THE LOGIC IS THE SPEC'S (owner, 2026-10-09: "logic in .t27 and in no
  // other way"). A spec with fns runs from its compiled bodies
  // (<id>.logic.ts, scripts/t27-logic.mjs); a hand-written mirror is debt
  // named in scripts/t27-specs.json "mirrored", and that list only shrinks.
  const fns = [...spec.matchAll(/^\s*(?:pub\s+)?fn (\w+)\(/gm)].map(m => m[1])
  if (logic !== null) {
    const recorded = /^\/\/ spec-sha256: ([0-9a-f]{64})$/m.exec(logic)?.[1]
    const actual = createHash('sha256').update(spec).digest('hex')
    if (recorded !== actual)
      say(
        'logic-hash',
        `${basename(file, '.t27')}.logic.ts was compiled from another spec; regenerate: node scripts/t27-logic.mjs <t27> <kind/id> --out=<dir>`
      )
    if (mirrored)
      say('ratchet', 'it runs from its logic now: remove it from "mirrored"')
    const logicName = `spec/${basename(file, '.t27')}.logic'`
    // No exemption (#3941). Until then a fn with a str in its signature had
    // no compiled body, the logic file named it in __NOT_LOWERED__, and this
    // law let the host keep its copy -- 12 rules of course-outreach ran from
    // a copy the law could not see drift in. A str crosses the wasm boundary
    // now; a fn still named there (a u64, a struct) is lowered by teaching
    // scripts/t27-logic.mjs its type, not by retyping its body here.
    const notLowered = notLoweredOf(logic)
    for (const f of hostFiles) {
      if (!f.text.includes(genName) && !f.text.includes(logicName)) continue
      for (const fn of fns) {
        const camel = fn.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase())
        if (new RegExp(`\\bfunction ${camel}\\s*\\(`).test(f.text))
          say(
            'mirror',
            notLowered.includes(fn)
              ? `${f.path}: function ${camel} retypes spec fn ${fn}, which scripts/t27-logic.mjs does not lower yet; teach it the type, do not retype the body`
              : `${f.path}: function ${camel} retypes spec fn ${fn}; import it from ${basename(file, '.t27')}.logic`
          )
      }
    }
  } else if (fns.length && !mirrored)
    say(
      'logic-required',
      `${fns.length} fn(s) and no ${basename(file, '.t27')}.logic.ts: the rules run from the spec (node scripts/t27-logic.mjs), never from a hand-written copy`
    )
  return bad
}

/** The spec fns a logic file says it could not lower (its __NOT_LOWERED__). */
export function notLoweredOf(logic) {
  // As generated (JSON, one line) or as prettier leaves it (quoted, wrapped).
  const m =
    /^export const __NOT_LOWERED__ = Object\.freeze\(\[([^\]]*)\]\)/m.exec(
      logic ?? ''
    )
  return m ? [...m[1].matchAll(/['"](\w+)['"]/g)].map(n => n[1]) : []
}

// ---- the repository ---------------------------------------------------------------

export function readManifest(root = ROOT) {
  return JSON.parse(
    readFileSync(join(root, 'scripts', 't27-specs.json'), 'utf8')
  )
}

function trackedCode(root) {
  const all = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  return all
    .split('\n')
    .filter(p => /\.(ts|tsx|mjs|cjs|js)$/.test(p))
    .filter(p => !/(^|\/)(node_modules|dist|build)\//.test(p))
    .filter(p => !p.endsWith('.gen.ts'))
}

/**
 * The tracked code that names a spec at all -- `.t27`, or a generated
 * module's `.gen'` -- found by git grep in C. No law can match in any other
 * file, and reading all ~4000 of them in JS was most of a repo check
 * (profiled 2026-10-08: 482 ms before, 176 ms with this).
 */
function namingCode(root) {
  try {
    const out = execFileSync(
      'git',
      [
        'grep',
        '-l',
        '-F',
        '-e',
        '.t27',
        '-e',
        ".gen'",
        '-e',
        ".gen.ts'",
        '--',
        '*.ts',
        '*.tsx',
        '*.mjs',
        '*.cjs',
        '*.js',
      ],
      { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
    )
    return new Set(out.split('\n').filter(Boolean))
  } catch (e) {
    if (e?.status === 1) return new Set() // git grep found nothing
    throw e
  }
}

/** Every vendored spec, and every law over it and over the citations. */
export function checkRepo({
  root = ROOT,
  t27 = null,
  run = false,
  seal = null,
  noSeal = false,
} = {}) {
  const bad = []
  const manifest = readManifest(root)
  const ignore = existsSync(join(root, '.prettierignore'))
    ? readFileSync(join(root, '.prettierignore'), 'utf8')
    : ''
  const naming = namingCode(root)
  const code = trackedCode(root).filter(p => naming.has(p))
  // Each file once: the host files and the citation scan read the same code,
  // and reading it twice was 41% of a repo check (profiled 2026-10-08).
  const texts = new Map()
  const read = p => {
    if (!texts.has(p)) texts.set(p, readFileSync(join(root, p), 'utf8'))
    return texts.get(p)
  }
  const bound = new Map()
  // Bare mirrors: "mirrored" paths that keep a checkout spec's own bytes (a
  // job card the host binds nothing of). The checkout's spec path -> the file.
  const bareMirrors = new Map()

  for (const host of manifest.hosts) {
    const dir = host.specDir
    if (!existsSync(join(root, dir))) {
      bad.push({
        spec: dir,
        law: 'judge',
        what: 'the spec directory is missing',
      })
      continue
    }
    const hostFiles = code
      .filter(p => p.startsWith(host.root + '/') && !/\.test\.tsx?$/.test(p))
      .map(p => ({ path: p, text: read(p) }))
    for (const name of readdirSync(join(root, dir)).filter(n =>
      n.endsWith('.t27')
    )) {
      const file = `${dir}/${name}`
      const spec = read(file)
      const at = p => (existsSync(join(root, p)) ? read(p) : null)
      const line2 = spec.split('\n')[1] ?? ''
      const mirrored = (manifest.mirrored ?? []).includes(file)
      // A bare mirror names the checkout's path on line 2 the way the
      // checkout itself writes it -- a `;` comment -- where a vendored spec
      // says `// specs/...`. One that names neither is judged, not waved by.
      if (mirrored && !/^\/\/ specs\/[a-z0-9_/-]+\.t27\b/.test(line2)) {
        const mirrorId = /^; specs\/([a-zA-Z0-9_/-]+)\.t27\b/.exec(line2)?.[1]
        bad.push(
          ...checkSpec({
            file,
            spec,
            gen: null,
            test: null,
            mirrored: true,
            bare: true,
          })
        )
        if (mirrorId) bareMirrors.set(mirrorId, file)
        else
          bad.push({
            spec: file,
            law: 'judge',
            what: 'listed in "mirrored" without a vendored header, yet line 2 names no specs/<path>.t27',
          })
        continue
      }
      bad.push(
        ...checkSpec({
          file,
          spec,
          gen: at(file.replace(/\.t27$/, '.gen.ts')),
          test: at(file.replace(/\.t27$/, '.test.ts')),
          hostFiles,
          ignore,
          logic: at(file.replace(/\.t27$/, '.logic.ts')),
          mirrored,
        })
      )
      const path = /^\/\/ specs\/([a-z0-9_/-]+)\.t27\b/.exec(line2)?.[1]
      if (path) bound.set(path, file)
    }
  }

  // Citations: a spec named in code is bound, or known debt. Mirrored specs
  // (checkout byte-copies kept under specs/) are known debt too: the host
  // binds no logic for them, the list only shrinks.
  const mirroredSpecs = (manifest.mirrored ?? [])
    .filter(p => p.startsWith('specs/') && p.endsWith('.t27'))
    .map(p => p.slice('specs/'.length, -'.t27'.length))
  const known = new Set([
    ...(manifest.unbound ?? []),
    ...(manifest.foreign ?? []),
    ...(manifest.citedMissing ?? []),
    ...mirroredSpecs,
  ])
  for (const p of code) {
    if (manifest.hosts.some(h => p.startsWith(h.specDir + '/'))) continue
    const text = read(p)
    for (const [, id] of text.matchAll(CITE)) {
      if (bound.has(id) || known.has(id)) continue
      bad.push({
        spec: `specs/${id}.t27`,
        law: 'cited',
        what: `${p} cites it; bind it (sync-t27-spec.mjs) or name it in scripts/t27-specs.json`,
      })
    }
  }
  for (const id of manifest.unbound ?? [])
    if (bound.has(id))
      bad.push({
        spec: `specs/${id}.t27`,
        law: 'ratchet',
        what: 'bound now: remove it from "unbound"',
      })

  if (t27)
    bad.push(
      ...checkAgainstT27({
        root,
        t27,
        bound,
        bareMirrors,
        manifest,
        run,
        seal,
        noSeal,
      })
    )
  return bad
}

/** The laws that need the t27 checkout: identity, the compiler, the ratchet. */
function checkAgainstT27({
  root,
  t27,
  bound,
  bareMirrors,
  manifest,
  run,
  seal,
  noSeal,
}) {
  const seals = run && seal ? sealsOf(t27) : new Map()
  const bad = []
  if (!existsSync(join(t27, 'specs')))
    return [{ spec: t27, law: 'judge', what: 'not a t27 checkout' }]
  const local = join(t27, 'target', 'release', 't27c')
  const t27c = process.env.T27C || (existsSync(local) ? local : 't27c')
  for (const [id, file] of bound) {
    const theirs = join(t27, 'specs', `${id}.t27`)
    if (!existsSync(theirs)) {
      bad.push({
        spec: file,
        law: 't27-same',
        what: `specs/${id}.t27 is not in the checkout`,
      })
      continue
    }
    if (readFileSync(theirs, 'utf8') !== readFileSync(join(root, file), 'utf8'))
      bad.push({
        spec: file,
        law: 't27-same',
        what: `differs from specs/${id}.t27 in the checkout`,
      })
    try {
      const gen = execFileSync(t27c, ['gen-ts', join(root, file)], {
        encoding: 'utf8',
      })
      if (
        gen !==
        readFileSync(join(root, file.replace(/\.t27$/, '.gen.ts')), 'utf8')
      )
        bad.push({
          spec: file,
          law: 't27c-gen',
          what: 'the compiler writes a different module: re-run sync-t27-spec.mjs',
        })
    } catch (e) {
      bad.push({
        spec: file,
        law: 'judge',
        what: `t27c gen-ts failed: ${String(e.message).slice(0, 120)}`,
      })
    }
    if (run) {
      const answered =
        Boolean(seal) &&
        sealAnswers(
          seals.get(`specs/${id}.t27`),
          readFileSync(join(root, file)),
          seal.standsIn
        )
      if (!seal || seal.compiles(noSeal, answered)) {
        runTally.compiled++
        bad.push(...testReport(t27c, t27, theirs, file))
      } else runTally.sealed++
    }
  }
  // A bare mirror answers with its bytes alone: it IS the checkout's file.
  // No gen, no test-report -- the host binds nothing of it; it keeps the
  // job card of record, and t27c compiles it upstream.
  for (const [id, file] of bareMirrors) {
    const theirs = join(t27, 'specs', `${id}.t27`)
    if (!existsSync(theirs)) {
      bad.push({
        spec: file,
        law: 't27-same',
        what: `specs/${id}.t27 is not in the checkout`,
      })
      continue
    }
    if (readFileSync(theirs, 'utf8') !== readFileSync(join(root, file), 'utf8'))
      bad.push({
        spec: file,
        law: 't27-same',
        what: `differs from specs/${id}.t27 in the checkout`,
      })
  }
  const ours = []
  const walk = d => {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      if (n.isDirectory()) walk(join(d, n.name))
      else if (n.name.endsWith('.t27')) {
        const p = join(d, n.name)
        if (specConsts(readFileSync(p, 'utf8')).get('REPO') === REPO)
          ours.push(relative(join(t27, 'specs'), p).replace(/\.t27$/, ''))
      }
    }
  }
  walk(join(t27, 'specs'))
  const unbound = new Set(manifest.unbound ?? [])
  for (const id of ours)
    if (!bound.has(id) && !bareMirrors.has(id) && !unbound.has(id))
      bad.push({
        spec: `specs/${id}.t27`,
        law: 'ratchet',
        what: 'a spec of this repo, neither bound nor listed: bind it',
      })
  for (const id of unbound)
    if (!ours.includes(id))
      bad.push({
        spec: `specs/${id}.t27`,
        law: 'ratchet',
        what: 'listed as unbound but not a spec of this repo in the checkout',
      })
  for (const id of manifest.citedMissing ?? [])
    if (existsSync(join(t27, 'specs', `${id}.t27`)))
      bad.push({
        spec: `specs/${id}.t27`,
        law: 'ratchet',
        what: 'listed as missing but it exists now: move it',
      })
  return bad
}

/**
 * `t27c test-report`, judged by its TABLE. Measured 2026-09-27: it exits 0
 * with "FAIL 2" in the table -- a gate reading its exit code passes every
 * broken spec. So the counts are read, and a table that cannot be read, or
 * that ran no test, is a failure too.
 */
export function readTestReport(out) {
  const n = key => {
    const m = new RegExp(`^\\s*${key}\\s+(\\d+)\\s*$`, 'm').exec(out)
    return m ? Number(m[1]) : null
  }
  return {
    tests: n('tests'),
    fail: n('FAIL'),
    failed: out
      .split('\n')
      .filter(l => /^\s*FAIL\s{2}\S/.test(l))
      .map(l => l.trim().slice(6)),
  }
}

/*
 * A SEAL ANSWERS FOR A RUN (spec automation/seal-stands-in, scripts/spec/).
 * t27 keeps .trinity/seals/<module>.json for a spec: the sha256 of the bytes
 * it sealed and the tests that ran on them. Measured 2026-10-09: 35 of the
 * 48 vendored specs carried a seal for their exact bytes with passing tests,
 * and `--run` compiled every one of them again (25 s). The decision is the
 * spec's compiled logic; this reads the seals and hashes the file.
 */
export function sealsOf(t27) {
  const dir = join(t27, '.trinity', 'seals')
  const out = new Map()
  if (!existsSync(dir)) return out
  for (const n of readdirSync(dir).filter(x => x.endsWith('.json'))) {
    try {
      const s = JSON.parse(readFileSync(join(dir, n), 'utf8'))
      if (s?.spec_path) out.set(s.spec_path, s)
    } catch {
      /* a seal that does not parse answers for nothing */
    }
  }
  return out
}

export function sealAnswers(seal, bytes, standsIn) {
  const hash = 'sha256:' + createHash('sha256').update(bytes).digest('hex')
  return standsIn(
    Boolean(seal) && seal.spec_hash === hash,
    Number(seal?.tests?.total ?? 0),
    Number(seal?.tests?.failed ?? 0),
    Boolean(seal?.tests?.forced)
  )
}

/* What the last --run did: compiled, or answered by a seal. */
export const runTally = { compiled: 0, sealed: 0 }

function testReport(t27c, t27, spec, file) {
  let out = ''
  try {
    out = execFileSync(
      t27c,
      ['test-report', '--specs-dir', join(t27, 'specs'), spec],
      {
        encoding: 'utf8',
        stdio: 'pipe',
      }
    )
  } catch (e) {
    out = String(e.stdout || '')
    if (!out)
      return [
        {
          spec: file,
          law: 'judge',
          what: `t27c test-report did not run: ${String(e.message).slice(0, 120)}`,
        },
      ]
  }
  const r = readTestReport(out)
  if (r.tests === null || r.fail === null)
    return [
      {
        spec: file,
        law: 'judge',
        what: 'the test-report table could not be read',
      },
    ]
  if (!r.tests)
    return [{ spec: file, law: 't27c-test', what: 'test-report ran no test' }]
  if (r.fail)
    return [
      {
        spec: file,
        law: 't27c-test',
        what: `${r.fail} of ${r.tests} fail: ${r.failed.join('; ')}`,
      },
    ]
  return []
}

// ---- the command --------------------------------------------------------------------

const main = import.meta.url === `file://${process.argv[1]}`
if (main) {
  const args = process.argv.slice(2)
  const at = args.indexOf('--t27')
  const t27 = at >= 0 ? args[at + 1] : null
  let bad
  try {
    const run = args.includes('--run')
    /* The seal's logic is TypeScript (spec automation/seal-stands-in): loaded
     * only for --run, so the offline gate never depends on type stripping. */
    let seal = null
    if (run)
      seal = await import('./spec/seal-stands-in.logic.ts').catch(e => {
        console.error(
          `t27 specs: seals not read (${String(e.message).slice(0, 80)}); compiling every spec`
        )
        return null
      })
    bad = checkRepo({ t27, run, seal, noSeal: args.includes('--no-seal') })
    if (run)
      console.error(
        `t27 specs: --run compiled ${runTally.compiled}, ${runTally.sealed} answered by their seals${args.includes('--no-seal') ? ' (--no-seal)' : ''}`
      )
  } catch (e) {
    console.error(`t27 specs: could not judge: ${e.message}`)
    process.exit(2)
  }
  const judge = bad.filter(b => b.law === 'judge')
  for (const b of bad) console.error(`${b.spec}: [${b.law}] ${b.what}`)
  const manifest = readManifest()
  const n = manifest.hosts.reduce(
    (s, h) =>
      s +
      readdirSync(join(ROOT, h.specDir)).filter(x => x.endsWith('.t27')).length,
    0
  )
  if (!bad.length) {
    console.log(
      `t27 specs: ${n} bound, every law holds${t27 ? ' (and against the t27 checkout)' : ''}; ${manifest.unbound.length} of this repo still unbound`
    )
    process.exit(0)
  }
  process.exit(judge.length === bad.length ? 2 : 1)
}
