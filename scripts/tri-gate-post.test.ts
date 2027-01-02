/**
 * tri gate post: the mark says what ran on this very commit, or there is none.
 * Every repo is a throwaway in tmp; `gh` is a script that writes down its words.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import path from 'path'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { hookFreeEnv } = require('./lib/hook-free-env.cjs')

let box: string
let env: NodeJS.ProcessEnv
const at = (...p: string[]) => path.join(box, ...p)
const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: at('repo'), env, encoding: 'utf8' }).trim()
const gate = (...args: string[]) => {
  const r = spawnSync('node', [at('repo/bin/helpers/gate.mjs'), ...args], {
    env,
    encoding: 'utf8',
  })
  return { rc: r.status, out: `${r.stdout}${r.stderr}` }
}
const said = () =>
  existsSync(at('said')) ? readFileSync(at('said'), 'utf8') : ''

beforeEach(() => {
  box = realpathSync(mkdtempSync(path.join(tmpdir(), 'tri-gate-')))
  mkdirSync(at('repo/bin/helpers'), { recursive: true })
  mkdirSync(at('path'))
  cpSync(
    path.resolve(__dirname, '../bin/helpers/gate.mjs'),
    at('repo/bin/helpers/gate.mjs')
  )
  writeFileSync(
    at('path/gh'),
    `#!/bin/sh\necho "$@" >> "${at('said')}"\necho "success local/gate"\n`,
    { mode: 0o755 }
  )
  env = {
    ...hookFreeEnv(process.env),
    GIT_CONFIG_GLOBAL: '/dev/null',
    PATH: `${at('path')}:${process.env.PATH}`,
  }
  delete env.TRI_GATE_START
  git('init', '-q', '-b', 'main')
  git('add', '-A')
  git(
    '-c',
    'user.name=A',
    '-c',
    'user.email=a@example.com',
    'commit',
    '-q',
    '-m',
    'one'
  )
})
afterEach(() => rmSync(box, { recursive: true, force: true }))

describe('tri gate post', () => {
  it('marks the commit with what ran on it', () => {
    gate('record', 'full-run render', 'ok', '10 passed')
    gate('record', 'full-run player', 'ok', '5 passed')
    expect(gate('post').rc).toBe(0)
    expect(said()).toContain(`statuses/${git('rev-parse', 'HEAD')}`)
    expect(said()).toContain('state=success')
    expect(said()).toContain('full-run render ok')
  })
  it('a red check is a red mark', () => {
    gate('record', 'full-run render', 'ok', '10 passed')
    gate('record', 'full-run player', 'fail', '1 failed')
    expect(gate('post').rc).toBe(1)
    expect(said()).toContain('state=failure')
  })
  it('no run, no mark', () => {
    expect(gate('post').rc).toBe(1)
    expect(said()).toBe('')
  })
  it('edits that are not committed get no mark', () => {
    writeFileSync(at('repo/new.txt'), 'x')
    gate('record', 'full-run render', 'ok', '10 passed')
    expect(gate('post').rc).toBe(1)
    expect(said()).toBe('')
  })
  it('a run on an older commit does not turn this one green', () => {
    gate('record', 'full-run render', 'ok', '10 passed')
    writeFileSync(at('repo/new.txt'), 'x')
    gate('record', 'full-run player', 'ok', '5 passed')
    git('add', '-A')
    git(
      '-c',
      'user.name=A',
      '-c',
      'user.email=a@example.com',
      'commit',
      '-qm',
      'two'
    )
    const r = gate('post')
    expect(r.rc).toBe(1)
    expect(r.out).toContain('full-run render did not run on this commit')
    expect(said()).toBe('')
  })
  it('one small check is no word for a commit', () => {
    gate('record', 'shot x 390 ru', 'ok', 'fine')
    expect(gate('post').rc).toBe(1)
    expect(said()).toBe('')
  })
  it('a red suite cannot be forgotten into a green mark', () => {
    gate('record', 'full-run render', 'ok', '10 passed')
    gate('record', 'full-run player', 'fail', '1 failed')
    gate('forget', 'full-run player', 'flaky')
    expect(gate('post').rc).toBe(1)
    expect(said()).toContain('state=failure')
    expect(said()).toContain('a full run is RED')
  })
  it('a full run in a worktree, where .git is a file, keeps its verdict', () => {
    const tree = at('tree')
    git('worktree', 'add', '-q', tree)
    for (const f of ['gate.mjs', 'full-run.mjs'])
      cpSync(
        path.resolve(__dirname, '../bin/helpers', f),
        path.join(tree, 'bin/helpers', f)
      )
    const dir = path.join(tree, 'apps/vibee-editor/render')
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      at('path/npx'),
      `#!/bin/sh\necho " RUN  v5 $PWD"\necho " Test Files  1 passed"\necho " Tests  3 passed"\n`,
      { mode: 0o755 }
    )
    const run = (...a: string[]) => {
      const r = spawnSync('node', a, { env, encoding: 'utf8' })
      return { rc: r.status, out: `${r.stdout}${r.stderr}` }
    }
    const r = run(path.join(tree, 'bin/helpers/full-run.mjs'), 'render')
    expect(r.out).toContain('render: green')
    expect(r.rc).toBe(0)
    expect(run(path.join(tree, 'bin/helpers/gate.mjs'), 'show').out).toContain(
      'full-run render'
    )
  })
})
