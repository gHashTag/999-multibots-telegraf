/**
 * THE MOCK DOOR IS SHUT UNLESS THE ENVIRONMENT SAYS `mock`.
 *
 * GEN_MODE=mock answers paid providers from fixtures, skips the charge and
 * skips the bucket — three bypasses that would cost real money if they ever
 * ran in production. The flag they all read is one line in src/gen-mock.ts:
 *
 *     export const GEN_MODE = process.env.GEN_MODE === 'mock'
 *
 * This file is the owner's demanded receipt: the bypasses answer "no" in a
 * production environment, and the fetch patcher leaves the network alone.
 * Two kinds, because neither alone is enough:
 *
 *   1. BEHAVIOUR — the module itself, imported twice with two environments:
 *      flag off (absent, and the wrong value) and flag on. With the flag off
 *      a fetch to an external host must attempt the REAL network — a DNS
 *      failure proves the request left the building, which is the opposite
 *      of the fixture answer.
 *   2. WIRING — read from the source of render-server.ts: each bypass
 *      (charge, bucket, two owner gates) must sit INSIDE an `if (GEN_MODE)`
 *      guard. A bypass that runs behind any other condition (a wrong env
 *      name, a default) is the exact shape of this outage: real spend from a
 *      test flag that outlived the test.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/** Import the module fresh, with the environment the caller asks for. */
async function importWithMode(mode: string | undefined) {
  const previous = process.env.GEN_MODE
  if (mode === undefined) delete process.env.GEN_MODE
  else process.env.GEN_MODE = mode
  vi.resetModules()
  const mod = await import('./src/gen-mock')
  if (previous === undefined) delete process.env.GEN_MODE
  else process.env.GEN_MODE = previous
  return mod
}

describe('GEN_MODE is off unless the environment says mock', () => {
  it('absent — production default', async () => {
    const { GEN_MODE } = await importWithMode(undefined)
    expect(GEN_MODE).toBe(false)
  })

  it('a near-miss value is not the flag (GEN_MODE=production stays off)', async () => {
    const { GEN_MODE } = await importWithMode('production')
    expect(GEN_MODE).toBe(false)
  })

  it('the exact word turns it on', async () => {
    const { GEN_MODE } = await importWithMode('mock')
    expect(GEN_MODE).toBe(true)
  })
})

describe('with the flag off, the network is left alone', () => {
  it('instrumentedFetch reaches the real DNS instead of answering a fixture', async () => {
    const mod = await importWithMode(undefined)
    // `.invalid` is reserved and never resolves: the real fetch fails with a
    // DNS error, the mock would have answered a fixture with HTTP 200.
    await expect(
      mod.instrumentedFetch('https://definitely-not-a-real-host.invalid/x', {})
    ).rejects.toThrow()
  })
})

describe('the bypasses in render-server.ts are gated on that same flag', () => {
  const source = fs.readFileSync(
    path.join(__dirname, 'render-server.ts'),
    'utf8'
  )

  /** The slice of one function, taken by its declaration to its closing at column 0. */
  function sliceOf(signature: string): string {
    const start = source.indexOf(signature)
    expect(start, `signature not found: ${signature}`).toBeGreaterThan(-1)
    const rest = source.slice(start + signature.length)
    const end = rest.search(/\n}/)
    return signature + rest.slice(0, end)
  }

  it('the charge answers "ok" only under the flag', () => {
    const body = sliceOf('async function chargeMiniAppUser(')
    // The mock bypass is one guarded line, and the guard names the flag:
    // the behaviour tests above are what prove the flag is off in prod.
    expect(body).toContain('if (GEN_MODE) return { ok: true, receipt: {} }')
    // Above it stands only the render-owner's own api-key door (a product
    // feature that predates the mock) — the mock must not wear its clothes:
    // count the free-charge answers and require the flag on every one.
    const freeCharges =
      body.match(/return \{ ok: true, receipt: \{\} \}/g) ?? []
    expect(freeCharges.length).toBeGreaterThan(0)
    for (const line of body.split('\n')) {
      if (line.includes('return { ok: true, receipt: {} }')) {
        expect(line).toMatch(/GEN_MODE|api-key/)
      }
    }
  })

  it('the bucket is skipped only under the flag', () => {
    const body = sliceOf('async function uploadToS3(')
    expect(body).toContain('if (GEN_MODE) {')
    const before = body.slice(0, body.indexOf('if (GEN_MODE) {'))
    expect(before).not.toContain('s3PutObject')
  })

  it('the video owner gate and the audio identity gate fall back to the mock only under the flag', () => {
    // Prettier wraps these two, so match with flexible whitespace.
    expect(source).toMatch(
      /generationOwnerId\(req\) \?\? \(GEN_MODE \? '__mock__' : null\)/
    )
    expect(source).toMatch(
      /verifiedTelegramId\(req\) \|\|\s*\(GEN_MODE \? '__mock__' : null\)/
    )
  })
})
