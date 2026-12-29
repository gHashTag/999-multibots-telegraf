// What keeps the desk going without its owner: no sleep while there is work, a copy of commits that are nowhere else,
// a page with the results, and the start after a restart of the Mac.
import { spawn } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { LAW } from './spec.mjs'
import { exec } from './git.mjs'
import { home } from './box.mjs'
import { writeLogs } from './logs.mjs'

/** caffeinate ends together with us (-w), so a killed desk does not keep the Mac awake. */
export function createAwake(bin = '/usr/bin/caffeinate') {
  let p = null
  return on => {
    if (on && !p && existsSync(bin)) {
      p = spawn(bin, ['-i', '-w', String(process.pid)], { stdio: 'ignore' })
      p.on('error', () => (p = null))
      p.on('exit', () => (p = null))
    } else if (!on && p) p.kill()
    return Boolean(on && p)
  }
}

/** Commits of local branches that no remote has. Old copies of ours go, never anything else. */
export async function backup({ repo, dir, config }, now = Date.now()) {
  const to = join(dir, 'backup'),
    out = []
  mkdirSync(to, { recursive: true, mode: 0o700 })
  for (const r of [repo, ...config.backup.map(home)]) {
    const name = basename(r),
      file = join(
        to,
        `${name}-${new Date(now).toISOString().slice(0, 16).replace(/\W/g, '')}.bundle`
      )
    const local = await exec(
      'git',
      ['rev-list', '--count', '--branches', '--not', '--remotes'],
      { cwd: r }
    )
    if (local.code || local.out.trim() === '0') {
      out.push({ repo: name, commits: local.code ? null : 0 })
      continue
    }
    const b = await exec(
      'git',
      ['bundle', 'create', '-q', file, '--branches', '--not', '--remotes'],
      { cwd: r }
    )
    const ok =
      !b.code &&
      !(await exec('git', ['bundle', 'verify', '-q', file], { cwd: r })).code
    if (ok) {
      chmodSync(file, 0o600)
      for (const f of readdirSync(to)
        .filter(f =>
          new RegExp(
            `^${name.replace(/\W/g, '\\$&')}-\\d+T\\d+\\.bundle$`
          ).test(f)
        )
        .sort()
        .slice(0, -LAW.BACKUPS_KEEP))
        rmSync(join(to, f))
    }
    out.push({ repo: name, commits: Number(local.out), file: ok ? file : null })
  }
  return out
}

/** One page in the language of the owner, out of the events only: no model writes it. */
export function report({ store, config }, now = Date.now()) {
  const from = now - 86400000,
    day = store.events(0, 1e6).filter(e => e.at > from),
    tasks = store.tasks(),
    n = k => day.filter(e => e.kind === k).length
  const first = t => (t.note || t.gate).split('\n')[0].slice(0, 160)
  const list = (l, f) => l.map(f).join('\n') || '- нет'
  const done = tasks.filter(t => t.state === 'done' && t.moved > from),
    gated = tasks.filter(t => t.state === 'waiting' && t.gate),
    stuck = tasks.filter(t => t.state === 'waiting' && !t.gate),
    review = tasks.filter(t => t.state === 'review'),
    queue = tasks
      .filter(t => t.state === 'queued')
      .sort((a, b) => a.prio - b.prio || a.id - b.id),
    rest = Object.keys(config.agents).filter(store.resting)
  const back = day.filter(e =>
    ['red', 'reject', 'conflict', 'withdrawn'].includes(e.kind)
  )
  const next = store.halted()
    ? 'Доска остановлена. Запустить снова: `tri crew resume`'
    : rest.length === Object.keys(config.agents).length
      ? `Ждём бесплатную квоту, проба около ${new Date(Math.min(...rest.map(r => store.get(`rest:${r}`).until))).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
      : queue[0]
        ? `Следующая задача: ${queue[0].id}. ${queue[0].title}`
        : 'Очередь пуста, нужны новые задачи'
  return `# Доска агентов: итог за сутки

Обновлено ${new Date(now).toLocaleString('ru-RU')}

## Принято: ${done.length}
${list(done, t => `- ${t.id}. ${t.title}${t.evidence?.commit ? `, коммит ${t.evidence.commit.slice(0, 9)}` : ''}`)}

## Возвращено: ${back.length}
${list(back.slice(-10), e => `- ${e.task}. ${e.text.split('\n')[0].slice(0, 160)}`)}

## Ждёт твоего GO: ${gated.length}
${list(gated, t => `- ${t.id}. ${t.title}: ${first(t)}`)}

## Ждёт проверки глазами: ${review.length}
${list(review, t => `- ${t.id}. ${t.title}`)}

## Заблокировано, нужен человек: ${stuck.length}
${list(stuck, t => `- ${t.id}. ${t.title}: ${(store.get(`split:${t.id}`)?.cause ?? first(t)).slice(0, 160)}`)}

## Израсходовано
- Попыток: ${store.today()} из ${LAW.DAY_ATTEMPTS} за сутки. Денег: 0, платных моделей нет
- Отказов по бесплатной квоте: ${n('limited')}. Сейчас ждут квоту: ${rest.join(', ') || 'никто'}
- Токены бесплатные модели не сообщают: не измерено

## Дальше
${next}. В очереди: ${queue.length}
`
}

const put = (file, text) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(`${file}.tmp`, text, { mode: 0o600 })
  renameSync(`${file}.tmp`, file)
}
/** What `up` does between its turns. Nothing here may stop the desk. */
export function createKeeper(desk) {
  const { store, config } = desk,
    awake = createAwake()
  let seen = -1
  const due = (key, hours) => {
    if (Date.now() - (store.get(key) ?? 0) < hours * 3600000) return false
    store.set(key, Date.now())
    return true
  }
  return async () => {
    try {
      const tasks = store.tasks()
      awake(
        !store.halted() && tasks.some(t => LAW.AWAKE_STATES.includes(t.state))
      )
      if (config.report && due('at:report', LAW.REPORT_EVERY_H))
        put(home(config.report), report(desk))
      if (config.logs) {
        const last = store.events(0, 1).at(-1)?.id ?? 0
        if (last !== seen) {
          seen = last
          writeLogs(
            desk,
            home(config.logs.to),
            (config.logs.t27l ?? []).map(home)
          )
        }
      }
      if (config.backup.length && due('at:backup', LAW.BACKUP_EVERY_H))
        for (const b of await backup(desk))
          store.say(
            'backup',
            b.commits === 0
              ? `${b.repo}: nothing that GitHub lacks`
              : `${b.repo}: ${b.file ? `${b.commits} commits` : 'NOT DONE'}`
          )
    } catch (e) {
      console.error(`keeper: ${e.message}`)
    }
  }
}
export const writeReport = (desk, file) => put(home(file), report(desk))

const xml = s =>
  s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
export const SERVICE = 'ai.t27.crew'
export const servicePath = () =>
  join(homedir(), 'Library/LaunchAgents', `${SERVICE}.plist`)
/** For launchd: the desk starts at login and after a crash. The log holds the address of the page, so only we read it. */
export const service = (
  { repo, dir },
  bin,
  port
) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${SERVICE}</string>
<key>ProgramArguments</key><array>${[process.execPath, '--disable-warning=ExperimentalWarning', bin, 'up', '--port', String(port)].map(x => `<string>${xml(x)}</string>`).join('')}</array>
<key>WorkingDirectory</key><string>${xml(repo)}</string>
<key>EnvironmentVariables</key><dict><key>PATH</key><string>${xml(`${dirname(process.execPath)}:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin`)}</string></dict>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>30</integer><key>Umask</key><integer>63</integer>
<key>StandardOutPath</key><string>${xml(join(dir, 'up.log'))}</string><key>StandardErrorPath</key><string>${xml(join(dir, 'up.log'))}</string>
</dict></plist>
`
