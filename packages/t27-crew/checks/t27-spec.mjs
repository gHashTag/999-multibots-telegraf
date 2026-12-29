// The check of a task on .t27 files: each changed spec compiles, every one of its tests runs and is green, and no test
// or assert went away. An agent that makes a red test green by deleting it is the oldest trick there is.
// In: T27_CREW_FILES (names, one per line), T27_CREW_BASE (the same files as they were). t27c and zig are on the PATH.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const files = (process.env.T27_CREW_FILES ?? '')
  .split('\n')
  .filter(f => f.endsWith('.t27'))
const base = process.env.T27_CREW_BASE
export const code = text =>
  text.replace(/^\s*(\/\/|;).*$/gm, '').replace(/\s\/\/.*$/gm, '')
const tests = text =>
  [...code(text).matchAll(/^\s*test\s+("[^"]+"|\w+)/gm)].map(m => m[1])
const funs = text =>
  [...code(text).matchAll(/^\s*(?:pub\s+)?fn\s+(\w+)/gm)].map(m => m[1])
// An assert that compares nothing proves nothing.
const empty = text =>
  (
    code(text).match(
      /\bassert\w*\s*\(?\s*(?:true|1\s*==\s*1|(\w+)\s*==\s*\1)\s*\)?\s*;/g
    ) ?? []
  ).length
const asserts = text => (code(text).match(/\bassert\w*[\s(]/g) ?? []).length
let bad = 0
const say = (ok, file, what) => {
  if (!ok) bad++
  console.log(`${ok ? 'ok ' : 'RED'} ${file}: ${what}`)
}
if (!files.length) {
  console.log('RED no .t27 file was changed')
  process.exit(1)
}
for (const f of files) {
  if (!existsSync(f)) {
    say(false, f, 'the spec was deleted')
    continue
  }
  const now = readFileSync(f, 'utf8'),
    old =
      base && existsSync(join(base, f))
        ? readFileSync(join(base, f), 'utf8')
        : ''
  const gone = tests(old).filter(t => !tests(now).includes(t))
  if (gone.length) say(false, f, `tests went away: ${gone.join(', ')}`)
  const lost = funs(old).filter(n => !funs(now).includes(n))
  if (lost.length) say(false, f, `functions went away: ${lost.join(', ')}`)
  if (empty(now) > empty(old)) say(false, f, 'an assert that is always true')
  if (asserts(now) < asserts(old))
    say(false, f, `${asserts(old)} asserts before, ${asserts(now)} now`)
  const r = spawnSync('t27c', ['test-report', '--verbose', f], {
      encoding: 'utf8',
      timeout: 240000,
    }),
    out = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error?.message ?? ''}`
  // Its exit code was 0 for a red table once, so the table is read as well.
  const n = k =>
    Number(new RegExp(`^\\s+${k}\\s+(\\d+)\\s*$`, 'm').exec(out)?.[1] ?? -1)
  const ok = r.status === 0 && n('pass') > 0 && n('FAIL') === 0
  say(ok, f, ok ? `${n('pass')} tests green` : out.trim().slice(-900))
}
process.exit(bad ? 1 : 0)
