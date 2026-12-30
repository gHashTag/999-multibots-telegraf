import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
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
