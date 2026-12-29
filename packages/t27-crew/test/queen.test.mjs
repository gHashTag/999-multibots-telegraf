// The desk without its owner: quota, acceptance by a script, taking apart, closed data, order, copies, the page.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDesk } from '../src/desk.mjs'
import { createLoop, limitIn } from '../src/loop.mjs'
import { backup, report, service } from '../src/keep.mjs'
import { canBox } from '../src/box.mjs'
import { LAW } from '../src/spec.mjs'
import { newRepo, sh } from './help.mjs'

const js = code => ['node', '-e', code]
const GOOD = js(
  "const f=require('fs');f.mkdirSync('src',{recursive:true});f.writeFileSync('src/a.txt','good two\\n')"
)
const LIMIT = js(
  "console.error('Error: Free usage limit reached.');process.exit(1)"
)
const free = cmd => ({ cmd, cost: 'free' })
async function room(more) {
  const r = newRepo({ accept: 'script', ...more })
  mkdirSync(join(r.repo, 'src'))
  writeFileSync(join(r.repo, 'src/a.txt'), 'good\n')
  sh(r.repo, 'add', '-A')
  sh(r.repo, 'commit', '-q', '-m', 'a')
  const open = async now => {
    const d = await openDesk(r.repo, { home: r.home, now })
    return { ...r, ...d, desk: d, loop: createLoop(d, { beatMs: 100 }) }
  }
  return { ...(await open()), open }
}
const give = (r, x = {}) =>
  r.store.addTask(r.store.addGoal('g').id, {
    title: 'a',
    brief: 'do a',
    paths: ['src'],
    checks: ['ok'],
    ...x,
  }).id
const close = r => {
  r.store.close()
  r.clean()
}

test('no quota: the try is not counted, the agent rests, the task goes on when quota is back', async () => {
  const r = await room({ agents: { ada: free(LIMIT) } }),
    id = give(r)
  await r.loop.tick()
  const t = r.store.task(id)
  assert.equal(t.state, 'queued')
  assert.equal(t.tries, 0)
  assert.equal(r.store.today(), 0)
  assert.equal(r.store.events(0, 99).filter(e => e.kind === 'claim').length, 1)
  assert.match(report(r.desk), /Ждём бесплатную квоту/)
  r.store.close()
  writeFileSync(
    join(r.repo, 'crew.json'),
    JSON.stringify({
      ...JSON.parse(readFileSync(join(r.repo, 'crew.json'))),
      agents: { ada: free(GOOD) },
    })
  )
  const later = await r.open(() => Date.now() + (LAW.REST_MIN + 1) * 60000)
  await later.loop.tick()
  assert.equal(later.store.task(id).state, 'done')
  assert.equal(later.store.get('rest:ada'), null)
  close(later)
})
test('the rest doubles up to its end; talk about limits in good work is not a limit', async () => {
  const r = await room()
  assert.deepEqual(
    [1, 2, 3, 4, 5].map(() => r.store.rest('ada')),
    [30, 60, 120, 240, 240]
  )
  assert.equal(limitIn('rate limit is described here' + ' '.repeat(2000)), null)
  close(r)
})
test('a script accepts a change of what was there; a new file waits for a reader', async () => {
  const r = await room({ agents: { ada: free(GOOD) } }),
    id = give(r)
  await r.loop.tick()
  assert.equal(r.store.task(id).state, 'done')
  assert.ok(r.store.task(id).evidence.commit)
  close(r)
  const n = await room({
    agents: {
      ada: free(js("require('fs').writeFileSync('src/new.txt','good')")),
    },
  })
  const k = give(n)
  await n.loop.tick()
  assert.equal(n.store.task(k).state, 'review')
  close(n)
})
test('what the task asks to stand in the files is looked for', async () => {
  const r = await room({ agents: { ada: free(GOOD) } }),
    bad = give(r, { must: ['three'] })
  for (let i = 0; i < 40 && r.store.task(bad).tries < 3; i++)
    await r.loop.step().then(() => new Promise(f => setTimeout(f, 100)))
  assert.match(JSON.stringify(r.store.events(0, 99)), /missing: three/)
  await r.loop.stop()
  close(r)
  const g = await room({ agents: { ada: free(GOOD) } }),
    ok = give(g, { must: ['two'] })
  await g.loop.tick()
  assert.equal(g.store.task(ok).state, 'done')
  close(g)
})
test('three failures: another agent takes the task apart once, inside of the old paths, then it is for a person', async () => {
  const CRASH = 'process.exit(3)'
  const plan = p =>
    `if(t.includes('You do not do it'))console.log(JSON.stringify([{title:'part',brief:'the cause is x',paths:['${p}']}]));else ${CRASH}`
  const say = p =>
    free(js(`const t=require('fs').readFileSync(0,'utf8');${plan(p)}`))
  const r = await room({
      agents: { ada: free(js(CRASH)), bob: say('src/a.txt') },
    }),
    id = give(r, { agent: 'ada' }),
    next = give(r, { after: [id] })
  await r.loop.tick()
  const old = r.store.task(id)
  assert.equal(old.state, 'stopped')
  const [kid] = r.store.get(`split:${id}`).into
  assert.equal(
    r.store.events(0, 999).find(e => e.kind === 'added' && e.task === kid).by,
    'bob'
  )
  assert.deepEqual(r.store.task(kid).paths, ['src/a.txt'])
  assert.equal(
    r.store.task(kid).state,
    'waiting',
    'the child failed too and is not split again'
  )
  assert.deepEqual(r.store.task(next).after, [kid])
  assert.match(report(r.desk), /нужен человек: 1/)
  close(r)
  const w = await room({ agents: { ada: free(js(CRASH)), bob: say('other') } }),
    wide = give(w, { agent: 'ada' })
  await w.loop.tick()
  assert.equal(w.store.task(wide).state, 'waiting')
  assert.match(w.store.get(`split:${wide}`).cause, /outside/)
  close(w)
})
test('the queue goes by priority, then by age', async () => {
  const r = await room()
  const [q, s, u] = ['quality', 'small', 'unblock'].map(priority =>
    give(r, { priority, paths: [`src/${priority}`] })
  )
  const got = ['ada', 'bob', 'eve'].map(
    w => r.store.claim({ worker: w, agent: w }).id
  )
  assert.deepEqual(got, [u, s, q])
  assert.throws(() => give(r, { priority: 'now' }), /priority/)
  close(r)
})
test('closed data: a leak stops the crew, a repository that is not open gets no agent', async ctx => {
  if (!canBox()) return ctx.skip('no box on this system')
  const r = await room({ box: true, agents: { ada: free(GOOD) } }),
    id = give(r)
  assert.equal(r.open instanceof Function, true)
  await r.loop.tick()
  assert.equal(r.store.task(id).state, 'queued', 'no origin of open code')
  assert.deepEqual(await r.loop.canary(), [])
  // The secret stands behind the same door as the folders of the owner; then somebody opens the door.
  const { homedir } = await import('node:os')
  const leaky = createLoop({
    ...r.desk,
    open: true,
    config: { ...r.config, reads: [join(homedir(), '.t27-crew')] },
  })
  assert.match((await leaky.canary()).join(), /canary was read/)
  await leaky.tick()
  assert.match(r.store.halted().why, /leaks/)
  assert.equal(r.store.task(id).state, 'queued')
  close(r)
})
test('a copy of local commits can be restored; the file is for the owner only', async () => {
  const r = await room(),
    [b] = await backup(r.desk)
  assert.equal(b.commits, 2)
  assert.equal(statSync(b.file).mode & 0o777, 0o600)
  sh(r.root, 'clone', '-q', '-b', 'main', b.file, 'back')
  assert.equal(readFileSync(join(r.root, 'back/src/a.txt'), 'utf8'), 'good\n')
  assert.match(service(r.desk, '/x/tri-crew', 4128), /KeepAlive<\/key><true\/>/)
  close(r)
})
test('the check of specs: a function, a test or an assert that went away is red', () => {
  const r = newRepo(),
    base = join(r.root, 'base')
  mkdirSync(base)
  const old = 'fn a() {}\nfn b() {}\ntest one { assert(a == 1); }\n'
  writeFileSync(join(base, 'x.t27'), old)
  const run = text => {
    writeFileSync(join(r.repo, 'x.t27'), text)
    return spawnSync(
      process.execPath,
      [fileURLToPath(new URL('../checks/t27-spec.mjs', import.meta.url))],
      {
        cwd: r.repo,
        encoding: 'utf8',
        env: { PATH: '/usr/bin', T27_CREW_FILES: 'x.t27', T27_CREW_BASE: base },
      }
    ).stdout
  }
  assert.match(run(old.replace('fn b() {}\n', '')), /functions went away: b/)
  assert.match(run(old.replace('a == 1', 'true')), /always true/)
  assert.match(run(old.replace('test one', 'test two')), /tests went away/)
  assert.doesNotMatch(run(old), /went away|always true/)
  r.clean()
})
