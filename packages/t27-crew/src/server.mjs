// The desk in a browser, on this machine only. Three locks: the address is 127.0.0.1, the Host must be ours (no DNS
// rebinding), and a cookie or a bearer token. A press also needs our own header, so another site cannot make one.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { timingSafeEqual, createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { LAW, readSpec, specPath } from './spec.mjs'
import { Refused } from './store.mjs'
import { secret } from './desk.mjs'
import { brief, createMcp } from './mcp.mjs'

const FILES = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/words.js': ['words.js', 'text/javascript'],
  '/dust.js': ['dust.js', 'text/javascript'],
  '/app.css': ['app.css', 'text/css'],
}
const web = name =>
  readFileSync(fileURLToPath(new URL(`../web/${name}`, import.meta.url)))
const same = (a, b) => {
  const h = x =>
    createHash('sha256')
      .update(String(x ?? ''))
      .digest()
  return timingSafeEqual(h(a), h(b))
}

/** The look comes from kit-controls.t27: no number and no colour of a control is written anywhere else. */
export function kitCss(kit = readSpec(specPath('kit-controls'))) {
  const px = {
    TOUCH_PX: 'touch',
    PILL_PX: 'pill',
    CARD_RADIUS_PX: 'card',
    FIELD_RADIUS_PX: 'field-radius',
    FIELD_TEXT_PX: 'field-text',
    LABEL_MIN_PX: 'label',
  }
  const tone = {
    BG: 'bg',
    SURFACE: 'surface',
    FIELD: 'field',
    LINE: 'line',
    MUTED: 'muted',
    DUST: 'dust',
    METAL: 'metal',
  }
  return `:root{${[...Object.entries(tone).map(([k, v]) => `--kit-${v}:${kit[k]}`), ...Object.entries(px).map(([k, v]) => `--kit-${v}:${kit[k]}px`)].join(';')}}`
}

export function createWeb(desk, { github }) {
  const { store, config, dir } = desk
  const token = secret(dir, 'web.key'),
    mcpKey = secret(dir, 'mcp.key'),
    mcp = createMcp(desk)
  const kit = kitCss(),
    watchers = new Set()
  let port = 0,
    last = 0

  const state = () => ({
    law: {
      gated: LAW.GATED,
      atOnce: LAW.TASKS_AT_ONCE,
      retries: LAW.RETRY_MAX,
      sky: LAW.DUST_SKY,
      word: LAW.DUST_WORD,
      branch: LAW.INTEGRATION,
      states: LAW.STATES,
    },
    planner: config.planner,
    halted: store.halted(),
    checks: Object.keys(config.checks),
    agents: Object.entries(config.agents).map(([name, a]) => ({
      name,
      how: a.cmd ? 'program' : a.socket ? 'server' : 'mcp',
      task:
        store
          .tasks()
          .find(
            t =>
              t.state === 'working' && (t.worker === name || t.agent === name)
          )?.id ?? null,
    })),
    goals: store.goals(),
    tasks: store.tasks().map(brief),
    lessons: store.lessons(),
    events: store.events(0, 200),
    github: github.status(),
  })
  const press = {
    goal: b =>
      store.putGoal(b.text, b.milestone || config.milestone, {
        plan: Boolean(config.planner),
      }),
    task: b => {
      const g = store.putGoal(b.brief, b.milestone || config.milestone)
      return store.addTask(
        g.id,
        {
          title: b.title || String(b.brief).split('\n')[0].slice(0, 80),
          brief: b.brief,
          kind: b.kind,
          agent: b.agent,
          paths: b.paths,
          checks: b.checks,
          gate: b.gate,
        },
        'owner'
      )
    },
    reply: b => store.reply(b.id, String(b.text ?? '')),
    stop: b => store.stop(b.id),
    accept: b =>
      store.accept(b.id, b.proof, b.why || 'read in the browser', 'owner'),
    reject: b => store.reject(b.id, b.why, 'owner'),
    halt: b => store.halt(b.why, 'owner'),
    resume: () => store.resume('owner'),
    rule: b => store.setRule(b.id, b.on === true),
    'github/start': () => github.start(),
    'github/poll': () => github.poll(),
    'github/disconnect': () => github.disconnect(),
    'github/repos': () => github.repos(),
    'github/choose': b => github.choose(b.repo),
    'github/issues': () => github.issues(),
    'github/pull': () => github.pull(),
    'github/merge': () => github.merge(),
  }
  const read = req =>
    new Promise((ok, bad) => {
      let s = '',
        n = 0
      req.on('data', d => {
        n += d.length
        if (n > 200000) {
          bad(new Refused('too long'))
          req.destroy()
        } else s += d
      })
      req.on('end', () => {
        try {
          ok(s ? JSON.parse(s) : {})
        } catch {
          bad(new Refused('not JSON'))
        }
      })
      req.on('error', bad)
    })

  const server = createServer(async (req, res) => {
    const send = (code, body, type = 'application/json', more = {}) => {
      res.writeHead(code, {
        'Content-Type': `${type}; charset=utf-8`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy':
          "default-src 'self'; img-src 'self' https://avatars.githubusercontent.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
        ...more,
      })
      res.end(type === 'application/json' ? JSON.stringify(body) : body)
    }
    try {
      if (
        ![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)
      )
        return send(421, { error: 'wrong host' })
      const url = new URL(req.url, `http://${req.headers.host}`),
        path = url.pathname
      if (path === '/health') return send(200, { ok: true })
      // A browser asks for it by itself; a 404 in its console looks like a fault.
      if (path === '/favicon.ico') return send(204, '', 'image/x-icon')
      if (path === '/mcp') {
        if (
          req.headers.origin ||
          !same(req.headers.authorization, `Bearer ${mcpKey}`)
        )
          return send(401, { error: 'no key' })
        if (req.method !== 'POST') return send(405, { error: 'POST only' })
        const r = await mcp.answer(await read(req))
        return r ? send(200, r) : send(202, '', 'text/plain')
      }
      if (path === '/login')
        return same(url.searchParams.get('k'), token)
          ? send(303, '', 'text/plain', {
              Location: '/',
              'Set-Cookie': `t27crew=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000`,
            })
          : send(403, 'wrong key', 'text/plain')
      const open = same(
        /(?:^|;\s*)t27crew=([0-9a-f]+)/.exec(req.headers.cookie ?? '')?.[1],
        token
      )
      if (path === '/kit.css') return send(200, kit, 'text/css')
      if (req.method === 'GET' && FILES[path])
        return send(200, web(FILES[path][0]), FILES[path][1])
      if (!open)
        return send(401, { error: 'open the link that "tri crew up" printed' })
      if (req.method === 'GET' && path === '/api/state')
        return send(200, state())
      if (req.method === 'GET' && path === '/api/live') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-store',
        })
        res.write(': on\n\n')
        watchers.add(res)
        return void req.on('close', () => watchers.delete(res))
      }
      const name = path.replace(/^\/api\//, '')
      if (req.method === 'POST' && Object.hasOwn(press, name)) {
        if (
          req.headers['x-t27-crew'] !== '1' ||
          (req.headers.origin &&
            req.headers.origin !== `http://${req.headers.host}`)
        )
          return send(403, { error: 'not from here' })
        return send(200, {
          ok: true,
          result: (await press[name](await read(req))) ?? null,
        })
      }
      send(404, { error: 'no such door' })
    } catch (e) {
      if (res.headersSent) return res.end()
      if (e instanceof Refused) return send(400, { error: e.message })
      console.error(e)
      send(500, { error: 'the desk broke, see its log' })
    }
  })
  // The MCP clients and the loop write from other processes: the database is what tells.
  const look = setInterval(() => {
    const n = store.db
      .prepare('select coalesce(max(id),0) n from events')
      .get().n
    if (n !== last) {
      last = n
      for (const w of watchers) w.write(`data: ${n}\n\n`)
    }
  }, 400)
  return {
    mcpKey,
    listen: want =>
      new Promise((ok, bad) => {
        server.once('error', bad)
        server.listen(want, '127.0.0.1', () => {
          port = server.address().port
          ok({ port, link: `http://127.0.0.1:${port}/login?k=${token}` })
        })
      }),
    close: () =>
      new Promise(r => {
        clearInterval(look)
        for (const w of watchers) w.end()
        server.close(r)
        server.closeAllConnections()
      }),
  }
}
