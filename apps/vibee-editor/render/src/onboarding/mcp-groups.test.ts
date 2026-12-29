import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import * as SPEC from '../../../packages/vibee-atoms/src/spec/tool-groups.gen'
import { answersHere } from '../../../packages/vibee-atoms/src/spec/tool-groups.logic'
import { groupsForRole } from '../agent/agent-roles'
import { toMcpTools } from '../agent/tools'
import { GATE_TOOL_ROWS, GATE_TOOLS, handleMcp, homeOf } from './mcp-gate'

const groups = SPEC.GROUP_ID.map((id, i) => ({
  id: id as string,
  admin: SPEC.GROUP_ADMIN[i] as boolean,
  tools: (SPEC.GROUP_TOOLS[i] as string).split(' '),
}))
const live = [...toMcpTools(), ...GATE_TOOL_ROWS]

// passport-server.ts is started below as it is; only its database is a double.
vi.mock('pg', () => ({
  Pool: class {
    on() {}
    query = async () => ({ rows: [], rowCount: 0 })
    connect = async () => ({ query: this.query, release() {} })
  },
}))

/** Paths that must not reach the render server, sent byte for byte. */
const ESCAPES = [
  '/mcp/../api/agent/keys',
  '/mcp/%2e%2e/api/agent/keys',
  '/mcp/%2E%2E/api/agent/keys',
  '/mcp/.%2e/api/agent/keys',
  '/mcp/mail/../../api/agent/keys',
  '/mcp/..\\api/agent/keys',
  '/mcp\\..\\api/agent/keys',
  '/mcp/..%2fapi%2fagent%2fkeys',
  '/mcp%2f..%2fapi/agent/keys',
  '/mcp//api/agent/keys',
  '//mcp/../api/agent/keys',
  '//mcp',
  'http://evil.example/mcp/../api/agent/keys',
  'http://evil.example/mcp',
]

/** fetch would tidy the path before sending it; this does not. */
const rawStatus = (base: string, method: string, path: string) =>
  new Promise<number>((done, fail) => {
    const { hostname, port } = new URL(base)
    const sent = request(
      { hostname, port, method, path, headers: { 'X-Agent-Key': 'test' } },
      res => {
        res.resume()
        res.on('end', () => done(res.statusCode!))
      }
    )
    sent.on('error', fail)
    sent.end(
      method === 'POST'
        ? '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
        : undefined
    )
  })

const freePort = async () => {
  const probe = createServer()
  await new Promise<void>(r => probe.listen(0, r))
  const { port } = probe.address() as AddressInfo
  await new Promise(r => probe.close(r))
  return port
}

describe('tool-groups.t27 over the live registry', () => {
  const placed = groups.flatMap(g => g.tools)
  it('every tool has a group', () => {
    expect(live.map(t => t.name).filter(n => !placed.includes(n))).toEqual([])
  })
  it('no group names a tool that does not exist', () => {
    const names = new Set(live.map(t => t.name))
    expect(placed.filter(n => !names.has(n))).toEqual([])
  })
  it('no tool is in two groups', () => {
    expect(placed.filter((n, i) => placed.indexOf(n) !== i)).toEqual([])
  })
})

describe('/mcp/<group> at the gate', () => {
  const seen: { url: string; method: string }[] = []
  let upstream: Server
  let server: Server
  let base = ''
  let isAdmin = false
  let role = 'owner'
  let broken = false
  let passport = ''
  const reply = (rpc: any) =>
    rpc.method === 'initialize'
      ? { serverInfo: { name: 'trinity-s3ai-reels', version: '1.0.0' } }
      : rpc.method === 'tools/list'
        ? { tools: toMcpTools() }
        : { content: [] }

  beforeAll(async () => {
    upstream = createServer((req, res) => {
      let body = ''
      req.on('data', c => (body += c))
      req.on('end', () => {
        const rpc = body ? JSON.parse(body) : {}
        seen.push({ url: req.url!, method: rpc.method })
        res.setHeader('Content-Type', 'application/json')
        res.end(
          broken
            ? '<html>not a list</html>'
            : JSON.stringify({
                jsonrpc: '2.0',
                id: rpc.id,
                result: reply(rpc),
              })
        )
      })
    })
    await new Promise<void>(r => upstream.listen(0, r))
    server = createServer((req, res) => {
      void handleMcp(req, res, {
        db: {
          query: async () => ({ rows: [{ telegram_id: '7', role }] }),
        } as any,
        roleOf: async () => role,
        upstream: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
        who: () => null,
        isAdmin: async () => isAdmin,
      }).catch(() => res.writeHead(500).end())
    })
    await new Promise<void>(r => server.listen(0, r))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    const port = await freePort()
    vi.stubEnv('PASSPORT_PORT', String(port))
    vi.stubEnv('DATABASE_URL', 'postgres://double')
    vi.stubEnv('SESSION_SIGNING_KEY', 'x'.repeat(64))
    vi.stubEnv(
      'RENDER_UPSTREAM',
      `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`
    )
    await import('../../passport-server')
    passport = `http://127.0.0.1:${port}`
    await vi.waitFor(() => fetch(`${passport}/health`))
  }, 30_000)
  beforeEach(() => {
    role = 'owner'
    isAdmin = false
  })
  afterAll(() => {
    server.close()
    upstream.close()
  })

  const post = async (path: string, body: unknown) => {
    const r = await fetch(base + path, {
      method: 'POST',
      headers: { 'X-Agent-Key': 'test' },
      body: JSON.stringify(body),
    })
    return { status: r.status, body: (await r.json()) as any, raw: r }
  }
  const rpc = (method: string, params?: object) => ({
    jsonrpc: '2.0',
    id: 1,
    method,
    params,
  })
  const listOf = async (path: string) =>
    (await post(path, rpc('tools/list'))).body.result.tools

  it('lists only the group, and the groups together are the whole of /mcp', async () => {
    const all = await listOf('/mcp')
    expect(all.length).toBe(live.length)
    const bytes = (tools: unknown) => Buffer.byteLength(JSON.stringify(tools))
    const table = [`all ${all.length} ${bytes(all)}`]
    let sum = 0
    for (const g of groups) {
      const tools = await listOf(`/mcp/${g.id}`)
      const expected = [
        ...g.tools,
        ...GATE_TOOLS.filter(name => answersHere(g.id, homeOf(name))),
      ]
      const uniq = [...new Set(expected)]
      expect(tools.map((t: any) => t.name).sort()).toEqual([...uniq].sort())
      sum += tools.length
      table.push(`${g.id} ${tools.length} ${bytes(tools)}`)
    }
    expect(sum).toBe(all.length)
    console.log(table.join('\n'))
    expect(seen.every(s => s.url === '/mcp')).toBe(true)
  })

  it('refuses a tool of another group and names its address', async () => {
    seen.length = 0
    for (const name of ['tg_send', GATE_TOOLS[0], 'no_such_tool']) {
      const { body } = await post('/mcp/mail', rpc('tools/call', { name }))
      expect(body.error.data.code).toBe('wrong_group')
    }
    const { body } = await post(
      '/mcp/mail',
      rpc('tools/call', { name: 'tg_send' })
    )
    expect(body.error.message).toContain(`${SPEC.MCP_BASE}/telegram`)
    expect(seen).toEqual([])
  })

  it('passes a call of its own tool to /mcp', async () => {
    seen.length = 0
    await post('/mcp/mail', rpc('tools/call', { name: 'mail_read' }))
    expect(seen).toEqual([{ url: '/mcp', method: 'tools/call' }])
  })

  it('carries the name of the group in serverInfo', async () => {
    const { body } = await post('/mcp/mail', rpc('initialize'))
    expect(body.result.serverInfo.name).toBe('t27-mail')
  })

  it('does not let a batch or a broken body through a group', async () => {
    seen.length = 0
    const { status } = await post('/mcp/mail', [
      rpc('tools/call', { name: 'tg_send' }),
    ])
    expect(status).toBe(400)
    expect(seen).toEqual([])
  })

  it('answers 404 with the list for an unknown group', async () => {
    role = 'builder'
    const allowed = groups
      .filter(g => groupsForRole('builder').includes(g.id))
      .map(g => g.id)
    for (const path of ['/mcp/nope', '/mcp/', '/mcp/mail/x']) {
      const { status, body } = await post(path, rpc('tools/list'))
      expect(status).toBe(404)
      expect(body.groups.map((g: any) => g.id)).toEqual(allowed)
    }
  })

  it('tells the groups on /mcp by role, not by a global admin flag', async () => {
    const ids = async () =>
      (
        await post('/mcp', rpc('tools/call', { name: 'groups' }))
      ).body.result.structuredContent.groups.map((g: any) => g.id)
    role = 'builder'
    expect(await ids()).not.toContain('ops')
    role = 'ops'
    expect(await ids()).toEqual(groups.map(g => g.id))
    role = 'builder'
    expect(await ids()).toEqual(
      groups.filter(g => groupsForRole('builder').includes(g.id)).map(g => g.id)
    )
    expect(await ids()).not.toContain('money')
    expect(await ids()).not.toContain('account')
    role = 'owner'
    expect(await ids()).toEqual(groups.map(g => g.id))
  })

  it('builder sees only its groups at /mcp and is refused outside them', async () => {
    role = 'builder'
    const names = (await listOf('/mcp')).map((t: any) => t.name)
    expect(names).toContain('templates_list') // content
    expect(names).toContain('file_from_url') // files gate tool
    expect(names).toContain('groups')
    expect(names).not.toContain('providers_status') // money
    expect(names).not.toContain('tg_send') // telegram
    expect(names).not.toContain('passport_get') // account
    expect(names).not.toContain('crew_ask') // ops

    const call = await post(
      '/mcp',
      rpc('tools/call', { name: 'providers_status' })
    )
    expect(call.status).toBe(403)
    expect(call.body.error).toBe('role_forbidden')

    const group = await post('/mcp/money', rpc('tools/list'))
    expect(group.status).toBe(403)
    expect(group.body.error).toBe('role_forbidden')
  })

  it('lets no path out of /mcp, by any spelling or method', async () => {
    for (const [door, at] of [
      ['gate', base],
      ['passport', passport],
    ]) {
      seen.length = 0
      const answered: string[] = []
      for (const method of ['POST', 'GET', 'DELETE'])
        for (const path of ESCAPES) {
          const status = await rawStatus(at, method, path)
          if (status !== 404) answered.push(`${method} ${path} ${status}`)
        }
      expect({ door, answered, seen }).toEqual({
        door,
        answered: [],
        seen: [],
      })
    }
  })

  it('sends upstream an address it built itself, never the raw one', async () => {
    seen.length = 0
    await rawStatus(base, 'POST', '/mcp/x/%2e%2e/mail?telegram_id=1')
    await rawStatus(base, 'POST', '/api/../mcp')
    expect(seen.map(s => s.url)).toEqual(['/mcp?telegram_id=1', '/mcp'])
  })

  it('is reached at /mcp/<group> through passport-server', async () => {
    seen.length = 0
    expect(await rawStatus(passport, 'POST', '/mcp/mail')).toBe(200)
    expect(seen.map(s => s.url)).toEqual(['/mcp'])
  })

  it('answers 502 when the list to narrow cannot be read', async () => {
    broken = true
    const r = await fetch(`${base}/mcp/mail`, {
      method: 'POST',
      body: JSON.stringify(rpc('tools/list')),
    })
    broken = false
    expect(r.status).toBe(502)
    expect(await r.json()).toEqual({ error: 'bad_upstream_list' })
  })
})
