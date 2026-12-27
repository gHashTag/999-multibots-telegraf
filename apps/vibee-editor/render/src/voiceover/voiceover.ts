/**
 * MY VOICE OVER MY FILM (automation/voice-over.t27).
 *
 *   GET  /api/voiceover           may it sound (the sample, the consent and its date), and the last work
 *   POST /api/voiceover/consent   {on} the consent, given or taken back by the person's own press
 *   POST /api/voiceover/film      {file, slides, lang} a film from the shelf gets the voice and quiet music
 *
 * The sample is read from the passport at every work, never kept here. Without
 * a live consent of the kind "voiceover" nothing is spoken: a stored sample is
 * not a leave to speak with it. The model lives on our server behind a socket
 * (deploy/t27-services/voice-gate.py).
 */
import { randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { rm } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { connect } from 'node:net'
import {
  AT_ONCE,
  CONSENT_KIND,
  CONSENT_SCOPE,
  CONSENT_VERSION,
  DAY_MAX,
  FILM_WAIT_S,
  LINES_MAX,
  endsOf,
  lineOf,
  segmentsOf,
  type Said,
  type VoiceState,
} from '../../../packages/vibee-atoms/src/voice-over'
import { keep, sidePath, type ShelfDeps } from '../files/shelf'
import { ensurePassportTables, readFile, type Pool } from '../passport/store'

export interface GateLine {
  do: 'film'
  video: string
  out: string
  lang: string
  ref: string
  lines: string[]
  segments: number[]
  ends: number[]
}
export interface VoiceDeps {
  db: Pool
  who: (req: IncomingMessage) => string | null
  files: ShelfDeps
  gate?: (line: GateLine) => Promise<{ ok: boolean; error?: string }>
}
export interface VoiceView {
  sample: boolean
  /** When the leave to speak was given; null when there is none. */
  consent: string | null
  work: {
    id: number
    state: VoiceState
    video: string
    url: string | null
    error: string | null
  } | null
}

const SOCKET = process.env.VOICE_SOCKET || '/run/t27-crew/voice.sock'
const gateway = (line: GateLine): Promise<{ ok: boolean; error?: string }> =>
  new Promise(done => {
    let got = ''
    const socket = connect(SOCKET)
    const end = (a: { ok: boolean; error?: string }) => {
      socket.destroy()
      done(a)
    }
    socket.setTimeout(FILM_WAIT_S * 1000, () =>
      end({ ok: false, error: 'too slow' })
    )
    socket.on('connect', () => socket.write(`${JSON.stringify(line)}\n`))
    socket.on('data', p => (got += p.toString('utf8')))
    socket.on('error', () => end({ ok: false, error: 'no voice service' }))
    socket.on('end', () => {
      try {
        end(JSON.parse(got))
      } catch {
        end({ ok: false, error: 'no answer' })
      }
    })
  })

let ready: Promise<unknown> | null = null
const tables = (db: Pool) =>
  (ready ??= (async () => {
    await ensurePassportTables(db)
    await db.query(`CREATE TABLE IF NOT EXISTS voice_works (
      id BIGSERIAL PRIMARY KEY, owner TEXT NOT NULL, video TEXT NOT NULL, state TEXT NOT NULL,
      url TEXT, error TEXT, consent_at TIMESTAMPTZ NOT NULL, made_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
    // Work of a process that is no more will not end by itself.
    await db.query(
      `UPDATE voice_works SET state = 'failed', error = 'restarted' WHERE state = 'speaking'`
    )
  })().catch(e => {
    ready = null
    throw e
  }))
export const forgetVoiceTables = () => {
  ready = null
}

export async function voiceConsent(
  db: Pool,
  owner: string
): Promise<string | null> {
  const { rows } = await db.query(
    `SELECT granted_at FROM passport_consents WHERE telegram_id = $1 AND kind = $2 AND revoked_at IS NULL`,
    [owner, CONSENT_KIND]
  )
  return rows[0] ? new Date(rows[0].granted_at as string).toISOString() : null
}

async function view(db: Pool, owner: string): Promise<VoiceView> {
  const { rows } = await db.query(
    `SELECT id::int AS id, state, video, url, error FROM voice_works WHERE owner = $1 ORDER BY id DESC LIMIT 1`,
    [owner]
  )
  return {
    sample: Boolean(await readFile(db, owner, 'voice')),
    consent: await voiceConsent(db, owner),
    work: (rows[0] as unknown as VoiceView['work']) ?? null,
  }
}

const BODY_MAX = 60_000 // t27-plumbing: a transport bound on a text body
async function bodyOf(req: IncomingMessage): Promise<Record<string, any>> {
  let s = ''
  for await (const p of req) {
    s += p
    if (s.length > BODY_MAX) return {}
  }
  try {
    return JSON.parse(s) ?? {}
  } catch {
    return {}
  }
}

export async function handleVoice(
  req: IncomingMessage,
  res: ServerResponse,
  d: VoiceDeps
): Promise<boolean> {
  const json = (code: number, body: unknown) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(body))
    return true
  }
  const { db } = d
  await tables(db)
  const who = d.who(req)
  if (!who) return json(401, { ok: false, error: 'unauthorized' })
  const path = (req.url ?? '/').split('?')[0]
  if (path === '/api/voiceover' && req.method === 'GET')
    return json(200, await view(db, who))
  if (req.method !== 'POST') return json(404, { ok: false, error: 'not_found' })
  const body = await bodyOf(req)

  if (path === '/api/voiceover/consent') {
    if (body.on === true)
      await db.query(
        `INSERT INTO passport_consents (telegram_id, kind, scope, version) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
        [who, CONSENT_KIND, CONSENT_SCOPE, CONSENT_VERSION]
      )
    else if (body.on === false)
      await db.query(
        `UPDATE passport_consents SET revoked_at = now() WHERE telegram_id = $1 AND kind = $2 AND revoked_at IS NULL`,
        [who, CONSENT_KIND]
      )
    else return json(400, { ok: false, error: 'on: true or false' })
    return json(200, await view(db, who))
  }

  if (path === '/api/voiceover/film') {
    const consent = await voiceConsent(db, who)
    if (!consent) return json(403, { ok: false, error: 'consent_required' })
    const sample = await readFile(db, who, 'voice')
    if (!sample) return json(409, { ok: false, error: 'no_sample' })
    const slides: Said[] = (Array.isArray(body.slides) ? body.slides : [])
      .slice(0, LINES_MAX)
      .map((x: any) => ({ h: String(x?.h ?? ''), t: String(x?.t ?? '') }))
    const lines = slides.map(lineOf)
    if (!lines.some(Boolean)) return json(400, { ok: false, error: 'slides' })
    const video = String(body.file ?? '')
    const own = /^[a-f0-9]{24}$/.test(video)
      ? await db.query(
          `SELECT name FROM shelf_files WHERE id = $1 AND owner = $2 AND type = 'mp4'`,
          [video, who]
        )
      : { rows: [] }
    if (!own.rows.length) return json(404, { ok: false, error: 'no_film' })
    const busy = await db.query(
      `SELECT count(*) FILTER (WHERE state = 'speaking')::int AS now, count(*)::int AS day FROM voice_works
        WHERE owner = $1 AND made_at > now() - interval '1 day'`,
      [who]
    )
    if (Number(busy.rows[0].now) >= AT_ONCE)
      return json(409, { ok: false, error: 'busy' })
    if (Number(busy.rows[0].day) >= DAY_MAX)
      return json(429, { ok: false, error: 'day_limit' })
    const { rows } = await db.query(
      `INSERT INTO voice_works (owner, video, state, consent_at) VALUES ($1, $2, 'speaking', $3) RETURNING id::int AS id`,
      [who, video, consent]
    )
    void speak(
      d,
      who,
      Number(rows[0].id),
      {
        do: 'film',
        video,
        out: randomBytes(12).toString('hex'),
        lang: body.lang === 'en' ? 'en' : 'ru',
        ref: sample.bytes.toString('base64'),
        lines,
        segments: segmentsOf(slides),
        ends: endsOf(slides),
      },
      String(own.rows[0].name)
    )
    return json(202, await view(db, who))
  }
  return json(404, { ok: false, error: 'not_found' })
}

async function speak(
  d: VoiceDeps,
  owner: string,
  id: number,
  line: GateLine,
  name: string
): Promise<void> {
  const side = sidePath(d.files, line.out)
  let url: string | null = null
  let error: string | null = null
  try {
    const got = await (d.gate ?? gateway)(line)
    if (!got.ok) throw new Error(got.error || 'no answer')
    // Taken back while the model was speaking: the work is thrown away.
    if (!(await voiceConsent(d.db, owner))) throw new Error('consent_required')
    const made = await keep(
      d.files,
      owner,
      name.replace(/(\.\w+)?$/, '-voice.mp4'),
      createReadStream(side)
    )
    url = made.url
  } catch (e) {
    error = String((e as Error).message).slice(0, 160)
  } finally {
    await rm(side, { force: true }).catch(() => undefined)
  }
  await d.db
    .query(
      `UPDATE voice_works SET state = $2, url = $3, error = $4 WHERE id = $1`,
      [id, url ? 'ready' : 'failed', url, error]
    )
    .catch(e => console.error('[voice] not written:', (e as Error)?.name))
}
