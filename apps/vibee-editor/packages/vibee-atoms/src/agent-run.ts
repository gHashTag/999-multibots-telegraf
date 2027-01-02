/** The thin host of agent-run.t27: it walks the table and adds no rule. */
import { EVENTS_MAX, TRACE } from './spec/crew-workshop.gen'
import {
  EVENT,
  FROM,
  GUARD,
  INITIAL,
  STATES,
  TERMINAL_FROM,
  TO,
} from './spec/agent-run.gen'

export type RunState = (typeof STATES)[number]
export type RunEvent = (typeof EVENT)[number]
/** What the host knows at the moment of an event. */
export type RunGuards = Partial<
  Record<Exclude<(typeof GUARD)[number], 'else'>, boolean>
>

export const RUN_INITIAL: RunState = INITIAL

export const runEnded = (state: RunState): boolean =>
  STATES.indexOf(state) >= TERMINAL_FROM

/** Fail closed: a terminal state, or an event without a rule, changes nothing. */
export function runNext(
  state: RunState,
  event: RunEvent,
  guards: RunGuards = {}
): RunState {
  if (runEnded(state)) return state
  const row = FROM.findIndex((from, i) => {
    const guard = GUARD[i]
    return (
      from === state &&
      EVENT[i] === event &&
      (guard === 'else' || guards[guard] === true)
    )
  })
  return row < 0 ? state : TO[row]
}

/** INV-02: the trace id a run must have before anything starts. */
export const traced = (id: string) => new RegExp(TRACE).test(id) // t27-plumbing: applies the spec's own pattern

/** One step of a box, as the gate tells it (deploy/t27-services/crew-gate.py). */
export type CrewEvent = { who?: string } & (
  | {
      ev: 'tool'
      id: string
      tool: string
      kind: 'command' | 'read' | 'write' | 'other'
      what: string
    }
  | {
      ev: 'done'
      id: string
      ok: boolean
      exit: number | null
      tail: string
      cut: number
      clipped?: boolean
    }
  | {
      ev: 'diff'
      repo: string
      commit: string
      branch: string
      /** Why it cannot go up as a pull request; empty when it can. */
      blocked: string
      /** `file:line` of what keeps it back, when that is a secret. */
      at?: string
      /** How many files are not shown whole. */
      cut: number
      files: {
        path: string
        plus: number
        minus: number
        patch: string
        cut: boolean
      }[]
    }
)
type Of<K> = Extract<CrewEvent, { ev: K }>
export type WorkStep = Of<'tool'> & { done?: Of<'done'> }

export const keptWork = (
  list: CrewEvent[] | undefined,
  event: CrewEvent,
  most: number = EVENTS_MAX
) => [...(list ?? []), event].slice(-most)

/** The events as a screen shows them: each step with its end, the last diff of each tree. */
export function foldWork(events: readonly CrewEvent[] = []) {
  const steps = new Map<string, WorkStep>()
  const diffs = new Map<string, Of<'diff'>>()
  for (const e of events)
    if (e.ev === 'tool') steps.set(e.id, { ...e })
    else if (e.ev === 'done') {
      const step = steps.get(e.id)
      if (step) step.done = e
    } else diffs.set(`${e.repo} ${e.branch}`, e)
  return { steps: [...steps.values()], diffs: [...diffs.values()] }
}
