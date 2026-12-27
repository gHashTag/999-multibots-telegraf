#!/usr/bin/env node
/**
 * One run of everything that has to be green before a release.
 *
 * WHY. GitHub Actions does not run in this repository: jobs fail within
 * seconds with "The job was not started because recent account payments have
 * failed or your spending limit needs to be increased", and the last
 * successful run was 2026-06-02. While that holds there is nothing to check a
 * "green CI" claim against, and broken steps pile up unseen: bare `bun test`
 * was exiting 1 on 548 failures and `prettier --check` was failing on 456
 * files, both for months.
 *
 * This script reproduces the set locally and judges by EXIT CODE only, never
 * by grepping output — that had already produced two false greens in this
 * work (a pattern that matched the wrong thing, and an exit code taken from
 * the last command of a pipeline).
 *
 * A failing step does NOT abort the run. Otherwise the first error hides
 * everything after it, and each fix reveals one more problem instead of the
 * whole list. The exit code is non-zero if any step failed.
 */
'use strict'

const { spawnSync } = require('child_process')

const STEPS = [
  ['typecheck', 'bun', ['run', 'typecheck']],
  ['lint', 'bun', ['run', 'lint']],
  ['prettier', 'bunx', ['prettier', '--check', 'src/**/*.ts']],
  ['build', 'bun', ['run', 'build']],
  ['check:dead-domain', 'bun', ['run', 'check:dead-domain']],
  ['check:events', 'bun', ['run', 'check:events']],
  ['check:player-types', 'bun', ['run', 'check:player-types']],
  ['check:kit', 'npm', ['run', '-s', 'check:kit']],
  ['check:t27-specs', 'node', ['scripts/check-t27-specs.mjs']],
  ['security:scan', 'bun', ['run', 'security:scan']],
  // npm, not bun: the image installs with `npm install` from package-lock.json
  // (Dockerfile). `bun audit` read bun.lock, untouched since 2026-10-02, and
  // failed for tinypool -- pulled by the vitest 3 that lock still named, while
  // the tree runs vitest 5 and has no tinypool at all (2026-10-09).
  ['audit', 'npm', ['audit', '--audit-level=critical']],
  ['test:bun', 'bun', ['run', 'test:bun']],
  ['test:player', 'bun', ['run', 'test:player']],
  ['test:vitest', 'bun', ['run', 'test:vitest']],
  ['test-gate', 'node', ['scripts/test-gate.cjs']],
  // Every phone stand in a real Chromium at 390 ru/en and 320 ru (tri shot
  // all). jsdom has no layout: a list 478px wide in a 390px screen, a 20px
  // link and a palette nobody could open all passed every step above. Exit 2
  // ("not measured" -- no browser, a stand that never reached its state) is
  // a FAIL here, not a skip: the story-palette stand measured nothing for
  // days after #3242 hid its panel, and no run said so (2026-10-02).
  ['phone-shots', 'node', ['bin/helpers/shot.mjs', 'all']],
  // Every browser_* tool in the agent registry has a `tri browser` case. No
  // key, no network: it reads two files. On 2026-10-03 four of thirteen tools
  // had none, and the only way to try them by hand was a raw JSON call.
  ['browser-cover', 'bash', ['bin/helpers/b.sh', '.', 'cover']],
]

// One step is a known flake, not a code signal: test:bun runs its files under a
// single concurrent bun process that share the lazy supabase Proxy singleton and
// process.env, and a rare race makes an ai-models `.rejects.toThrow()` assertion
// mis-fire — the gate then prints "FAILED: 1 of 13" though nothing is broken
// (measured ~1 flake in 10 runs; isolation and a re-run are always green). Re-run
// it ONCE on failure so the flake does not false-red the whole gate and send the
// next reader chasing a phantom regression. This hides nothing: a real break
// reproduces on the re-run and the exit code below still fails. Judged by exit
// code, like every other step — never by grepping output.
//
// `audit` is flaky for a different reason: `npm audit` queries the registry over
// the network, and a slow or unreachable registry makes it hang (~30s) and exit
// non-zero — observed once mid-session, then passing in 0.4s with 0 critical on
// the immediate re-run. Same treatment: retry once. A real critical advisory is
// persistent and still fails the re-run, so nothing is masked.
//
// `phone-shots` starts a Vite server and a browser per stand; on a loaded
// machine (load ~675 on 8 cores, measured) a page can miss its 30s goto and
// read as "not measured". Retry once: a real red is the same pixels twice.
const FLAKY_RETRY = new Set(['test:bun', 'audit', 'phone-shots'])

// Preflight: a node_modules that has become a symlink to itself makes every
// step below fail to spawn (exit -1 in 0.0s) — thirteen false failures for one
// broken link. Name it here instead of letting the gate blame the code. This
// only reads (findSelfLoops), it does not repair: a gate that checks must not
// silently mutate. The one-line fix is printed; the loop's own preflight runs
// it automatically.
const { findSelfLoops } = require('./heal-node-modules.cjs')
const selfLoops = findSelfLoops(process.cwd())
if (selfLoops.length) {
  console.error('\nnode_modules is a symlink to itself — the gate cannot run.')
  console.error('(This is an environment fault, not a code failure.)\n')
  for (const { dir } of selfLoops) {
    console.error(`  ${dir === '.' ? '' : dir + '/'}node_modules -> itself`)
  }
  console.error(
    '\nRepair, then re-run:\n  node scripts/heal-node-modules.cjs\n'
  )
  process.exit(3)
}

/*
 * Preflight: THE ROOT INSTALL DOES NOT COVER THE WHOLE REPOSITORY.
 *
 * The root package.json declares no `workspaces`, so `bun install` at the top
 * leaves apps/vibee-editor/render and apps/vibee-editor/player without any
 * node_modules of their own. Nothing says so. What happens instead:
 *
 *   test-gate     25 render test files fail to LOAD (`Cannot find package
 *                 'undici'`) and the gate reports 88 REGRESSIONS -- 28% of the
 *                 snapshot, blamed on code that was never run. Measured
 *                 2026-09-20; after installing render the same tree reported 1.
 *   test:player   `npx --no-install vitest` has no vitest to find.
 *
 * A number that large reads as a catastrophe and sends the next person hunting
 * a break that does not exist. Name the cause here, before any step runs. This
 * only reads -- a gate that checks must not silently install.
 */
const fs = require('fs')
const path = require('path')
const SUBPROJECTS = [
  ['apps/vibee-editor/render', 'test-gate, test:vitest'],
  ['apps/vibee-editor/player', 'test:player'],
]
const uninstalled = SUBPROJECTS.filter(
  ([dir]) => !fs.existsSync(path.join(process.cwd(), dir, 'node_modules'))
)
if (uninstalled.length) {
  console.error('\nA sub-project has no dependencies installed.')
  console.error(
    '(The root package.json has no "workspaces": a root install does NOT reach these.)\n'
  )
  for (const [dir, steps] of uninstalled) {
    console.error(`  ${dir}/node_modules missing — needed by ${steps}`)
  }
  console.error('\nInstall, then re-run:')
  for (const [dir] of uninstalled) console.error(`  (cd ${dir} && bun install)`)
  console.error(
    '\nWithout this the gate reports test files it never loaded as regressions.\n'
  )
  process.exit(3)
}

/*
 * Preflight: DECLARED, BUT NOT INSTALLED.
 *
 * A worktree's node_modules is usually a link to the main checkout's, which is
 * installed for whatever branch THAT checkout is on. On 2026-10-03 it sat on a
 * branch 2634 commits behind main: four declared packages were absent, and
 * typecheck failed on TS2307 'redis' in every linked tree -- read as a debt of
 * main when it was neither main nor the code. This WARNS and runs on: steps
 * that do not touch the absent packages still say something true. The same
 * names are repeated next to the failures at the end.
 */
const { absentFrom, installDrift, driftLine } = require('./deps-absent.cjs')
const TREES = ['.', ...SUBPROJECTS.map(([dir]) => dir)]
const absent = TREES.map(dir => [
  dir,
  absentFrom(path.join(process.cwd(), dir)),
]).filter(([, names]) => names.length)
// The same fault a day earlier: the linked install declares other packages
// or versions than this tree, while nothing is absent and every gate is green.
const drift = TREES.map(dir => [
  dir,
  installDrift(path.join(process.cwd(), dir)),
]).filter(([, d]) => d)
const absentReport = () => {
  if (absent.length) {
    console.error(
      'Declared but not installed (an install fault, not the code):'
    )
    for (const [dir, names] of absent)
      console.error(`  ${dir}: ${names.join(' ')}`)
  }
  if (drift.length) {
    console.error("Linked install is another checkout's package.json:")
    for (const [dir, d] of drift) console.error(`  ${dir}: ${driftLine(d)}`)
  }
  console.error(
    "  A linked node_modules follows the main checkout's branch: `tri deps` names it.\n"
  )
}
if (absent.length || drift.length) {
  console.error('')
  absentReport()
}

const results = []
const runStep = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'pipe', encoding: 'utf8' })
  // A command that could not start is NOT a pass. spawnSync reports
  // status === null in that case; without this branch a missing bun would
  // read as a green step.
  const code = r.error ? -1 : r.status === null ? -1 : r.status
  return { code, out: (r.stdout || '') + (r.stderr || '') }
}
for (const [name, cmd, args] of STEPS) {
  process.stdout.write(`... ${name}`)
  const started = Date.now()
  let { code, out } = runStep(cmd, args)
  let retried = false
  if (code !== 0 && FLAKY_RETRY.has(name)) {
    retried = true
    ;({ code, out } = runStep(cmd, args))
  }
  const secs = ((Date.now() - started) / 1000).toFixed(1)
  results.push({ name, code, secs, out })
  const mark = code === 0 ? 'OK  ' : 'FAIL'
  const note = retried
    ? code === 0
      ? ' (flaked, green on re-run)'
      : ' (failed on re-run too)'
    : ''
  process.stdout.write(`\r${mark} ${name} (${secs}s)${note}\n`)
}

const failed = results.filter(r => r.code !== 0)
if (failed.length) {
  console.error(`\nFAILED: ${failed.length} of ${results.length} steps\n`)
  for (const f of failed) {
    console.error(`--- ${f.name} (exit ${f.code}) ---`)
    console.error(f.out.split('\n').filter(Boolean).slice(-12).join('\n'))
    console.error('')
  }
  if (absent.length || drift.length) absentReport()
  process.exit(1)
}

console.log(`\nAll ${results.length} steps green`)
