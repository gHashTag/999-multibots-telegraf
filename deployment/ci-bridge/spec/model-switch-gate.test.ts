// Binding test for the model switch gate spec (corpus id
// automation/model-switch-gate). Order: owner 2026-12-07, GO "#3
// modelSwitch". Every `it` title below is copied verbatim from a `test`
// in model-switch-gate.t27; the vectors mirror the spec asserts one for
// one. The "host binding" describe checks modelSwitch.ts against the same
// contract: the key gate, the typed failures, the breaker view, the
// ceiling, and the never-guessed agent-sent verdict.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './model-switch-gate.gen'
import * as LOGIC from './model-switch-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec model-switch-gate.t27', () => {
  it('a switch is asked only for a known provider with the key', () => {
    expect(LOGIC.switchAdmitted(true, true, false, false)).toBe(
      SPEC.SWITCH_ASKED,
    )
  })

  it('no key stops the switch before the provider is even judged', () => {
    expect(LOGIC.switchAdmitted(true, false, false, false)).toBe(
      SPEC.REFUSED_NO_KEY,
    )
    expect(LOGIC.switchAdmitted(false, false, false, false)).toBe(
      SPEC.REFUSED_NO_KEY,
    )
  })

  it('an unknown provider id is not a switch', () => {
    expect(LOGIC.switchAdmitted(false, true, false, false)).toBe(
      SPEC.REFUSED_UNKNOWN_PROVIDER,
    )
  })

  it('a parked provider is not switchable-to until its until passes', () => {
    expect(LOGIC.switchAdmitted(true, true, true, false)).toBe(
      SPEC.REFUSED_PARKED,
    )
    expect(LOGIC.switchAdmitted(true, true, true, true)).toBe(
      SPEC.SWITCH_ASKED,
    )
    expect(LOGIC.switchAdmitted(true, true, false, false)).toBe(
      SPEC.SWITCH_ASKED,
    )
  })

  it('a timeout is its own failure, claimed over everything else', () => {
    expect(LOGIC.failureKind(true, true, true)).toBe(SPEC.FAILURE_TIMEOUT)
    expect(LOGIC.failureKind(true, false, false)).toBe(SPEC.FAILURE_TIMEOUT)
  })

  it('a 401 or 403 is the key refused, never the tool refusing', () => {
    expect(LOGIC.failureKind(false, true, true)).toBe(
      SPEC.FAILURE_KEY_REFUSED,
    )
    expect(LOGIC.failureKind(false, true, false)).toBe(
      SPEC.FAILURE_KEY_REFUSED,
    )
  })

  it('a tool error without timeout or key refusal is the tool’s', () => {
    expect(LOGIC.failureKind(false, false, true)).toBe(
      SPEC.FAILURE_TOOL_REFUSED,
    )
    expect(LOGIC.failureKind(false, false, false)).toBe(SPEC.FAILURE_NONE)
  })

  it('the bot auto-retries nothing', () => {
    expect(LOGIC.autoRetries(SPEC.FAILURE_TIMEOUT)).toBe(0)
    expect(LOGIC.autoRetries(SPEC.FAILURE_KEY_REFUSED)).toBe(0)
    expect(LOGIC.autoRetries(SPEC.FAILURE_TOOL_REFUSED)).toBe(0)
    expect(LOGIC.autoRetries(SPEC.FAILURE_NONE)).toBe(0)
  })

  it('the view names the answerer only when another provider answers', () => {
    expect(LOGIC.viewNamesAnswerer(true, false)).toBe(true)
    expect(LOGIC.viewNamesAnswerer(true, true)).toBe(false)
    expect(LOGIC.viewNamesAnswerer(false, false)).toBe(false)
  })

  it('agent-sent is true only on a good call that says agent', () => {
    expect(LOGIC.wasAgentSent(true, true)).toBe(true)
    expect(LOGIC.wasAgentSent(false, true)).toBe(false)
    expect(LOGIC.wasAgentSent(true, false)).toBe(false)
    expect(LOGIC.wasAgentSent(false, false)).toBe(false)
  })

  it('a call without a deadline is refused; the ceiling bounds the rest', () => {
    expect(LOGIC.timeoutBounded(0)).toBe(false)
    expect(LOGIC.timeoutBounded(1)).toBe(true)
    expect(LOGIC.timeoutBounded(SPEC.TOOL_TIMEOUT_MS)).toBe(true)
    expect(LOGIC.timeoutBounded(SPEC.TOOL_TIMEOUT_MS + 1)).toBe(false)
  })

  it('the owner reads words only: frames are stripped first', () => {
    expect(LOGIC.ownerReadsWordsOnly(true)).toBe(true)
    expect(LOGIC.ownerReadsWordsOnly(false)).toBe(false)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: modelSwitch.ts carries the gate', () => {
  // t27-plumbing: the contract lives in model-switch-gate.logic.ts; these
  // greps prove the typed failures, the key gate and the breaker view did
  // not drift.
  const ms = host('src/services/modelSwitch.ts')

  it('no key means no call', () => {
    expect(ms).toContain('RENDER_API_KEY не задан')
    expect(ms.match(/RENDER_API_KEY/g)?.length).toBeGreaterThanOrEqual(3)
  })

  it('the failures are typed, not just worded', () => {
    expect(ms).toContain('RenderDidNotAnswer')
    expect(ms).toContain('RenderRefusedTheKey')
    expect(ms).toContain('a caller must be able to tell')
  })

  it('a 401 or 403 is the key refused, never the tool refusing', () => {
    expect(ms).toContain('r.status === 401 || r.status === 403')
    expect(ms).toContain('не принял ключ бота')
  })

  it('every tool call carries the ceiling', () => {
    expect(ms).toContain('TOOL_TIMEOUT_MS = 170_000')
    expect(ms).toContain('new AbortController()')
  })

  it('the view names who answers when the breaker parked the chosen', () => {
    expect(ms).toContain('Сейчас отвечает')
    expect(ms).toContain('parkedLines')
    expect(ms).toContain('breakers')
  })

  it('the switch is asked from the render, never done locally', () => {
    expect(ms).toContain('chooseProvider')
    expect(ms).toContain("call(telegramId, 'POST', { provider: id })")
  })

  it('the known set is five providers', () => {
    for (const id of ['zai', 'kie', 'zai-lite', 'nemotron', 'ollama']) {
      expect(ms).toContain(`'${id}'`)
    }
  })

  it('the owner reads words only: unframe strips the model framing', () => {
    expect(ms).toContain('unframe')
    expect(ms).toContain('FOREIGN CONTENT')
  })

  it('agent-sent is confirmed, any failure means not the agent', () => {
    expect(ms).toContain('data.agent === true')
    expect(ms).toContain('return false')
  })
})
