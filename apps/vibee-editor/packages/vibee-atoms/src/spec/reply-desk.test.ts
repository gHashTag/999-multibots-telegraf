import { describe, expect, it } from 'vitest'
import { readDraft } from '../reply-desk'
import * as SPEC from './reply-desk.gen'

describe('reply-desk.t27, its own tests', () => {
  it('nothing goes out by itself', () => {
    expect(SPEC.ONLY_BY_PRESS).toBe(true)
    expect(SPEC.STATES.slice(0, 2)).toEqual(['ready', 'sending'])
  })
  it('a person who is still typing is not interrupted and an old talk is not dug up', () => {
    expect(SPEC.QUIET_S).toBeGreaterThanOrEqual(60)
    expect(SPEC.FRESH_DAYS).toBeLessThanOrEqual(14)
  })
  it('an answer fits under a picture', () => {
    expect(SPEC.REPLY_MAX).toBeLessThanOrEqual(1024)
    expect(SPEC.SLIDES).toBeLessThanOrEqual(7)
  })
  it('a draft is read out of whatever the model wraps it in', () => {
    const slides = [1, 2, 3, 4, 5, 6].map(i => ({
      head: `h${i}`,
      text: `t${i}`,
    }))
    const d = readDraft(
      `Sure!\n${JSON.stringify({ answer: true, reply: ' Hi ', title: 'Chips', slides })}`
    )
    expect(d).toMatchObject({ answer: true, reply: 'Hi', title: 'Chips' })
    expect(d?.slides).toHaveLength(SPEC.SLIDES - 1)
    expect(readDraft('{"answer": false, "why": "family"}')).toEqual({
      answer: false,
      why: 'family',
    })
    expect(readDraft('{"answer": true, "reply": ""}')).toBeNull()
    expect(readDraft('no')).toBeNull()
  })
})
