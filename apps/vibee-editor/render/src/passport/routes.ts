/**
 * THE PASSPORT'S ROUTES.
 *
 *   GET    /api/passport                      the owner's passport, whole
 *   PUT    /api/passport/settings             the switches and the pause
 *   POST   /api/passport/consent?kind=        give a consent
 *   DELETE /api/passport/consent?kind=        withdraw it, with its data
 *   GET    /api/passport/file?kind=           avatar, face or voice bytes
 *   POST   /api/passport/file?kind=           upload a face or a voice sample
 *   POST   /api/passport/face-from-telegram   use the Telegram photo as the face
 *   DELETE /api/passport/step?id=             delete one step's data
 *   GET    /api/passport/export               a zip of everything
 *   DELETE /api/passport?confirm=erase        delete everything
 *   GET    /api/passport/public/:token[/face|/voice]   a stranger's view
 *
 * Mounted from project-routes.ts, which the server already calls with the raw
 * request and response. Only the last line is open in the shared guard
 * (auth.ts PUBLIC_GET_PREFIXES); the rest need a person here as well.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  CONSENT_VERSION,
  FACE_MAX_BYTES,
  STEPS,
  VOICE_MAX_BYTES,
} from '../../../packages/vibee-atoms/src/spec/digital-passport.gen'
import type { PassportStep } from '../../../packages/vibee-atoms/src/digital-passport'
import {
  audioTypeOf,
  BodyTooLarge,
  imageTypeOf,
  readBytes,
  zipOf,
} from './bytes'
import {
  consentOf,
  copyTelegramAvatar,
  erasePassport,
  eraseStep,
  grantConsent,
  issuePassport,
  passportFacts,
  publicPassport,
  readFile,
  rememberTelegramIdentity,
  revokeConsent,
  saveFile,
  saveSettings,
  type ConsentKind,
  type PassportSettings,
  type Pool,
} from './store'
import { fetchTelegramPhoto, identityOfRequest } from './telegram-identity'

export interface PassportDeps {
  owner: (req: IncomingMessage) => string | null
  getPool: () => Pool
  /** Keys the passport number. Throws when the server has no signing key. */
  numberKey: () => Buffer
  isAdmin: (owner: string) => Promise<boolean>
  /** False: only admins have passports, and only theirs open to strangers. */
  released: () => boolean
  fetchPhoto?: (link: string) => Promise<Buffer | null>
}

const root = '/api/passport'

function json(res: ServerResponse, status: number, body: unknown): true {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(body))
  return true
}

/** `error` is a code the app has words for, in both languages. */
const refuse = (res: ServerResponse, status: number, error: string) =>
  json(res, status, { ok: false, error })

function bytes(
  res: ServerResponse,
  file: { bytes: Buffer; mime: string },
  name?: string
): true {
  res.writeHead(200, {
    'Content-Type': file.mime,
    'Content-Length': file.bytes.length,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex',
    ...(name
      ? { 'Content-Disposition': `attachment; filename="${name}"` }
      : {}),
  })
  res.end(file.bytes)
  return true
}

const asConsentKind = (v: string | null): ConsentKind | null =>
  v === 'voice' || v === 'face' ? v : null

export async function handlePassportRoute(
  req: IncomingMessage,
  res: ServerResponse,
  deps: PassportDeps
): Promise<boolean> {
  const url = new URL(req.url || '/', 'http://localhost')
  const path = url.pathname
  if (path !== root && !path.startsWith(`${root}/`)) return false
  try {
    if (path.startsWith(`${root}/public/`))
      return await answerStranger(req, res, path, deps)
    const owner = deps.owner(req)
    if (!owner) return refuse(res, 401, 'sign_in')
    // Before anything is created: a closed page leaves no row behind.
    if (!deps.released() && !(await deps.isAdmin(owner)))
      return refuse(res, 404, 'closed')
    return await answerOwner(req, res, url, owner, deps)
  } catch (e) {
    if (e instanceof BodyTooLarge) {
      res.setHeader('Connection', 'close')
      return refuse(res, 413, 'too_large')
    }
    // The class of the failure only: a database message can quote a row.
    console.error('[passport] failed:', (e as Error)?.name ?? 'Error')
    if (res.headersSent) {
      res.destroy()
      return true
    }
    return refuse(res, 503, 'unavailable')
  }
}

async function answerStranger(
  req: IncomingMessage,
  res: ServerResponse,
  path: string,
  deps: PassportDeps
): Promise<true> {
  const m = /^\/api\/passport\/public\/([0-9a-f]{32})(?:\/(face|voice))?$/.exec(
    path
  )
  if (!m || req.method !== 'GET') return refuse(res, 404, 'not_found')
  const pool = deps.getPool()
  // A page that is off and a token that never was answer the same.
  const found = await publicPassport(pool, m[1])
  if (!found || !(deps.released() || (await deps.isAdmin(found.owner))))
    return refuse(res, 404, 'not_found')
  if (!m[2]) {
    res.setHeader('X-Robots-Tag', 'noindex')
    return json(res, 200, { ok: true, passport: found.card })
  }
  const kind = m[2] as ConsentKind
  const file = found.card[kind] ? await readFile(pool, found.owner, kind) : null
  return file ? bytes(res, file) : refuse(res, 404, 'not_found')
}

async function answerOwner(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  owner: string,
  deps: PassportDeps
): Promise<true> {
  const pool = deps.getPool()
  const row = await issuePassport(pool, owner, deps.numberKey())
  const route = `${req.method} ${url.pathname.slice(root.length)}`

  const whole = async (status = 200) =>
    json(res, status, {
      ok: true,
      admin: await deps.isAdmin(owner),
      passport: await passportFacts(
        pool,
        await issuePassport(pool, owner, deps.numberKey())
      ),
    })

  switch (route) {
    case 'GET ': {
      const me = identityOfRequest(req, owner)
      if (me) await rememberTelegramIdentity(pool, me)
      await copyTelegramAvatar(
        pool,
        owner,
        deps.fetchPhoto ?? fetchTelegramPhoto,
        b => imageTypeOf(b)?.mime
      )
      return whole()
    }

    case 'PUT /settings': {
      let body: Record<string, unknown>
      try {
        body = JSON.parse((await readBytes(req, 4096)).toString('utf8'))
      } catch (e) {
        if (e instanceof BodyTooLarge) throw e
        return refuse(res, 400, 'bad_request')
      }
      const next: PassportSettings = {}
      for (const k of [
        'paused',
        'is_public',
        'show_face',
        'show_voice',
      ] as const)
        if (typeof body?.[k] === 'boolean') next[k] = body[k] as boolean
      const { steps } = await passportFacts(pool, row)
      const missing = (id: PassportStep) =>
        steps.some(s => s.id === id && s.state !== 'ready')
      if (
        (next.show_face && missing('face')) ||
        (next.show_voice && missing('voice'))
      )
        return refuse(res, 409, 'nothing_to_show')
      await saveSettings(pool, owner, next)
      return whole()
    }

    case 'POST /consent':
    case 'DELETE /consent': {
      const raw = url.searchParams.get('kind')
      // The leave to speak is given on the film; here it is only taken back.
      if (raw === 'voiceover' && req.method === 'DELETE') {
        await revokeConsent(pool, owner, raw)
        return whole()
      }
      const kind = asConsentKind(raw)
      if (!kind) return refuse(res, 400, 'bad_request')
      if (req.method === 'POST') await grantConsent(pool, owner, kind)
      else await revokeConsent(pool, owner, kind)
      return whole()
    }

    case 'GET /file': {
      const kind = url.searchParams.get('kind')
      const file =
        kind === 'avatar' || kind === 'face' || kind === 'voice'
          ? await readFile(pool, owner, kind)
          : null
      return file ? bytes(res, file) : refuse(res, 404, 'not_found')
    }

    case 'POST /file': {
      const kind = asConsentKind(url.searchParams.get('kind'))
      if (!kind) return refuse(res, 400, 'bad_request')
      // Before the body is read: a sample nobody agreed to is not received.
      if (!(await consentOf(pool, owner, kind)))
        return refuse(res, 403, 'consent_required')
      const data = await readBytes(
        req,
        kind === 'voice' ? VOICE_MAX_BYTES : FACE_MAX_BYTES
      )
      const type = kind === 'voice' ? audioTypeOf(data) : imageTypeOf(data)
      if (!type) return refuse(res, 415, 'wrong_type')
      await saveFile(pool, owner, kind, { bytes: data, mime: type.mime })
      return whole(201)
    }

    case 'POST /face-from-telegram': {
      if (!(await consentOf(pool, owner, 'face')))
        return refuse(res, 403, 'consent_required')
      const avatar = await readFile(pool, owner, 'avatar')
      if (!avatar) return refuse(res, 404, 'no_telegram_photo')
      await saveFile(pool, owner, 'face', avatar)
      return whole(201)
    }

    case 'DELETE /step': {
      const id = STEPS.find(s => s === url.searchParams.get('id'))
      if (!id) return refuse(res, 400, 'bad_request')
      await eraseStep(pool, owner, id)
      return whole()
    }

    case 'GET /export': {
      const facts = await passportFacts(pool, row)
      const face = await readFile(pool, owner, facts.photo ?? 'face')
      const voice = await readFile(pool, owner, 'voice')
      // The link's token and the page's own flags are not the person's data.
      const card = { ...facts, soul: undefined, token: undefined }
      const files: Array<{ name: string; data: Buffer }> = [
        {
          name: 'passport.json',
          data: Buffer.from(
            JSON.stringify(
              { ...card, consent_version: CONSENT_VERSION },
              null,
              2
            )
          ),
        },
      ]
      if (facts.soul)
        files.push({ name: 'SOUL.md', data: Buffer.from(facts.soul) })
      if (voice)
        files.push({
          name: `voice.${audioTypeOf(voice.bytes)?.ext ?? 'bin'}`,
          data: voice.bytes,
        })
      if (face)
        files.push({
          name: `photo.${imageTypeOf(face.bytes)?.ext ?? 'bin'}`,
          data: face.bytes,
        })
      return bytes(
        res,
        { bytes: zipOf(files), mime: 'application/zip' },
        `${facts.number}.zip`
      )
    }

    case 'DELETE ':
      if (url.searchParams.get('confirm') !== 'erase')
        return refuse(res, 400, 'not_confirmed')
      await erasePassport(pool, owner)
      return json(res, 200, { ok: true })

    default:
      return refuse(res, 404, 'not_found')
  }
}
