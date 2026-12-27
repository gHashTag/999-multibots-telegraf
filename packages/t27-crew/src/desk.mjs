// Opens the desk of one repository: its folder outside of the repository, its crew.json, its store and its git.
import {
  readFileSync,
  existsSync,
  realpathSync,
  mkdirSync,
  writeFileSync,
} from 'node:fs'
import { join, basename, resolve } from 'node:path'
import { homedir } from 'node:os'
import { createHash, randomBytes } from 'node:crypto'
import { openStore } from './store.mjs'
import { openGit, exec } from './git.mjs'

export function readConfig(file) {
  const c = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const out = {
    agents: c.agents ?? {},
    checks: c.checks ?? {},
    share: c.share ?? [],
    planner: c.planner ?? null,
    github: c.github ?? {},
    port: c.port ?? 4127,
  }
  const words = v =>
    Array.isArray(v) && v.length > 0 && v.every(x => typeof x === 'string')
  for (const [n, a] of Object.entries(out.agents))
    if (a.cmd !== undefined && !words(a.cmd))
      throw new Error(`crew.json: agents.${n}.cmd is a list of words`)
  for (const [n, a] of Object.entries(out.checks))
    if (!words(a)) throw new Error(`crew.json: checks.${n} is a list of words`)
  if (out.planner && !out.agents[out.planner]?.cmd)
    throw new Error('crew.json: planner names an agent with a cmd')
  return out
}

/** A secret of this machine, made once, readable by its owner only. */
export function secret(dir, name) {
  const file = join(dir, name)
  if (!existsSync(file))
    try {
      writeFileSync(file, randomBytes(32).toString('hex'), {
        mode: 0o600,
        flag: 'wx',
      })
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
  return readFileSync(file, 'utf8').trim()
}

export async function openDesk(
  from = process.cwd(),
  { home = process.env.T27_CREW_HOME || join(homedir(), '.t27-crew'), now } = {}
) {
  const at = await exec(
    'git',
    ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    { cwd: resolve(from) }
  )
  if (at.code) throw new Error(`${from} is not a git repository`)
  const common = realpathSync(at.out.trim()),
    repo = basename(common) === '.git' ? join(common, '..') : common
  const dir = join(
    home,
    `${basename(repo)}-${createHash('sha256').update(common).digest('hex').slice(0, 8)}`
  )
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  // The main folder may stand on a branch that has no crew.json yet: then the folder the command is given in says it.
  const top = await exec('git', ['rev-parse', '--show-toplevel'], {
    cwd: resolve(from),
  })
  const file =
    [repo, top.code ? repo : top.out.trim()]
      .map(d => join(d, 'crew.json'))
      .find(f => existsSync(f)) ?? join(repo, 'crew.json')
  const config = readConfig(file)
  return {
    repo,
    dir,
    config,
    store: openStore(dir, { config, now }),
    git: openGit(repo, dir, config.share),
  }
}
