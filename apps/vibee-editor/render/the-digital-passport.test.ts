/*
 * THE DIGITAL PASSPORT, OVER HTTP.
 *
 * Owner, 2026-12-25: everything is off by default, the files are the owner's
 * only, a step without a consent is not finished, and deleting deletes. Each
 * test talks to the real routes through a real socket; the database reads the
 * statements it is given (src/passport/test-pool.ts), or is a real Postgres.
 */
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { isPublic } from './auth'
import { handlePassportRoute } from './src/passport/routes'
import { rememberTelegramIdentity, type Pool } from './src/passport/store'
import { fetchTelegramPhoto } from './src/passport/telegram-identity'
import { passportTestPool } from './src/passport/test-pool'
import { audioTypeOf, imageTypeOf } from './src/passport/bytes'

const jpg = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(60, 7),
])
const ogg = Buffer.concat([Buffer.from('OggS'), Buffer.alloc(60, 9)])
const anna = '900000001'
const boris = '900000002'

let server: Server
let pool: Pool
let close: () => Promise<void>
let at = ''
let released = true

beforeEach(async () => {
  released = true
  const test = await passportTestPool()
  pool = test.pool
  close = test.close
  server = createServer((req, res) => {
    void handlePassportRoute(req, res, {
      owner: r => (r.headers['x-test-person'] as string) || null,
      getPool: () => pool,
      numberKey: () => Buffer.alloc(32, 1),
      isAdmin: async who => who === boris,
      released: () => released,
      fetchPhoto: async () => jpg,
    }).then(mine => {
      if (!mine) res.writeHead(418).end()
    })
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterEach(async () => {
  await new Promise(done => server.close(done))
  await close()
})

const call = (
  who: string | null,
  method: string,
  path: string,
  body?: BodyInit
) =>
  fetch(`${at}/api/passport${path}`, {
    method,
    body,
    headers: who ? { 'x-test-person': who } : {},
  })

const passport = async (who: string) =>
  (await (await call(who, 'GET', '')).json()).passport

const steps = async (who: string) =>
  Object.fromEntries(
    (await passport(who)).steps.map((s: { id: string; state: string }) => [
      s.id,
      s.state,
    ])
  )

const settings = (who: string, s: object) =>
  call(who, 'PUT', '/settings', JSON.stringify(s))

const writeSoul = (who: string) =>
  pool.query(`INSERT INTO user_soul (telegram_id, content) VALUES ($1, $2)`, [
    who,
    '# Me',
  ])

async function finish(who: string) {
  await passport(who)
  await writeSoul(who)
  for (const [kind, file] of [
    ['voice', ogg],
    ['face', jpg],
  ] as const) {
    expect((await call(who, 'POST', `/consent?kind=${kind}`)).status).toBe(200)
    expect((await call(who, 'POST', `/file?kind=${kind}`, file)).status).toBe(
      201
    )
  }
}

describe('a passport is assembled from its steps', () => {
  it('starts as a draft and becomes active with the third step', async () => {
    expect((await passport(anna)).status).toBe('draft')
    expect(await steps(anna)).toEqual({
      soul: 'missing',
      voice: 'missing',
      face: 'missing',
    })
    await writeSoul(anna)
    expect((await passport(anna)).status).toBe('draft')
    await call(anna, 'POST', '/consent?kind=voice')
    await call(anna, 'POST', '/file?kind=voice', ogg)
    expect((await passport(anna)).status).toBe('draft')
    await call(anna, 'POST', '/consent?kind=face')
    await call(anna, 'POST', '/file?kind=face', jpg)
    expect((await passport(anna)).status).toBe('active')
  })

  it('pauses and resumes', async () => {
    await finish(anna)
    await settings(anna, { paused: true })
    expect((await passport(anna)).status).toBe('paused')
    await settings(anna, { paused: false })
    expect((await passport(anna)).status).toBe('active')
  })

  it('takes the name and the photo from the verified identity', async () => {
    await rememberTelegramIdentity(pool, {
      id: anna,
      name: 'Anna B',
      username: 'anna_b',
      photoUrl: 'https://t.me/i/userpic/320/a.jpg',
    })
    const p = await passport(anna)
    expect([p.name, p.username, p.photo]).toEqual([
      'Anna B',
      'anna_b',
      'avatar',
    ])
    // An avatar is not a face: nobody agreed to anything yet.
    expect((await steps(anna)).face).toBe('missing')
    expect((await call(anna, 'POST', '/face-from-telegram')).status).toBe(403)
    await call(anna, 'POST', '/consent?kind=face')
    expect((await call(anna, 'POST', '/face-from-telegram')).status).toBe(201)
    expect((await steps(anna)).face).toBe('ready')
  })
})

describe('before the release', () => {
  it('is open to an admin and closed to everybody else, without a trace', async () => {
    await finish(anna)
    await settings(anna, { is_public: true })
    const { token } = await passport(anna)
    expect((await call(null, 'GET', `/public/${token}`)).status).toBe(200)

    released = false
    const r = await call(anna, 'GET', '')
    expect([r.status, (await r.json()).error]).toEqual([404, 'closed'])
    expect((await call(null, 'GET', `/public/${token}`)).status).toBe(404)

    await finish(boris)
    await settings(boris, { is_public: true })
    const admin = await passport(boris)
    expect((await call(null, 'GET', `/public/${admin.token}`)).status).toBe(200)

    expect((await call('900000003', 'GET', '')).status).toBe(404)
    const left = await pool.query(
      `SELECT * FROM digital_passports WHERE telegram_id = $1`,
      ['900000003']
    )
    expect(left.rows).toEqual([])
  })
})

describe('the number', () => {
  it('is stable, personal, and does not carry the Telegram id', async () => {
    const [a, again, b] = [
      await passport(anna),
      await passport(anna),
      await passport(boris),
    ]
    expect(a.number).toMatch(
      /^T27-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/
    )
    expect(again.number).toBe(a.number)
    expect(b.number).not.toBe(a.number)
    expect(JSON.stringify(a)).not.toContain(anna)
    // No file has an address on the open shelf, for its owner or anybody.
    expect(JSON.stringify(a)).not.toContain('/s3/')
  })
})

describe('consent', () => {
  it('is asked before a file is taken', async () => {
    const r = await call(anna, 'POST', '/file?kind=voice', ogg)
    expect(r.status).toBe(403)
    expect((await r.json()).error).toBe('consent_required')
    expect((await call(anna, 'GET', '/file?kind=voice')).status).toBe(404)
  })

  it('withdrawn, removes the data, closes the switch and is kept with its date', async () => {
    await finish(anna)
    await settings(anna, { is_public: true, show_voice: true })
    await call(anna, 'DELETE', '/consent?kind=voice')
    const p = await passport(anna)
    expect((await call(anna, 'GET', '/file?kind=voice')).status).toBe(404)
    expect(p.show_voice).toBe(false)
    expect(p.status).toBe('draft')
    const voice = p.consents.find((c: { kind: string }) => c.kind === 'voice')
    expect(voice.revoked_at).toBeTruthy()
    expect(voice.scope).toBe('passport-voice-sample')
    // The other step is not touched.
    expect((await call(anna, 'GET', '/file?kind=face')).status).toBe(200)
  })
})

describe('privacy', () => {
  it('is off by default, all three switches', async () => {
    const p = await passport(anna)
    expect([p.is_public, p.show_face, p.show_voice]).toEqual([
      false,
      false,
      false,
    ])
    expect((await call(null, 'GET', `/public/${p.token}`)).status).toBe(404)
  })

  it('shows a stranger the card, and a file only when its switch is on', async () => {
    await finish(anna)
    await settings(anna, { is_public: true })
    const { token } = await passport(anna)
    const r = await call(null, 'GET', `/public/${token}`)
    const body = await r.json()
    expect(Object.keys(body.passport).sort()).toEqual([
      'face',
      'issued_at',
      'name',
      'number',
      'status',
      'username',
      'voice',
    ])
    expect([body.passport.face, body.passport.voice]).toEqual([false, false])
    expect(JSON.stringify(body)).not.toContain(anna)
    expect((await call(null, 'GET', `/public/${token}/face`)).status).toBe(404)

    await settings(anna, { show_face: true })
    const face = await call(null, 'GET', `/public/${token}/face`)
    expect(face.status).toBe(200)
    expect(Buffer.from(await face.arrayBuffer()).equals(jpg)).toBe(true)
    expect((await call(null, 'GET', `/public/${token}/voice`)).status).toBe(404)

    await settings(anna, { paused: true })
    expect((await call(null, 'GET', `/public/${token}/face`)).status).toBe(404)
    await settings(anna, { paused: false, is_public: false })
    expect((await call(null, 'GET', `/public/${token}/face`)).status).toBe(404)
  })

  it('refuses to show what is not there', async () => {
    expect((await settings(anna, { show_face: true })).status).toBe(409)
  })

  it('keeps one person out of another person’s files', async () => {
    await finish(anna)
    for (const kind of ['face', 'voice', 'avatar'])
      expect((await call(boris, 'GET', `/file?kind=${kind}`)).status).toBe(404)
    for (const [method, path] of [
      ['GET', ''],
      ['GET', '/file?kind=face'],
      ['GET', '/export'],
      ['DELETE', '?confirm=erase'],
    ])
      expect((await call(null, method, path)).status).toBe(401)
  })

  it('opens only the public address in the shared guard', () => {
    const open = (method: string, url: string) =>
      isPublic({ method, url } as never)
    expect(open('GET', '/api/passport/public/abc')).toBe(true)
    expect(open('GET', '/api/passport')).toBe(false)
    expect(open('GET', '/api/passport/file?kind=face')).toBe(false)
    expect(open('DELETE', '/api/passport/public/abc')).toBe(false)
  })
})

describe('deleting', () => {
  const outside = async (who: string) => {
    const count = async (sql: string) => (await pool.query(sql, [who])).rows
    return {
      voice: (
        await count(`SELECT * FROM users WHERE telegram_id::text = $1`)
      )[0].voice_id_elevenlabs,
      clones: (await count(`SELECT * FROM lead_voices WHERE lead_id = $1`))
        .length,
      photos: (await count(`SELECT * FROM assets WHERE telegram_id::text = $1`))
        .length,
    }
  }
  const seedOutside = async (who: string) => {
    await pool.query(
      `INSERT INTO users (telegram_id, voice_id_elevenlabs) VALUES ($1, $2)`,
      [who, 'v']
    )
    await pool.query(
      `INSERT INTO lead_voices (owner_id, lead_id, voice_id) VALUES ($1, $2, $3)`,
      ['1', who, 'c']
    )
    await pool.query(
      `INSERT INTO assets (telegram_id, type, public_url) VALUES ($1, $2, $3)`,
      [who, 'avatar_photo', 'u']
    )
    await pool.query(
      `INSERT INTO assets (telegram_id, type, public_url) VALUES ($1, $2, $3)`,
      [who, 'video', 'u']
    )
  }

  it('one step leaves the others alone', async () => {
    await finish(anna)
    await call(anna, 'DELETE', '/step?id=face')
    expect(await steps(anna)).toEqual({
      soul: 'ready',
      voice: 'ready',
      face: 'missing',
    })
    expect((await call(anna, 'GET', '/file?kind=face')).status).toBe(404)
    await call(anna, 'DELETE', '/step?id=soul')
    expect((await passport(anna)).soul).toBe(null)
  })

  it('needs the confirmation', async () => {
    await finish(anna)
    expect((await call(anna, 'DELETE', '')).status).toBe(400)
    expect((await passport(anna)).status).toBe('active')
  })

  it('everything really goes, and only this person’s', async () => {
    for (const who of [anna, boris]) {
      await finish(who)
      await seedOutside(who)
    }
    await settings(anna, { is_public: true })
    await settings(anna, { show_face: true, show_voice: true })
    const before = await passport(anna)
    for (const kind of ['face', 'voice'])
      expect(
        (await call(null, 'GET', `/public/${before.token}/${kind}`)).status
      ).toBe(200)
    expect((await call(anna, 'DELETE', '?confirm=erase')).status).toBe(200)

    for (const table of [
      'digital_passports',
      'passport_files',
      'passport_consents',
      'passport_identity',
      'user_soul',
    ]) {
      const left = await pool.query(
        `SELECT * FROM ${table} WHERE telegram_id = $1`,
        [anna]
      )
      expect([table, left.rows.length]).toEqual([table, 0])
    }
    expect(await outside(anna)).toEqual({ voice: null, clones: 0, photos: 1 })
    expect((await call(null, 'GET', `/public/${before.token}`)).status).toBe(
      404
    )

    for (const kind of ['face', 'voice'])
      expect(
        (await call(null, 'GET', `/public/${before.token}/${kind}`)).status
      ).toBe(404)

    expect((await passport(boris)).status).toBe('active')
    expect(await outside(boris)).toEqual({ voice: 'v', clones: 1, photos: 2 })
  })
})

describe('files', () => {
  it('are known by their bytes, not by their label', async () => {
    await call(anna, 'POST', '/consent?kind=face')
    const page = Buffer.from('<html><script>alert(1)</script></html>')
    expect((await call(anna, 'POST', '/file?kind=face', page)).status).toBe(415)
    expect((await call(anna, 'POST', '/file?kind=face', ogg)).status).toBe(415)
    expect(imageTypeOf(jpg)?.mime).toBe('image/jpeg')
    expect(audioTypeOf(ogg)?.mime).toBe('audio/ogg')
  })

  it('over the limit are refused', async () => {
    await call(anna, 'POST', '/consent?kind=face')
    const big = Buffer.concat([jpg, Buffer.alloc(5 * 1024 * 1024)])
    const status = await call(anna, 'POST', '/file?kind=face', big).then(
      r => r.status,
      () => 'closed' // The server may close before the client is done sending.
    )
    expect([413, 'closed']).toContain(status)
    expect((await steps(anna)).face).toBe('missing')
  })

  it('leave together in a zip', async () => {
    await finish(anna)
    const r = await call(anna, 'GET', '/export')
    const zip = Buffer.from(await r.arrayBuffer()).toString('latin1')
    expect(r.headers.get('content-type')).toBe('application/zip')
    for (const name of ['passport.json', 'SOUL.md', 'voice.ogg', 'photo.jpg'])
      expect(zip).toContain(name)
  })

  it('come from Telegram and nowhere else', async () => {
    const asked: string[] = []
    const answer = (location?: string) =>
      (async (u: URL) => {
        asked.push(String(u))
        return location && asked.length === 1
          ? new Response(null, { status: 302, headers: { location } })
          : new Response(jpg)
      }) as unknown as typeof fetch
    expect(await fetchTelegramPhoto('https://t.me.evil.io/a', answer())).toBe(
      null
    )
    expect(await fetchTelegramPhoto('http://t.me/a', answer())).toBe(null)
    expect(asked).toEqual([])
    expect(
      await fetchTelegramPhoto('https://t.me/a', answer('http://10.0.0.1/x'))
    ).toBe(null)
    expect(asked).toEqual(['https://t.me/a'])
    asked.length = 0
    expect(
      await fetchTelegramPhoto(
        'https://t.me/a',
        answer('https://cdn4.telesco.pe/b')
      )
    ).toEqual(jpg)
  })
})
