// The live MCP door must match specs/mcp.t27: the committed ten-tool surface now, the
// sixteen-tool target after lane A's mcp.mjs, the same role split, and no tool that can
// do an owner-only action. Run: node --test test/mcp-spec.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createMcp } from '../src/mcp.mjs'

const spec = readFileSync(new URL('../specs/mcp.t27', import.meta.url), 'utf8')

function constArray(name) {
  const at = spec.indexOf(`pub const ${name} : [`)
  if (at < 0) throw new Error(`spec has no ${name}`)
  const open = spec.indexOf('[', at)
  const close = spec.indexOf('];', open)
  return [...spec.slice(open + 1, close).matchAll(/"([^"]+)"/g)].map(m => m[1])
}

const CURRENT_CONN = constArray('CURRENT_CONDUCTOR_TOOLS')
const CURRENT_WORKER = constArray('CURRENT_WORKER_TOOLS')
const TARGET_CONN = constArray('TARGET_CONDUCTOR_TOOLS')
const TARGET_WORKER = constArray('TARGET_WORKER_TOOLS')
const TARGET_ALL = constArray('TARGET_TOOLS')
const ADDED = constArray('ADDED_CONDUCTOR_TOOLS')

const config = { agents: { agent: {} }, checks: { types: {}, crew: {} } }
const store = {
  goals: () => [],
  tasks: () => [],
  halted: () => undefined,
  resting: () => false,
}
const git = { diff: async () => '' }

const conductor = createMcp({ config, store, git }, 'conductor')
const worker = createMcp({ config, store, git }, 'worker')

async function list(srv) {
  const r = await srv.answer({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
  assert.equal(r.error, undefined)
  return r.result.tools.map(t => t.name)
}

test('initialize names the role and keeps one of the three protocol versions', async () => {
  const c = await conductor.answer({
    jsonrpc: '2.0',
    id: 2,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18' },
  })
  assert.equal(c.result.serverInfo.name, 't27-crew-conductor')
  assert.deepEqual(c.result.capabilities, { tools: {} })

  const w = await worker.answer({
    jsonrpc: '2.0',
    id: 3,
    method: 'initialize',
    params: { protocolVersion: '2024-11-05' },
  })
  assert.equal(w.result.serverInfo.name, 't27-crew-worker')

  const fallback = await conductor.answer({
    jsonrpc: '2.0',
    id: 4,
    method: 'initialize',
    params: { protocolVersion: '1999-01-01' },
  })
  assert.equal(fallback.result.protocolVersion, '2025-06-18')
})

test('the live tool lists match the committed surface or the target surface', async () => {
  const liveConductor = await list(conductor)
  const liveWorker = await list(worker)

  if (liveConductor.length === CURRENT_CONN.length) {
    assert.deepEqual(liveConductor, CURRENT_CONN)
    assert.deepEqual(liveWorker, CURRENT_WORKER)
    assert.equal(CURRENT_CONN.length + CURRENT_WORKER.length, 10)
  } else if (liveConductor.length === TARGET_CONN.length) {
    assert.deepEqual(liveConductor, TARGET_CONN)
    assert.deepEqual(liveWorker, TARGET_WORKER)
    assert.equal(TARGET_CONN.length + TARGET_WORKER.length, 16)
  } else {
    assert.fail(
      `live conductor tools [${liveConductor.join(', ')}] match neither the committed ` +
        `[${CURRENT_CONN.join(', ')}] nor the target [${TARGET_CONN.join(', ')}]`
    )
  }
})

test('the target adds exactly the six conductor tools and no worker tool', () => {
  const added = TARGET_CONN.filter(t => !CURRENT_CONN.includes(t)).sort()
  assert.deepEqual(added, ADDED.slice().sort())
  assert.deepEqual(
    CURRENT_CONN.filter(t => !TARGET_CONN.includes(t)),
    []
  )
  assert.deepEqual(TARGET_WORKER, CURRENT_WORKER)
  assert.equal(new Set(TARGET_ALL).size, 16)
  assert.equal(TARGET_ALL.length, 16)
})

test('a worker cannot call a conductor tool', async () => {
  const r = await worker.answer({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'desk_accept', arguments: { id: 1, proof: 'p', why: 'w' } },
  })
  assert.equal(r.error.code, -32602)
})

test('a conductor cannot call a worker tool', async () => {
  const r = await conductor.answer({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'work_claim', arguments: { id: 1, lease: 'l', note: 'n' } },
  })
  assert.equal(r.error.code, -32602)
})

test('an unknown tool is a JSON-RPC error, not a dropped connection', async () => {
  const r = await conductor.answer({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'nope', arguments: {} },
  })
  assert.equal(r.error.code, -32602)
})

test('desk_board answers with the board, and a missing argument is refused', async () => {
  const r = await conductor.answer({
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'desk_board', arguments: {} },
  })
  assert.equal(r.error, undefined)
  assert.equal(r.result.content[0].type, 'text')
  const body = JSON.parse(r.result.content[0].text)
  assert.deepEqual(body.tasks, [])
  assert.deepEqual(body.goals, [])

  const bad = await conductor.answer({
    jsonrpc: '2.0',
    id: 9,
    method: 'tools/call',
    params: { name: 'desk_task', arguments: {} },
  })
  assert.equal(bad.result.isError, true)
  assert.match(bad.result.content[0].text, /id is missing/)
})

test('a worker submit without its lease is refused', async () => {
  const r = await worker.answer({
    jsonrpc: '2.0',
    id: 10,
    method: 'tools/call',
    params: { name: 'work_submit', arguments: {} },
  })
  assert.equal(r.result.isError, true)
  assert.match(
    r.result.content[0].text,
    /id is missing|lease is missing|note is missing/
  )
})
