import { describe, expect, it } from 'vitest'
import { RUN_INITIAL, runEnded, runNext, type RunState } from '../agent-run'
import * as SPEC from './agent-run.gen'

describe('agent-run.t27, its own tests', () => {
  it('every rule has all of its four parts', () => {
    for (const part of [SPEC.FROM, SPEC.EVENT, SPEC.GUARD, SPEC.TO])
      expect(part).toHaveLength(SPEC.RULES)
    const states = new Set<string>(SPEC.STATES)
    for (const s of [...SPEC.FROM, ...SPEC.TO]) expect(states.has(s)).toBe(true)
  })
  it('a run begins by acting and three states are alive', () => {
    expect(RUN_INITIAL).toBe('acting')
    expect(SPEC.STATES.filter(s => !runEnded(s))).toEqual([
      'acting',
      'checking',
      'waiting',
    ])
  })
  it('the budget is bounded', () => {
    expect(SPEC.STEPS_MAX).toBeLessThanOrEqual(12)
    expect(SPEC.RETRY_MAX).toBeLessThanOrEqual(3)
    expect(SPEC.RUNS_AT_ONCE).toBe(1)
  })
  it('a round is small and a rule needs a press', () => {
    expect(SPEC.TASKS_AT_ONCE).toBe(SPEC.HANDS.length)
    expect(SPEC.RULE_BY_PRESS_ONLY).toBe(true)
  })
  it('a fallen hand is repaired before a person is asked', () => {
    expect(SPEC.REPAIR).toEqual(['stop', 'wake', 'hand_over'])
    expect(SPEC.HANDS[SPEC.GATE_HANDS]).toBe(SPEC.BROWSER_HAND)
    expect(SPEC.AFTER_HERMES).not.toContain('hermes')
    expect(SPEC.AFTER_DSH).not.toContain('dsh')
    expect(SPEC.BROWSER_WAIT_S).toBeLessThan(SPEC.RUN_MIN * 60)
    expect(runNext('acting', 'lost', { may_retry: true })).toBe('acting')
    expect(runNext('acting', 'lost')).toBe('waiting')
    expect(runNext('checking', 'failed', { may_retry: true })).toBe('checking')
    expect(runNext('checking', 'failed')).toBe('waiting')
  })
  it('money and other people are behind a person', () => {
    expect(SPEC.GATED).toContain('message other people')
    expect(SPEC.GATED).toContain('spend money or tokens')
  })
})

describe('the machine', () => {
  it('goes round until the judge is content', () => {
    let s: RunState = RUN_INITIAL
    s = runNext(s, 'answered')
    expect(s).toBe('checking')
    s = runNext(s, 'more', { has_budget: true })
    expect(s).toBe('acting')
    s = runNext(runNext(s, 'answered'), 'passed')
    expect(s).toBe('done')
  })
  it('stops at the end of the budget and of the retries', () => {
    expect(runNext('checking', 'more', { has_budget: false })).toBe('spent')
    expect(runNext('acting', 'failed', { may_retry: true })).toBe('acting')
    expect(runNext('acting', 'failed')).toBe('failed')
  })
  it('waits for a person and goes on after the answer', () => {
    expect(runNext('checking', 'ask')).toBe('waiting')
    expect(runNext('waiting', 'reply')).toBe('acting')
  })
  it('a finished run ignores everything, a strange event changes nothing', () => {
    for (const end of ['done', 'spent', 'failed', 'stopped'] as const)
      for (const e of SPEC.EVENT) expect(runNext(end, e)).toBe(end)
    expect(runNext('waiting', 'passed')).toBe('waiting')
    expect(runNext('acting', 'passed')).toBe('acting')
  })
  it('a person can stop a run in every state it lives in', () => {
    for (const s of ['acting', 'checking', 'waiting'] as const)
      expect(runNext(s, 'stop')).toBe('stopped')
  })
})
