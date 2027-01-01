/**
 * The hosted Queen is gone, and nobody of ours holds her old address. With
 * QUEEN_BASE_URL unset nothing is sent anywhere -- above all not a token.
 */
import { Readable } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let asked: unknown[][]
beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('QUEEN_BASE_URL', '')
  vi.stubEnv('QUEEN_CONTRIBUTOR_PROXY_TOKEN', 'made-up-proxy-token')
  asked = []
  vi.stubGlobal('fetch', async (...args: unknown[]) => {
    asked.push(args)
    return new Response('{}')
  })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('no address is assumed for the Queen', () => {
  it('the hive proxy answers not_configured and sends nothing', async () => {
    const { createHiveProxy } = await import('./proxy-route')
    const req = Object.assign(Readable.from(['{}']), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      url: '/api/hive/proxy/v1/messages',
    })
    let status = 0
    let body = ''
    const res = {
      headersSent: false,
      on() {},
      writeHead(code: number) {
        status = code
      },
      end(text: string) {
        body = text
      },
    }
    await createHiveProxy({
      flag: 'on',
      identity: () => ({ via: 'session', allowed: true, telegramId: '111' }),
    })(req as any, res as any)
    expect(status).toBe(503)
    expect(body).toContain('not_configured')
    expect(asked).toEqual([])
  })

  it('the Queen client asks nobody', async () => {
    const queen = await import('./queen-client')
    expect(queen.queenBase()).toBe('')
    await expect(queen.queenPublic('/queen/board')).rejects.toThrow(
      'not configured'
    )
    await queen.queenStatus?.().catch(() => undefined)
    expect(asked).toEqual([])
  })
})
