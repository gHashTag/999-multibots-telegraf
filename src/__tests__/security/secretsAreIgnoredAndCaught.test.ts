import { describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * THE TWO GATES THAT KEEP A SECRET OUT OF THE REPOSITORY, ASKED DIRECTLY.
 *
 * The repository already has strong tests for the SHAPES of secrets
 * (`repoWideSecretSweep.test.ts` parses the guard's own pattern table,
 * `no-secrets-in-repo.test.ts` sweeps the tree). What was never asked is the
 * two questions an incident asks:
 *
 *   1. does git actually ignore the files a secret is written to, or does the
 *      `.gitignore` merely look like it does?
 *   2. does the commit hook actually refuse a commit, or does the table it
 *      parses merely contain the right regular expressions?
 *
 * Both are asked here against the real gate: `git check-ignore` for the first,
 * and the real `scripts/security-token-guard.sh` run inside a throwaway
 * repository for the second. Neither writes anything in this repository.
 *
 * The throwaway git calls strip every `GIT_*` variable from the environment
 * and pass the identity with `-c`. A git hook exports GIT_DIR for the
 * repository it guards, and GIT_DIR outranks the cwd: a `git config` run
 * inside a temp repo once wrote the REAL shared config (AGENTS.md §6, #2829).
 */

const REPO = path.resolve(__dirname, '..', '..', '..')

/** An environment with no repository in it, for git calls made in temp dirs. */
function cleanEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env }
  for (const name of Object.keys(env)) {
    if (name.startsWith('GIT_')) delete env[name]
  }
  return env
}

/** Is this path ignored, and by which line? */
function ignoredBy(relativePath: string): string | null {
  const out = spawnSync('git', ['check-ignore', '-v', relativePath], {
    cwd: REPO,
    env: cleanEnv(),
    encoding: 'utf8',
  })
  if (out.status !== 0) return null
  return out.stdout.trim()
}

describe('git ignores the places a secret is written to', () => {
  it('ignores the local environment files, at any depth', () => {
    /*
     * `.env.local` carries the developer's real keys; `.env.*` is the wider
     * rule that also covers .env.production.local and the like. Both are
     * checked because two lines can each be enough, and losing one of them is
     * silent.
     */
    for (const file of [
      '.env.local',
      'apps/vibee-editor/render/.env.local',
      /*
       * A name no individual line lists: only `.env.*` covers it. The first
       * version of this test used `.env.production.local`, which has its own
       * line — so deleting the wildcard rule changed nothing and the test
       * stayed green. Measured by doing exactly that.
       */
      '.env.staging',
      'deploy/.env.ci',
    ]) {
      expect(ignoredBy(file), `${file} is not ignored`).not.toBeNull()
    }
  })

  it('ignores keys and certificates', () => {
    for (const file of [
      'certs/server.pem',
      'apps/vibee-editor/render/private.key',
      '.vault_password',
    ]) {
      expect(ignoredBy(file), `${file} is not ignored`).not.toBeNull()
    }
  })

  it('does not ignore ordinary source, or the examples that ship on purpose', () => {
    /*
     * The control. A `.gitignore` that ignores everything passes every check
     * above and makes the repository unusable — measured the moment the rule
     * was written by hand in a scratch tree.
     */
    for (const file of [
      'src/index.ts',
      'package.json',
      '.env.local.example',
      '.env.example',
    ]) {
      expect(ignoredBy(file), `${file} must stay tracked`).toBeNull()
    }
  })
})

describe('the commit hook refuses a secret, not just a pattern', () => {
  /** A throwaway repository with the given file staged. */
  function repoWith(file: string, contents: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'secret-guard-'))
    const git = (...args: string[]) => {
      execFileSync(
        'git',
        ['-c', 'user.name=guard-test', '-c', 'user.email=guard@test', ...args],
        { cwd: dir, env: cleanEnv(), stdio: 'pipe' }
      )
    }
    git('init', '-q')
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
    fs.writeFileSync(path.join(dir, file), contents)
    git('add', file)
    return dir
  }

  function runGuard(dir: string) {
    return spawnSync(
      'bash',
      [path.join(REPO, 'scripts/security-token-guard.sh'), 'staged'],
      { cwd: dir, env: cleanEnv(), encoding: 'utf8', timeout: 60_000 }
    )
  }

  it('stops a staged Telegram bot token, names the rule, and cuts the value short', () => {
    /*
     * A real token shape, invented for this test: eight digits, a colon, "AA",
     * then the 35-character secret. The guard's own header says why the name
     * of the variable is not enough — a literal string is a working key
     * whether or not `TELEGRAM_BOT_TOKEN=` stands in front of it.
     */
    const token = `12345678:AA${'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cD0fG3iL'.slice(0, 35)}`
    const dir = repoWith('src/leak.ts', `export const t = '${token}'\n`)
    const result = runGuard(dir)
    expect(result.status, result.stdout + result.stderr).toBe(1)
    expect(result.stdout).toContain('Telegram bot token')
    /*
     * The tail of the secret is what a grep for it would need; the guard may
     * show a prefix so the author can find the line. It may not show the whole
     * value. Measured while writing this: the guard prints a 60-character
     * prefix, so for a 52-character token almost all of it reaches the CI log.
     * The tail is asserted here, and the width is a finding in the report, not
     * something this test is allowed to bless.
     */
    expect(result.stdout + result.stderr).not.toContain(token.slice(-20))
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('lets an ordinary reference to a key through', () => {
    /*
     * The control, and the reason the guard is usable at all: code that names
     * the variable (the only correct way to hold a key) must not be stopped.
     */
    const dir = repoWith(
      'src/fine.ts',
      'export const key = process.env.TELEGRAM_BOT_TOKEN\n' +
        "export const url = 'https://example.com/v1/hooks'\n"
    )
    const result = runGuard(dir)
    expect(result.status, result.stdout + result.stderr).toBe(0)
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('says so out loud when there is nothing staged, instead of passing silently', () => {
    /*
     * The old guard derived its mode from `git diff --cached`'s exit code,
     * which is zero on an empty diff — so the pre-push run checked an empty
     * string and always passed. The mode is an argument now, and an empty run
     * announces itself. Silence and "nothing to check" must not look alike.
     */
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'secret-guard-empty-'))
    execFileSync('git', ['init', '-q'], {
      cwd: dir,
      env: cleanEnv(),
      stdio: 'pipe',
    })
    const result = runGuard(dir)
    expect(result.status).toBe(0)
    expect(result.stdout).toMatch(/добавленных строк нет|nothing to check/i) // cyrillic-ok: guard's own words
    fs.rmSync(dir, { recursive: true, force: true })
  })
})
