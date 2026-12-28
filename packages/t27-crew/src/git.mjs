// Git without a shell. A hook hands its GIT_DIR down, so every GIT_* is taken off first (AGENTS.md, section 6).
import { execFile } from 'node:child_process'
import { existsSync, symlinkSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { LAW } from './spec.mjs'
import { inside } from './store.mjs'

export const cleanEnv = (extra = {}) => ({
  ...Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))
  ),
  GIT_TERMINAL_PROMPT: '0',
  ...extra,
})

export function exec(
  cmd,
  args,
  { cwd, env = cleanEnv(), timeout = 120000, input } = {}
) {
  return new Promise(done => {
    const p = execFile(
      cmd,
      args,
      { cwd, env, timeout, maxBuffer: 32 << 20, killSignal: 'SIGKILL' },
      (e, out, err) =>
        done({
          code: e ? (typeof e.code === 'number' ? e.code : -1) : 0,
          out,
          err,
          why: e
            ? e.killed
              ? 'too slow'
              : e.code === 'ENOENT'
                ? `no program ${cmd}`
                : ''
            : '',
        })
    )
    if (input !== undefined) {
      p.stdin.on('error', () => {})
      p.stdin.end(input)
    }
  })
}
const WHO = [
  '-c',
  'user.name=t27-crew',
  '-c',
  'user.email=crew@t27.ai',
  '-c',
  'commit.gpgsign=false',
  '-c',
  'core.quotepath=off',
]

export function openGit(repo, dir, share = []) {
  const work = join(dir, 'work'),
    ref = `refs/heads/${LAW.INTEGRATION}`
  mkdirSync(work, { recursive: true })
  const raw = (cwd, ...a) => exec('git', [...WHO, ...a], { cwd })
  const git = async (cwd, ...a) => {
    const r = await raw(cwd, ...a)
    if (r.code)
      throw new Error(
        `git ${a[0]}: ${(r.err || r.out || r.why).trim().slice(-600)}`
      )
    return r.out.trim()
  }
  const linked = tree => {
    for (const x of share)
      if (existsSync(join(repo, x)) && !existsSync(join(tree, x))) {
        mkdirSync(dirname(join(tree, x)), { recursive: true })
        symlinkSync(join(repo, x), join(tree, x))
      }
  }
  const skip = share.map(x => `:(exclude)${x}`)
  const drop = async tree => {
    await raw(repo, 'worktree', 'remove', '--force', tree)
    await raw(repo, 'worktree', 'prune')
  }

  return {
    raw,
    git,
    drop,
    work,
    /** The branch where green work meets. It is never checked out, so nobody's folder changes under him. */
    async integration() {
      const r = await raw(repo, 'rev-parse', '-q', '--verify', ref)
      const head = await git(repo, 'rev-parse', 'HEAD')
      if (r.code) {
        await git(repo, 'update-ref', ref, head, '')
        return head
      }
      const cur = r.out.trim()
      // The owner's branch went on and holds everything of ours: go on from there.
      if (
        cur !== head &&
        !(await raw(repo, 'merge-base', '--is-ancestor', cur, head)).code
      ) {
        await git(repo, 'update-ref', ref, head, cur)
        return head
      }
      return cur
    },
    /** A folder and a branch for one attempt; the old attempt keeps its own, so a silent agent cannot write into ours. */
    async place(t) {
      const from = t.head ?? (await this.integration()),
        name = `t${t.id}-a${t.attempt}-${Math.random().toString(16).slice(2, 6)}`,
        tree = join(work, name)
      await git(repo, 'worktree', 'add', '-q', '-b', `crew/${name}`, tree, from)
      linked(tree)
      return { tree, base: from }
    },
    async look(at) {
      const tree = join(
        work,
        `look-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      )
      await git(repo, 'worktree', 'add', '-q', '--detach', tree, at)
      linked(tree)
      return tree
    },

    /** What the agent really did, against what he was allowed to. */
    async collect(t) {
      const tree = t.tree
      await git(tree, 'add', '-A', '--', '.', ...skip)
      const onto = await this.integration(),
        from = await git(tree, 'merge-base', onto, 'HEAD')
      const files = (
        await git(
          tree,
          'diff',
          '--cached',
          '--name-only',
          '--no-renames',
          '-z',
          from
        )
      )
        .split('\0')
        .filter(Boolean)
      // Kept for the next attempt without a hook: nothing an agent may not write is ever started by a commit.
      const keep = async () =>
        git(
          tree,
          'commit-tree',
          await git(tree, 'write-tree'),
          '-p',
          from,
          '-m',
          `crew: task ${t.id}, attempt ${t.attempt}, refused`
        )
      if (t.kind === 'read')
        return files.length
          ? {
              head: null,
              files,
              why: `a reading task changed files: ${files.join(', ')}`,
              sign: 'read-wrote',
            }
          : { head: await git(tree, 'rev-parse', 'HEAD'), files }
      if (!files.length)
        return {
          head: null,
          files,
          why: 'nothing was changed: a story about work is not work',
          sign: 'empty',
        }
      const out = files.filter(
        f =>
          LAW.PROTECTED.some(p => inside(f, p)) ||
          !t.paths.some(p => inside(f, p))
      )
      if (out.length)
        return {
          head: await keep(),
          files,
          why: `outside of its paths: ${out.join(', ')}. Put these back as they were; allowed: ${t.paths.join(', ')}`,
          sign: 'outside',
        }
      const added = (
        await git(
          tree,
          'diff',
          '--cached',
          '--no-ext-diff',
          '--text',
          '-U0',
          from
        )
      )
        .split('\n')
        .filter(l => l.startsWith('+') && !l.startsWith('+++'))
      const mark = LAW.SECRET_MARKS.find(m => added.some(l => l.includes(m)))
      if (mark)
        return {
          head: null,
          files,
          why: `a line looks like a key ("${mark}..."). It must not be in a commit; start again without it`,
          sign: 'secret',
        }
      await git(tree, 'reset', '-q', '--soft', from)
      const c = await raw(
        tree,
        'commit',
        '-q',
        '-m',
        `crew: task ${t.id}, attempt ${t.attempt}`
      )
      if (c.code)
        return {
          why: `the commit hook said no:\n${(c.out + c.err).slice(-1500)}`,
          sign: 'hook',
        }
      const head = await git(tree, 'rev-parse', 'HEAD')
      return { head, files }
    },
    /** Merge in a folder aside, check the merged result there, and only then move the branch, if nobody moved it.
     *  `dry`: the same without moving it, for work that nobody has accepted yet. */
    async land(t, head, check, dry = false) {
      for (let i = 0; i < 3; i++) {
        const onto = await this.integration(),
          tree = await this.look(onto)
        try {
          const m = await raw(
            tree,
            'merge',
            '--no-ff',
            '-m',
            `crew: task ${t.id}`,
            head
          )
          if (m.code)
            return {
              verdict: 'conflict',
              why: `does not merge with ${LAW.INTEGRATION}: ${(m.out + m.err).trim().slice(-400)}`,
            }
          const checks = await check(tree)
          const bad = checks.find(c => c.exit !== 0)
          if (bad)
            return {
              verdict: 'red',
              checks,
              why: `check "${bad.name}" is red, exit ${bad.exit}\n${bad.tail}`,
            }
          const merged = await git(tree, 'rev-parse', 'HEAD')
          if (dry) return { verdict: 'passed', checks, commit: null }
          if (!(await raw(repo, 'update-ref', ref, merged, onto)).code)
            return { verdict: 'passed', checks, commit: merged }
        } finally {
          await drop(tree)
        }
      }
      return {
        verdict: 'conflict',
        why: 'the branch moved three times while it was checked',
      }
    },
    /** What a task changes, for the eyes of the one who accepts. */
    async diff(head) {
      return git(
        repo,
        'diff',
        '--no-ext-diff',
        `${await this.integration()}...${head}`
      )
    },
    async trees() {
      return (await git(repo, 'worktree', 'list', '--porcelain'))
        .split('\n')
        .filter(l => l.startsWith('worktree '))
        .map(l => l.slice(9))
    },
  }
}
