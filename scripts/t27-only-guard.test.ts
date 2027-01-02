import { describe, expect, it } from 'vitest'
import { execSync, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

/**
 * A merge of main must not put main's lines on the merging author's bill.
 *
 * The shop branch of 2027-01 hit it: merging main into garden/workshop
 * staged the payment code (payEnabled, SITE_INV_MIN) as "new logic",
 * and t27-only-guard refused the merge commit -- for rules the author
 * never wrote, already gated on their own commits in main. no-cyrillic-guard
 * had made the same law two lines of code away (with the number 610 in its
 * comment); this test is the red thread for the twin: the guard catches a
 * predicate on an ordinary commit, and skips the staged check while a
 * merge is in progress.
 *
 * A throwaway repo, as scripts/wt-deps.test.ts does it: the real checkout
 * is never touched.
 */

const GUARD = path.join(__dirname, 't27-only-guard.cjs')

const env = () => {
  const e: Record<string, string | undefined> = { ...process.env }
  for (const k of Object.keys(e)) if (k.startsWith('GIT_')) delete e[k]
  return e
}

const sh = (cmd: string, cwd: string) =>
  execSync(cmd, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: env(),
  })

const runGuard = (cwd: string) =>
  spawnSync(process.execPath, [GUARD, 'staged'], {
    cwd,
    encoding: 'utf8',
    env: env(),
  })

/** The shape of a rule, plain in the scope the guard watches. */
const OFFENSE =
  'export function mayOpenShop(env: Record<string, string>): boolean {\n  return env.PAY === "1"\n}\n'

const freshRepo = (name: string) => {
  const dir = mkdtempSync(path.join(tmpdir(), name))
  sh('git init -q -b main', dir)
  sh('git config user.email gates@t27.ai', dir)
  sh('git config user.name gates', dir)
  return dir
}

describe('t27-only-guard and a merge of main', () => {
  it('catches a new predicate staged for an ordinary commit', () => {
    const dir = freshRepo('t27guard-red-')
    sh('mkdir -p src', dir)
    writeFileSync(path.join(dir, 'src/rule.ts'), OFFENSE)
    sh('git add src/rule.ts', dir)
    const r = runGuard(dir)
    expect(r.status, r.stdout + r.stderr).toBe(1)
    expect(r.stderr).toContain('predicate')
  })

  it('skips the staged check while a merge is in progress', () => {
    const dir = freshRepo('t27guard-merge-')
    sh('mkdir -p src', dir)
    writeFileSync(path.join(dir, 'src/base.ts'), 'export const base = 1\n')
    sh('git add -A && git commit -q -m base', dir)

    // The "payment" branch: the predicate enters on its own commit.
    sh('git switch -q -c pay', dir)
    writeFileSync(path.join(dir, 'src/rule.ts'), OFFENSE)
    sh('git add -A && git commit -q -m pay-rule', dir)

    // main moves, then merges: the merge stages the predicate line.
    sh('git switch -q main', dir)
    writeFileSync(path.join(dir, 'src/base.ts'), 'export const base = 2\n')
    sh('git commit -q -am main-move', dir)
    sh('git merge --no-commit --no-ff pay', dir)

    const staged = sh('git diff --cached --name-only', dir)
    expect(staged).toContain('src/rule.ts')

    const r = runGuard(dir)
    expect(r.status, r.stdout + r.stderr).toBe(0)
    expect(r.stdout).toContain('merge in progress')
  })
})
