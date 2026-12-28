// The whole way in a real browser against the real program: `tri crew up` as a process, a page, fake agents, a fake GitHub.
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { AGENT, BIN, CHECK, newRepo, sh, until } from './help.mjs'
import { fakeHub } from './fakehub.mjs'
import { cleanEnv } from '../src/git.mjs'

const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)
let pw
try {
  pw = require('playwright')
} catch {
  pw = require(
    join(
      execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(),
      'playwright'
    )
  )
}
const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const done = [],
  step = async (name, f) => {
    const at = Date.now()
    await f()
    done.push(name)
    console.log(`ok ${done.length} ${name} (${Date.now() - at} ms)`)
  }

const r = newRepo(),
  bare = join(r.root, 'bare.git')
sh(r.root, 'init', '-q', '--bare', bare)
const hub = await fakeHub({ bare })
writeFileSync(
  join(r.repo, 'crew.json'),
  JSON.stringify({
    agents: {
      ada: { cmd: ['node', AGENT], cost: 'free' },
      bob: { cmd: ['node', AGENT], cost: 'free' },
      boss: { cmd: ['node', AGENT, 'plan'], cost: 'free' },
      eve: { cost: 'free' },
    },
    accept: 'check',
    box: false,
    checks: { ok: CHECK },
    planner: 'boss',
    github: { clientId: 'Iv1.test', web: hub.url, api: hub.url, remote: bare },
  })
)
sh(r.repo, 'commit', '-qam', 'config')
const env = cleanEnv({ T27_CREW_HOME: r.home })
let port = 0
const up = async () => {
  const p = spawn(BIN, ['up', '--port', String(port)], { cwd: r.repo, env })
  let o = ''
  p.stdout.on('data', d => {
    o += d
  })
  p.stderr.on('data', d => {
    o += d
  })
  const link = await until(() => /http:\S+/.exec(o)?.[0])
  port = Number(new URL(link).port)
  return { p, link }
}
let desk = await up()
const browser = await pw.chromium.launch({
    // CHROME: a browser that is there already.
    executablePath: process.env.CHROME || undefined,
  }),
  ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: 'ru-RU',
  }),
  page = await ctx.newPage()
const wrong = []
page.on('pageerror', e => wrong.push(e.message))
page.on('console', m => {
  if (
    m.type() === 'error' &&
    !/40[01]|ERR_CONNECTION|ERR_INCOMPLETE|ERR_EMPTY/.test(m.text())
  )
    wrong.push(m.text())
})
const shot = async n => {
  if (shots) {
    await page.waitForTimeout(1100)
    await page.screenshot({ path: join(shots, `${n}.png`) })
  }
}
const tab = n => page.click(`#tab-${n}`),
  card = title =>
    page.locator('article', {
      has: page.locator('h3', { hasText: new RegExp(`^\\d+\\. ${title}`) }),
    })
const fits = async () =>
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    ),
    'the page moves sideways'
  )
async function hand(brief, { paths = 'src', agent, kind, gate } = {}) {
  await tab('chat')
  await page.getByRole('button', { name: 'Задача', exact: true }).click()
  await page.fill('#what', brief)
  if (!(await page.locator('#f-kind').isVisible()))
    await page.getByText('Ещё', { exact: true }).click()
  if (kind) await page.selectOption('#f-kind', kind)
  else {
    await page.selectOption('#f-kind', 'write')
    await page.fill('#paths', paths)
  }
  if (agent) await page.selectOption('#f-agent', agent)
  await page.selectOption('#f-gate', gate ?? '')
  await page.click('button[type=submit].primary >> text=Поручить')
}
try {
  await step('without the link the desk is locked', async () => {
    await page.goto(`http://127.0.0.1:${port}/`)
    await page.getByText('Чат закрыт').waitFor()
  })
  await step('the link opens it, the key leaves the address', async () => {
    await page.goto(desk.link)
    await page.locator('#what').waitFor()
    assert.ok(!page.url().includes('k='))
    assert.equal(await page.title(), 'T27 Crew')
    await fits()
    await shot('1-chat-empty')
  })
  await step(
    'chat: a goal is split by the planner and done by agents',
    async () => {
      await page.fill('#what', 'Сделай два файла')
      await page.click('text=Поручить')
      await tab('board')
      await until(
        async () => (await page.locator('[data-state=done]').count()) === 2
      )
      assert.equal(sh(r.repo, 'show', 'crew/integration:src/b.txt'), 'good')
    }
  )
  await step('chat: a task by hand, auto-fix, evidence', async () => {
    await hand('FIX src/f.txt', { agent: 'ada' })
    await tab('board')
    const c = card('FIX src/f.txt')
    await until(async () => (await c.getAttribute('data-state')) === 'done')
    await c.getByText('Доказательства').click()
    await c.getByText('exit 0').waitFor()
    await c.getByText('попытка 2').waitFor()
    await fits()
    await shot('2-board')
  })
  await step('chat: a reading task answers', async () => {
    await hand('READ', { kind: 'read' })
    await tab('board')
    await until(
      async () => (await card('READ').getAttribute('data-state')) === 'done'
    )
  })
  await step('chat: a question is answered in the chat', async () => {
    await hand('ASK src/q.txt')
    await page
      .getByText('NEED_APPROVAL: deploy to production, the site')
      .waitFor()
    await fits()
    await shot('3-question')
    await page.getByPlaceholder('Ваш ответ').fill('да, можно')
    await page.getByRole('button', { name: 'Разрешить' }).click()
    await tab('board')
    await until(
      async () =>
        (await card('ASK src/q.txt').getAttribute('data-state')) === 'done'
    )
  })
  await step('board: a gated task waits; stop works', async () => {
    await hand('WRITE src/z.txt good', { gate: 'delete' })
    await tab('board')
    const c = card('WRITE src/z.txt')
    await until(async () => (await c.getAttribute('data-state')) === 'waiting')
    await c.getByRole('button', { name: 'Остановить' }).click()
    await until(async () => (await c.getAttribute('data-state')) === 'stopped')
  })
  await step('board: a running agent is stopped', async () => {
    await hand('HANG')
    await tab('board')
    const c = card('HANG')
    await until(async () => (await c.getAttribute('data-state')) === 'working')
    await c.getByRole('button', { name: 'Остановить' }).click()
    await until(async () => (await c.getAttribute('data-state')) === 'stopped')
  })
  await step(
    'chat: a refusal of the desk is said, the text stays',
    async () => {
      await hand('x', { paths: '../out' })
      await page
        .locator('#toast', { hasText: 'leaves the repository' })
        .waitFor()
      assert.equal(await page.inputValue('#what'), 'x')
    }
  )
  await step('chat: words of an agent are text, never markup', async () => {
    await hand('<img src=x onerror="document.title=1"> READ', { kind: 'read' })
    await tab('board')
    await page.getByText('<img src=x').first().waitFor()
    assert.equal(await page.locator('main img').count(), 0)
    assert.equal(await page.title(), 'T27 Crew')
  })
  await step(
    'a field keeps its text and cursor while the desk moves',
    async () => {
      await tab('chat')
      await page.fill('#what', 'пишу')
      execFileSync(BIN, ['goal', 'from the terminal'], { cwd: r.repo, env })
      await page.getByText('from the terminal').first().waitFor()
      assert.equal(await page.inputValue('#what'), 'пишу')
      assert.equal(await page.evaluate(() => document.activeElement.id), 'what')
    }
  )
  await step(
    'MCP: a conductor puts a task, the page shows it by itself',
    async () => {
      await tab('board')
      const q = (id, name, a) =>
        JSON.stringify({
          jsonrpc: '2.0',
          id,
          method: 'tools/call',
          params: { name, arguments: a },
        })
      const o = spawnSync(BIN, ['mcp'], {
        cwd: r.repo,
        env,
        encoding: 'utf8',
        input: `${q(1, 'desk_plan', { goal: 1, tasks: [{ title: 'From MCP', brief: 'WRITE src/mcp.txt good', paths: ['src/mcp.txt'], checks: ['ok'] }] })}\n`,
      })
      assert.ok(!JSON.parse(o.stdout).result.isError, o.stdout)
      await until(
        async () =>
          (await card('From MCP')
            .getAttribute('data-state')
            .catch(() => '')) === 'done'
      )
    }
  )
  await step(
    'browser: a task from any page comes into the field and is not sent',
    async () => {
      const p = await ctx.newPage()
      await p.goto(
        `http://127.0.0.1:${port}/#new=${encodeURIComponent('Page\nhttps://t27.ai')}`
      )
      await p.locator('#what').waitFor()
      assert.match(await p.inputValue('#what'), /https:\/\/t27\.ai/)
      await p.close()
    }
  )
  await step(
    'profile: agents, a lesson becomes a rule by a press',
    async () => {
      await tab('profile')
      await page.getByText('приходит через MCP').waitFor()
      const b = page.getByRole('button', { name: 'Сделать правилом' }).first()
      await b.click()
      await page.getByRole('button', { name: 'Снять' }).waitFor()
      await fits()
      await shot('4-profile')
    }
  )
  await step('profile: GitHub is connected by a code', async () => {
    await page.getByRole('button', { name: 'Подключить GitHub' }).click()
    await page.getByText('WDJB-MJHT').waitFor()
    await shot('5-github-code')
    hub.approved = true
    await page.getByText('octo', { exact: true }).waitFor()
    await until(async () => (await page.locator('#repo option').count()) === 2)
    await page.selectOption('#repo', 'octo/app')
  })
  await step(
    'profile: issues, a pull request, a merge only when green',
    async () => {
      await page
        .getByRole('button', { name: 'Записать задачи в issues' })
        .click()
      await until(() => hub.issues.size >= 9)
      await page.locator('#toast', { hasText: 'Issues' }).waitFor()
      await page.getByRole('button', { name: 'Открыть pull request' }).click()
      await page.getByText('Pull request #7').waitFor()
      const go = page.getByRole('button', { name: 'Смержить, если зелёный' })
      await go.click()
      await page.getByText('нет проверок').waitFor()
      hub.checks = [{ name: 'ci', status: 'completed', conclusion: 'failure' }]
      await go.click()
      await page.getByText('Красная проверка: ci').waitFor()
      assert.equal(hub.merged, null)
      hub.checks = [{ name: 'ci', status: 'completed', conclusion: 'success' }]
      await go.click()
      await page.getByText('Смержено.').waitFor()
      assert.ok(hub.merged)
      await fits()
      await shot('6-github')
    }
  )
  await step(
    'the desk dies in the middle and comes back: the task is finished, nothing is lost',
    async () => {
      await hand('SLOW src/s.txt good')
      const before = sh(r.repo, 'rev-parse', 'crew/integration')
      await tab('board')
      await until(async () =>
        ['working', 'checking'].includes(
          await card('SLOW')
            .getAttribute('data-state')
            .catch(() => '')
        )
      )
      desk.p.kill('SIGKILL')
      await until(() => desk.p.signalCode)
      const { openDesk } = await import('../src/desk.mjs')
      const d = await openDesk(r.repo, { home: r.home })
      d.store.db.exec(
        "update tasks set until=1 where state='working'; delete from kv where k='loop'"
      )
      d.store.close() // a minute goes by
      desk = await up()
      await until(
        async () =>
          (await card('SLOW')
            .getAttribute('data-state')
            .catch(() => '')) === 'done'
      )
      sh(r.repo, 'merge-base', '--is-ancestor', before, 'crew/integration')
    }
  )
  await step('profile: disconnect', async () => {
    await tab('profile')
    await page.getByRole('button', { name: 'Отключить' }).click()
    await page.getByRole('button', { name: 'Подключить GitHub' }).waitFor()
  })
  await step('wide screen, less motion, English', async () => {
    const c = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        locale: 'en-US',
        reducedMotion: 'reduce',
      }),
      p = await c.newPage()
    await p.goto(desk.link)
    await p.getByPlaceholder('What has to be done').waitFor()
    assert.doesNotMatch(
      await p
        .locator('header,.composer')
        .allInnerTexts()
        .then(x => x.join()),
      /\p{Script=Cyrillic}/iu
    )
    if (shots) await p.screenshot({ path: join(shots, '7-wide.png') })
    await c.close()
  })
  await step('Ctrl+C ends it cleanly and frees the lock', async () => {
    desk.p.kill('SIGINT')
    await until(() => desk.p.exitCode !== null || desk.p.signalCode)
    assert.equal(desk.p.exitCode, 0)
    assert.equal(
      execFileSync(BIN, ['tick'], {
        cwd: r.repo,
        env,
        encoding: 'utf8',
      }).trim(),
      'idle'
    )
  })
  assert.deepEqual(wrong, [], 'errors in the console of the browser')
  assert.equal(sh(r.repo, 'status', '--porcelain'), '')
  assert.ok(!readFileSync(join(r.repo, '.git/config'), 'utf8').includes('tok-'))
  console.log(`E2E GREEN ${done.length}/${done.length}`)
} catch (e) {
  if (shots) await page.screenshot({ path: join(shots, 'red.png') })
  console.error(`E2E RED after ${done.length}:`, e.message, wrong)
  process.exitCode = 1
} finally {
  desk.p.kill('SIGKILL')
  await browser.close()
  hub.close()
  r.clean()
}
