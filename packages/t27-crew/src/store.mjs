// The desk itself: goals, tasks, events, lessons. Every change of a state goes through the table of crew-desk.t27.
// SQLite with immediate transactions, because the web, the loop and every MCP client are separate processes.
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, chmodSync } from 'node:fs'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { LAW } from './spec.mjs'

export class Refused extends Error {}
const no = text => {
  throw new Refused(text)
}

const SCHEMA = `
create table if not exists goals(id integer primary key, text text not null, state text not null, by text not null, at integer not null);
create table if not exists tasks(id integer primary key, goal integer not null references goals(id), title text not null, brief text not null,
  kind text not null, agent text not null, paths text not null, after text not null, checks text not null, gate text not null default '',
  state text not null, tries integer not null default 0, attempt integer not null default 0, lease text, worker text, until integer,
  tree text, base text, head text, note text not null default '', answer text not null default '', evidence text, issue integer,
  at integer not null, moved integer not null);
create table if not exists events(id integer primary key, goal integer, task integer, kind text not null, text text not null, by text not null, at integer not null);
create table if not exists lessons(id integer primary key, sign text not null unique, text text not null, seen integer not null, rule integer not null default 0, at integer not null);
create table if not exists kv(k text primary key, v text not null);`

/** A path of the repository, or a refusal. "." is the whole repository. */
export function cleanPath(p) {
  if (typeof p !== 'string' || !p.trim()) no('empty path')
  if (/[\0\\*?\[\]]/.test(p) || p.startsWith('/') || /^[A-Za-z]:/.test(p))
    no(`path "${p}": only a plain path inside the repository`)
  const parts = p
    .trim()
    .split('/')
    .filter(x => x && x !== '.')
  if (parts.includes('..') || parts.some(x => x.toLowerCase() === '.git'))
    no(`path "${p}" leaves the repository`)
  return parts.join('/') || '.'
}
// A Mac does not tell Src from src, so neither do we.
const fold = p => p.normalize('NFC').toLowerCase()
export const inside = (file, scope) =>
  scope === '.' ||
  fold(file) === fold(scope) ||
  fold(file).startsWith(`${fold(scope)}/`)
export const overlap = (a, b) =>
  a.some(x => b.some(y => inside(x, y) || inside(y, x)))

/** A milestone is named by its address on GitHub, nothing else counts. */
export function milestoneOf(url) {
  const m = /^([\w.-]+)\/([\w.-]+)\/milestone\/(\d+)$/.exec(
    String(url ?? '').startsWith(LAW.LINK_HOST)
      ? String(url).slice(LAW.LINK_HOST.length)
      : ''
  )
  if (!m) no(`milestone "${url}": https://github.com/OWNER/REPO/milestone/N`)
  return { url: String(url), repo: `${m[1]}/${m[2]}`, number: Number(m[3]) }
}

export const terminal = state => LAW.STATES.indexOf(state) >= LAW.TERMINAL_FROM

const HIDE = new RegExp(
  `(${LAW.MASK.map(m => m.replace(/[^\w ]/g, '\\$&')).join('|')})[\\w.\\-]{${LAW.MASK_FROM},}`,
  'g'
)
/** Nothing that looks like a key is written down. */
export const mask = text => String(text).replace(HIDE, '$1****')

/** What the one who accepts has to name: another commit, file or exit code gives another proof. */
export const proofOf = e =>
  createHash('sha256')
    .update(
      JSON.stringify([
        e.head ?? null,
        e.files ?? [],
        (e.checks ?? []).map(c => [c.name, c.exit]),
        e.report ?? null,
      ])
    )
    .digest('hex')
    .slice(0, 16)

/** The state after an event, or null when the table has no such rule. */
export function nextState(state, event, guards = {}) {
  for (let i = 0; i < LAW.RULES; i++)
    if (
      LAW.FROM[i] === state &&
      LAW.EVENT[i] === event &&
      (LAW.GUARD[i] === 'else' || guards[LAW.GUARD[i]] === true)
    )
      return LAW.TO[i]
  return null
}

export function openStore(
  dir,
  { config = { agents: {}, checks: {} }, now = Date.now } = {}
) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const file = join(dir, 'desk.sqlite')
  const db = new DatabaseSync(file)
  db.exec(
    'pragma journal_mode=wal; pragma busy_timeout=8000; pragma foreign_keys=on'
  )
  db.exec(SCHEMA)
  // A desk of version 1 has no traces yet.
  for (const t of ['tasks', 'events'])
    if (
      !db
        .prepare(`pragma table_info(${t})`)
        .all()
        .some(c => c.name === 'trace')
    )
      try {
        db.exec(`alter table ${t} add column trace text not null default ''`)
      } catch (e) {
        if (!/duplicate column/.test(e.message)) throw e
      }
  for (const [c, how] of [
    [
      'prio',
      `integer not null default ${LAW.PRIORITIES.indexOf(LAW.PRIORITY)}`,
    ],
    ['must', "text not null default '[]'"],
  ])
    if (
      !db
        .prepare('pragma table_info(tasks)')
        .all()
        .some(x => x.name === c)
    )
      try {
        db.exec(`alter table tasks add column ${c} ${how}`)
      } catch (e) {
        if (!/duplicate column/.test(e.message)) throw e
      }
  if (
    !db
      .prepare('pragma table_info(goals)')
      .all()
      .some(c => c.name === 'milestone')
  )
    try {
      db.exec("alter table goals add column milestone text not null default ''")
    } catch (e) {
      if (!/duplicate column/.test(e.message)) throw e
    }
  chmodSync(file, 0o600)
  const one = (sql, ...a) => db.prepare(sql).get(...a)
  const all = (sql, ...a) => db.prepare(sql).all(...a)
  const run = (sql, ...a) => db.prepare(sql).run(...a)
  const tx = work => {
    db.exec('begin immediate')
    try {
      const r = work()
      db.exec('commit')
      return r
    } catch (e) {
      db.exec('rollback')
      throw e
    }
  }
  const row = t =>
    t && {
      ...t,
      paths: JSON.parse(t.paths),
      after: JSON.parse(t.after),
      checks: JSON.parse(t.checks),
      must: JSON.parse(t.must),
      evidence: t.evidence ? JSON.parse(t.evidence) : null,
    }
  const task = id =>
    row(one('select * from tasks where id=?', Number(id))) ??
    no(`no task ${id}`)
  const say = (kind, text, { goal = null, task: t = null, by = 'desk' } = {}) =>
    run(
      "insert into events(goal,task,kind,text,by,at,trace) values(?,?,?,?,?,?,coalesce((select trace from tasks where id=?),''))",
      goal,
      t,
      kind,
      mask(text).slice(0, 4000),
      by,
      now(),
      t
    )

  const accepting = config.accept !== 'check' && LAW.ACCEPT_REQUIRED
  const FIELDS = [
    'lease',
    'worker',
    'until',
    'tree',
    'base',
    'head',
    'note',
    'answer',
    'evidence',
    'tries',
    'attempt',
  ]
  function move(t, event, text, patch = {}, by = 'desk') {
    const to = nextState(t.state, event, {
      may_retry: t.tries < LAW.RETRY_MAX,
      free_paths: patch.free === true,
      needs_accept: patch.reader ?? accepting,
    })
    if (!to) no(`task ${t.id} is ${t.state}: "${event}" has no rule there`)
    const set = { ...patch, state: to, moved: now() }
    delete set.free
    delete set.reader
    if (to !== 'working')
      Object.assign(set, {
        until: null,
        ...(to === 'checking' ? {} : { lease: null, worker: null }),
      })
    if (set.evidence && typeof set.evidence !== 'string')
      set.evidence = JSON.stringify(set.evidence)
    for (const k of ['note', 'evidence']) if (set[k]) set[k] = mask(set[k])
    const keys = Object.keys(set)
    for (const k of keys)
      if (![...FIELDS, 'state', 'moved'].includes(k))
        throw new Error(`field ${k}`)
    run(
      `update tasks set ${keys.map(k => `${k}=?`).join(',')} where id=?`,
      ...keys.map(k => set[k]),
      t.id
    )
    say(event, text, { goal: t.goal, task: t.id, by })
    return task(t.id)
  }

  const held = () =>
    all(
      `select * from tasks where state in (${LAW.HOLDS_PATHS.map(() => '?').join(',')})`,
      ...LAW.HOLDS_PATHS
    ).map(row)
  const mine = (id, lease) => {
    const t = task(id)
    if (t.state !== 'working' || !lease || t.lease !== lease)
      no(`task ${id} is not yours any more: stop writing`)
    return t
  }

  const free = name =>
    !LAW.FREE_ONLY ||
    (Object.hasOwn(config.agents, name) && config.agents[name].cost === 'free')
  const halted = () => {
    const h = one("select v from kv where k='halt'")
    return h ? JSON.parse(h.v) : null
  }
  /** Everybody who ever held this task. */
  const authors = id =>
    all("select distinct by from events where task=? and kind='claim'", id).map(
      e => e.by
    )
  function reader(id, by) {
    const t = task(id)
    if (t.state !== 'review') no(`task ${id} is ${t.state}, not in review`)
    if (!by || authors(t.id).includes(by))
      no(`${by || 'nobody'} worked on task ${id}: another one accepts it`)
    return t
  }

  function addTask(goal, x, by) {
    const g =
      one('select * from goals where id=?', Number(goal)) ??
      no(`no goal ${goal}`)
    const title = String(x.title ?? '').trim(),
      brief = String(x.brief ?? '').trim()
    if (!title || title.length > 160) no('title: 1 to 160 letters')
    if (!brief || brief.length > LAW.GOAL_MAX)
      no(`brief: 1 to ${LAW.GOAL_MAX} letters`)
    const kind = x.kind ?? 'write'
    if (!LAW.TASK_KINDS.includes(kind))
      no(`kind: ${LAW.TASK_KINDS.join(' or ')}`)
    const agent = x.agent ?? 'any'
    if (agent !== 'any' && !Object.hasOwn(config.agents, agent))
      no(
        `no agent "${agent}"; there are: ${Object.keys(config.agents).join(', ')}`
      )
    if (agent !== 'any' && !free(agent))
      no(`${agent} costs money: only agents with "cost": "free" get tasks`)
    if (config.agents[agent]?.socket && kind === 'write')
      no(`${agent} works in a folder of its own on the server: only read tasks`)
    const list = (v, n) => {
      v ??= []
      if (!Array.isArray(v)) no(`${n}: a list`)
      return v
    }
    const paths = [...new Set(list(x.paths, 'paths').map(cleanPath))]
    if (kind === 'write' && !paths.length)
      no('a task that writes names its paths')
    if (kind === 'read' && paths.length) no('a task that reads holds no paths')
    if (paths.length > LAW.PATHS_MAX) no(`at most ${LAW.PATHS_MAX} paths`)
    const checks = [...new Set(list(x.checks, 'checks'))]
    for (const c of checks)
      if (!Object.hasOwn(config.checks, c))
        no(
          `no check "${c}" in crew.json; there are: ${Object.keys(config.checks).join(', ')}`
        )
    if (LAW.CHECK_REQUIRED && kind === 'write' && !checks.length)
      no('a task that writes names at least one check')
    const after = [...new Set(list(x.after, 'after').map(Number))]
    for (const a of after)
      if (task(a).state === 'stopped')
        no(`task ${a} was stopped: nothing can come after it`)
    const must = list(x.must, 'must').map(String)
    const prio = LAW.PRIORITIES.indexOf(x.priority ?? LAW.PRIORITY)
    if (prio < 0) no(`priority: one of ${LAW.PRIORITIES.join(', ')}`)
    const gate = x.gate ?? ''
    if (gate && !LAW.GATED.includes(gate))
      no(`gate: one of ${LAW.GATED.join(', ')}`)
    if (
      one('select count(*) n from tasks where goal=?', g.id).n >=
      LAW.GOAL_TASKS_MAX
    )
      no(`a goal holds at most ${LAW.GOAL_TASKS_MAX} tasks`)
    const { lastInsertRowid } = run(
      'insert into tasks(goal,title,brief,kind,agent,paths,after,checks,gate,state,at,moved,trace,prio,must) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      g.id,
      title,
      brief,
      kind,
      agent,
      JSON.stringify(paths),
      JSON.stringify(after),
      JSON.stringify(checks),
      gate,
      LAW.INITIAL,
      now(),
      now(),
      `t27-${randomUUID()}`,
      prio,
      JSON.stringify(must)
    )
    const t = task(Number(lastInsertRowid))
    say('added', title, { goal: g.id, task: t.id, by })
    return gate ? move(t, 'gate', `NEED_APPROVAL: ${gate}`, {}, by) : t
  }

  const get = k => {
    const r = one('select v from kv where k=?', k)
    return r ? JSON.parse(r.v) : null
  }
  const set = (k, v) =>
    run(
      'insert into kv values(?,?) on conflict(k) do update set v=excluded.v',
      k,
      JSON.stringify(v)
    )
  const resting = name => (get(`rest:${name}`)?.until ?? 0) > now()
  /** Each refusal in a row doubles the rest, up to a limit. */
  const rest = name => {
    const min = Math.min(
      (get(`rest:${name}`)?.min ?? LAW.REST_MIN / 2) * 2,
      LAW.REST_MAX_MIN
    )
    set(`rest:${name}`, { min, until: now() + min * 60000 })
    return min
  }
  const today = () => {
    const n = kind =>
      one(
        'select count(*) n from events where kind=? and at>?',
        kind,
        now() - 86400000
      ).n
    return n('claim') - n('limited')
  }

  return {
    dir,
    db,
    resting,
    rest: name => tx(() => rest(name)),
    today,
    config,
    task,
    tasks: () => all('select * from tasks order by id').map(row),
    goals: () => all('select * from goals order by id'),
    events: (since = 0, limit = 300) =>
      all(
        'select * from (select * from events where id>? order by id desc limit ?) order by id',
        since,
        limit
      ),
    say,
    close: () => db.close(),

    /** The door for people and conductors: a goal without a milestone is not taken. */
    putGoal(text, milestone, opts) {
      if (LAW.GOAL_NEEDS_MILESTONE && !milestone)
        no(
          'a goal needs its milestone: https://github.com/OWNER/REPO/milestone/N'
        )
      return this.addGoal(text, { ...opts, milestone })
    },
    setMilestone: (id, milestone) =>
      run(
        'update goals set milestone=? where id=?',
        milestoneOf(milestone).url,
        id
      ),
    addGoal: (text, { by = 'owner', plan = false, milestone = '' } = {}) =>
      tx(() => {
        text = String(text ?? '').trim()
        if (!text || text.length > LAW.GOAL_MAX)
          no(`goal: 1 to ${LAW.GOAL_MAX} letters`)
        const id = Number(
          run(
            'insert into goals(text,state,by,at,milestone) values(?,?,?,?,?)',
            text,
            plan ? 'planning' : 'open',
            by,
            now(),
            milestone ? milestoneOf(milestone).url : ''
          ).lastInsertRowid
        )
        say('goal', text, { goal: id, by })
        return one('select * from goals where id=?', id)
      }),
    setGoal: (id, state) =>
      run('update goals set state=? where id=?', state, id),
    addTask: (goal, x, by = 'conductor') => tx(() => addTask(goal, x, by)),
    /** All or nothing. `after` holds positions in the list, from 1. */
    addPlan: (goal, list, by = 'conductor') =>
      tx(() => {
        if (!Array.isArray(list) || !list.length)
          no('a plan is a list of tasks')
        const ids = []
        for (const x of list) {
          const after = (x.after ?? []).map(
            n =>
              ids[n - 1] ??
              no(`"after": ${n} is not an earlier task of the plan`)
          )
          ids.push(addTask(goal, { ...x, after }, by).id)
        }
        run("update goals set state='open' where id=?", goal)
        return ids
      }),

    /** The next task this worker may take, with its paths locked, or null. */
    claim: ({
      worker,
      agent = 'any',
      ttl = LAW.LEASE_S,
      kinds = LAW.TASK_KINDS,
      less = 0,
    }) =>
      tx(() => {
        if (LAW.NOT_A_WORKER.includes(worker)) no(`${worker} does not work`)
        if (halted() || !free(agent) || resting(agent)) return null
        if (today() >= LAW.DAY_ATTEMPTS) return null
        const busy = held()
        if (
          busy.filter(t => LAW.BUSY.includes(t.state)).length >=
            LAW.TASKS_AT_ONCE - less ||
          busy.some(t => t.worker === worker)
        )
          return null
        for (const t of all(
          "select * from tasks where state='queued' order by prio, id"
        ).map(row)) {
          if (
            (t.agent !== 'any' && t.agent !== agent) ||
            !kinds.includes(t.kind)
          )
            continue
          if (
            t.after.some(a => task(a).state !== 'done') ||
            busy.some(b => overlap(b.paths, t.paths))
          )
            continue
          return move(
            t,
            'claim',
            `${worker} takes it: ${t.paths.join(', ') || 'reads only'}`,
            {
              free: true,
              lease: randomUUID(),
              worker,
              until: now() + ttl * 1000,
              tries: t.tries + 1,
              attempt: t.attempt + 1,
            },
            worker
          )
        }
        return null
      }),
    place: (id, lease, { tree, base }) =>
      tx(() => {
        mine(id, lease)
        run('update tasks set tree=?, base=? where id=?', tree, base, id)
        return task(id)
      }),
    beat: (id, lease, ttl = LAW.LEASE_S) =>
      tx(() => {
        mine(id, lease)
        run('update tasks set until=? where id=?', now() + ttl * 1000, id)
        return true
      }),
    submit: (id, lease, note = '') =>
      tx(() => {
        const t = mine(id, lease)
        return move(
          t,
          'submit',
          'handed in, now the checks',
          { note: String(note).slice(0, 8000) },
          t.worker
        )
      }),
    ask: (id, lease, question) =>
      tx(() => {
        const t = mine(id, lease)
        return move(
          t,
          'ask',
          question,
          { note: String(question).slice(0, 8000) },
          t.worker
        )
      }),
    fail: (id, lease, why) =>
      tx(() => {
        const t = mine(id, lease)
        return move(
          t,
          'failed',
          why,
          { note: String(why).slice(0, 8000) },
          t.worker
        )
      }),

    /** The model has no quota: the task goes back as it was, the agent rests, nobody pays. */
    limited: (id, lease, why) =>
      tx(() => {
        const t = mine(id, lease),
          min = rest(t.worker)
        return move(
          t,
          'limited',
          `WAITING_RATE_LIMIT ${t.worker}, ${min} min: ${why}`,
          { tries: t.tries - 1 },
          t.worker
        )
      }),
    /** Tasks that used up their tries and that nobody has taken apart yet. A question of an agent is not one. */
    exhausted: () =>
      all("select * from tasks where state='waiting' order by prio, id")
        .map(row)
        .filter(
          t =>
            !get(`split:${t.id}`) &&
            t.tries >= LAW.RETRY_MAX &&
            ['failed', 'lost', 'red', 'conflict', 'reject'].includes(
              one(
                'select kind from events where task=? order by id desc limit 1',
                t.id
              )?.kind
            )
        ),
    /** Smaller tasks in place of one that failed, never wider than it was. */
    split: (id, cause, list, by) =>
      tx(() => {
        const t = task(id)
        if (t.state !== 'waiting') no(`task ${id} is ${t.state}`)
        if (
          !Array.isArray(list) ||
          !list.length ||
          list.length > LAW.SPLIT_TASKS_MAX
        )
          no(`1 to ${LAW.SPLIT_TASKS_MAX} smaller tasks`)
        const ids = []
        for (const x of list) {
          const paths = t.kind === 'read' ? [] : (x.paths ?? t.paths)
          if (!paths.every(p => t.paths.some(o => inside(cleanPath(p), o))))
            no('a smaller task may not go outside of the old paths')
          ids.push(
            addTask(
              t.goal,
              {
                title: String(x.title ?? '').slice(0, 160),
                brief: x.brief,
                kind: t.kind,
                paths,
                checks: t.checks,
                // What the whole must hold is asked of the last part.
                must: ids.length === list.length - 1 ? t.must : [],
                after: [...t.after, ...ids.slice(-1)],
                gate: t.gate,
                priority: 'failed',
              },
              by
            ).id
          )
          set(`split:${ids.at(-1)}`, { of: t.id })
        }
        set(`split:${id}`, { cause, into: ids })
        for (const o of all("select * from tasks where state='queued'").map(
          row
        ))
          if (o.after.includes(t.id))
            run(
              'update tasks set after=? where id=?',
              JSON.stringify([...o.after.filter(a => a !== t.id), ids.at(-1)]),
              o.id
            )
        move(t, 'stop', `split into ${ids.join(', ')}: ${cause}`, {}, by)
        return ids
      }),

    /** The verdict of the checks. A conflict drops the old commit: the next attempt starts from what is merged now. */
    judge: (id, verdict, text, patch = {}) =>
      tx(() =>
        move(task(id), verdict, text, {
          note: String(text).slice(0, 8000),
          ...patch,
        })
      ),
    /** The word of the one who gave the task. The checks run once more after it, on the merged result. */
    accept: (id, proof, why, by) =>
      tx(() => {
        const t = reader(id, by),
          have = t.evidence?.proof
        if (!have || have !== proof)
          no(`the proof of task ${id} is another one: read desk_task again`)
        if (
          t.kind === 'write' &&
          (!t.evidence.files?.length || !t.evidence.checks?.length)
        )
          no(`task ${id} has no evidence`)
        if (!String(why ?? '').trim()) no('say what you have looked at')
        return move(t, 'accept', why, {}, by)
      }),
    reject: (id, why, by) =>
      tx(() => {
        const t = reader(id, by)
        if (!String(why ?? '').trim())
          no('say what is wrong: the agent reads it')
        return move(t, 'reject', why, { note: String(why).slice(0, 8000) }, by)
      }),
    /** Accepted work that turned out red: it goes back to work, with the words of the check. */
    withdraw: (id, why) =>
      tx(() =>
        move(task(id), 'withdrawn', why, {
          note: String(why).slice(0, 8000),
          tries: 0,
          head: null,
        })
      ),
    askAgain: (id, by) =>
      tx(() => {
        const t = task(id)
        if (t.state !== 'done') no(`task ${id} is ${t.state}, not done`)
        run("insert or replace into kv values(?,'1')", `again:${t.id}`)
        say('recheck', 'to be checked again', { goal: t.goal, task: t.id, by })
        return t
      }),
    nextAgain: () => {
      const k = one(
        "select k from kv where k like 'again:%' order by k limit 1"
      )
      return k ? Number(k.k.slice(6)) : null
    },
    halted,
    halt: (why, by) =>
      tx(() => {
        run(
          "insert or replace into kv values('halt',?)",
          JSON.stringify({ why: mask(why || 'stop'), by, at: now() })
        )
        say('halt', why || 'stop', { by })
        return halted()
      }),
    resume: by =>
      tx(() => {
        if (by !== 'owner') no('only the owner starts the crew again')
        run("delete from kv where k='halt'")
        say('resume', 'the crew works again', { by })
      }),
    authors,
    reply: (id, answer) =>
      tx(() => {
        const t = task(id)
        return move(
          t,
          'reply',
          answer || 'yes',
          {
            tries: 0,
            answer: `${t.answer}\n${answer || 'yes'}`.trim().slice(-6000),
          },
          'owner'
        )
      }),
    stop: (id, by = 'owner') =>
      tx(() => move(task(id), 'stop', 'stopped', {}, by)),
    /** Whoever went silent loses the task, never the work: the commit stays, the paths are free. */
    sweep: () =>
      tx(() =>
        all("select * from tasks where state='working' and until<?", now())
          .map(row)
          .map(t =>
            move(t, 'lost', `${t.worker} went silent`, {
              note: 'the last agent went silent in the middle',
            })
          )
      ),

    lesson: (sign, text) =>
      tx(() => {
        run(
          'insert into lessons(sign,text,seen,at) values(?,?,1,?) on conflict(sign) do update set seen=seen+1, at=excluded.at',
          sign,
          String(text).slice(0, 400),
          now()
        )
        const l = one('select * from lessons where sign=?', sign)
        if (l.seen === LAW.RULE_AFTER_SEEN)
          say('lesson', `seen twice, may become a rule: ${l.text}`)
        return l
      }),
    lessons: () =>
      all('select * from lessons order by rule desc, seen desc, id'),
    rules: () => all('select * from lessons where rule=1 order by id'),
    setRule: (id, on) =>
      tx(() => {
        const l =
          one('select * from lessons where id=?', id) ?? no(`no lesson ${id}`)
        if (
          on &&
          !l.rule &&
          one('select count(*) n from lessons where rule=1').n >= LAW.RULES_KEEP
        )
          no(`at most ${LAW.RULES_KEEP} rules: take one off first`)
        run('update lessons set rule=? where id=?', on ? 1 : 0, id)
      }),
    setIssue: (id, n) => run('update tasks set issue=? where id=?', n, id),

    get,
    set,
    del: k => run('delete from kv where k=?', k),
    /** One loop at a time: a second cron sees the first and leaves. */
    lock: (who, ttl = LAW.BEAT_S) =>
      tx(() => {
        const l = one("select v from kv where k='loop'"),
          cur = l && JSON.parse(l.v)
        if (cur && cur.who !== who && cur.until > now()) return false
        run(
          "insert into kv values('loop',?) on conflict(k) do update set v=excluded.v",
          JSON.stringify({ who, until: now() + ttl * 1000 })
        )
        return true
      }),
    unlock: who =>
      tx(() => {
        const l = one("select v from kv where k='loop'")
        if (l && JSON.parse(l.v).who === who)
          run("delete from kv where k='loop'")
      }),
  }
}
