// Binding test for the url gate spec (corpus id automation/url-gate).
// Order: owner 2026-12-07/08, the deploy-time gate that kills the dead-host
// incident (twice on 2026-12-07 the Mini App feed died on bundles carrying
// vibee-render-production.up.railway.app and friends). Every `it` title
// below is copied verbatim from a `test` in url-gate.t27; the vectors
// mirror the spec asserts one for one. The "host binding" describe then
// greps the real deploy scripts: both of them must gather the facts and
// call the compiled url gate, fail closed, before anything ships.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as SPEC from './url-gate.gen'
import * as LOGIC from './url-gate.logic'

const REPO_ROOT = new URL('../../../', import.meta.url).pathname

function host(rel: string): string {
  return readFileSync(`${REPO_ROOT}${rel}`, 'utf8')
}

describe('spec url-gate.t27', () => {
  it('a bundle carrying a dead host does not ship', () => {
    expect(LOGIC.deadHostBlocks(0)).toBe(false)
    expect(LOGIC.deadHostBlocks(1)).toBe(true)
    expect(LOGIC.deadHostBlocks(7)).toBe(true)
    expect(LOGIC.verdict(1, 0, 3, 3, true, true)).toBe(SPEC.VERDICT_DEAD_HOST)
    expect(LOGIC.shipAllowed(1, 0, 3, 3, true, true)).toBe(false)
  })

  it('an unknown host in a built asset fails the ship', () => {
    expect(LOGIC.unknownHostBlocks(0)).toBe(false)
    expect(LOGIC.unknownHostBlocks(2)).toBe(true)
    expect(LOGIC.verdict(0, 1, 3, 3, true, true)).toBe(
      SPEC.VERDICT_UNKNOWN_HOST
    )
    expect(LOGIC.shipAllowed(0, 1, 3, 3, true, true)).toBe(false)
  })

  it('the scan covers every .js asset not just index', () => {
    expect(LOGIC.scanComplete(3, 3)).toBe(true)
    expect(LOGIC.scanComplete(1, 1)).toBe(true)
    expect(LOGIC.scanComplete(4, 1)).toBe(false)
    expect(LOGIC.scanComplete(0, 0)).toBe(false)
    expect(LOGIC.verdict(0, 0, 5, 2, true, true)).toBe(
      SPEC.VERDICT_SCAN_INCOMPLETE
    )
    expect(LOGIC.shipAllowed(0, 0, 5, 2, true, true)).toBe(false)
  })

  it('the pinned VITE_API_URL equals the app origin', () => {
    expect(LOGIC.pinnedUrlOk(true)).toBe(true)
    expect(LOGIC.pinnedUrlOk(false)).toBe(false)
    expect(LOGIC.verdict(0, 0, 3, 3, false, true)).toBe(SPEC.VERDICT_URL_POLICY)
    expect(LOGIC.shipAllowed(0, 0, 3, 3, false, true)).toBe(false)
  })

  it('https-only URLs ship', () => {
    expect(LOGIC.urlShips(true)).toBe(true)
    expect(LOGIC.urlShips(false)).toBe(false)
    expect(LOGIC.verdict(0, 0, 3, 3, true, false)).toBe(SPEC.VERDICT_URL_POLICY)
    expect(LOGIC.shipAllowed(0, 0, 3, 3, true, false)).toBe(false)
  })

  it('a clean bundle ships', () => {
    expect(LOGIC.verdict(0, 0, 3, 3, true, true)).toBe(SPEC.VERDICT_SHIP)
    expect(LOGIC.shipAllowed(0, 0, 3, 3, true, true)).toBe(true)
  })

  it("VERSION says what the header's last note says", () => {
    expect(SPEC.VERSION).toBe(1)
  })
})

describe('host binding: both deploy scripts call the url gate', () => {
  // t27-plumbing: the verdict lives in url-gate.logic.ts; these greps prove
  // the deploy scripts did not drift -- they gather the facts and hand them
  // to the compiled spec, before the artifact leaves the runner.
  const editor = host('bin/helpers/deploy-editor.sh')
  const bot = host('bin/helpers/deploy-bot.sh')
  const runner = host('deployment/ci-bridge/url-gate.mjs')

  // as written in the scripts' grep patterns: dots escaped, the bucket
  // host by its numbered shape (bucket-production-<n>.up.railway.app) // endpoints-ok: blocklist pattern doc, not a call target
  const BLOCKLIST = [ // endpoints-ok: blocklist patterns, not call targets
    'vibee-render-production\\.up\\.railway\\.app',
    'vibee-api-server\\.fly\\.dev',
    'vibee-telegram-bridge\\.fly\\.dev',
    'vibee-editor-production\\.up\\.railway\\.app',
    'bucket-production-[0-9]+\\.up\\.railway\\.app',
    'three-head-dragon\\.shop',
  ]

  const FACT_FLAGS = [
    '--dead-hits=',
    '--unknown-hits=',
    '--units-total=',
    '--units-checked=',
    '--pinned-is-origin=',
    '--url-https=',
  ]

  it('both deploy scripts hand the facts to the compiled url gate', () => {
    for (const script of [editor, bot]) {
      expect(script).toContain('deployment/ci-bridge/url-gate.mjs')
      expect(script).toContain('node "$URL_GATE"')
      for (const flag of FACT_FLAGS) expect(script).toContain(flag)
    }
    // the runner IS the spec's door: no rule written beside it
    expect(runner).toContain("from './spec/url-gate.logic.ts'")
    expect(runner).toContain("from './spec/url-gate.gen.ts'")
  })

  it('the blocklist in both scripts names every dead host of the incident', () => {
    for (const script of [editor, bot]) {
      for (const dead of BLOCKLIST) expect(script).toContain(dead)
    }
  })

  it('the editor gate runs on the built dist before the tar ships', () => {
    const buildAt = editor.indexOf('./node_modules/.bin/vite build')
    const gateAt = editor.indexOf('node "$URL_GATE"')
    const tarAt = editor.indexOf('tar --no-xattrs')
    expect(buildAt).toBeGreaterThan(-1)
    expect(gateAt).toBeGreaterThan(buildAt)
    expect(tarAt).toBeGreaterThan(gateAt)
  })

  it('the bot gate scans the context for both paths before the scp', () => {
    // DEPLOY_PREBUILT skips the scp, not the scan
    expect(bot).toContain('skips the scp, not the scan')
    const archiveAt = bot.indexOf('git -C "$ROOT" archive')
    const gateAt = bot.indexOf('node "$URL_GATE"')
    const scpAt = bot.indexOf('scp -q "$URL_GATE_CTX"')
    expect(archiveAt).toBeGreaterThan(-1)
    expect(gateAt).toBeGreaterThan(archiveAt)
    expect(scpAt).toBeGreaterThan(gateAt)
  })

  it('the scripts fail closed: the gate call is not bypassed', () => {
    for (const script of [editor, bot]) {
      const gateLine = script
        .split('\n')
        .find(l => l.includes('node "$URL_GATE"'))
      expect(gateLine).toBeDefined()
      expect(gateLine).not.toContain('|| true')
    }
    // an absent fact refuses before the spec is even asked
    expect(runner).toContain('refusing (fail closed)')
  })
})
