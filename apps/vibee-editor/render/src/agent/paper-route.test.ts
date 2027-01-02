import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { handleAgentPaper } from './routes'

const KEEPER = '900000077'

/*
 * THE PANEL'S DOOR (chat-studio.t27 v5, PAPER_IN):
 *   GET  /api/agent/paper?agent=scientist&conversation=...
 *   POST /api/agent/paper {agent, conversation, tex}
 *
 * The gate is the chat's own threadFor: the panel reads and writes exactly
 * the scientist thread the chat answers in. A compile that fails KEEPS the
 * source and answers 422 with the reason -- the hdl-run law, and the worst
 * outcome (a lost edit) is designed out. With no tectonic in the test image
 * the answer is "not installed", never "compiled".
 */

interface Row {
  rev: number
  tex: string
  pdf_url: string | null
  pages: number
  compiled: boolean
  mainfont: string | null
  lint: unknown
  telegram_id: string
  thread: string
}

const rows: Row[] = []
const pool = {
  async query(sql: string, params: unknown[] = []) {
    const s = sql.trim()
    if (s.startsWith('CREATE')) return { rows: [] }
    if (s.startsWith('SELECT rev FROM')) {
      const r = rows.find(
        x => x.telegram_id === params[0] && x.thread === params[1]
      )
      return { rows: r ? [{ rev: r.rev }] : [] }
    }
    if (s.includes('updated_at::text')) {
      const r = rows.find(
        x => x.telegram_id === params[0] && x.thread === params[1]
      )
      return { rows: r ? [r] : [] }
    }
    if (s.startsWith('INSERT INTO chat_paper')) {
      const next = {
        telegram_id: String(params[0]),
        thread: String(params[1]),
        rev: Number(params[2]),
        tex: String(params[3]),
        pdf_key: (params[4] as string | null) ?? null,
        pdf_url: (params[5] as string | null) ?? null,
        pages: Number(params[6]),
        compiled: Boolean(params[7]),
        mainfont: (params[8] as string | null) ?? null,
        lint: JSON.parse(String(params[9])),
      }
      const at = rows.findIndex(
        x => x.telegram_id === next.telegram_id && x.thread === next.thread
      )
      if (at >= 0) rows[at] = next
      else rows.push(next)
      return { rows: [] }
    }
    throw new Error('unstubbed sql: ' + s.slice(0, 40))
  },
}

let base = ''
const savedKeepers = process.env.HIVE_KEEPERS
const server = createServer((req: IncomingMessage, res: ServerResponse) => {
  const who = String(req.headers['x-who'] ?? '')
  void handleAgentPaper(req, res, who, async () => pool)
})
beforeAll(
  () =>
    new Promise<void>(done => {
      // the scientist is a training agent: its thread is the keeper's (#2957)
      process.env.HIVE_KEEPERS = KEEPER
      server.listen(0, '127.0.0.1', () => {
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/agent/paper`
        done()
      })
    })
)
afterAll(() => {
  void server.close()
  if (savedKeepers === undefined) delete process.env.HIVE_KEEPERS
  else process.env.HIVE_KEEPERS = savedKeepers
})

const get = (who: string, q = ''): Promise<Response> =>
  fetch(`${base}?agent=scientist&conversation=conv1${q}`, {
    headers: { 'x-who': who },
  })
const post = (who: string, body: unknown): Promise<Response> =>
  fetch(base, {
    method: 'POST',
    headers: { 'x-who': who, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

describe('the paper panel endpoint', () => {
  it('a chat with no document reads null (the panel opens an empty editor)', async () => {
    const r = await get(KEEPER)
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, doc: null })
  })

  it('a failed compile keeps the source and says why (422, not a lost edit)', async () => {
    const tex = '\\documentclass{article}\n\\begin{document}hi\\end{document}'
    const r = await post(KEEPER, { conversation: 'conv1', tex })
    expect(r.status).toBe(422)
    const b = await r.json()
    expect(b.ok).toBe(false)
    expect(b.reason).toContain('not installed')
    expect(b.doc.tex).toBe(tex)
    expect(b.doc.rev).toBe(1)
    expect(b.doc.compiled).toBe(false)
  })

  it('the source of that write is what the panel reads back', async () => {
    const r = await get(KEEPER)
    const b = await r.json()
    expect(b.doc.rev).toBe(1)
    expect(b.doc.tex).toContain('\\begin{document}hi\\end{document}')
    expect(b.doc.lint).toEqual([])
  })

  it('the panel belongs to the scientist thread only', async () => {
    const r = await fetch(`${base}?agent=hermes&conversation=conv1`, {
      headers: { 'x-who': KEEPER },
    })
    expect(r.status).toBe(400)
  })

  it('a stranger with no scientist thread gets the gate answer, not the document', async () => {
    const r = await get('555')
    expect(r.status).toBeGreaterThanOrEqual(400)
    const b = await r.json()
    expect(b.ok ?? false).toBe(false)
  })
})
