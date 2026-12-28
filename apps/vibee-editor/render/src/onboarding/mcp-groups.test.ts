import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as SPEC from '../../../packages/vibee-atoms/src/spec/tool-groups.gen'
import { toMcpTools } from '../agent/tools'
import { GATE_TOOL_ROWS, GATE_TOOLS, handleMcp } from './mcp-gate'

const groups = SPEC.GROUP_ID.map((id, i) => ({
  id: id as string,
  admin: SPEC.GROUP_ADMIN[i] as boolean,
  tools: (SPEC.GROUP_TOOLS[i] as string).split(' '),
}))
const live = [...toMcpTools(), ...GATE_TOOL_ROWS]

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
        const rpc = JSON.parse(body)
        seen.push({ url: req.url!, method: rpc.method })
        res.setHeader('Content-Type', 'application/json')
        res.end(
          JSON.stringify({ jsonrpc: '2.0', id: rpc.id, result: reply(rpc) })
        )
      })
    })
    await new Promise<void>(r => upstream.listen(0, r))
    server = createServer((req, res) => {
      void handleMcp(req, res, {
        db: { query: async () => ({ rows: [{ telegram_id: '7' }] }) } as any,
        upstream: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
        who: () => null,
        isAdmin: async () => isAdmin,
      }).catch(e =>
        console.log('GATE', req.url, String(e?.stack).slice(0, 600))
      )
    })
    await new Promise<void>(r => server.listen(0, r))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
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
      expect(tools.map((t: any) => t.name).sort()).toEqual([...g.tools].sort())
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
    for (const path of ['/mcp/nope', '/mcp/', '/mcp/mail/x']) {
      const { status, body } = await post(path, rpc('tools/list'))
      expect(status).toBe(404)
      expect(body.groups.map((g: any) => g.id)).toEqual(
        groups.filter(g => !g.admin).map(g => g.id)
      )
    }
  })

  it('tells the groups on /mcp, the admin ones to admins only', async () => {
    const ids = async () =>
      (
        await post('/mcp', rpc('tools/call', { name: 'groups' }))
      ).body.result.structuredContent.groups.map((g: any) => g.id)
    expect(await ids()).not.toContain('ops')
    isAdmin = true
    expect(await ids()).toEqual(groups.map(g => g.id))
    isAdmin = false
  })
})
