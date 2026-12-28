// The records for the page T27L LOGS of T27 OS: one row per iteration of an agent, and everything that happened in it.
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import { basename, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { LAW } from './spec.mjs'
import { mask, milestoneOf } from './store.mjs'

const NM = LAW.LOG_NOT_MEASURED
const cell = v =>
  mask(String(v ?? '').replace(/[\t\r\n]+/g, ' '))
    .trim()
    .slice(0, 200)
const row = cells => cells.map(cell).join('\t')
const when = at => new Date(at).toISOString().slice(5, 16).replace('T', ' ')
const said = v =>
  v === undefined || v === '' || v === 'none'
    ? NM
    : v === 'not_applicable'
      ? 'n/a'
      : v

const https = p => LAW.LINK_HOST + p
/** "M16: Compiler" stands on the page as M16; a milestone without such a number keeps its words. */
const short = title => /^(\w+):/.exec(title)?.[1] ?? title

/** OWNER/REPO of the checkout, '' when it does not live on GitHub. */
function repoOf(dir) {
  try {
    const url = execFileSync(
      'git',
      ['-C', dir, 'remote', 'get-url', 'origin'],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }
    ).trim()
    return /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(url)?.[1] ?? ''
  } catch {
    return ''
  }
}

/** What GitHub knows, asked once per address and never fatal: without an answer the page says n/m. */
function github(repo) {
  const seen = new Map()
  const ask = p => {
    if (!seen.has(p))
      try {
        seen.set(
          p,
          JSON.parse(
            execFileSync('gh', ['api', `repos/${p}`], {
              encoding: 'utf8',
              timeout: 15000,
              stdio: ['ignore', 'pipe', 'ignore'],
            })
          )
        )
      } catch {
        seen.set(p, null)
      }
    return seen.get(p)
  }
  return {
    repo,
    milestone: url => {
      const m = milestoneOf(url)
      return ask(`${m.repo}/milestones/${m.number}`)
    },
    issue: n => (repo ? ask(`${repo}/issues/${n}`) : null),
  }
}

/** Every start of an agent is an iteration; it ends with the last thing said before the next start. */
function ofCrew({ store, config }, hub) {
  const rows = [],
    trace = []
  const all = store.events(0, 1e6).filter(e => e.task)
  for (const t of store.tasks()) {
    const ms = store.goals().find(g => g.id === t.goal)?.milestone
    const mine = all.filter(e => e.task === t.id)
    for (const e of mine)
      trace.push([
        e.at,
        row([t.trace, when(e.at), e.by, e.kind, e.text.split('\n')[0]]),
      ])
    const starts = mine.filter(e => e.kind === 'claim')
    const turns = starts.length ? starts : mine.slice(0, 1)
    turns.forEach((s, i) => {
      const until = turns[i + 1]?.id ?? Infinity
      const part = mine.filter(e => e.id >= s.id && e.id < until)
      const last = i === turns.length - 1
      const end = part.at(-1)
      const cmd = config.agents[s.by]?.cmd ?? []
      const model = cmd[cmd.findIndex(x => x === '-m' || x === '--model') + 1]
      const green = part.some(e => e.kind === 'passed')
      rows.push([
        s.at,
        row([
          when(s.at),
          t.trace,
          'crew',
          `${t.id} ${t.title}`,
          ms ? short(hub.milestone(ms)?.title ?? ms) : NM,
          starts.length ? s.by : NM,
          starts.length && cmd.length ? model.split('/').at(-1) : NM,
          last ? t.state : end.kind,
          green ? 'green' : part.some(e => e.kind === 'red') ? 'red' : NM,
          NM,
          starts.length ? (config.agents[s.by]?.cost ?? NM) : NM,
          (last && !['stopped', 'waiting'].includes(t.state)) ||
          !['reject', 'failed', 'red', 'stop'].includes(end.kind)
            ? last && t.state === 'waiting'
              ? t.note
              : ''
            : end.text.split('\n')[0],
          hub.repo && t.paths.length === 1
            ? https(`${hub.repo}/blob/HEAD/${t.paths[0]}`)
            : '',
          ms ?? '',
        ]),
      ])
    })
  }
  return { rows, trace }
}

/** Receipts of other lanes, one JSON a line; the day stands in the name of the file, they carry no hour. */
function ofReceipts(file, hub) {
  const day = /\d{4}-(\d\d-\d\d)/.exec(basename(file))
  const at = Date.parse(day?.[0] ?? '') || 0
  return readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, i) => {
      if (!line.trim()) return []
      let r
      try {
        r = JSON.parse(line)
      } catch {
        r = { component: `line ${i + 1} is no JSON`, status: 'blocked' }
      }
      const issue = /^\d+$/.test(r.issue ?? '') ? r.issue : ''
      const ms = issue ? hub.issue(issue)?.milestone : null
      return [
        [
          at + i,
          row([
            day?.[1] ?? NM,
            `t27l-${day?.[1] ?? 'x'}-${i + 1}`,
            't27l',
            // The M1..M5 of a receipt are the steps of its issue, not milestones of GitHub.
            [r.issue, r.component, r.milestone && `(${r.milestone})`]
              .filter(Boolean)
              .join(' '),
            ms ? short(ms.title) : NM,
            said(r.orchestrator),
            said(r.model),
            said(r.status),
            said(r.tests),
            said(r.visual_regression),
            said(r.cost_tier),
            [].concat(r.blockers ?? []).join('; '),
            issue && hub.repo ? https(`${hub.repo}/issues/${issue}`) : '',
            ms?.html_url ?? '',
          ]),
        ],
      ]
    })
}

/** Newest first, as many whole lines as the page has room for. */
function fit(lines, max) {
  let text = '',
    n = 0
  for (const [, l] of lines.sort((a, b) => b[0] - a[0])) {
    if (Buffer.byteLength(text + l) + 1 > max) break
    text += `${l}\n`
    n++
  }
  return { text, n, cut: lines.length - n }
}

export function writeLogs(
  desk,
  to,
  receipts = [],
  hub = github(repoOf(desk.root ?? desk.repo))
) {
  const crew = ofCrew(desk, hub)
  const more = receipts.map(f => [f, existsSync(f) ? ofReceipts(f, hub) : []])
  const rows = fit([...crew.rows, ...more.flatMap(m => m[1])], LAW.LOG_ROWS_MAX)
  const trace = fit(crew.trace, LAW.LOG_TRACE_MAX)
  mkdirSync(to, { recursive: true, mode: 0o700 })
  for (const [name, text] of [
    ['page.tsv', rows.text],
    ['trace.tsv', trace.text],
  ]) {
    const tmp = join(to, `.${name}.tmp`)
    writeFileSync(tmp, text, { mode: 0o600 })
    chmodSync(tmp, 0o600)
    renameSync(tmp, join(to, name))
  }
  return {
    rows: rows.n,
    events: trace.n,
    cut: rows.cut + trace.cut,
    empty: [
      ...(crew.rows.length ? [] : ['crew']),
      ...more.filter(m => !m[1].length).map(m => m[0]),
    ],
  }
}
