import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkMcp, MCP_CLIENTS, MCP_KEY_BLANK } from './mcpClients'

const URL_ = 'https://app.t27.ai/mcp'
afterEach(() => vi.unstubAllGlobals())

describe('settings of outside agents', () => {
  it('every client gets the address and the key, and JSON files are JSON', () => {
    expect(MCP_CLIENTS.length).toBeGreaterThan(5)
    for (const c of MCP_CLIENTS) {
      const text = c.snippet(URL_, 'tri_abc')
      expect(text, c.id).toContain(URL_)
      expect(text, c.id).toContain('tri_abc')
      expect(text, c.id).not.toContain(MCP_KEY_BLANK)
      if (c.where.endsWith('.json'))
        expect(() => JSON.parse(text)).not.toThrow()
    }
  })

  it('checks with the key alone and reports what the server said', async () => {
    const seen: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: { body: string; headers: object }) => {
        const { method } = JSON.parse(init.body)
        seen.push(method)
        expect(init.headers).toEqual({
          'Content-Type': 'application/json',
          'X-Agent-Key': 'tri_abc',
        })
        const result = {
          initialize: { serverInfo: { name: 'srv' } },
          'tools/list': { tools: [{ name: 'a' }, { name: 'b' }] },
          'tools/call': { structuredContent: { профиль: { username: 'me' } } }, // cyrillic-ok
        }[method as 'initialize']
        return { ok: true, status: 200, json: async () => ({ result }) }
      })
    )
    expect(await checkMcp(URL_, 'tri_abc')).toEqual({
      server: 'srv',
      person: '@me',
      tools: ['a', 'b'],
    })
    expect(seen).toEqual(['initialize', 'tools/list', 'tools/call'])
  })

  it('a refused key is an error, not a green tick', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
        json: async () => ({ error: { message: 'no' } }),
      }))
    )
    await expect(checkMcp(URL_, 'x')).rejects.toThrow('no')
  })
})
