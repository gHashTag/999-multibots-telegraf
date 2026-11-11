/**
 * THE MINIMUM THE AGENT OWES: a step plan from a fenced answer, a compiler
 * run that ends in a Russian diagnosis, and a critic that joins but never
 * loses a part. The compiler binary is a stub script -- this test measures
 * the wiring (spawn, timeout, parse), not t27c itself.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

process.env.T27C_BIN = path.join(tmpdir(), `t27c-stub-${process.pid}`)

import { runCompiler, diagnoseRus } from '../../services/compilerService'
import { extractCode, critic, plan } from '../../handlers/agent'

const STUB = `#!/bin/sh
case "$1" in
  *good*) exit 0 ;;
  *) echo "parse error: expected '}' at end of input" >&2; exit 1 ;;
esac
`

beforeAll(() => {
  writeFileSync(process.env.T27C_BIN, STUB, { mode: 0o755 })
})

describe('extractCode', () => {
  it('takes a fenced block whole', () => {
    expect(extractCode('решение:\n```t27\nmodule m\n```\n')).toBe('module m')
  })
  it('a bare question without a block is not code', () => {
    expect(extractCode('что такое фи?')).toBeNull()
  })
  it('a multi-line spec-looking snippet counts as code', () => {
    expect(extractCode('fn main\nassert 1 > 0')).toBe('fn main\nassert 1 > 0')
  })
})

describe('plan', () => {
  it('code goes to compile + verdict, prose to explain', () => {
    const compile = { message: { text: '```t27\nmodule m\n```' } } as never
    const prose = { message: { text: 'объясни фи' } } as never
    expect(plan(compile).map(s => s.kind)).toEqual(['compile', 'verdict'])
    expect(plan(prose).map(s => s.kind)).toEqual(['explain'])
  })
})

describe('compilerService', () => {
  it('ok spec -> said in Russian, exit 0', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 't27-agent-test-'))
    const good = path.join(dir, 'good.t27')
    writeFileSync(good, 'module m')
    const r = await runCompiler(good)
    expect(r.ok).toBe(true)
    expect(r.said).toContain('Скомпилировалось')
  })
  it('broken spec -> the parse-error diagnosis, not raw silence', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 't27-agent-test-'))
    const bad = path.join(dir, 'bad.t27')
    writeFileSync(bad, 'module }')
    const r = await runCompiler(bad)
    expect(r.ok).toBe(false)
    expect(r.said).toContain('опечатка')
    expect(r.stderr).toContain('parse error')
  })
  it('missing source file answers honestly, never throws', async () => {
    const r = await runCompiler('/nonexistent/x.t27')
    expect(r.ok).toBe(false)
    expect(r.said).toContain('не сохранился')
  })
})

describe('critic', () => {
  it('keeps every non-empty part, drops empties', () => {
    expect(critic(['а', '', 'б'])).toBe('а\n\nб')
    expect(critic([''])).toBe('')
  })
})
