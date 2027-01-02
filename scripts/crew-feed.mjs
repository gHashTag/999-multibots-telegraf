#!/usr/bin/env node
/**
 * tri crew-feed: one turn of the endless cycle. Law: automation/crew-feed.t27.
 *
 *   tri crew-feed            look at the past work, then give out broken specs
 *   tri crew-feed --dry      the same look, no task is added and nothing stops
 *   tri crew-feed install    copy this turn beside the desk, start it at login
 *   tri crew-feed remove     take that start away again
 *
 * It asks no model and writes into no repository: the desk does, in branches
 * of its own. CREW_DESK is the folder with crew.json, CREW_BIN its command.
 */
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import * as law from './spec/crew-feed.gen.ts'
import { broke, green, itch, room } from './spec/crew-feed.logic.ts'

const HERE = import.meta.dirname
const HOME = join(homedir(), '.t27-crew')
const DESK = process.env.CREW_DESK ?? join(homedir(), 'src/t27-desk')
const BIN =
  process.env.CREW_BIN ?? join(HOME, 'release/packages/t27-crew/bin/tri-crew')
const TREE = process.env.CREW_LOOK ?? join(HOME, 'queen-look')
const STATE = process.env.CREW_FEED_STATE ?? join(HOME, 'queen-feed.json')
const say = s => console.log(`${new Date().toISOString().slice(0, 19)} ${s}`)
const run = (cmd, args, cwd = DESK, ms = 120_000) => {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: ms })
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}
const must = r => {
  if (!r.ok) throw new Error(r.out.trim().slice(0, 300) || 'no answer')
  return r.out
}
const git = (...a) => must(run('git', a)).trim()
const crew = (...a) => must(run(process.execPath, [BIN, ...a]))

/** What the report of t27c says about one spec. */
export function read(out) {
  const n = k =>
    Number(new RegExp(`^\\s+${k}\\s+(\\d+)\\s*$`, 'm').exec(out)?.[1] ?? 0)
  return {
    /** A tool that is missing or too slow says nothing, and nothing is not red. */
    told: /^\s+(?:BLOCKED\b|(?:pass|FAIL)\s+\d)/m.test(out),
    blocked: /^\s+BLOCKED\b/m.test(out),
    passed: n('pass'),
    failed: n('FAIL'),
    why: /^\s+BLOCKED\s+(.+)$/m.exec(out)?.[1]?.slice(0, 200) ?? '',
  }
}
const report = file =>
  read(run('t27c', ['test-report', file], TREE, law.ONE_S * 1000).out)

/**
 * The repository's own gate of who may write where, built once a turn. A path it
 * closes for an agent would be refused at every commit, round after round.
 */
const GATE = 'gen/c/policy/vf_write_gate.c'
function mayWrite() {
  if (!existsSync(join(TREE, GATE))) return () => true
  const bin = join(mkdtempSync(join(tmpdir(), 'feed-gate-')), 'gate')
  const main = `#include "${GATE}"
#include <stdio.h>
int main(void){static char b[1<<16],o[1<<16];unsigned n=check_vf_writes((uint8_t*)b,fread(b,1,sizeof b,stdin),(uint8_t*)o,sizeof o-1);return n!=0;}
`
  const made = spawnSync('cc', ['-w', '-I', '.', '-x', 'c', '-o', bin, '-'], {
    cwd: TREE,
    input: main,
  })
  if (made.status !== 0) throw new Error(`${GATE} was not built`)
  return file =>
    spawnSync(bin, [], { input: `agent\n--\nM\t${file}\n` }).status === 0
}

/** The state and the paths of every task the desk has ever had. */
export const tasksOf = board =>
  [
    ...board.matchAll(/^ *\d+ +(\w+) +\S+ +.*?(?:\[([^\]]+)\])?(?: +\w+)?$/gm),
  ].map(m => ({ state: m[1], paths: (m[2] ?? '').split(', ').filter(Boolean) }))

const plist = join(homedir(), 'Library/LaunchAgents/ai.t27.crew-feed.plist')
const launch = (...a) => spawnSync('launchctl', a, { encoding: 'utf8' })
const me = `gui/${process.getuid?.()}`

function install() {
  const to = join(HOME, 'feed')
  mkdirSync(join(to, 'spec'), { recursive: true })
  copyFileSync(join(HERE, 'crew-feed.mjs'), join(to, 'crew-feed.mjs'))
  for (const f of ['crew-feed.gen.ts', 'crew-feed.logic.ts'])
    copyFileSync(join(HERE, 'spec', f), join(to, 'spec', f))
  const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const env = {
    PATH: [
      dirname(process.execPath),
      join(HOME, 'tools'),
      join(HOME, 'tools/zig'),
      '/usr/local/bin:/usr/bin:/bin',
    ].join(':'),
    CREW_DESK: DESK,
    CREW_BIN: realpathSync(BIN),
  }
  writeFileSync(
    plist,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>ai.t27.crew-feed</string>
<key>ProgramArguments</key><array><string>${xml(process.execPath)}</string><string>${xml(join(to, 'crew-feed.mjs'))}</string></array>
<key>EnvironmentVariables</key><dict>${Object.entries(env)
      .map(([k, v]) => `<key>${k}</key><string>${xml(v)}</string>`)
      .join('')}</dict>
<key>StartInterval</key><integer>${law.EVERY_MIN * 60}</integer>
<key>RunAtLoad</key><true/>
<key>ProcessType</key><string>Background</string>
<key>StandardOutPath</key><string>${xml(join(HOME, 'feed.log'))}</string>
<key>StandardErrorPath</key><string>${xml(join(HOME, 'feed.log'))}</string>
</dict></plist>
`
  )
  launch('bootout', me, plist)
  const r = launch('bootstrap', me, plist)
  say(
    r.status === 0
      ? `a turn every ${law.EVERY_MIN} minutes, log ${join(HOME, 'feed.log')}`
      : `NOT started: ${r.stderr.trim()}`
  )
  return r.status
}

function turn(dry) {
  const state = existsSync(STATE)
    ? JSON.parse(readFileSync(STATE, 'utf8'))
    : { green: {}, next: 0 }
  const keep = () => {
    writeFileSync(`${STATE}.tmp`, JSON.stringify(state, null, 1))
    renameSync(`${STATE}.tmp`, STATE)
  }
  const head = git('rev-parse', law.INTEGRATION ?? 'crew/integration')
  if (!existsSync(TREE)) git('worktree', 'add', '-q', '--detach', TREE, head)
  must(run('git', ['checkout', '-q', '--detach', head], TREE))

  // 1. The past first: what was accepted stays green.
  const base = git('merge-base', 'origin/master', head)
  for (const f of Object.keys(state.green))
    if (!existsSync(join(TREE, f))) delete state.green[f]
  const files = git(
    'diff',
    '--name-only',
    '--diff-filter=d',
    base,
    head,
    '--',
    'specs'
  )
    .split('\n')
    .filter(f => f.endsWith('.t27'))
  if (state.head !== head)
    for (const f of files) {
      const r = report(f)
      if (!r.told) throw new Error(`t27c said nothing about ${f}`)
      const now = green(r.blocked, r.passed, r.failed)
      if (broke(Boolean(state.green[f]), now)) {
        say(`RED ${f} was green and is not: ${r.why || `${r.failed} failed`}`)
        if (!dry) crew('halt', `${f} was green before ${head.slice(0, 9)}`)
        return 1
      }
      if (now) state.green[f] = head.slice(0, 9)
    }
  state.head = head
  say(`past work: ${Object.keys(state.green).length} specs stay green`)

  // What was seen is kept before anything is handed out: a desk that refuses
  // one task must not make every later turn stumble over the same spec.
  if (!dry) keep()

  // 2. Then the next itch, when the desk has room.
  const tasks = tasksOf(crew('board'))
  const known = new Set(tasks.flatMap(t => t.paths))
  let left = room(tasks.filter(t => law.TAKES_ROOM.includes(t.state)).length)
  if (!left) say('the desk is full')
  const all = git('ls-tree', '-r', '--name-only', head, 'specs')
    .split('\n')
    .filter(f => f.endsWith('.t27'))
  const until = Date.now() + law.LOOK_S * 1000
  const open = mayWrite()
  let looked = 0
  let steps = 0
  while (
    left &&
    looked < law.LOOK_MAX &&
    steps++ < all.length &&
    Date.now() < until
  ) {
    const f = all[state.next % all.length]
    state.next = (state.next + 1) % all.length
    if (known.has(f) || !open(f)) continue
    looked++
    const r = report(f)
    if (!r.told || !itch(r.blocked, r.failed, false)) continue
    left--
    if (!dry) keep()
    say(`itch ${f}: ${r.why || `${r.failed} tests are red`}`)
    if (!dry)
      crew(
        'add',
        `${f.split('/').at(-1).replace('.t27', '')} ${r.blocked ? 'compiles' : 'is green'}`,
        '--brief',
        [
          `The spec ${f} ${r.blocked ? 'does not compile' : 'has red tests'}. Make it compile and make every test in it run green.`,
          `See the error and the result, as often as you like: t27c test-report --verbose ${f}`,
          'Laws:',
          ...law.BRIEF.map(l => `- ${l}`),
          `What is known: ${r.why || `${r.failed} tests are red`}`,
        ].join('\n'),
        '--paths',
        f,
        '--checks',
        'spec',
        '--milestone',
        law.MILESTONE
      )
  }
  say(`looked at ${looked} of ${all.length} specs, next is ${state.next}`)
  if (!dry) keep()
  return 0
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  const what = process.argv[2]
  try {
    if (what === 'install') process.exit(install())
    if (what === 'remove') {
      launch('bootout', me, plist)
      rmSync(plist, { force: true })
      say('the turn does not start any more')
      process.exit(0)
    }
    process.exit(turn(what === '--dry'))
  } catch (e) {
    say(`NOT DONE: ${e.message}`)
    process.exit(2)
  }
}
