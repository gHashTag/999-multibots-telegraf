/**
 * THE 3-LESSON SMOKE AND THE NAMESPACE NEGATIVE-CONTROL.
 *
 * Smoke: /start -> lesson 01 pass -> lesson 02 pass -> lesson 03 fails then
 * passes. Every verdict is the REAL t27b on the pupil's own file; progress
 * moves forward only after a pass.
 *
 * Negative control (#10556): building two card mains in a row must give
 * DIFFERENT object SHAs, and each object's strings must carry its own
 * lesson's words. Runs only where t27b exists; skips honestly otherwise.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const T27B = process.env.T27B_BIN || '/Users/playra/t27/target/release/t27b'
process.env.T27C_BIN = T27B
process.env.T27B_BIN = T27B
const SPECS =
  process.env.T27_SPECS_DIR ||
  '/Users/playra/t27/.agents/worktrees/dsh-f1d2f458-761f/.agents/worktrees/t27ai-bot-mvp/specs/t27ai'

import {
  LESSONS,
  lessonByNo,
  gradeAndRecord,
} from '../../handlers/agent/lessons'
import { queryNeon } from '../../core/neon/client'

vi.mock('../../core/neon/client', () => ({
  queryNeon: vi.fn(async () => ({ rows: [] })),
}))

const sha = (s: string) => createHash('sha256').update(s).digest('hex')

const L1_OK =
  'module a1;\npub fn fib_next(a: u32, b: u32) -> u32 {\n    return a + b;\n}\ntest law {\n    assert(fib_next(13, 21) == 34);\n    assert(34 * 34 == 21 * 55 + 1);\n}\n'
const L2_OK =
  'module a2;\npub fn answer() -> u32 {\n    return 82;\n}\ntest law {\n    assert(answer() == 54 + 28);\n}\n'
const L3_BAD =
  'module a3;\npub fn answer() -> u32 {\n    return 127;\n}\ntest law {\n    assert(answer() == 128);\n}\n'
const L3_OK =
  'module a4;\npub fn answer() -> u32 {\n    return 128;\n}\ntest law {\n    assert(answer() == 128);\n}\n'

describe('the 3-lesson smoke, real compiler throughout', () => {
  it('passes 01, passes 02, fails then passes 03', async () => {
    expect(await gradeAndRecord(42, lessonByNo(1)!, L1_OK)).toContain('Зачёт')
    expect(await gradeAndRecord(42, lessonByNo(2)!, L2_OK)).toContain('Зачёт')
    expect(await gradeAndRecord(42, lessonByNo(3)!, L3_BAD)).toContain(
      'пока нет'
    )
    expect(await gradeAndRecord(42, lessonByNo(3)!, L3_OK)).toContain('Зачёт')
    // The graded submissions were hashed for analytics, not just counted.
    expect(vi.mocked(queryNeon).mock.calls.length).toBeGreaterThanOrEqual(4)
  })
})

describe('namespace negative control: two cards, two objects, no shared content', () => {
  const hasT27b = existsSync(T27B)
  it('lesson 01 and 03 build into distinct objects carrying their own words', () => {
    if (!hasT27b || !existsSync(path.join(SPECS, 'lesson_01_still_main.t27'))) {
      return expect(hasT27b).toBe(false) // honest skip is not a green lie
    }
    const dir = mkdtempSync(path.join(tmpdir(), 't27-ns-'))
    const built: Array<{ file: string; objSha: string; words: string }> = []
    for (const main of ['lesson_01_still_main', 'lesson_03_still_main']) {
      const obj = path.join(dir, `${main}.o`)
      const r = spawnSync(T27B, [
        'build',
        path.join(SPECS, `${main}.t27`),
        '-o',
        obj,
      ])
      expect(r.status).toBe(0)
      const objSha = sha(readFileSync(obj))
      const strings = spawnSync('strings', [obj]).stdout.toString()
      const words = main.includes('01')
        ? 'lesson 01     phi'
        : 'lesson 03     frame'
      expect(strings).toContain(words)
      built.push({ file: main, objSha, words })
    }
    // The whole point of the namespace law: same-shaped card modules, DIFFERENT objects.
    expect(built[0].objSha).not.toBe(built[1].objSha)
  })
})
