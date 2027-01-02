import { describe, expect, it } from 'vitest'
import * as SPEC from './room-parts.gen'
import {
  agentFits,
  asksAgain,
  fitsDoor,
  hasPlace,
  mayAttach,
  mayRun,
  maySee,
  oneOnly,
  toolRuns,
} from './room-parts.logic'

describe('room-parts.t27, its own tests', () => {
  it('the jobs of the server are seen and attached by an admin only', () => {
    for (const job of [SPEC.CRONS, SPEC.FUNCTIONS]) {
      expect(maySee(job, false)).toBe(false)
      expect(maySee(job, true)).toBe(true)
      expect(mayAttach(job, true, false)).toBe(false)
      expect(mayAttach(job, false, true)).toBe(true)
    }
    expect(maySee(SPEC.TOOLS, false)).toBe(true)
  })
  it('a member looks and the owner of the room chooses', () => {
    expect(mayAttach(SPEC.SKILLS, false, false)).toBe(false)
    expect(mayAttach(SPEC.SKILLS, true, false)).toBe(true)
    expect(mayAttach(SPEC.AGENTS, true, false)).toBe(true)
    expect(mayAttach(SPEC.TOOLS, false, true)).toBe(true)
    expect(mayAttach(SPEC.PART_IDS.length, true, true)).toBe(false)
    expect(maySee(SPEC.PART_IDS.length, true)).toBe(false)
  })
  it('an agent in training is not given to a client', () => {
    expect(agentFits(false, false)).toBe(false)
    expect(agentFits(true, false)).toBe(true)
    expect(agentFits(false, true)).toBe(true)
  })
  it('a job starts by the press of an admin and never when it is guarded', () => {
    expect(mayRun(SPEC.CRONS, true, false)).toBe(true)
    expect(mayRun(SPEC.FUNCTIONS, true, false)).toBe(true)
    expect(mayRun(SPEC.FUNCTIONS, true, true)).toBe(false)
    expect(mayRun(SPEC.FUNCTIONS, false, false)).toBe(false)
    expect(mayRun(SPEC.TOOLS, true, false)).toBe(false)
  })
  it('a tool runs when the law lists it and the room has it', () => {
    expect(toolRuns(true, true)).toBe(true)
    expect(toolRuns(false, true)).toBe(false)
    expect(toolRuns(true, false)).toBe(false)
  })
  it('the work of one answer has an end', () => {
    expect(asksAgain(0)).toBe(true)
    expect(asksAgain(SPEC.TOOL_ROUNDS - 1)).toBe(true)
    expect(asksAgain(SPEC.TOOL_ROUNDS)).toBe(false)
    expect(hasPlace(0)).toBe(true)
    expect(hasPlace(SPEC.ATTACHED_MAX)).toBe(false)
  })
  it('a room thinks with one provider', () => {
    expect(oneOnly(SPEC.PROVIDERS)).toBe(true)
    expect(oneOnly(SPEC.SKILLS)).toBe(false)
    expect(oneOnly(SPEC.TOOLS)).toBe(false)
  })
  it('the line of the person is never cut by the parts', () => {
    expect(fitsDoor(SPEC.PARTS_TEXT_MAX, SPEC.TOOL_ROUNDS)).toBe(true)
    expect(fitsDoor(SPEC.DOOR_LEFT, 1)).toBe(false)
  })
})
