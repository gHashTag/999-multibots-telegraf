/**
 * GODMODE: a goal carried to its end by Hermes and DSH (automation/agent-run.t27).
 *
 * One round is a step of an agent and a look of the judge at what it brought.
 * Every change of state goes through the table of the spec (runNext) and is
 * written down, so a run goes on while the app is closed and nothing is lost
 * when this process starts again.
 *
 *   POST /api/crew {do:"start", goal, agent, model}   {do:"stop", id}   {do:"reply", id, text}
 *   GET  /api/crew?run=<id>
 */
import { randomBytes } from 'node:crypto'
import {
  RUN_INITIAL,
  runEnded,
  runNext,
  type RunEvent,
  type RunState,
} from '../../../packages/vibee-atoms/src/agent-run'
import {
  GATED,
  GOAL_MAX,
  RETRY_MAX,
  RUN_MIN,
  STEPS_MAX,
} from '../../../packages/vibee-atoms/src/spec/agent-run.gen'
import { CREW } from '../../../packages/vibee-atoms/src/spec/chat-studio.gen'
import type { CrewAnswer } from './routes'

export interface RunStep {
  who: string
  text: string
  /** What the judge said about it. */
  why?: string
  model?: string
}
export interface Run {
  id: string
  owner: string
  goal: string
  /** Who was asked; TRI hands the steps out between the other two. */
  lead: string
  model: string
  state: RunState
  steps: RunStep[]
  /** Who takes the next step, and with what. */
  next: { who: string; what: string }
  retries: number
  note: string
  since: number
}
interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export interface RunDeps {
  db: Db
  door: (line: object) => Promise<CrewAnswer>
  now?: () => number
  pause?: (ms: number) => Promise<unknown>
}

const STEP_WAIT_S = 900 // t27-plumbing: how long the gate waits for one step
const ROOM = 3000 // t27-plumbing: how much of one step the judge reads
const RECENT = 5 // t27-plumbing: older steps are read by their ends only
const OLD_ROOM = 500 // t27-plumbing: the end of a step holds its evidence
const KEEP = 12000 // t27-plumbing: how much of one step is stored
const REST_MS = 8000 // t27-plumbing: a breath before the same step again
const HANDS = CREW.slice(1)
const live = new Map<string, Run>()
let table: Promise<unknown> | null = null

const ready = (db: Db) =>
  (table ??= db
    .query(
      `CREATE TABLE IF NOT EXISTS agent_runs (
         id TEXT PRIMARY KEY, owner TEXT NOT NULL, state TEXT NOT NULL,
         run JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`
    )
    .catch(e => {
      table = null
      throw e
    }))

const save = async (db: Db, run: Run) => {
  await ready(db)
  await db.query(
    `INSERT INTO agent_runs (id, owner, state, run) VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET state = $3, run = $4, updated_at = now()`,
    [run.id, run.owner, run.state, JSON.stringify(run)]
  )
}

const LAW = `Laws of this run:
- Do the work yourself with your tools; do not describe what could be done and do not ask what you can find out.
- Never do these by yourself: ${GATED.join('; ')}. When the goal needs one, prepare everything up to it, stop, and end with a line "NEED_APPROVAL: <exactly what and why>".
- Never print keys, tokens or passwords.
- End with EVIDENCE: the command and its real output, the path of the file, or the address, that shows the step is done. If something failed, say so.`

const history = (run: Run) =>
  run.steps
    .map(
      (s, i) =>
        `Step ${i + 1}, ${s.who}:\n${s.text.slice(i < run.steps.length - RECENT ? -OLD_ROOM : -ROOM)}${s.why ? `\nThe judge: ${s.why}` : ''}`
    )
    .join('\n\n') || 'none yet'

const stepAsk = (run: Run) =>
  run.next.who === 'tri'
    ? `You are TRI, the conductor of two agents on a server: hermes (search, memory, errands, files) and dsh (code, shell, repositories). The goal of the owner:\n${run.goal}\n\nWrite a short plan in the language of the goal: at most 5 steps, each with its agent and the evidence that will show it is done. If the goal is only a text, write the finished text instead of a plan.`
    : `You carry a goal to its end, one step at a time, without the owner beside you.\nThe goal: ${run.goal}\n\nDone so far:\n${history(run)}\n\nYour step now: ${run.next.what || 'the first useful step towards the goal; do as much as you can'}\n\n${LAW}\nAnswer in the language of the goal.`

const judgeAsk = (run: Run) =>
  `You are the judge of an agent's run. You trust evidence, not promises.\nThe goal of the owner: ${run.goal}\n\nThe steps:\n${history(run)}\n\nDecide:\n- "done": every part of the goal is reached and the steps hold evidence of it (real output, a path, an address, or the finished text itself when the goal is a text). A plan is not done.\n- "ask": the next move needs the owner: one of ${GATED.join('; ')}; or a choice or a secret only the owner has; or a step ends with NEED_APPROVAL.\n- "more": anything else.\nAnswer with JSON only: {"verdict":"done|more|ask","why":"one or two sentences for the owner in the language of the goal","next":"the next step, concrete, or empty","agent":"hermes|dsh"}`

export function readVerdict(text: string): {
  event: 'passed' | 'more' | 'ask'
  why: string
  next: string
  who: string
} | null {
  try {
    const j = JSON.parse(
      text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)
    )
    const event = { done: 'passed', more: 'more', ask: 'ask' }[
      String(j.verdict) as 'done' | 'more' | 'ask'
    ] as 'passed' | 'more' | 'ask' | undefined
    if (!event) return null
    return {
      event,
      why: String(j.why ?? '').slice(0, 600),
      next: String(j.next ?? '').slice(0, 2000),
      who: String(j.agent ?? ''),
    }
  } catch {
    return null
  }
}

const move = async (deps: RunDeps, run: Run, event: RunEvent) => {
  const now = (deps.now ?? Date.now)()
  run.state = runNext(run.state, event, {
    may_retry: run.retries < RETRY_MAX,
    has_budget:
      run.steps.length < STEPS_MAX && now - run.since < RUN_MIN * 60_000,
  })
  await save(deps.db, run)
}

/** Round after round until the machine rests: ended, or waiting for a person. */
async function drive(deps: RunDeps, run: Run): Promise<void> {
  live.set(run.id, run)
  // A run that was stopped meanwhile is a different state; its answer is dropped.
  const still = (s: RunState) => run.state === s
  try {
    while (still('acting') || still('checking')) {
      if (still('acting')) {
        const { who } = run.next
        const got = await deps.door(
          who === 'tri'
            ? { do: 'think', text: stepAsk(run), model: run.model }
            : {
                do: 'ask',
                agent: who,
                text: stepAsk(run),
                wait: STEP_WAIT_S,
                run: run.id,
              }
        )
        if (!still('acting')) break
        if (got.ok && got.text) {
          run.steps.push({
            who,
            text: got.text.slice(-KEEP),
            ...(got.model ? { model: got.model } : {}),
          })
          run.retries = 0
          run.note = ''
          await move(deps, run, 'answered')
          continue
        }
        run.note = `${who}: ${String(got.error ?? 'no answer').slice(0, 200)}`
        await move(deps, run, 'failed')
        run.retries += 1
        // Under TRI the step may go to the other one.
        if (run.lead === 'tri' && who !== 'tri')
          run.next.who = HANDS.find(h => h !== who) ?? who
        if (still('acting'))
          await (deps.pause ?? (ms => new Promise(r => setTimeout(r, ms))))(
            REST_MS
          )
        continue
      }
      const got = await deps.door({
        do: 'think',
        text: judgeAsk(run),
        model: run.model,
      })
      if (!still('checking')) break
      const said = got.ok && got.text ? readVerdict(got.text) : null
      if (!said) {
        run.note = 'judge'
        await move(deps, run, 'failed')
        break
      }
      const last = run.steps[run.steps.length - 1]
      if (last) last.why = said.why
      run.next = {
        who:
          run.lead !== 'tri'
            ? run.lead
            : (HANDS.find(h => h === said.who) ?? HANDS[0]),
        what: said.next,
      }
      await move(deps, run, said.event)
    }
  } catch (e) {
    console.error('[runs] stopped by', (e as Error)?.name ?? 'Error')
  } finally {
    if (live.get(run.id) === run && !still('acting') && !still('checking'))
      live.delete(run.id)
  }
}

export async function findRun(
  db: Db,
  owner: string,
  id: string
): Promise<Run | null> {
  const here = live.get(id)
  if (here) return here.owner === owner ? here : null
  await ready(db)
  const { rows } = await db.query(
    'SELECT run FROM agent_runs WHERE id = $1 AND owner = $2',
    [id, owner]
  )
  return (rows[0]?.run as Run) ?? null
}

/** What the app sees. */
export const shown = (run: Run) => ({
  id: run.id,
  goal: run.goal,
  lead: run.lead,
  state: run.state,
  who: run.next.who,
  what: run.next.what,
  steps: run.steps,
  note: run.note,
})

export async function startRun(
  deps: RunDeps,
  owner: string,
  goal: string,
  lead: string,
  model: string
): Promise<Run | null> {
  await ready(deps.db)
  const { rows } = await deps.db.query(
    `SELECT id FROM agent_runs WHERE owner = $1 AND state IN ('acting', 'checking')`,
    [owner]
  )
  if (rows.length) return null
  const run: Run = {
    id: randomBytes(9).toString('hex'),
    owner,
    goal: goal.slice(0, GOAL_MAX),
    lead,
    model: model || 'auto',
    state: RUN_INITIAL,
    steps: [],
    next: { who: lead, what: '' },
    retries: 0,
    note: '',
    since: (deps.now ?? Date.now)(),
  }
  await save(deps.db, run)
  void drive(deps, run)
  return run
}

export async function stopRun(deps: RunDeps, run: Run): Promise<Run> {
  const { who } = run.next
  await move(deps, run, 'stop')
  live.delete(run.id)
  // Only the program of this run is ended; a talk of the same agent is not.
  if (who !== 'tri') await deps.door({ do: 'stop', agent: who, run: run.id })
  return run
}

export async function replyRun(
  deps: RunDeps,
  run: Run,
  text: string
): Promise<Run> {
  if (run.state !== 'waiting') return run
  run.steps.push({ who: 'owner', text: text.slice(0, GOAL_MAX) })
  if (run.next.who === 'tri' && run.steps.length > 1) run.next.who = HANDS[0]
  run.next.what = `The owner answered: ${text.slice(0, 1500)}\nGo on: ${run.next.what}`
  run.retries = 0
  run.note = ''
  run.since = (deps.now ?? Date.now)()
  await move(deps, run, 'reply')
  void drive(deps, run)
  return run
}

/** After a restart: a step in flight is lost and waits for a person, a check is done again. */
export async function resumeRuns(deps: RunDeps): Promise<number> {
  await ready(deps.db)
  const { rows } = await deps.db.query(
    `SELECT run FROM agent_runs WHERE state IN ('acting', 'checking')`
  )
  for (const row of rows) {
    const run = row.run as Run
    if (live.has(run.id) || runEnded(run.state)) continue
    if (run.state === 'acting') {
      run.note = 'restart'
      await move(deps, run, 'lost')
    } else void drive(deps, run)
  }
  return rows.length
}
