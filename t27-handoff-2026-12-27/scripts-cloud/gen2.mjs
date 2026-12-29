import { readFileSync, writeFileSync } from 'node:fs'
const S = '/home/claude/w/apps/website',
  D = '/home/claude/vt/apps/vibee-editor/packages/vibee-atoms/src/spec/'
const { loadCompiler, verdictOf } = await import(
  S + '/scripts/agents-from-specs.mjs'
)
const { runSpec } = await import(S + '/public/play/t27run.js')
const c = await loadCompiler(readFileSync(S + '/public/t27/t27_compiler.wasm'))
const n = process.argv[2],
  a = c(readFileSync(D + n + '.t27', 'utf8'))
const r = runSpec(a.ast)
console.log(
  verdictOf(a),
  'tests',
  r.pass,
  r.fail,
  r.skip,
  (a.typecheck?.errors ?? []).slice(0, 4)
)
const t =
  typeof a.targets.ts === 'string'
    ? a.targets.ts
    : (a.targets.ts.code ?? a.targets.ts.text)
if (process.argv[3] === 'cmp') {
  const w = readFileSync(D + n + '.gen.ts', 'utf8')
  console.log('same', w === t, w.length, t.length)
  console.log(t.slice(0, 300))
} else writeFileSync(D + n + '.gen.ts', t)
