import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { request } from 'node:http'
import { join } from 'node:path'
import { openDesk } from '../src/desk.mjs'
import { createGithub } from '../src/github.mjs'
import { createWeb } from '../src/server.mjs'
import { createLoop } from '../src/loop.mjs'
import { LAW } from '../src/spec.mjs'
import { newRepo, sh } from './help.mjs'
import { fakeHub } from './fakehub.mjs'

async function room() {
  const r = newRepo(),
    bare = join(r.root, 'bare.git')
  sh(r.root, 'init', '-q', '--bare', bare)
  const hub = await fakeHub({ bare }),
    d = await openDesk(r.repo, { home: r.home }),
    gh = createGithub(d, hub.options)
  return {
    ...r,
    ...d,
    bare,
    hub,
    gh,
    end: () => {
      hub.close()
      d.store.close()
      r.clean()
    },
  }
}
const join1 = async r => {
  r.hub.approved = true
  await r.gh.start()
  assert.equal((await r.gh.poll()).state, 'connected')
  await r.gh.choose('octo/app')
}

test('the locks of the web: host, key, own header, origin, MCP key', async () => {
  const r = await room(),
    w = createWeb(r, { github: r.gh }),
    { port, link } = await w.listen(0),
    at = `http://127.0.0.1:${port}`
  const raw = (path, headers) =>
    new Promise(ok =>
      request({ port, host: '127.0.0.1', path, headers }, x => {
        x.resume()
        ok(x.statusCode)
      }).end()
    )
  assert.equal(await raw('/api/state', { host: 'evil.example' }), 421)
  assert.equal((await fetch(`${at}/api/state`)).status, 401)
  assert.equal((await fetch(`${at}/login?k=0`)).status, 403)
  const log = await fetch(link, { redirect: 'manual' }),
    cookie = log.headers.get('set-cookie').split(';')[0]
  assert.match(log.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/)
  const post = (path, body, h = {}) =>
    fetch(at + path, {
      method: 'POST',
      headers: { cookie, 'x-t27-crew': '1', ...h },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  assert.equal(
    (await post('/api/goal', { text: 'x' }, { 'x-t27-crew': '' })).status,
    403
  )
  assert.equal(
    (await post('/api/goal', { text: 'x' }, { origin: 'https://evil.example' }))
      .status,
    403
  )
  assert.equal(r.store.goals().length, 0)
  assert.equal((await post('/api/goal', { text: 'x' })).status, 200)
  assert.equal((await post('/api/goal', '{')).status, 400)
  assert.equal((await post('/api/nope', {})).status, 404)
  assert.equal((await post('/api/constructor', {})).status, 404)
  assert.ok(
    (await post('/api/goal', 'x'.repeat(300000)).catch(() => ({ status: 400 })))
      .status === 400
  )
  const rpc = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    mcp = h => fetch(`${at}/mcp`, { method: 'POST', headers: h, body: rpc })
  assert.equal((await mcp({ cookie })).status, 401)
  assert.equal(
    (
      await mcp({
        authorization: `Bearer ${w.mcpKey}`,
        origin: 'https://evil.example',
      })
    ).status,
    401
  )
  assert.ok(
    (await (await mcp({ authorization: `Bearer ${w.mcpKey}` })).json()).result
      .tools.length >= 6
  )
  assert.equal(
    (
      await fetch(`${at}/mcp`, {
        headers: { authorization: `Bearer ${w.mcpKey}` },
      })
    ).status,
    405
  )
  assert.equal(statSync(join(r.dir, 'web.key')).mode & 0o777, 0o600)
  await w.close()
  r.end()
})
test('GitHub: the pace, a refusal, a lost code; the token is not on the disk in the open', async () => {
  const r = await room()
  r.hub.slow = 1
  assert.equal((await r.gh.poll()).state, 'none')
  const c = await r.gh.start()
  assert.equal(c.code, 'WDJB-MJHT')
  assert.equal((await r.gh.poll()).every, 2)
  const n = r.hub.log.length
  assert.equal((await r.gh.poll()).state, 'pending')
  assert.equal(r.hub.log.length, n, 'asked too soon: GitHub is left alone')
  r.hub.denied = true
  await r.gh.start()
  assert.equal((await r.gh.poll()).state, 'denied')
  r.hub.denied = false
  await r.gh.start()
  const m = r.store.get('github:owner')
  r.store.set('github:owner', { ...m, device: { ...m.device, until: 1 } })
  assert.equal((await r.gh.poll()).state, 'expired')
  await join1(r)
  r.store.db.exec('pragma wal_checkpoint(truncate)')
  assert.ok(!readFileSync(join(r.dir, 'desk.sqlite')).includes('tok-secret-1'))
  assert.ok(!JSON.stringify(r.gh.status()).includes('tok'))
  await assert.rejects(r.gh.choose('other/lib'), /may not write/)
  await assert.rejects(r.gh.choose('../x'), /owner\/name/)
  assert.equal((await r.gh.repos()).length, 2)
  r.hub.revoked = true
  await assert.rejects(r.gh.repos(), /connect again/)
  assert.equal(r.gh.status().login, null)
  await assert.rejects(r.gh.repos(), /not connected/)
  r.end()
})
test('issues are written once and closed when done; a pull request carries the green branch', async () => {
  const r = await room()
  await assert.rejects(r.gh.issues(), /not connected/)
  await join1(r)
  await assert.rejects(r.gh.pull(), /nothing is green/)
  await assert.rejects(r.gh.merge(), /no pull request/)
  const g = r.store.addGoal('g').id
  r.store.addTask(g, {
    title: 'A',
    brief: 'WRITE src/a.txt good',
    paths: ['src'],
    checks: ['ok'],
  })
  const b = r.store.addTask(g, {
    title: 'B',
    brief: 'b',
    paths: ['lib'],
    checks: ['ok'],
    gate: 'delete',
  })
  assert.deepEqual(await r.gh.issues(), { made: 2, updated: 0 })
  assert.match(r.hub.issues.get(1).body, /## ACCEPTANCE/)
  await createLoop(r).tick()
  r.store.stop(b.id)
  assert.deepEqual(await r.gh.issues(), { made: 0, updated: 2 })
  assert.equal(r.hub.issues.get(1).state, 'closed')
  assert.match(r.hub.issues.get(1).body, /exit 0/)
  assert.equal(r.hub.issues.get(2).state_reason, 'not_planned')
  const p = await r.gh.pull()
  assert.equal(p.number, 7)
  assert.equal(
    sh(r.bare, 'rev-parse', r.hub.pulls[0].head),
    sh(r.repo, 'rev-parse', LAW.INTEGRATION)
  )
  assert.match(r.hub.pulls[0].body, /Closes #1/)
  const run = (conclusion, status = 'completed') => ({
    name: 'ci',
    status,
    conclusion,
  })
  for (const [checks, want] of [
    [[], 'no_checks'],
    [[run('skipped')], 'no_checks'],
    [[run(null, 'in_progress'), run('success')], 'pending'],
    [[run('failure'), run('success')], 'red'],
    [[run('cancelled'), run('success')], 'red'],
  ]) {
    r.hub.checks = checks
    assert.equal((await r.gh.merge()).state, want)
  }
  assert.equal(r.hub.merged, null)
  r.hub.checks = [run('success')]
  r.hub.moved = true
  await assert.rejects(r.gh.merge(), /409/)
  r.hub.moved = false
  assert.equal((await r.gh.merge()).state, 'merged')
  assert.equal(r.hub.merged.sha, 'abc')
  assert.equal((await r.gh.merge()).state, 'merged')
  r.gh.disconnect()
  assert.equal(r.gh.status().login, null)
  r.end()
})
test('without a client id the connector says what to do', async () => {
  const r = newRepo({ github: {} }),
    d = await openDesk(r.repo, { home: r.home }),
    g = createGithub(d)
  assert.equal(g.status().ready, false)
  await assert.rejects(g.start(), /client id/)
  d.store.close()
  r.clean()
})
