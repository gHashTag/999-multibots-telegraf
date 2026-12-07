// Binding test for the trinity agent gate spec (corpus id
// automation/trinity-agent-gate). Order: owner 2026-12-08, GO "the
// agent-chat client, fail-closed". Every `it` title below is copied
// verbatim from a `test` in trinity-agent-gate.t27; the vectors mirror the
// spec asserts one for one. The "host binding" describe checks
// trinityAgent.ts against the same contract: the server-key gate, the
// bounded history read, the NDJSON tail, the transport-death partial and
// the never-empty reported failure.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './trinity-agent-gate.gen'
import * as LOGIC from './trinity-agent-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec trinity-agent-gate.t27', () => {
  it('no key, no turn: the chat call is refused before anything is sent', () => {
    expect(LOGIC.turnAdmitted(false)).toBe(false)
    expect(LOGIC.turnAdmitted(true)).toBe(true)
  })

  it('nothing is recorded without the key or without words', () => {
    expect(LOGIC.recordAdmitted(false, true)).toBe(false)
    expect(LOGIC.recordAdmitted(true, false)).toBe(false)
    expect(LOGIC.recordAdmitted(false, false)).toBe(false)
    expect(LOGIC.recordAdmitted(true, true)).toBe(true)
  })

  it('the history read asks for the bound, never for all', () => {
    expect(LOGIC.historyBounded(0)).toBe(false)
    expect(LOGIC.historyBounded(1)).toBe(true)
    expect(LOGIC.historyBounded(SPEC.HISTORY_DEPTH)).toBe(true)
    expect(LOGIC.historyBounded(SPEC.HISTORY_DEPTH + 1)).toBe(false)
  })

  it('a history read carries a deadline; a hung read holds nothing forever', () => {
    expect(LOGIC.historyReadBounded(0)).toBe(false)
    expect(LOGIC.historyReadBounded(SPEC.HISTORY_TIMEOUT_MS)).toBe(true)
    expect(LOGIC.historyReadBounded(SPEC.HISTORY_TIMEOUT_MS + 1)).toBe(false)
  })

  it('a line cut by a chunk boundary waits for its newline', () => {
    expect(LOGIC.partialLineVerdict(false)).toBe(SPEC.LINE_HELD_AS_TAIL)
  })

  it('a complete line is parsed as an event', () => {
    expect(LOGIC.partialLineVerdict(true)).toBe(SPEC.LINE_PARSED)
  })

  it('what counts as usable when the stream dies', () => {
    expect(LOGIC.usableArrived(true, false, false)).toBe(true)
    expect(LOGIC.usableArrived(false, true, false)).toBe(true)
    expect(LOGIC.usableArrived(false, false, true)).toBe(true)
    expect(LOGIC.usableArrived(false, false, false)).toBe(false)
  })

  it('only a transport death may keep a partial', () => {
    expect(LOGIC.streamDeathVerdict(false, true)).toBe(
      SPEC.VERDICT_PROPAGATE,
    )
    expect(LOGIC.streamDeathVerdict(false, false)).toBe(
      SPEC.VERDICT_PROPAGATE,
    )
    expect(LOGIC.streamDeathVerdict(true, true)).toBe(
      SPEC.VERDICT_KEEP_PARTIAL,
    )
  })

  it('a transport death with nothing usable fails loudly', () => {
    expect(LOGIC.streamDeathVerdict(true, false)).toBe(SPEC.VERDICT_FAIL_LOUD)
  })

  it('a stream error with no text fails the turn, not an empty reply', () => {
    expect(LOGIC.reportedErrorFailsTurn(false, true)).toBe(true)
    expect(LOGIC.reportedErrorFailsTurn(true, true)).toBe(false)
    expect(LOGIC.reportedErrorFailsTurn(false, false)).toBe(false)
  })

  it("VERSION names the spec's own revision", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: trinityAgent.ts carries the gate', () => {
  // t27-plumbing: the contract lives in trinity-agent-gate.logic.ts; these
  // greps prove the key gate, the bounded history and the stream honesty
  // did not drift.
  const ta = host('src/services/trinityAgent.ts')

  it('no key, no turn: the gate stands before any fetch', () => {
    expect(ta).toContain(
      "throw new Error('RENDER_API_KEY не задан в сервисе бота — агент недоступен')",
    )
  })

  it('nothing is recorded without the key or without words', () => {
    expect(ta).toContain(
      "if (!apiKey() || !telegramId || !usable.length) return 'not recorded'",
    )
    expect(ta).toContain("turns.filter(turn => (turn.content || '').trim())")
  })

  it('the history read asks for the bound, never for all', () => {
    expect(ta).toContain('const ГЛУБИНА_ИСТОРИИ = 40')
    expect(ta).toContain('limit=${ГЛУБИНА_ИСТОРИИ}')
  })

  it('a history read carries a deadline', () => {
    expect(ta).toContain('AbortSignal.timeout(HISTORY_TIMEOUT_MS)')
    expect(ta).toContain('const HISTORY_TIMEOUT_MS = 20_000')
  })

  it('a line cut by a chunk boundary waits for its newline', () => {
    expect(ta).toContain("хвост = строки.pop() ?? ''")
    expect(ta).toContain('хвост += dec.decode(value, { stream: true })')
    expect(ta).toContain('строку(хвост)')
  })

  it('only a transport death may keep a partial', () => {
    expect(ta).toContain('if (!isTransportError(e)) throw e')
    expect(ta).toContain('stream died mid-body, kept what arrived')
    expect(ta).toContain('!!proposal || инструменты.length > 0 || !!partial')
  })

  it('a transport death with nothing usable fails loudly', () => {
    expect(ta).toContain('silence is not zero')
    expect(ta).toContain('nothing usable arrived')
  })

  it('a stream error with no text fails the turn, not an empty reply', () => {
    expect(ta).toContain('markReportedByAgent(new Error(ошибка))')
  })
})
