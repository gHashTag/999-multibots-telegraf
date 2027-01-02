/**
 * tri crew-feed on a throwaway desk: the turn adds broken specs while there is
 * room, and stops the desk when a spec that was green is red. `t27c` and the
 * desk are scripts that answer from files.
 */
import { afterEach, beforeEach, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'fs'
import { homedir, tmpdir } from 'os'
import path from 'path'

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { hookFreeEnv } = require('./lib/hook-free-env.cjs')

const root = path.join(homedir(), '.nvm/versions/node')
/** The helper needs a node that reads .ts by itself. */
const NODE = (existsSync(root) ? readdirSync(root) : [])
  .filter(v => Number(v.slice(1).split('.')[0]) > 22)
  .map(v => path.join(root, v, 'bin/node'))
  .at(-1)
let box: string
let env: NodeJS.ProcessEnv
const at = (...p: string[]) => path.join(box, ...p)
const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=A', '-c', 'user.email=a@example.com', ...args],
    { cwd: at('desk'), env, encoding: 'utf8' }
  ).trim()
const turn = (...args: string[]) => {
  const r = spawnSync(
    NODE as string,
    [path.resolve(__dirname, './crew-feed.mjs'), ...args],
    { env, encoding: 'utf8' }
  )
  return { rc: r.status, out: `${r.stdout}${r.stderr}` }
}
const said = () =>
  existsSync(at('said')) ? readFileSync(at('said'), 'utf8') : ''
const spec = (name: string, word: string) =>
  writeFileSync(at('desk/specs', `${name}.t27`), word)

beforeEach(() => {
  box = realpathSync(mkdtempSync(path.join(tmpdir(), 'crew-feed-')))
  mkdirSync(at('desk/specs'), { recursive: true })
  mkdirSync(at('bin'))
  // The report is what stands in the spec: green, red or blocked.
  writeFileSync(
    at('bin/t27c'),
    `#!/bin/sh
case "$(cat "$2")" in
  green) echo "  pass    2"; echo "  FAIL    0" ;;
  red) echo "  pass    1"; echo "  FAIL    1" ;;
  *) echo "  BLOCKED  does not compile: here" ;;
esac
`,
    { mode: 0o755 }
  )
  writeFileSync(at('board'), '')
  writeFileSync(
    at('desk.mjs'),
    `import { appendFileSync, readFileSync } from 'node:fs'
const [cmd, ...rest] = process.argv.slice(2)
if (cmd === 'board') console.log(readFileSync(${JSON.stringify(at('board'))}, 'utf8'))
else appendFileSync(${JSON.stringify(at('said'))}, [cmd, rest[0], rest[rest.indexOf('--paths') + 1]].join(' ') + '\\n')
`
  )
  env = {
    ...hookFreeEnv(process.env),
    GIT_CONFIG_GLOBAL: '/dev/null',
    PATH: `${at('bin')}:${process.env.PATH}`,
    CREW_DESK: at('desk'),
    CREW_BIN: at('desk.mjs'),
    CREW_LOOK: at('look'),
    CREW_FEED_STATE: at('state.json'),
  }
  execFileSync('git', ['init', '-q', '-b', 'master'], { cwd: at('desk'), env })
  for (const n of ['a', 'b', 'c', 'd', 'e']) spec(n, 'blocked')
  spec('good', 'green')
  git('add', '-A')
  git('commit', '-qm', 'one')
  git('update-ref', 'refs/remotes/origin/master', 'HEAD')
  git('checkout', '-qb', 'crew/integration')
})
afterEach(() => rmSync(box, { recursive: true, force: true }))

it.skipIf(!NODE)('gives out broken specs, a few at a time, each once', () => {
  expect(turn().rc).toBe(0)
  expect(said().trim().split('\n')).toHaveLength(3)
  expect(said()).toContain('add a compiles specs/a.t27')
  writeFileSync(
    at('board'),
    '  1  done      hy4       a compiles  [specs/a.t27]  f5d3787f0b\n' +
      '  2  working   mimo      b compiles  [specs/b.t27]\n'
  )
  turn()
  turn()
  expect(said()).not.toContain('good')
  expect(said().match(/specs\/a\.t27/g)).toHaveLength(1)
})
it.skipIf(!NODE)('a path the gate closes for an agent is not given out', () => {
  mkdirSync(at('desk/gen/c/policy'), { recursive: true })
  writeFileSync(
    at('desk/gen/c/policy/vf_write_gate.c'),
    `#include <stdint.h>
#include <string.h>
unsigned check_vf_writes(uint8_t*b,unsigned n,uint8_t*o,unsigned m){return strstr((char*)b,"specs/a.t27")!=0;}
`
  )
  git('add', '-A')
  git('commit', '-qm', 'a gate')
  expect(turn().rc).toBe(0)
  expect(said()).not.toContain('specs/a.t27')
  expect(said()).toContain('specs/b.t27')
})
it.skipIf(!NODE)('a compiler that says nothing stops nobody', () => {
  spec('a', 'green')
  git('commit', '-qam', 'a is mended')
  turn()
  rmSync(at('said'), { force: true })
  spec('b', 'green')
  git('commit', '-qam', 'another head')
  writeFileSync(at('bin/t27c'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  const r = turn()
  expect(r.rc).toBe(2)
  expect(r.out).toContain('said nothing')
  expect(said()).toBe('')
})
it.skipIf(!NODE)('a spec that was taken away is not a lost green', () => {
  spec('a', 'green')
  git('commit', '-qam', 'a is mended')
  turn()
  git('rm', '-q', 'specs/a.t27')
  git('commit', '-qm', 'a went')
  expect(turn().rc).toBe(0)
  expect(said()).not.toContain('halt')
})
it.skipIf(!NODE)('a dry turn changes nothing', () => {
  expect(turn('--dry').out).toContain('itch specs/a.t27')
  expect(said()).toBe('')
  expect(existsSync(at('state.json'))).toBe(false)
})
it.skipIf(!NODE)('a full desk gets nothing', () => {
  writeFileSync(
    at('board'),
    [1, 2, 3, 4, 5, 6]
      .map(n => `  ${n}  queued    any       t${n}  [specs/t${n}.t27]`)
      .join('\n')
  )
  expect(turn().out).toContain('the desk is full')
  expect(said()).toBe('')
})
it.skipIf(!NODE)(
  'stops the desk when accepted work is not green any more',
  () => {
    spec('a', 'green')
    git('commit', '-qam', 'a is mended')
    expect(turn().out).toContain('1 specs stay green')
    rmSync(at('said'), { force: true })
    spec('a', 'red')
    git('commit', '-qam', 'a later task broke it')
    const r = turn()
    expect(r.rc).toBe(1)
    expect(said()).toMatch(/^halt specs\/a\.t27 was green/)
    // The next turn does not forget it and hands out nothing.
    expect(turn().rc).toBe(1)
    expect(said()).not.toContain('add')
  }
)
