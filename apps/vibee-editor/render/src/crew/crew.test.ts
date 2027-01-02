import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { createServer as createSocket, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  foldWork,
  type CrewEvent,
} from '../../../packages/vibee-atoms/src/agent-run'
import { withBrowser } from './browser-hand'
import { withShelf } from './hand-over'
import { handleCrew } from './routes'

describe('the door to Hermes and DSH', () => {
  const asked: object[] = []
  let base = ''
  const server = createServer((req, res) => {
    void handleCrew(req, res, {
      who: r => String(r.headers['x-who'] ?? '') || null,
      isAdmin: async id => id === '1',
      door: async line => {
        asked.push(line)
        if ((line as any).text === 'long')
          await new Promise(r => setTimeout(r, 400))
        return { ok: true, text: 'pong' }
      },
    })
  })
  beforeAll(
    () =>
      new Promise<void>(done =>
        server.listen(0, '127.0.0.1', () => {
          base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/crew`
          done()
        })
      )
  )
  afterAll(() => void server.close())
  const post = (who: string, body: unknown) =>
    fetch(base, {
      method: 'POST',
      headers: { 'x-who': who },
      body: JSON.stringify(body),
    })

  it('opens to nobody but an admin', async () => {
    expect((await fetch(base)).status).toBe(401)
    expect((await post('2', { agent: 'hermes', text: 'hi' })).status).toBe(403)
    expect(asked).toHaveLength(0)
  })
  it('hands one line to one agent', async () => {
    const r = await post('1', { agent: 'dsh', text: ' hi ' })
    expect(await r.json()).toEqual({ ok: true, text: 'pong' })
    expect(asked).toEqual([
      {
        do: 'ask',
        agent: 'dsh',
        text: 'hi',
        run: expect.stringMatching(/^talk-/),
        owner: '1',
      },
    ])
  })
  it('hanging up ends the program of that line', async () => {
    asked.length = 0
    const stop = new AbortController()
    const line = fetch(base, {
      method: 'POST',
      headers: { 'x-who': '1' },
      body: JSON.stringify({ agent: 'dsh', text: 'long' }),
      signal: stop.signal,
    }).catch(() => null)
    await new Promise(r => setTimeout(r, 120))
    stop.abort()
    await line
    await new Promise(r => setTimeout(r, 120))
    expect(asked[1]).toEqual({
      do: 'stop',
      agent: 'dsh',
      run: (asked[0] as any).run,
    })
  })
  it('knows only the agents of the spec, and TRI is not behind it', async () => {
    for (const agent of ['tri', 'bash', undefined])
      expect((await post('1', { agent, text: 'hi' })).status).toBe(400)
  })

  /*
   * chat-studio.t27 v5 (PAPER_IN): UCZENIY joined the crew, and he is NOT
   * behind the unix gate -- the render service answers him in-process with
   * the paper tools. The bridge must route him there (no gate line at all);
   * without a database his answer says `no db`, which proves the route.
   */
  it('answers the scientist in-process, never through the gate', async () => {
    asked.length = 0
    const r = await post('1', { agent: 'scientist', text: ' compose a paper ' })
    expect(await r.json()).toEqual({ ok: false, error: 'no db' })
    expect(asked.filter(l => (l as any).agent === 'scientist')).toEqual([])
  })

  it('the status says the scientist is awake: he lives in this service', async () => {
    const st = await (await fetch(base, { headers: { 'x-who': '1' } })).json()
    expect(st.crew.scientist).toEqual({ awake: true })
  })
})

describe('what an agent does is seen as it happens', () => {
  const events: CrewEvent[] = [
    { ev: 'tool', id: '1', tool: 'bash', kind: 'command', what: 'git log' },
    { ev: 'done', id: '1', ok: false, exit: 2, tail: 'no', cut: 0 },
  ]

  it('reads the lines of the gate one by one, the answer last', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'crew-'))
    const path = join(dir, 's')
    const gate = createSocket(socket => {
      socket.once('data', () => {
        const all = [...events, { ok: true, text: 'done' }]
          .map(x => `${JSON.stringify(x)}\n`)
          .join('')
        socket.write(all.slice(0, 30))
        setTimeout(() => socket.end(all.slice(30)), 10)
      })
    })
    await new Promise<void>(done => gate.listen(path, done))
    vi.stubEnv('CREW_SOCKET', path)
    vi.resetModules()
    const { crewDoor } = await import('./routes')
    const seen: CrewEvent[] = []
    const answer = await crewDoor({ do: 'ask' }, e => seen.push(e))
    vi.unstubAllEnvs()
    gate.close()
    rmSync(dir, { recursive: true })
    expect(seen).toEqual(events)
    expect(answer).toEqual({ ok: true, text: 'done' })
  })

  it('passes them through both wrappers the server puts on the door', async () => {
    const door = withShelf(
      withBrowser(
        async (_line, tell) => {
          events.forEach(e => tell?.(e))
          return { ok: true, text: 'done' }
        },
        { upstream: '', key: '' }
      ),
      async () => ''
    )
    const seen: CrewEvent[] = []
    await door({ do: 'ask', agent: 'dsh', owner: '1' }, e => seen.push(e))
    expect(seen).toEqual(events)
  })

  it('tells them on to the chat, one line each', async () => {
    const server = createServer((req, res) => {
      void handleCrew(req, res, {
        who: () => '1',
        isAdmin: async () => true,
        door: async (line, tell) => {
          expect(line).toMatchObject({ do: 'ask', stream: true })
          expect((line as any).run).toMatch(/^[A-Za-z0-9_-]{8,}$/)
          events.forEach(e => tell?.(e))
          return { ok: true, text: 'done' }
        },
      })
    })
    await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
    const r = await fetch(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/crew`,
      {
        method: 'POST',
        body: JSON.stringify({ agent: 'dsh', text: 'go', stream: true }),
      }
    )
    const lines = (await r.text())
      .trim()
      .split('\n')
      .map(x => JSON.parse(x))
    server.close()
    expect(lines).toEqual([...events, { ok: true, text: 'done' }])
    const { steps } = foldWork(lines.slice(0, -1))
    expect(steps).toHaveLength(1)
    expect(steps[0].done?.exit).toBe(2)
  })
})
