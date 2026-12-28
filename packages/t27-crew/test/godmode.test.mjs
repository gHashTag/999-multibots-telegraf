// One test for each name of godmode-invariants.t27, each on the real desk with a real git. A name without a test is red.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { openDesk, readConfig } from '../src/desk.mjs'
import { createLoop } from '../src/loop.mjs'
import { createMcp } from '../src/mcp.mjs'
import { boxed, canBox } from '../src/box.mjs'
import { mask } from '../src/store.mjs'
import { GODMODE, LAW } from '../src/spec.mjs'
import { AGENT, newRepo, sh, until } from './help.mjs'

const BR = LAW.INTEGRATION
const KEY = 'gh' + 'p_' + 'c4n4ry'.repeat(5)
async function room(more = {}, opt = {}) {
  const r = newRepo({ accept: 'conductor', ...more }),
    d = await openDesk(r.repo, { home: r.home }),
    loop = createLoop(d, { beatMs: 100, ...opt }),
    mcp = createMcp(d)
  return {
    ...r,
    ...d,
    loop,
    give: (brief, x = {}) =>
      d.store.addTask(d.store.addGoal('g').id, {
        title: brief,
        brief,
        paths: ['src'],
        checks: ['ok'],
        ...x,
      }),
    call: async (name, a = {}) => {
      const q = await mcp.answer({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: a },
      })
      const text = q.result?.content[0].text ?? q.error.message
      return q.error || q.result.isError ? { no: text } : JSON.parse(text)
    },
    tip: () => sh(r.repo, 'rev-parse', BR),
    end: () => {
      d.store.close()
      r.clean()
    },
  }
}
const accept = (r, id) =>
  r.store.accept(id, r.store.task(id).evidence.proof, 'read it', 'conductor')
const said = (r, id) => r.store.events(0, 9999).filter(e => e.task === id)

test('INV-01 nobody accepts his own work', async () => {
  const r = await room(),
    t = r.give('WRITE src/a.txt good', { agent: 'ada' })
  await r.loop.tick()
  const { state, evidence } = r.store.task(t.id)
  assert.equal(state, 'review')
  assert.throws(() => sh(r.repo, 'show', `${BR}:src/a.txt`), 'not merged yet')
  for (const who of ['ada', '', undefined])
    assert.throws(
      () => r.store.accept(t.id, evidence.proof, 'fine', who),
      /another one/
    )
  assert.throws(() => r.store.reject(t.id, 'x', 'ada'), /another one/)
  for (const worker of LAW.NOT_A_WORKER)
    assert.throws(
      () => r.store.claim({ worker, agent: 'eve' }),
      /does not work/
    )
  await r.call('desk_accept', {
    id: t.id,
    proof: evidence.proof,
    why: 'read the diff',
  })
  await r.loop.tick()
  assert.equal(r.store.task(t.id).state, 'done')
  assert.equal(sh(r.repo, 'show', `${BR}:src/a.txt`), 'good')
  r.end()
})
test('INV-02 every change of a state carries the trace of its task', async () => {
  const r = await room(),
    a = r.give('FIX src/a.txt'),
    b = r.give('ASK src/b.txt', { paths: ['lib'] })
  await r.loop.tick()
  r.store.reply(b.id, 'go')
  accept(r, a.id)
  await r.loop.tick()
  assert.notEqual(a.trace, b.trace)
  for (const t of [a, b]) {
    const e = said(r, t.id)
    assert.ok(e.length >= 5)
    assert.match(t.trace, /^t27-[0-9a-f-]{36}$/)
    assert.ok(e.every(x => x.trace === t.trace && x.by && x.at))
  }
  assert.deepEqual(Object.keys(r.store.task(a.id).evidence.ran), [
    'agent',
    'model',
    'seconds',
    'attempt',
  ])
  r.end()
})
test('INV-03 a gated action starts only after the answer of the owner', async () => {
  const r = await room()
  for (const gate of LAW.GATED) {
    const t = r.give('WRITE src/a.txt good', { gate })
    assert.equal(t.state, 'waiting')
  }
  await r.loop.tick()
  assert.ok(r.store.tasks().every(t => t.state === 'waiting' && !t.attempt))
  for (const n of ['desk_reply', 'desk_yes', 'work_claim'])
    assert.match((await r.call(n, { id: 1 })).no, /no tool/)
  assert.match(
    (await r.call('desk_accept', { id: 1, proof: 'x', why: 'y' })).no,
    /not in review/
  )
  r.end()
})
test('INV-04 a key is in no event, note, evidence or commit', async () => {
  const r = await room({
    agents: {
      ada: {
        cmd: [
          'node',
          '-e',
          `require('fs').mkdirSync('src',{recursive:true});require('fs').writeFileSync('src/a.txt','good');console.log('${KEY}')`,
        ],
        cost: 'free',
      },
    },
    checks: { ok: ['node', '-e', `console.log('Bearer ${KEY}')`] },
  })
  const t = r.give('w')
  await r.loop.tick()
  accept(r, t.id)
  await r.loop.tick()
  assert.equal(r.store.task(t.id).state, 'done')
  r.store.say('x', KEY)
  const all = JSON.stringify([r.store.tasks(), r.store.events(0, 9999)])
  assert.ok(all.includes('****'))
  assert.ok(!all.includes(KEY.slice(4)))
  assert.equal(mask(`tri_${'0'.repeat(40)}`), 'tri_****')
  assert.equal(mask('tri_net is a repository'), 'tri_net is a repository')
  r.end()
  const q = await room({
      agents: { ada: { cmd: ['node', AGENT], cost: 'free' } },
    }),
    k = q.give('KEY src/k.txt')
  await q.loop.tick()
  accept(q, k.id)
  await q.loop.tick()
  assert.doesNotMatch(sh(q.repo, 'log', '--all', '-p'), /ghp_/)
  q.end()
})
test('INV-05 an agent that costs money gets no task', async () => {
  const r = await room({
    agents: {
      rich: { cmd: ['node', AGENT] },
      said: { cmd: ['node', AGENT], cost: 'paid' },
    },
  })
  assert.throws(() => r.give('x', { agent: 'rich' }), /costs money/)
  const t = r.give('WRITE src/a.txt good')
  await r.loop.tick()
  assert.equal(r.store.task(t.id).state, 'queued')
  for (const agent of ['rich', 'said', 'any', 'nobody', 'constructor'])
    assert.equal(r.store.claim({ worker: 'w', agent }), null)
  const f = join(r.root, 'c.json')
  for (const cmd of [
    ['opencode', 'run'],
    ['/x/opencode', 'run', '-m', 'zai/glm-5.3'],
  ]) {
    writeFileSync(f, JSON.stringify({ agents: { a: { cmd, cost: 'free' } } }))
    assert.throws(() => readConfig(f), /no free model/)
  }
  writeFileSync(
    f,
    JSON.stringify({ planner: 'a', agents: { a: { cmd: ['x'] } } })
  )
  assert.throws(() => readConfig(f), /planner costs money/)
  r.end()
})
test('INV-06 at most three agents work at once and one loop hands out', async () => {
  const agents = Object.fromEntries(
      ['a', 'b', 'c', 'd', 'e'].map(n => [
        n,
        { cmd: ['node', AGENT], cost: 'free' },
      ])
    ),
    r = await room({ agents })
  for (let i = 0; i < 5; i++)
    r.give(`SLOW src/${i}.txt good`, { paths: [`src/${i}.txt`] })
  let most = 0
  const run = r.loop.tick(20),
    look = setInterval(() => {
      most = Math.max(
        most,
        r.store.tasks().filter(t => LAW.BUSY.includes(t.state)).length
      )
    }, 10)
  assert.equal(await createLoop(r).tick(), 'busy')
  await run
  clearInterval(look)
  assert.equal(most, 3)
  assert.ok(
    r.store.tasks().every(t => t.state === 'review'),
    'waiting for a reader holds nobody up'
  )
  r.end()
})
test('INV-07 the crew has no way to deploy, push or reach the network of git', async () => {
  const r = await room({
    agents: {
      ada: {
        cmd: [
          'node',
          '-e',
          `const {spawnSync:s}=require('child_process');const g=s('git',['ls-remote','https://github.com/gHashTag/t27'],{encoding:'utf8'});require('fs').mkdirSync('src',{recursive:true});require('fs').writeFileSync('src/a.txt','good '+(g.status===0?'reached':'closed'))`,
        ],
        cost: 'free',
      },
    },
  })
  const t = r.give('w')
  await r.loop.tick()
  accept(r, t.id)
  await r.loop.tick()
  assert.equal(sh(r.repo, 'show', `${BR}:src/a.txt`), 'good closed')
  assert.equal(sh(r.repo, 'rev-parse', 'main') === r.tip(), false)
  const src = ['loop', 'git', 'mcp', 'store']
    .map(f => readFileSync(new URL(`../src/${f}.mjs`, import.meta.url), 'utf8'))
    .join('')
  assert.doesNotMatch(src, /'push'|'fetch'|'ssh'/)
  r.end()
})
test('INV-08 the conductor has no tool that writes, runs or approves', async () => {
  const r = await room(),
    list = (
      await createMcp(r).answer({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    ).result.tools.map(t => t.name)
  assert.deepEqual(list.sort(), [
    'desk_accept',
    'desk_board',
    'desk_diff',
    'desk_goal',
    'desk_halt',
    'desk_lessons',
    'desk_plan',
    'desk_recheck',
    'desk_reject',
    'desk_stop',
    'desk_task',
    'desk_wait',
  ])
  const s = JSON.parse(
    readFileSync(new URL('../conductor.settings.json', import.meta.url), 'utf8')
  )
  for (const t of ['Bash', 'Write', 'Edit', 'NotebookEdit', 'Agent'])
    assert.ok(s.permissions.deny.includes(t), t)
  assert.ok(
    s.permissions.allow.every(
      x => x.startsWith('mcp__t27-crew__desk_') || x === 'Read'
    )
  )
  r.end()
})
test('INV-09 accepted work that fails later is taken back', async () => {
  const r = await room(),
    t = r.give('WRITE src/a.txt good')
  await r.loop.tick()
  // Something else is merged between the first check and the word of the reader.
  const spoil = async () => {
    const tree = await r.git.look(BR)
    mkdirSync(join(tree, 'src'), { recursive: true })
    writeFileSync(join(tree, 'src/z.txt'), 'broken')
    sh(tree, 'add', '-A')
    sh(tree, 'commit', '-qm', 'spoil')
    sh(r.repo, 'update-ref', `refs/heads/${BR}`, sh(tree, 'rev-parse', 'HEAD'))
    await r.git.drop(tree)
  }
  const clean = r.tip()
  await spoil()
  accept(r, t.id)
  await r.loop.tick()
  assert.notEqual(r.store.task(t.id).state, 'done')
  assert.ok(
    said(r, t.id).some(
      e => e.kind === 'red' && /acceptance is taken back/.test(e.text)
    )
  )
  sh(r.repo, 'update-ref', `refs/heads/${BR}`, clean)
  if (r.store.task(t.id).state === 'waiting') r.store.reply(t.id, 'again')
  await r.loop.tick()
  accept(r, t.id)
  await r.loop.tick()
  assert.equal(r.store.task(t.id).state, 'done')
  await r.call('desk_recheck', { id: t.id })
  await r.loop.tick()
  assert.equal(r.store.task(t.id).state, 'done', 'still green')
  await spoil()
  await r.call('desk_recheck', { id: t.id })
  await r.loop.tick()
  assert.ok(said(r, t.id).some(e => e.kind === 'withdrawn'))
  assert.notEqual(r.store.task(t.id).state, 'done')
  r.end()
})
test('INV-10 one command ends every agent and only the owner starts them again', async () => {
  const r = await room(),
    a = r.give('HANG', { agent: 'ada' }),
    b = r.give('HANG', { paths: ['lib'] }),
    run = r.loop.tick()
  await until(() => r.store.task(a.id).tree && r.store.task(b.id).tree)
  const from = Date.now()
  assert.equal((await r.call('desk_halt', { why: 'enough' })).by, 'conductor')
  await run
  assert.ok(Date.now() - from < 3000)
  assert.ok(r.store.tasks().every(t => t.state === 'queued'))
  assert.equal(await r.loop.tick(), 'idle')
  assert.equal(r.store.claim({ worker: 'eve', agent: 'eve' }), null)
  assert.throws(() => r.store.resume('conductor'), /only the owner/)
  assert.ok(r.store.halted())
  r.store.resume('owner')
  assert.ok(r.store.claim({ worker: 'eve', agent: 'eve' }))
  r.end()
})
test('INV-11 a result without evidence is not accepted', async () => {
  const r = await room(),
    lie = r.give('LIE'),
    t = r.give('WRITE src/a.txt good')
  await r.loop.tick()
  assert.equal(r.store.task(lie.id).state, 'waiting')
  assert.match(
    (await r.call('desk_accept', { id: t.id, proof: 'made up', why: 'x' })).no,
    /proof/
  )
  const { proof } = r.store.task(t.id).evidence
  assert.match(
    (await r.call('desk_accept', { id: t.id, proof, why: ' ' })).no,
    /say what/
  )
  r.store.db
    .prepare('update tasks set evidence=? where id=?')
    .run(JSON.stringify({ proof, files: [], checks: [] }), t.id)
  assert.match(
    (await r.call('desk_accept', { id: t.id, proof, why: 'x' })).no,
    /no evidence/
  )
  r.end()
})

test('every invariant has its test, and no test is for an invariant that is gone', () => {
  const here = [
    ...readFileSync(new URL(import.meta.url), 'utf8').matchAll(
      /^test\('(INV-\d+) ([^']+)'/gm
    ),
  ]
  assert.deepEqual(
    here.map(m => m[1]),
    GODMODE.INV
  )
  assert.deepEqual(
    here.map(m => m[2]),
    GODMODE.SAYS
  )
  assert.deepEqual(LAW.GATED, GODMODE.OWNER.slice(0, LAW.GATED.length))
})
test('a reader sends work back with words, sees the change, and sleeps until he is needed', async () => {
  const r = await room(),
    t = r.give('WRITE src/a.txt good')
  const early = await r.call('desk_wait', { seconds: 0 })
  assert.equal(early.busy, 1)
  await r.loop.tick()
  const w = await r.call('desk_wait', {})
  assert.deepEqual(w.need[0].files, ['src/a.txt'])
  assert.match((await r.call('desk_diff', { id: t.id })).diff, /^\+good$/m)
  assert.equal(
    (await r.call('desk_reject', { id: t.id, why: 'say more' })).state,
    'queued'
  )
  assert.equal(r.store.task(t.id).note, 'say more')
  r.end()
})
test('the box: no home, no keys, no network for a check, and writing only in the own folder', async ctx => {
  if (!canBox()) return ctx.skip('no box on this system')
  const r = newRepo(),
    tree = join(r.root, 'tree'),
    own = join(r.root, 'own')
  mkdirSync(tree)
  writeFileSync(join(process.env.HOME, '.t27-crew-canary'), 'canary')
  const go = (script, net = false) => {
    const b = boxed(['/bin/sh', '-c', script], {
      tree,
      own,
      reads: [],
      env: { PATH: '/usr/bin:/bin' },
      net,
    })
    return spawnSync(b.cmd[0], b.cmd.slice(1), {
      cwd: tree,
      env: b.env,
      encoding: 'utf8',
    })
  }
  try {
    assert.equal(go('echo ok > a; cat a').stdout, 'ok\n')
    assert.equal(
      go('echo "$HOME"; echo x > "$HOME/b" && cat "$HOME/b"').stdout.split(
        '\n'
      )[1],
      'x'
    )
    for (const s of [
      `cat '${process.env.HOME}/.t27-crew-canary'`,
      `ls '${process.env.HOME}'`,
      `echo x > '${process.env.HOME}/.t27-crew-canary'`,
      `echo x > '${join(r.repo, 'x')}'`,
      '/usr/bin/open -a Calculator',
      '/usr/bin/osascript -e 1',
      '/usr/bin/security list-keychains',
      '/usr/bin/curl -s -m 5 https://example.com',
    ]) {
      const x = go(s)
      assert.ok(x.status !== 0, `${s}: ${x.stdout}`)
      assert.ok(!x.stdout.includes('canary'))
    }
    assert.equal(
      readFileSync(join(process.env.HOME, '.t27-crew-canary'), 'utf8'),
      'canary'
    )
  } finally {
    const { rmSync } = await import('node:fs')
    rmSync(join(process.env.HOME, '.t27-crew-canary'))
    r.clean()
  }
})
