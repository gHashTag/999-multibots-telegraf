import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { LAW, readSpec, runSpecTests, specPath } from '../src/spec.mjs'
import {
  cleanPath,
  inside,
  nextState,
  openStore,
  overlap,
  terminal,
} from '../src/store.mjs'
import { findPlan } from '../src/loop.mjs'

const desk = now =>
  openStore(mkdtempSync(join(tmpdir(), 'law-')), {
    config: {
      agents: { ada: { cmd: ['x'] }, dsh: { socket: '/x' } },
      checks: { ok: ['x'] },
    },
    now,
  })
const T = (p, more = {}) => ({
  title: p,
  brief: 'b',
  paths: [p],
  checks: ['ok'],
  ...more,
})

test('the asserts of both specs hold', () => {
  for (const s of ['crew-desk', 'kit-controls']) {
    const r = runSpecTests(specPath(s))
    assert.ok(r.length >= 5)
    assert.deepEqual(
      r.filter(x => !x.ok),
      []
    )
  }
})
test('readSpec reads every spec of the package, mcp.t27 trailing commas and all', () => {
  const dir = new URL('../specs/', import.meta.url)
  const files = readdirSync(dir)
    .filter(f => f.endsWith('.t27'))
    .sort()
  assert.ok(files.includes('mcp.t27'), 'mcp.t27 is a spec the crew ships')
  const specs = {}
  for (const f of files) {
    const at = new URL(f, dir)
    const spec = readSpec(at)
    specs[f] = spec
    const declared = [
      ...readFileSync(at, 'utf8').matchAll(/^\s*pub const (\w+)\s*:/gm),
    ].map(m => m[1])
    assert.deepEqual(
      Object.keys(spec).sort(),
      [...declared].sort(),
      `${f}: readSpec lost or invented a constant`
    )
  }
  const mcp = specs['mcp.t27']
  assert.equal(Object.keys(mcp).length, 22, 'mcp.t27 declares 22 constants')
  assert.equal(mcp.CURRENT_CONDUCTOR_TOOLS.length, 6)
  assert.equal(mcp.CURRENT_WORKER_TOOLS.length, 4)
  assert.equal(mcp.ADDED_CONDUCTOR_TOOLS.length, 6)
  assert.equal(mcp.TARGET_TOOLS.length, 16)
  assert.deepEqual(
    [...mcp.TARGET_TOOLS].sort(),
    [
      ...mcp.CURRENT_CONDUCTOR_TOOLS,
      ...mcp.CURRENT_WORKER_TOOLS,
      ...mcp.ADDED_CONDUCTOR_TOOLS,
    ].sort(),
    'TARGET_TOOLS is the current door plus the six added tools'
  )
  // the file that used to throw really has trailing commas
  assert.match(readFileSync(new URL('mcp.t27', dir), 'utf8'), /,\s*\]/)
})

test('readSpec accepts the T27 sugar JSON.parse rejects: trailing commas, comments, single quotes', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'spec-')), 'sugar.t27')
  writeFileSync(
    f,
    [
      'module automation::sugar {',
      "  ; the bot's own entry point never starts it",
      '  pub const A : [2]str = [',
      '      "a", // first',
      '      "b" /* last */,',
      '  ];',
      "  pub const B : str = 'x y';",
      '  pub const C : [2][2]str = [',
      '      ["1", "2"],',
      '      ["3", "4"],',
      '  ];',
      '}',
    ].join('\n')
  )
  const spec = readSpec(f)
  assert.deepEqual(spec.A, ['a', 'b'])
  assert.equal(spec.B, 'x y')
  assert.deepEqual(spec.C, [
    ['1', '2'],
    ['3', '4'],
  ])
})

test('readSpec names the constant when a value cannot be read, instead of the file', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'spec-')), 'broken.t27')
  writeFileSync(
    f,
    'pub const A : [1]str = ["a"];\npub const B : [2]str = ["b"\n'
  )
  assert.throws(() => readSpec(f), /B: not a T27 constant JSON value/)
})

test('a spec that lies about its length, or holds nothing, is refused', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'spec-')), 'x.t27')
  writeFileSync(f, 'pub const A : [3]str = ["a", "b"];\n')
  assert.throws(() => readSpec(f), /declared 3, holds 2/)
  writeFileSync(f, 'nothing\n')
  assert.throws(() => readSpec(f), /no constants/)
})
test('readSpec reads a constant of more than one dimension and refuses a short row', () => {
  const spec = readSpec(specPath('kit-controls'))
  assert.equal(spec.LOOK_PRIMARY.length, 3)
  assert.deepEqual(
    spec.LOOK_PRIMARY.map(row => row.length),
    [3, 3, 3],
    'LOOK_PRIMARY is a [3][3] table and must not vanish from the spec'
  )
  assert.equal(spec.VARS.length, 12)
  assert.ok(spec.VARS.every(row => row.length === 2))

  const f = join(mkdtempSync(join(tmpdir(), 'spec-')), 'x.t27')
  writeFileSync(f, 'pub const A : [2][2]str = [["a", "b"]];\n')
  assert.throws(() => readSpec(f), /declared 2×2/)

  // The assert that used to throw: the look rule must be evaluable at all.
  const r = runSpecTests(specPath('kit-controls'))
  assert.ok(r.some(x => x.assert.includes('LOOK_PRIMARY')))
  assert.deepEqual(
    r.filter(x => !x.ok),
    []
  )
})
test('the table: every row names known states, every living state is reachable and has a way out', () => {
  for (const s of [...LAW.FROM, ...LAW.TO]) assert.ok(LAW.STATES.includes(s))
  const seen = new Set([LAW.INITIAL])
  for (let n = 0; n < LAW.RULES; n++)
    LAW.FROM.forEach((f, i) => seen.has(f) && seen.add(LAW.TO[i]))
  assert.deepEqual([...seen].sort(), [...LAW.STATES].sort())
  for (const s of LAW.STATES)
    for (const e of new Set(LAW.EVENT))
      if (terminal(s))
        assert.equal(
          nextState(s, e, { may_retry: true, free_paths: true }),
          null
        )
  for (const s of LAW.STATES.filter(s => !terminal(s)))
    assert.equal(nextState(s, 'stop'), 'stopped')
  assert.equal(
    nextState('working', 'passed'),
    null,
    'nobody is done without a check'
  )
  assert.equal(nextState('checking', 'red', { may_retry: true }), 'queued')
  assert.equal(nextState('checking', 'red'), 'waiting')
  assert.equal(nextState('queued', 'claim'), null)
})
test('paths: what leaves the repository is refused, a common start of a name is not a common folder', () => {
  for (const p of [
    '../x',
    'a/../../b',
    '/etc',
    'C:\\x',
    'a/*',
    '.git/config',
    'a/.GIT/x',
    '',
    ' ',
    null,
  ])
    assert.throws(() => cleanPath(p))
  assert.equal(cleanPath('./src//pages/'), 'src/pages')
  assert.equal(cleanPath('./'), '.')
  assert.ok(inside('src/a.ts', 'src'))
  assert.ok(!inside('src2/a.ts', 'src'))
  assert.ok(inside('SRC/a.ts', 'src'))
  assert.ok(overlap(['src/a'], ['src']))
  assert.ok(overlap(['.'], ['x']))
  assert.ok(!overlap(['src/a'], ['src/ab']))
})
test('two tasks with common paths never run together, others do, up to the limit', () => {
  const s = desk(),
    g = s.addGoal('g').id
  for (const p of ['src', 'src/a', 'docs', 'lib', 'bin']) s.addTask(g, T(p))
  const got = ['w1', 'w2', 'w3', 'w4'].map(
    worker => s.claim({ worker })?.paths[0]
  )
  assert.deepEqual(got, ['src', 'docs', 'lib', undefined])
  assert.equal(s.claim({ worker: 'w1' }), null, 'one agent, one task')
  s.close()
})
test('order: a task waits for the ones before it; a plan is written whole or not at all', () => {
  const s = desk(),
    g = s.addGoal('g').id
  assert.throws(
    () => s.addPlan(g, [T('a'), T('b', { checks: ['no such'] })]),
    /no check/
  )
  assert.equal(s.tasks().length, 0)
  assert.throws(
    () => s.addPlan(g, [T('a', { after: [2] }), T('b')]),
    /not an earlier/
  )
  s.addPlan(g, [T('a'), T('b', { after: [1] })])
  const a = s.claim({ worker: 'w' })
  assert.equal(s.claim({ worker: 'v' }), null)
  s.submit(a.id, a.lease)
  s.judge(a.id, 'passed', 'ok')
  assert.equal(s.claim({ worker: 'v' }).title, 'b')
  s.close()
})
test('what may not be given', () => {
  const s = desk(),
    g = s.addGoal('g').id,
    bad = (x, re) => assert.throws(() => s.addTask(g, x), re)
  bad(T('a', { checks: [] }), /at least one check/)
  bad(T('a', { paths: [] }), /names its paths/)
  bad(T('a', { agent: 'zed' }), /no agent/)
  bad(T('a', { kind: 'x' }), /kind/)
  bad(T('a', { gate: 'x' }), /gate/)
  bad(T('a', { kind: 'read' }), /holds no paths/)
  bad(T('a', { title: '' }), /title/)
  bad(T('a', { brief: '' }), /brief/)
  bad(T('a', { agent: 'dsh' }), /only read/)
  bad(T('a', { paths: 'a' }), /a list/)
  bad(
    T('a', { paths: Array.from({ length: 25 }, (_, i) => `p${i}`) }),
    /at most 24/
  )
  bad(T('a', { agent: 'constructor' }), /no agent/)
  assert.throws(() => s.addGoal(''), /goal/)
  assert.throws(() => s.addTask(99, T('a')), /no goal/)
  assert.throws(() => s.addPlan(g, []), /a plan/)
  const t = s.addTask(g, T('a'))
  s.stop(t.id)
  bad(T('b', { after: [t.id] }), /was stopped/)
  for (let i = 0; i < 11; i++) s.addTask(g, T(`q${i}`))
  bad(T('z'), /at most 12/)
  s.close()
})
test('a gated task is born waiting and only an answer lets it go', () => {
  const s = desk(),
    t = s.addTask(s.addGoal('g').id, T('a', { gate: 'delete' }))
  assert.equal(t.state, 'waiting')
  assert.equal(s.claim({ worker: 'w' }), null)
  s.reply(t.id, '')
  assert.equal(s.claim({ worker: 'w' }).id, t.id)
  s.close()
})
test('silence: the task is taken back, the old lease is dead, the fourth loss goes to the owner', () => {
  let clock = 1000
  const s = desk(() => clock),
    t = s.addTask(s.addGoal('g').id, T('a'))
  const a = s.claim({ worker: 'w', ttl: 60 })
  clock += 59000
  assert.equal(s.sweep().length, 0)
  s.beat(t.id, a.lease, 60)
  clock += 59000
  assert.equal(s.sweep().length, 0)
  clock += 2000
  assert.equal(s.sweep()[0].state, 'queued')
  const b = s.claim({ worker: 'v', ttl: 60 })
  for (const f of [
    () => s.submit(t.id, a.lease),
    () => s.beat(t.id, a.lease),
    () => s.ask(t.id, a.lease, 'q'),
    () => s.fail(t.id, a.lease, 'x'),
    () => s.submit(t.id, undefined),
  ])
    assert.throws(f, /not yours/)
  assert.notEqual(a.lease, b.lease)
  clock += 61000
  s.sweep()
  s.claim({ worker: 'w', ttl: 60 })
  clock += 61000
  assert.equal(s.sweep()[0].state, 'waiting')
  assert.equal(s.reply(t.id, 'again').tries, 0)
  s.close()
})
test('a lesson becomes a rule by a press only, and there is an end to rules', () => {
  const s = desk()
  for (let i = 0; i < 5; i++) s.lesson('x', 'X')
  assert.equal(s.lessons()[0].seen, 5)
  assert.equal(s.rules().length, 0)
  for (let i = 0; i < 12; i++) {
    s.lesson(`r${i}`, 'R')
  }
  for (const l of s.lessons().slice(0, 12)) s.setRule(l.id, true)
  assert.throws(() => s.setRule(s.lessons().at(-1).id, true), /at most 12/)
  assert.throws(() => s.setRule(999, true), /no lesson/)
  s.close()
})
test('one loop at a time, and a dead one does not hold the door for ever', () => {
  let clock = 1
  const s = desk(() => clock)
  assert.ok(s.lock('a'))
  assert.ok(!s.lock('b'))
  s.unlock('b')
  assert.ok(!s.lock('b'))
  clock += 61000
  assert.ok(s.lock('b'))
  s.unlock('b')
  assert.ok(s.lock('a'))
  s.close()
})
test('a plan is found in talk, and talk alone is not a plan', () => {
  assert.equal(
    findPlan('Sure [1]:\n```json\n[{"title":"a"}]\n```\nDone [ok]')[0].title,
    'a'
  )
  for (const x of ['no', '[]', '[1,2]', '[{"a":1}]', '['.repeat(5000)])
    assert.equal(findPlan(x), null)
})
test('colours and radii of the screens come from the kit only', () => {
  for (const f of ['app.css', 'app.js', 'dust.js', 'index.html']) {
    const s = readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8')
    assert.doesNotMatch(s, /#[0-9a-f]{3,8}\b(?!sky)|rgba?\(|hsl/i, f)
  }
})
test('both languages say everything', async () => {
  const text = readFileSync(
      new URL('../web/words.js', import.meta.url),
      'utf8'
    ),
    { both } = await import(
      `data:text/javascript,${encodeURIComponent(text.replace('navigator.language', "'en'"))}`
    )
  assert.deepEqual(Object.keys(both.RU).sort(), Object.keys(both.EN).sort())
  const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8')
  for (const [, k] of app.matchAll(/\bt\('(\w+)'/g)) assert.ok(both.EN[k], k)
})
test('code is English: no Cyrillic outside of the words', () => {
  for (const f of [
    'src/loop.mjs',
    'src/store.mjs',
    'src/git.mjs',
    'src/mcp.mjs',
    'src/github.mjs',
    'src/server.mjs',
    'src/cli.mjs',
    'src/desk.mjs',
    'web/app.js',
    'web/dust.js',
    'specs/crew-desk.t27',
  ])
    assert.doesNotMatch(
      readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'),
      /[\u0400-\u04ff]/,
      f
    )
})

test('the look comes from the one kit of the app, there is no copy of it here', async () => {
  const { existsSync } = await import('node:fs'),
    { specPath: at } = await import('../src/spec.mjs')
  assert.match(at('kit-controls'), /vibee-atoms\/src\/spec\/kit-controls\.t27$/)
  assert.equal(
    existsSync(new URL('../specs/kit-controls.t27', import.meta.url)),
    false
  )
})

test('crew.json of the main folder is first; when it has none, the folder of the command says it', async () => {
  const { openDesk } = await import('../src/desk.mjs'),
    { newRepo, sh: git } = await import('./help.mjs'),
    { join: j } = await import('node:path'),
    fs = await import('node:fs')
  const r = newRepo(),
    side = j(r.root, 'side'),
    said = async from => {
      const d = await openDesk(from, { home: r.home })
      d.store.close()
      return Object.keys(d.config.agents)
    }
  try {
    fs.rmSync(j(r.repo, 'crew.json'), { force: true })
    git(r.repo, 'worktree', 'add', '-q', '-b', 'side', side)
    fs.writeFileSync(j(side, 'crew.json'), '{"agents":{"side":{}}}')
    assert.deepEqual(await said(side), ['side'])
    fs.writeFileSync(j(r.repo, 'crew.json'), '{"agents":{"main":{}}}')
    assert.deepEqual(await said(side), ['main'])
  } finally {
    r.clean()
  }
})
