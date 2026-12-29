import { writeLogs } from './logs.mjs'
import {
  backup,
  createKeeper,
  report,
  service,
  servicePath,
  writeReport,
} from './keep.mjs'
import { existsSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { openDesk } from './desk.mjs'
import { createLoop } from './loop.mjs'
import { createMcp } from './mcp.mjs'
import { createGithub } from './github.mjs'
import { createWeb } from './server.mjs'

const HELP = `tri crew <command>
  init              write an example crew.json (never over an existing one)
  up                the desk in a browser and the loop that runs the agents
  tick              one turn until nothing moves, for cron; leaves at once when a loop is already running
  cron              print the line for crontab (it is not installed by itself)
  mcp [--worker]    MCP over stdio: for the conductor, or for an agent that takes work
  board             what is in work and what is done
  goal <text> --milestone <url>   put a goal into its GitHub milestone (crew.json may name one for all)
  milestone <goal> <url>          move a goal to another milestone
  add <title> --brief <text> --paths a,b --checks test [--agent x] [--after 1,2] [--gate deploy...]
  yes <id> [text]   the owner's answer to a waiting task
  stop <id>
  diff <id>         what a task changes
  accept <id> <why> accept a task in review; reject <id> <why> sends it back
  recheck <id>      run the checks of finished work again
  trace <id>        everything that happened to a task
  logs --to DIR [--t27l FILE[,FILE]]  the records for the page T27L LOGS of T27 OS
  halt [why]        end every agent at once; resume starts the crew again
  rules [on|off id] lessons, and which of them are rules
  learn             write the rules into .claude/skills/t27-crew/RULES.md
  canary            prove that the box holds: a word outside of it stays unread
  report            the page for the owner; backup copies commits that GitHub lacks
  service           write the file that starts the desk at login (launchd)
  doctor            look for anomalies and take away what is left over
  github <connect|repo name|issues|pull|merge|off>`

export async function main(
  argv,
  { out = console.log, cwd = process.cwd() } = {}
) {
  const [cmd, ...rest] = argv,
    flag = n => {
      const i = rest.indexOf(`--${n}`)
      return i < 0 ? undefined : rest[i + 1]
    }
  const list = n =>
    flag(n)
      ?.split(',')
      .map(x => x.trim())
      .filter(Boolean)
  if (!cmd || cmd === 'help' || cmd === '--help') {
    out(HELP)
    return 0
  }
  const desk = await openDesk(cwd),
    { store, repo } = desk
  const show = t =>
    `${String(t.id).padStart(3)}  ${t.state.padEnd(8)}  ${(t.worker ?? t.agent).padEnd(8)}  ${t.title}${t.paths.length ? `  [${t.paths.join(', ')}]` : ''}${t.state === 'waiting' ? `\n       ${t.note.split('\n')[0] || t.gate}` : ''}${t.evidence?.commit ? `  ${t.evidence.commit.slice(0, 10)}` : ''}`
  try {
    switch (cmd) {
      case 'init': {
        const f = join(repo, 'crew.json')
        if (existsSync(f)) {
          out('crew.json is there already')
          return 1
        }
        writeFileSync(
          f,
          readFileSync(new URL('../examples/crew.json', import.meta.url))
        )
        out(`written: ${f}`)
        return 0
      }
      case 'up': {
        const loop = createLoop(desk),
          keep = createKeeper(desk),
          web = createWeb(desk, { github: createGithub(desk) })
        const at = await web.listen(Number(flag('port') ?? desk.config.port))
        out(
          `T27 crew: ${at.link}\nMCP: claude mcp add t27-crew -- ${process.argv[1]} mcp`
        )
        let on = true,
          wake
        const end = () => {
          on = false
          wake?.()
        }
        process.once('SIGINT', end)
        process.once('SIGTERM', end)
        while (on) {
          try {
            await loop.step()
          } catch (e) {
            console.error(e.message)
          }
          await keep()
          await new Promise(r => {
            wake = r
            setTimeout(r, 500)
          })
        }
        await loop.stop()
        await web.close()
        store.close()
        return 0
      }
      case 'tick': {
        const r = await createLoop(desk).tick()
        out(r)
        return 0
      }
      case 'cron':
        out(
          `*/5 * * * * cd '${repo.replaceAll("'", "'\\''")}' && PATH='${process.env.PATH}' '${process.argv[1]}' tick >> '${join(desk.dir, 'cron.log')}' 2>&1`
        )
        return 0
      case 'mcp':
        await createMcp(
          desk,
          rest.includes('--worker') ? 'worker' : 'conductor'
        ).stdio()
        return 0
      case 'board':
        out(store.tasks().map(show).join('\n') || 'the desk is empty')
        return 0
      case 'goal':
        out(
          `goal ${store.putGoal(rest[0], flag('milestone') ?? desk.config.milestone, { plan: Boolean(desk.config.planner) }).id}`
        )
        return 0
      case 'milestone':
        store.setMilestone(Number(rest[0]), rest[1])
        out(`goal ${rest[0]}: ${rest[1]}`)
        return 0
      case 'add': {
        const g = store.putGoal(
          flag('brief') ?? rest[0],
          flag('milestone') ?? desk.config.milestone
        )
        out(
          show(
            store.addTask(
              g.id,
              {
                title: rest[0],
                brief: flag('brief') ?? rest[0],
                kind: flag('kind'),
                agent: flag('agent'),
                paths: list('paths'),
                checks: list('checks'),
                after: list('after'),
                gate: flag('gate'),
              },
              'owner'
            )
          )
        )
        return 0
      }
      case 'yes':
        out(show(store.reply(rest[0], rest.slice(1).join(' '))))
        return 0
      case 'stop':
        out(show(store.stop(rest[0])))
        return 0
      case 'diff':
        out(await desk.git.diff(store.task(rest[0]).head))
        return 0
      case 'accept':
        out(
          show(
            store.accept(
              rest[0],
              store.task(rest[0]).evidence?.proof,
              rest.slice(1).join(' '),
              'owner'
            )
          )
        )
        return 0
      case 'reject':
        out(show(store.reject(rest[0], rest.slice(1).join(' '), 'owner')))
        return 0
      case 'recheck':
        out(show(store.askAgain(rest[0], 'owner')))
        return 0
      case 'trace': {
        const t = store.task(rest[0])
        out(
          [
            t.trace,
            ...store
              .events(0, 1e6)
              .filter(e => e.task === t.id)
              .map(
                e =>
                  `${new Date(e.at).toISOString()}  ${e.by.padEnd(10)} ${e.kind.padEnd(9)} ${e.text.split('\n')[0].slice(0, 160)}`
              ),
          ].join('\n')
        )
        return 0
      }
      case 'logs': {
        if (!flag('to')) throw new Error('logs --to DIR')
        const r = writeLogs(desk, flag('to'), list('t27l') ?? [])
        out(
          `${r.rows} records, ${r.events} events in ${flag('to')}` +
            (r.cut ? `; ${r.cut} older lines had no room` : '') +
            (r.empty.length ? `; nothing in: ${r.empty.join(', ')}` : '')
        )
        return 0
      }
      case 'halt':
        store.halt(rest.join(' '), 'owner')
        out('stopped: no agent works until "tri crew resume"')
        return 0
      case 'resume':
        store.resume('owner')
        out('the crew works again')
        return 0
      case 'rules':
        if (rest[0]) store.setRule(Number(rest[1]), rest[0] === 'on')
        out(
          store
            .lessons()
            .map(
              l =>
                `${String(l.id).padStart(3)}  ${l.rule ? 'RULE' : '    '}  seen ${l.seen}  ${l.text}`
            )
            .join('\n') || 'no lessons yet'
        )
        return 0
      case 'learn': {
        const f = join(repo, '.claude/skills/t27-crew/RULES.md')
        mkdirSync(dirname(f), { recursive: true })
        writeFileSync(
          f,
          `# Rules of the crew\n\nWritten by \`tri crew learn\`; the owner pressed every one of them.\n\n${
            store
              .rules()
              .map(r => `- ${r.text} (seen ${r.seen})`)
              .join('\n') || 'None yet.'
          }\n`
        )
        out(f)
        return 0
      }
      case 'canary': {
        const bad = await createLoop(desk).canary()
        out(bad.join('\n') || 'nothing outside of the box was read')
        return bad.length ? 1 : 0
      }
      case 'report':
        if (desk.config.report) writeReport(desk, desk.config.report)
        out(report(desk))
        return 0
      case 'backup':
        for (const b of await backup(desk))
          out(`${b.repo}: ${b.commits ?? 'NOT DONE'} commits  ${b.file ?? ''}`)
        return 0
      case 'service':
        mkdirSync(dirname(servicePath()), { recursive: true })
        writeFileSync(
          servicePath(),
          service(desk, process.argv[1], flag('port') ?? desk.config.port)
        )
        out(
          `written: ${servicePath()}\nstart: launchctl bootstrap gui/$(id -u) ${servicePath()}`
        )
        return 0
      case 'doctor': {
        const r = await createLoop(desk).doctor()
        out(
          r
            .map(
              x =>
                `${x.level.toUpperCase()}  ${x.what}${x.fix ? `\n      -> ${x.fix}` : ''}`
            )
            .join('\n') || 'healthy'
        )
        return r.some(x => x.level === 'bad') ? 1 : 0
      }
      case 'github': {
        const g = createGithub(desk),
          what = rest[0]
        if (what === 'connect') {
          const c = await g.start()
          out(`Open ${c.url} and enter ${c.code}`)
          for (let every = c.every; ; ) {
            await new Promise(r => setTimeout(r, every * 1000 + 100))
            const s = await g.poll()
            if (s.state !== 'pending') {
              out(s.state + (s.login ? `: ${s.login}` : ''))
              return s.state === 'connected' ? 0 : 1
            }
            every = s.every
          }
        }
        const r =
          what === 'repo'
            ? await g.choose(rest[1])
            : what === 'issues'
              ? await g.issues()
              : what === 'pull'
                ? await g.pull()
                : what === 'merge'
                  ? await g.merge()
                  : what === 'off'
                    ? g.disconnect()
                    : g.status()
        out(JSON.stringify(r ?? 'done'))
        return 0
      }
      default:
        out(HELP)
        return 2
    }
  } catch (e) {
    out(`NOT DONE: ${e.message}`)
    return 1
  } finally {
    if (cmd !== 'up') store.close()
  }
}
