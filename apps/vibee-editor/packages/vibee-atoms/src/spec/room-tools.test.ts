import { describe, expect, it } from 'vitest'
import * as SPEC from './room-tools.gen'

describe('room-tools.t27, its own tests', () => {
  it('three tools, one read one write one check', () => {
    expect(SPEC.TOOL_NAMES).toHaveLength(3)
    expect(SPEC.TOOL_NAMES[0]).toBe('room_project_read')
    expect(SPEC.TOOL_NAMES[1]).toBe('room_project_write')
    expect(SPEC.TOOL_NAMES[2]).toBe('run_checks')
  })
  it('only the room agents may name themselves', () => {
    expect(SPEC.AGENTS).toHaveLength(4)
    expect(SPEC.AGENTS[0]).toBe('builder')
  })
  it('a call is bounded in rate, time and size of the name', () => {
    expect(SPEC.RATE_MAX).toBeGreaterThanOrEqual(1)
    expect(SPEC.RATE_WINDOW_S).toBeGreaterThanOrEqual(1)
    expect(SPEC.TIMEOUT_S).toBeGreaterThanOrEqual(1)
    expect(SPEC.AGENT_MAX).toBeGreaterThanOrEqual(8)
    expect(SPEC.ROOM_MAX).toBeGreaterThanOrEqual(32)
  })
  it('deploy, migration, secrets and shell are never offered', () => {
    expect(SPEC.DENIED.length).toBeGreaterThanOrEqual(5)
    expect(SPEC.DENIED[0]).toBe('deploy')
    expect(SPEC.DENIED[1]).toBe('migration')
    expect(SPEC.DENIED[2]).toBe('secret')
    expect(SPEC.DENIED[4]).toBe('shell')
  })
  it('every call writes one row to OPEN TRACE', () => {
    expect(SPEC.TRACE_TABLE).toBe('open_trace')
    expect(SPEC.CONFIRM_ARG).toBe('confirm')
  })
})
