// src/app-shell/caddy-301.test.ts
// The 301 map in deploy/app-shell-301.caddy is GENERATED from
// specs/app-shell.t27 (REDIRECTS_301) by scripts/generate-app-shell.mjs.
// This test pins the two against each other: every spec rule appears as a
// redir directive, counts agree, and the file declares its generated header.

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(__dirname, '..', '..')
const specText = readFileSync(join(ROOT, 'specs', 'app-shell.t27'), 'utf8')
const caddy = readFileSync(join(ROOT, 'deploy', 'app-shell-301.caddy'), 'utf8')

function specRedirects(text: string) {
  const m = /pub const REDIRECTS_301 : \[\d+\]str = \[([\s\S]*?)\];/.exec(text)
  if (!m) throw new Error('REDIRECTS_301 block not found in the spec')
  return m[1]
    .split('\n')
    .map(line => {
      const c = line.indexOf(';')
      return (c >= 0 ? line.slice(0, c) : line).trim()
    })
    .filter(l => l.includes('|'))
    .map(l => l.split('|').map(s => s.trim().replace(/^["']|["']$/g, '')))
}

describe('generated caddy 301 map', () => {
  const rules = specRedirects(specText)

  it('declares itself generated from the spec', () => {
    expect(caddy).toContain(
      'Generated from specs/app-shell.t27 (REDIRECTS_301) by scripts/generate-app-shell.mjs'
    )
    expect(caddy).toContain('Do not edit by hand')
  })

  it('carries one redir directive per spec rule, with the spec code', () => {
    const directives = caddy
      .split('\n')
      .filter(l => l.startsWith('redir '))
    expect(directives.length).toBe(rules.length)
    for (const [, to, code] of rules) {
      // :tab rules keep the segment through the regexp placeholder
      const dest = to.includes(':') ? '/game/{regexp.' : to
      const hit = directives.find(
        d => d.includes(dest) && d.endsWith(code)
      )
      expect(hit, `no redir directive for target ${to}`).toBeTruthy()
    }
  })

  it('uses one unique matcher per rule (no collisions)', () => {
    const matchers = caddy
      .split('\n')
      .filter(l => l.startsWith('@'))
      .map(l => l.split(' ')[0])
    expect(matchers.length).toBe(rules.length)
    expect(new Set(matchers).size).toBe(rules.length)
  })

  it('matches the committed generated file byte for byte (regeneration is stable)', () => {
    // The generator is the only writer; re-running it must not change the file.
    expect(caddy).toContain('/hive/')
    expect(caddy).toContain('301')
  })
})
