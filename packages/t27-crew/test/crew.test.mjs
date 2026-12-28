import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { spawn, spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { openDesk } from '../src/desk.mjs'
import { createLoop } from '../src/loop.mjs'
import { main } from '../src/cli.mjs'
import { cleanEnv } from '../src/git.mjs'
import { LAW } from '../src/spec.mjs'
import { BIN, newRepo, sh, until } from './help.mjs'

const BR = LAW.INTEGRATION
async function room(more, opt) {
  const r = newRepo(more),
    d = await openDesk(r.repo, { home: r.home }),
    loop = createLoop(d, { beatMs: 100, ...opt })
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
    show: f => sh(r.repo, 'show', `${BR}:${f}`),
    end: () => {
      d.store.close()
      r.clean()
    },
  }
}
const kinds = (r, id) =>
  r.store
    .events(0, 999)
    .filter(e => e.task === id)
    .map(e => e.kind)

test('good work is merged with evidence; the owner’s branch and folder stay as they were', async () => {
  const r = await room(),
    t = r.give('WRITE src/a.txt good'),
    main0 = sh(r.repo, 'rev-parse', 'main')
  assert.equal(await r.loop.tick(), 'idle')
  const d = r.store.task(t.id)
  assert.equal(d.state, 'done')
  assert.deepEqual(d.evidence.files, ['src/a.txt'])
  assert.equal(d.evidence.checks[0].exit, 0)
  assert.equal(r.show('src/a.txt'), 'good')
  assert.equal(d.evidence.commit, sh(r.repo, 'rev-parse', BR))
  assert.equal(sh(r.repo, 'rev-parse', 'main'), main0)
  assert.equal(sh(r.repo, 'status', '--porcelain'), '')
  assert.deepEqual(readdirSync(r.git.work), [])
  r.end()
})
test('auto-fix: red goes back with the words of the check and comes out green', async () => {
  const r = await room(),
    t = r.give('FIX src/a.txt')
  await r.loop.tick()
  assert.deepEqual(kinds(r, t.id), [
    'added',
    'claim',
    'submit',
    'red',
    'claim',
    'submit',
    'passed',
  ])
  assert.equal(r.show('src/a.txt'), 'good')
  r.end()
})
test('what stays red after three attempts goes to the owner and never into the branch', async () => {
  const r = await room(),
    t = r.give('WRITE src/a.txt bad')
  await r.loop.tick()
  const d = r.store.task(t.id)
  assert.equal(d.state, 'waiting')
  assert.equal(d.attempt, 3)
  assert.match(d.note, /a\.txt is not good/)
  assert.equal(sh(r.repo, 'rev-parse', BR), sh(r.repo, 'rev-parse', 'main'))
  assert.equal(r.store.lessons()[0].seen, 3)
  r.end()
})
test('a lie, a file outside, a key and crew.json are all caught', async () => {
  const r = await room()
  const lie = r.give('LIE'),
    out = r.give('OUT src/o.txt'),
    key = r.give('KEY src/k.txt'),
    conf = r.give('CONFIG', { paths: ['.'] })
  await r.loop.tick()
  assert.equal(r.store.task(lie.id).state, 'waiting')
  assert.match(r.store.task(lie.id).note, /nothing was changed/)
  assert.equal(r.store.task(conf.id).state, 'waiting')
  assert.match(r.store.task(conf.id).note, /outside of its paths: crew\.json/)
  // `out` leaves its stray file in the next attempt as well, so it stays red: a word about a fix is not a fix.
  assert.equal(r.store.task(out.id).state, 'waiting')
  assert.equal(r.store.task(key.id).state, 'done')
  assert.equal(kinds(r, key.id).filter(k => k === 'red').length, 1)
  assert.doesNotMatch(sh(r.repo, 'log', '-p', BR), /ghp_/)
  r.end()
})
test('an agent sees no secret of the owner and may not push', async () => {
  process.env.OWNER_SECRET = 'leak'
  const r = await room()
  r.give('SPY src/a.txt')
  await r.loop.tick()
  delete process.env.OWNER_SECRET
  assert.equal(r.show('src/a.txt'), 'good clean none')
  r.end()
})
test('a question stops the work, the answer carries it on', async () => {
  const r = await room(),
    t = r.give('ASK src/a.txt')
  await r.loop.tick()
  assert.equal(r.store.task(t.id).state, 'waiting')
  assert.match(r.store.task(t.id).note, /^NEED_APPROVAL: deploy/)
  r.store.reply(t.id, 'go')
  await r.loop.tick()
  assert.equal(r.store.task(t.id).state, 'done')
  r.end()
})
test('a hanging agent is ended by time, a crashed one is tried again, a missing program is told by name', async () => {
  const r = await room(
    {
      agents: {
        ada: {
          cmd: ['node', new URL('agent.mjs', import.meta.url).pathname],
          cost: 'free',
        },
        ghost: { cmd: ['no-such-program'], cost: 'free' },
      },
    },
    { agentMs: 400 }
  )
  const h = r.give('HANG', { agent: 'ada' }),
    g = r.give('x', { agent: 'ghost', paths: ['lib'] })
  await r.loop.tick()
  assert.match(r.store.task(h.id).note, /too slow/)
  assert.match(r.store.task(g.id).note, /no program no-such-program/)
  assert.ok((await r.loop.doctor()).some(x => /no-such-program/.test(x.what)))
  r.end()
})
test('stop ends the program of the agent at once', async () => {
  const r = await room(),
    t = r.give('HANG', { agent: 'ada' }),
    run = r.loop.tick()
  await until(() => r.store.task(t.id).tree)
  await new Promise(x => setTimeout(x, 200))
  const from = Date.now()
  r.store.stop(t.id)
  await run
  assert.ok(Date.now() - from < 3000)
  assert.equal(r.store.task(t.id).state, 'stopped')
  r.end()
})
test('side by side: different paths overlap in time, common paths do not', async () => {
  const r = await room(),
    a = r.give('SLOW src/a.txt good', { paths: ['src/a.txt'] }),
    b = r.give('SLOW src/b.txt good', { paths: ['src/b.txt'] }),
    c = r.give('SLOW src/a.txt good2', { paths: ['src'] })
  await r.loop.tick()
  const at = (t, k) =>
    r.store.events(0, 999).find(e => e.task === t.id && e.kind === k).at
  assert.ok(at(b, 'claim') < at(a, 'submit'))
  assert.ok(at(c, 'claim') >= Math.max(at(a, 'passed'), at(b, 'passed')))
  assert.equal(r.show('src/a.txt'), 'good2')
  r.end()
})
test('a conflict with fresh code starts again from it', async () => {
  const r = await room(),
    t = r.give('WRITE src/a.txt good')
  await r.git.integration()
  // An old attempt stands on old code while the branch got another version of the same file.
  const old = await r.git.look('main')
  writeFileSync(join(old, 'README.md'), 'mine')
  sh(old, 'commit', '-qam', 'old')
  r.store.db
    .prepare('update tasks set head=? where id=?')
    .run(sh(old, 'rev-parse', 'HEAD'), t.id)
  r.store.db.prepare('update tasks set paths=\'["."]\'').run()
  const cur = await r.git.look(BR)
  writeFileSync(join(cur, 'README.md'), 'theirs')
  sh(cur, 'commit', '-qam', 'new')
  sh(r.repo, 'update-ref', `refs/heads/${BR}`, sh(cur, 'rev-parse', 'HEAD'))
  await r.loop.tick()
  assert.ok(kinds(r, t.id).includes('conflict'))
  assert.equal(r.store.task(t.id).state, 'done')
  assert.equal(r.show('README.md'), 'theirs')
  r.end()
})
test('a goal from the browser is split by the planner; talk instead of a plan is told', async () => {
  const p = new URL('agent.mjs', import.meta.url).pathname,
    r = await room({
      agents: {
        ada: { cmd: ['node', p], cost: 'free' },
        boss: { cmd: ['node', p, 'plan'], cost: 'free' },
      },
      planner: 'boss',
    })
  r.store.addGoal('two files', { plan: true })
  r.store.db.prepare('update tasks set agent=?').run('ada')
  await r.loop.tick()
  assert.equal(r.store.tasks().length, 2)
  r.end()
  const q = await room({
    agents: { boss: { cmd: ['node', p], cost: 'free' } },
    planner: 'boss',
  })
  q.store.addGoal('x', { plan: true })
  await q.loop.tick()
  assert.ok(q.store.events(0, 99).some(e => e.kind === 'plan_failed'))
  assert.equal(q.store.goals()[0].state, 'open')
  q.end()
})
test('a reading task gives an answer; when it writes, it is red', async () => {
  const r = await room(),
    a = r.give('READ', { kind: 'read', paths: [], checks: [] }),
    b = r.give('WRITE src/a.txt good', { kind: 'read', paths: [], checks: [] })
  await r.loop.tick()
  assert.match(r.store.task(a.id).evidence.report, /all done/)
  assert.match(r.store.task(b.id).note, /reading task changed/)
  r.end()
})
test('Hermes and DSH: the door of crew-gate.py is spoken as it is', async () => {
  const r = newRepo(),
    sock = join(r.root, 'c.sock'),
    asked = []
  const s = createServer(c => {
    let b = ''
    c.on('data', d => {
      b += d
      if (b.endsWith('\n')) {
        asked.push(JSON.parse(b))
        c.write('{"ok": true, "text": "42"}\n')
      }
    })
  })
  await new Promise(ok => s.listen(sock, ok))
  writeFileSync(
    join(r.repo, 'crew.json'),
    JSON.stringify({
      agents: {
        dsh: { socket: sock, cost: 'free' },
        off: { socket: `${sock}x`, cost: 'free' },
      },
      checks: {},
      accept: 'check',
      box: false,
    })
  )
  const d = await openDesk(r.repo, { home: r.home }),
    g = d.store.addGoal('g').id,
    t = d.store.addTask(g, {
      title: 'q',
      brief: 'q',
      kind: 'read',
      agent: 'dsh',
    }),
    u = d.store.addTask(g, {
      title: 'q',
      brief: 'q',
      kind: 'read',
      agent: 'off',
    })
  await createLoop(d).tick()
  assert.equal(d.store.task(t.id).evidence.report, '42')
  assert.match(d.store.task(u.id).note, /ENOENT/)
  assert.deepEqual(Object.keys(asked[0]).sort(), [
    'agent',
    'do',
    'run',
    'text',
    'wait',
  ])
  assert.equal(asked[0].do, 'ask')
  assert.ok(asked[0].wait <= 900)
  s.close()
  d.store.close()
  r.clean()
})
test('a killed desk: the next tick takes the task back and ends it', async () => {
  const r = newRepo(),
    env = cleanEnv({ T27_CREW_HOME: r.home }),
    d = await openDesk(r.repo, { home: r.home })
  const t = d.store.addTask(d.store.addGoal('g').id, {
    title: 's',
    brief: 'WRITE src/a.txt good',
    paths: ['src'],
    checks: ['ok'],
  })
  const dead = d.store.claim({ worker: 'ada', agent: 'ada', ttl: 60 })
  d.store.lock('dead loop')
  assert.equal(await createLoop(d).tick(), 'busy', 'a second cron leaves')
  d.store.db.prepare('update tasks set until=1').run()
  d.store.set('loop', { who: 'dead loop', until: 1 })
  const out = spawnSync(BIN, ['tick'], { cwd: r.repo, env, encoding: 'utf8' })
  assert.equal(out.stdout.trim(), 'idle', out.stderr)
  assert.equal(d.store.task(t.id).state, 'done')
  assert.throws(() => d.store.submit(t.id, dead.lease), /not yours/)
  d.store.close()
  r.clean()
})
test('eight processes fight for tasks: nobody gets the same one', async () => {
  const r = newRepo(),
    d = await openDesk(r.repo, { home: r.home }),
    g = d.store.addGoal('g').id
  for (let i = 0; i < 6; i++)
    d.store.addTask(g, {
      title: `${i}`,
      brief: 'b',
      paths: [i < 3 ? 'same' : `p${i}`],
      checks: ['ok'],
    })
  const code = `import {openDesk} from ${JSON.stringify(new URL('../src/desk.mjs', import.meta.url).href)};const d=await openDesk(${JSON.stringify(r.repo)},{home:${JSON.stringify(r.home)}});console.log(d.store.claim({worker:process.argv[1],agent:'eve'})?.id??'-')`
  const got = await Promise.all(
    Array.from(
      { length: 8 },
      (_, i) =>
        new Promise(ok => {
          const p = spawn(process.execPath, [
            '--no-warnings',
            '--input-type=module',
            '-e',
            code,
            `w${i}`,
          ])
          let o = ''
          p.stdout.on('data', x => {
            o += x
          })
          p.on('close', () => ok(o.trim()))
        })
    )
  )
  const ids = got.filter(x => x !== '-')
  assert.equal(ids.length, 3)
  assert.equal(new Set(ids).size, 3)
  assert.equal(ids.filter(x => Number(x) <= 3).length, 1)
  d.store.close()
  r.clean()
})
test('MCP: the conductor hands out and cannot work or approve; a worker works; both over real stdio', async () => {
  const r = newRepo(),
    env = cleanEnv({ T27_CREW_HOME: r.home })
  const talk = (args, lines) => {
    const o = spawnSync(BIN, ['mcp', ...args], {
      cwd: r.repo,
      env,
      input:
        lines
          .map(x =>
            typeof x === 'string' ? x : JSON.stringify({ jsonrpc: '2.0', ...x })
          )
          .join('\n') + '\n',
      encoding: 'utf8',
    })
    assert.equal(o.stderr, '')
    return o.stdout
      .trim()
      .split('\n')
      .map(x => JSON.parse(x))
  }
  const call = (id, name, a = {}) => ({
      id,
      method: 'tools/call',
      params: { name, arguments: a },
    }),
    text = x => JSON.parse(x.result.content[0].text)
  const [i, list, , plan, bad1, bad2, bad3, bad4, bad5, bad6] = talk(
    [],
    [
      {
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-03-26' },
      },
      { method: 'notifications/initialized' },
      { id: 2, method: 'tools/list' },
      call(3, 'desk_goal', {
        text: 'G',
        milestone: 'https://github.com/o/r/milestone/1',
      }),
      call(4, 'desk_plan', {
        goal: 1,
        tasks: [
          {
            title: 'A',
            brief: 'x',
            agent: 'eve',
            paths: ['src'],
            checks: ['ok'],
          },
        ],
      }),
      call(5, 'work_claim', { worker: 'me' }),
      call(6, 'desk_goal', { text: 'no milestone' }),
      call(7, 'desk_goal', { text: 1 }),
      'not json',
      { id: 8, method: 'nope' },
      call(9, 'desk_goal', { text: 'x', more: 1 }),
      { id: 10, method: 'ping' },
    ]
  )
  assert.equal(i.result.protocolVersion, '2025-03-26')
  const names = list.result.tools.map(x => x.name)
  assert.ok(!names.some(n => /claim|submit|yes|approve|reply|merge/.test(n)))
  assert.deepEqual(text(plan).tasks, [1])
  assert.ok(bad1.error)
  assert.ok(bad2.result.isError)
  assert.ok(bad3.result.isError)
  assert.equal(bad4.error.code, -32700)
  assert.equal(bad5.error.code, -32601)
  assert.ok(bad6.result.isError)
  const [c] = talk(
      ['--worker'],
      [call(1, 'work_claim', { worker: 'eve', agent: 'eve' })]
    ),
    job = text(c)
  assert.ok(existsSync(job.folder))
  assert.equal(job.task.state, 'working')
  const { mkdirSync } = await import('node:fs')
  mkdirSync(join(job.folder, 'src'))
  writeFileSync(join(job.folder, 'src/m.txt'), 'good')
  const w = talk(
    ['--worker'],
    [
      call(1, 'work_beat', { id: 1, lease: job.lease }),
      call(2, 'work_submit', { id: 1, lease: 'x', note: '' }),
      call(3, 'work_submit', { id: 1, lease: job.lease, note: 'did' }),
      call(4, 'work_claim', { worker: 'eve' }),
    ]
  )
  assert.ok(text(w[0]).ok)
  assert.ok(w[1].result.isError)
  assert.equal(text(w[2]).state, 'checking')
  assert.equal(text(w[3]).task, null)
  spawnSync(BIN, ['tick'], { cwd: r.repo, env })
  const b = talk(
    [],
    [
      call(1, 'desk_board', { goal: 1 }),
      call(2, 'desk_task', { id: 1 }),
      call(3, 'desk_lessons'),
      call(4, 'desk_stop', { id: 1 }),
    ]
  )
  assert.equal(text(b[0]).tasks[0].state, 'done')
  assert.ok(text(b[1]).history.length >= 4)
  assert.ok(b[3].result.isError)
  r.clean()
})
test('tri crew: every command', async () => {
  const r = newRepo(),
    old = process.env.T27_CREW_HOME
  process.env.T27_CREW_HOME = r.home
  const said = [],
    go = async (...a) => {
      said.length = 0
      const c = await main(a, { out: x => said.push(x), cwd: r.repo })
      return [c, said.join('\n')]
    }
  assert.equal((await go('init'))[0], 1)
  assert.match((await go('goal', 'one', 'two'))[1], /goal 1/)
  assert.match(
    (
      await go(
        'add',
        'T',
        '--brief',
        'WRITE src/a.txt good',
        '--paths',
        'src',
        '--checks',
        'ok',
        '--gate',
        'delete'
      )
    )[1],
    /waiting/
  )
  assert.match((await go('board'))[1], /NEED_APPROVAL|delete/)
  assert.match((await go('yes', '1'))[1], /queued/)
  assert.deepEqual(await go('tick'), [0, 'idle'])
  assert.match((await go('board'))[1], /done/)
  assert.match((await go('stop', '1'))[1], /NOT DONE/)
  assert.match((await go('cron'))[1], /^\*\/5 .* tick >> /)
  assert.equal((await go('doctor'))[0], 0)
  assert.match((await go('rules'))[1], /no lessons/)
  await go('learn')
  assert.match(
    readFileSync(join(r.repo, '.claude/skills/t27-crew/RULES.md'), 'utf8'),
    /None yet/
  )
  assert.match((await go('github'))[1], /"ready":true/)
  assert.match((await go('github', 'issues'))[1], /not connected/)
  assert.equal((await go('nonsense'))[0], 2)
  assert.equal((await go())[0], 0)
  if (old === undefined) delete process.env.T27_CREW_HOME
  else process.env.T27_CREW_HOME = old
  r.clean()
})
test('doctor names what is stuck; the config is checked before anything runs', async () => {
  const r = await room({ agents: {}, checks: {} }),
    d = (await r.loop.doctor()).map(x => x.what).join()
  assert.match(d, /no checks/)
  assert.match(d, /no agents/)
  r.end()
  const q = await room(),
    a = q.give('x'),
    b = q.give('y', { after: [a.id] })
  q.store.stop(a.id)
  assert.match(
    (await q.loop.doctor()).map(x => x.what).join(),
    new RegExp(`task ${b.id} comes after a stopped`)
  )
  q.end()
  const { readConfig } = await import('../src/desk.mjs')
  const f = join(newRepo().root, 'c.json')
  for (const c of [
    '{"agents":{"a":{"cmd":"rm -rf"}}}',
    '{"checks":{"a":[]}}',
    '{"planner":"x"}',
  ]) {
    writeFileSync(f, c)
    assert.throws(() => readConfig(f), /crew\.json/)
  }
  await assert.rejects(openDesk('/'), /not a git repository/)
})
test('the hooks of the repository are run and their no is a no', async ctx => {
  const r = await room()
  writeFileSync(
    join(r.repo, '.git/hooks/pre-commit'),
    '#!/bin/sh\necho no from the hook; exit 1\n',
    { mode: 0o755 }
  )
  if (
    !spawnSync(
      'git',
      [
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@t',
        'commit',
        '-q',
        '--allow-empty',
        '-m',
        'probe',
      ],
      { cwd: r.repo, env: cleanEnv() }
    ).status
  ) {
    r.end()
    return ctx.skip('git of this machine runs no hooks')
  }
  const t = r.give('WRITE src/a.txt good')
  await r.loop.tick()
  assert.match(r.store.task(t.id).note, /no from the hook/)
  r.end()
})
