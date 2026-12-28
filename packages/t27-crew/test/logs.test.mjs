import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openDesk } from '../src/desk.mjs'
import { writeLogs } from '../src/logs.mjs'
import { LAW } from '../src/spec.mjs'
import { newRepo } from './help.mjs'

const KEY = 'gh' + 'p_' + 'c4n4ry'.repeat(5)

test('the records reach the page whole, masked and for the owner only', async () => {
  const r = newRepo(),
    desk = await openDesk(r.repo, { home: r.home }),
    to = join(r.home, 'logs'),
    file = join(r.home, 't27l-2026-12-14.jsonl')
  const g = desk.store.addGoal('g').id
  const t = desk.store.addTask(g, {
    title: `one\ttwo ${KEY}`,
    brief: 'b',
    paths: ['src'],
    checks: ['ok'],
  })
  writeFileSync(
    file,
    `{"issue":"7","component":"corpus ${KEY}","milestone":"M1","status":"ready","tests":"pass","model":"glm","cost_tier":"free","visual_regression":"not_applicable","blockers":["${KEY}"]}\nnot json\n`
  )
  const got = writeLogs(desk, to, [file, join(r.home, 'none.jsonl')])
  const page = readFileSync(join(to, 'page.tsv'), 'utf8'),
    trace = readFileSync(join(to, 'trace.tsv'), 'utf8')
  assert.equal(got.rows, 3)
  assert.deepEqual(got.empty, [join(r.home, 'none.jsonl')])
  for (const l of page.replace(/\n$/, '').split('\n'))
    assert.equal(l.split('\t').length, LAW.LOG_FIELDS, l)
  assert.doesNotMatch(page + trace, /c4n4ry/)
  assert.match(page, /ghp_\*\*\*\*/)
  assert.ok(trace.includes(t.trace) && page.includes(t.trace))
  assert.match(page, /line 2 is no JSON/)
  assert.equal(statSync(join(to, 'page.tsv')).mode & 0o777, 0o600)
  desk.store.close()
})

const HUB = {
  repo: 'o/r',
  milestone: () => ({ title: 'M16: Tools' }),
  issue: () => ({
    milestone: {
      title: 'M4: Queen',
      html_url: 'https://github.com/o/r/milestone/8',
    },
  }),
}

test('a record stands in its milestone and leads to GitHub', async () => {
  const r = newRepo(),
    desk = await openDesk(r.repo, { home: r.home }),
    file = join(r.home, 't27l-2026-12-14.jsonl')
  const at = 'https://github.com/o/r/milestone/20'
  const x = { title: 'a', brief: 'b', paths: ['src/a.t27'], checks: ['ok'] }
  desk.store.addTask(desk.store.putGoal('g', at).id, x)
  desk.store.addTask(desk.store.addGoal('old, without one').id, {
    ...x,
    paths: ['src/b.t27'],
  })
  writeFileSync(file, '{"issue":"7","component":"c","milestone":"M1"}\n')
  writeLogs(desk, r.home, [file], HUB)
  const page = readFileSync(join(r.home, 'page.tsv'), 'utf8')
    .replace(/\n$/, '')
    .split('\n')
    .map(l => l.split('\t'))
  const of = title => page.find(c => c[3].endsWith(title))
  assert.equal(of('1 a')[4], 'M16')
  assert.deepEqual(of('1 a').slice(-2), [
    'https://github.com/o/r/blob/HEAD/src/a.t27',
    at,
  ])
  assert.equal(of('2 a')[4], LAW.LOG_NOT_MEASURED)
  assert.equal(of('2 a').at(-1), '')
  assert.equal(of('7 c (M1)')[4], 'M4')
  assert.equal(of('7 c (M1)').at(-2), 'https://github.com/o/r/issues/7')
  desk.store.close()
})

test('a goal without a milestone of GitHub is not taken', async () => {
  const r = newRepo(),
    desk = await openDesk(r.repo, { home: r.home })
  for (const bad of [
    '',
    undefined,
    'M16',
    'https://evil.example/o/r/milestone/1',
    'https://github.com/o/r/issues/1',
    'https://github.com/o/r/milestone/1?x=<b>',
  ])
    assert.throws(() => desk.store.putGoal('g', bad), /milestone/)
  assert.equal(desk.store.goals().length, 0)
  desk.store.close()
})

test('what has no room is counted, and the newest stays', async () => {
  const r = newRepo(),
    desk = await openDesk(r.repo, { home: r.home }),
    file = join(r.home, 't27l-2026-12-14.jsonl')
  writeFileSync(
    file,
    Array.from({ length: 400 }, (_, i) =>
      JSON.stringify({ issue: String(i), component: 'x'.repeat(60) })
    ).join('\n')
  )
  const got = writeLogs(desk, r.home, [file])
  const page = readFileSync(join(r.home, 'page.tsv'), 'utf8')
  assert.ok(Buffer.byteLength(page) <= LAW.LOG_ROWS_MAX)
  assert.equal(got.rows + got.cut, 400)
  assert.match(page.split('\n')[0], /\t399 x/)
  desk.store.close()
})
