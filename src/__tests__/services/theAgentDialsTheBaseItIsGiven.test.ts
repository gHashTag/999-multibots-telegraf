import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import http from 'node:http'
import type { AddressInfo } from 'node:net'

/*
 * THE AGENT MUST DIAL THE BASE THE OWNER CONFIGURES.
 *
 * src/services/trinityAgent.ts hardcodes the render host as a literal. The
 * owner moved the platform to his own VPS (2026-11-27), and the established
 * override in this repo is RENDER_BASE_URL -- src/commands/sharePhoneCommand.ts
 * already reads it ("RENDER_BASE_URL moves both together"). If the agent
 * cannot be pointed at a moved render host, every agent turn dies against a
 * stale host and the chat answers the last-resort apology.
 *
 * This test starts a real render on loopback, points RENDER_BASE_URL at it,
 * and requires that the agent turn ACTUALLY dials it: the scripted 401 from
 * OUR server must be the error that surfaces, and nothing may be dialed
 * outside the configured base. (A 401 is used instead of a happy path so the
 * test also proves the render's own words reach the caller.)
 */

const OWNER = '144022504'

let server: http.Server | undefined
let base = ''
const hitUrls: string[] = []
const blocked: string[] = []

async function serve() {
  server = http.createServer((req, res) => {
    hitUrls.push(String(req.url))
    res.writeHead(401, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ error: 'render-on-the-vps rejected this key' }))
  })
  await new Promise<void>(r => server!.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`
}

beforeEach(() => {
  vi.resetModules()
  process.env.RENDER_API_KEY = 'test-key'
  hitUrls.length = 0
  blocked.length = 0
})

afterEach(async () => {
  delete process.env.RENDER_BASE_URL
  vi.unstubAllGlobals()
  if (server) {
    await new Promise<void>(r => server.close(() => r()))
  }
  server = undefined
})

describe('trinityAgent dials the base it is given', () => {
  it('a RENDER_BASE_URL override is used for the agent chat, and nothing else is dialed', async () => {
    await serve()
    process.env.RENDER_BASE_URL = base
    const real = globalThis.fetch
    vi.stubGlobal('fetch', (url: any, init?: any) => {
      const u = String(url)
      if (u.startsWith(base)) return real(u, init)
      blocked.push(u)
      throw new Error(`blocked a call outside RENDER_BASE_URL: ${u}`)
    })

    const mod = await import('@/services/trinityAgent')
    const turn = mod.спроситьАгента(OWNER, 'напиши Ивану') // cyrillic-ok: pre-existing export name
    await expect(turn).rejects.toThrow('агент ответил 401')
    await expect(turn).rejects.toThrow('render-on-the-vps')

    expect(
      hitUrls.filter(u => u.startsWith('/api/agent/chat')),
      'the agent chat call reached OUR render'
    ).toHaveLength(1)
    expect(blocked, 'nothing was dialed outside the configured base').toEqual(
      []
    )
  }, 30_000)
})
