/** The thin host of agent-run.t27: it walks the table and adds no rule. */
import { TRACE } from './spec/crew-workshop.gen'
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
