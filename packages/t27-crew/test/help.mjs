import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanEnv } from '../src/git.mjs'

export const AGENT = fileURLToPath(new URL('agent.mjs', import.meta.url))
export const BIN = fileURLToPath(new URL('../bin/tri-crew', import.meta.url))
export const sh = (cwd, ...a) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], {
    cwd,
    env: cleanEnv(),
    encoding: 'utf8',
  }).trim()
/** Green when every file under src says "good": looks at the merged result, as a real test would. */
export const CHECK = [
  'node',
  '-e',
  "const f=require('fs');for(const x of f.existsSync('src')?f.readdirSync('src'):[])if(!f.readFileSync('src/'+x,'utf8').includes('good')){console.error(x+' is not good');process.exit(1)}",
]
export function newRepo(more = {}) {
  const root = mkdtempSync(join(tmpdir(), 'crew-')),
    repo = join(root, 'repo')
  mkdirSync(repo)
  sh(repo, 'init', '-q', '-b', 'main')
  writeFileSync(join(repo, 'README.md'), 'x\n')
  writeFileSync(
    join(repo, 'crew.json'),
    JSON.stringify({
      agents: {
        ada: { cmd: ['node', AGENT], cost: 'free' },
        bob: { cmd: ['node', AGENT], cost: 'free' },
        eve: { cost: 'free' },
      },
      checks: { ok: CHECK, red: ['node', '-e', 'process.exit(1)'] },
      github: { clientId: 'Iv1.test' },
      milestone: 'https://github.com/o/r/milestone/1',
      // Most tests look at the desk alone; the reader and the box have their own in godmode.test.mjs.
      accept: 'check',
      box: false,
      ...more,
    })
  )
  sh(repo, 'add', '-A')
  sh(repo, 'commit', '-q', '-m', 'start')
  return {
    root,
    repo,
    home: join(root, 'home'),
    clean: () => rmSync(root, { recursive: true, force: true }),
  }
}
export async function until(f, ms = 20000) {
  const end = Date.now() + ms
  for (;;) {
    const v = await f()
    if (v) return v
    if (Date.now() > end) throw new Error(`waited ${ms} ms: ${f}`)
    await new Promise(r => setTimeout(r, 50))
  }
}
