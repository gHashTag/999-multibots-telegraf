import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  forgetShelfTables,
  keep,
  sidePath,
  type ShelfDeps,
} from '../files/shelf'
import { forgetVoiceTables, handleVoice, type GateLine } from './voiceover'

/* On a real Postgres and a real folder: FILES_DB is an empty database. The gate is a stand-in. */
const DB = process.env.FILES_DB
const quote = (v: unknown) =>
  v === null || v === undefined
    ? 'NULL'
    : typeof v === 'number'
      ? String(v)
      : `'${String(v).replace(/'/g, "''")}'`
const query = async (sql: string, params: unknown[] = []) => {
  const text = sql.replace(/\$(\d+)/g, (_, i) => quote(params[Number(i) - 1]))
  const gives = /^\s*select|returning/i.test(text)
  const out = execFileSync(
    'psql',
    [
      DB!,
      '-qAtX',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      gives ? `WITH q AS (${text}) SELECT json_agg(q) FROM q` : text,
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  ).toString()
  const rows = gives ? (JSON.parse(out.trim() || 'null') ?? []) : []
  for (const r of rows)
    if (typeof r.bytes === 'string')
      r.bytes = Buffer.from(r.bytes.slice(2), 'hex')
  return { rows }
}
const mp4 = Buffer.concat([Buffer.from('0000ftypisom'), Buffer.alloc(400, 1)])

describe.skipIf(!DB)('my voice over my film, on a real database', () => {
  const dir = mkdtempSync(join(tmpdir(), 'voice-'))
  const files: ShelfDeps = { db: { query }, dir, who: () => null }
  const asked: GateLine[] = []
  let during: () => Promise<unknown> = async () => undefined
  let base = ''
  const server = createServer(
    (q, s) =>
      void handleVoice(q, s, {
        db: { query },
        files,
        who: r => String(r.headers['x-who'] ?? '') || null,
        gate: async line => {
          asked.push(line)
          await during()
          writeFileSync(sidePath(files, line.out), mp4)
          return { ok: true }
        },
      })
  )
  let film = ''
  beforeAll(async () => {
    forgetShelfTables()
    forgetVoiceTables()
    film = (
      await keep(
        files,
        '1',
        'reel.mp4',
        (async function* () {
          yield mp4
        })()
      )
    ).id
    await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/voiceover`
  })
  afterAll(() => {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const call = async (path: string, body?: unknown, who = '1') => {
    const r = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-who': who },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    return { status: r.status, ...((await r.json()) as any) }
  }
  const slides = [
    { h: '', t: 'T27' },
    { h: 'One', t: 'spec' },
  ]
  const settled = async () => {
    for (let i = 0; i < 50; i++) {
      const v = await call('')
      if (v.work?.state !== 'speaking') return v
      await new Promise(ok => setTimeout(ok, 50))
    }
  }

  it('without a sign-in, without a consent and without a sample nothing is spoken', async () => {
    expect((await call('', undefined, '')).status).toBe(401)
    expect(await call('/film', { file: film, slides })).toMatchObject({
      status: 403,
      error: 'consent_required',
    })
    await query(
      `INSERT INTO passport_consents (telegram_id, kind, scope, version) VALUES ('1', 'voice', 'passport-voice-sample', 1)`
    )
    // The sample may be stored and that is all it says.
    expect(await call('/film', { file: film, slides })).toMatchObject({
      status: 403,
    })
    expect(await call('/consent', { on: true })).toMatchObject({
      sample: false,
      consent: expect.stringContaining('T'),
    })
    expect(await call('/film', { file: film, slides })).toMatchObject({
      status: 409,
      error: 'no_sample',
    })
    expect(asked).toEqual([])
  })
  it('with both, the film comes back with the voice', async () => {
    await query(
      `INSERT INTO passport_files (telegram_id, kind, mime, bytes) VALUES ('1', 'voice', 'audio/ogg', '\\x010203')`
    )
    expect(
      await call('/film', { file: film, slides, lang: 'ru' })
    ).toMatchObject({ status: 202, work: { state: 'speaking' } })
    const v = await settled()
    expect(v.work).toMatchObject({
      state: 'ready',
      video: film,
      url: expect.stringMatching(/reel-voice\.mp4$/),
    })
    expect(asked[0]).toMatchObject({
      lines: ['T27.', 'One. spec.'],
      ref: 'AQID',
      lang: 'ru',
    })
    expect(asked[0].segments).toHaveLength(2)
    // The flight into the next slide, then the end of the film.
    expect(asked[0].ends).toEqual([44 / 30, 48 / 30])
    expect(existsSync(sidePath(files, asked[0].out))).toBe(false)
  })
  it("another's film is not taken", async () => {
    await call('/consent', { on: true }, '2')
    await query(
      `INSERT INTO passport_files (telegram_id, kind, mime, bytes) VALUES ('2', 'voice', 'audio/ogg', '\\x01')`
    )
    expect(await call('/film', { file: film, slides }, '2')).toMatchObject({
      status: 404,
      error: 'no_film',
    })
  })
  it('a consent taken back while the model speaks throws the work away', async () => {
    during = () => call('/consent', { on: false })
    await call('/film', { file: film, slides })
    const v = await settled()
    expect(v).toMatchObject({
      consent: null,
      work: { state: 'failed', error: 'consent_required', url: null },
    })
    expect(await call('/film', { file: film, slides })).toMatchObject({
      status: 403,
    })
  })
})
