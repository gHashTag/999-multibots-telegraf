/**
 * THE AGENT CAN MAKE A FACE SPEAK -- AND IS PAID ONCE FOR IT.
 *
 * 2026-09-24: the owner asked the agent for a reel that opens on the owner's
 * photo and then speaks in the owner's own voice. No agent tool did photo +
 * voice -> talking face, although the render's own lipsync route did, so the
 * agent assembled old clips and described a lipsync it never made.
 * `lipsync_generate` is the missing tool. What is pinned here:
 *
 *   the money arithmetic -- parts, rounding, lead silence -- as pure functions;
 *   one ceiling per model for the tool and the route, and Kling -- the
 *   owner's pick -- taking the whole reel in one pass;
 *   both spellings of our shelf, and nothing else, accepted;
 *   the REAL handler against a recording pool and a recording fetch: a refusal
 *   moves no tokens and asks no route, a success is ONE charge for every
 *   second, and a failure gives back exactly what was taken.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('./src/agent/media-extract', async importOriginal => ({
  ...(await importOriginal<typeof import('./src/agent/media-extract')>()),
  // The voice file is "on the shelf": the reader hands the tool a path.
  withShelfFile: async (
    _url: string,
    _max: number,
    use: (p: string, n: number) => Promise<unknown>
  ) => use('/tmp/voice-source.mp4', 1),
}))

/** What the ffmpeg layer was asked; the planning functions stay real. */
const ff = vi.hoisted(() => ({
  seconds: 21.4,
  cuts: [] as { start: number; duration: number }[],
  joined: 0,
  voice: [] as { leadSilence: number; maxSeconds: number }[],
}))
vi.mock('./src/agent/lipsync-voice', async importOriginal => {
  const real =
    await importOriginal<typeof import('./src/agent/lipsync-voice')>()
  const { writeFile } = await import('node:fs/promises')
  return {
    ...real,
    voiceTrack: async (
      _in: string,
      out: string,
      opts: { leadSilence: number; maxSeconds: number }
    ) => {
      ff.voice.push(opts)
      await writeFile(out, 'wav')
    },
    probeSeconds: async () => ff.seconds,
    cutPart: async (
      _in: string,
      out: string,
      part: { start: number; duration: number }
    ) => {
      ff.cuts.push(part)
      await writeFile(out, 'part')
    },
    probeSize: async () => ({ width: 480, height: 864 }),
    // A retry's pause is real time in production and none here.
    sleepMs: async () => undefined,
    joinParts: async (_in: string[], out: string) => {
      ff.joined += 1
      await writeFile(out, 'reel')
    },
  }
})

import {
  LIPSYNC_DEFAULT_MODEL,
  LIPSYNC_MODELS,
  LIPSYNC_PART_TARGET_SECONDS,
  LIPSYNC_POLL_INTERVAL_MS,
  LIPSYNC_ROUTE_MAX_SECONDS,
  LIPSYNC_TOOL_MAX_SECONDS,
  billedSecondsOf,
  leadSilenceOf,
  lipsyncMaxSecondsFor,
  lipsyncPollAttempts,
  lipsyncWaitMs,
  maxSecondsOf,
  partTargetSecondsFor,
  shelfKeyOf,
  splitPlan,
} from './src/agent/lipsync-voice'
import { TOKEN_PRICES, priceForModel } from './src/agent/billing-shared'
import {
  FAILS_AT_PROVIDER,
  lipsyncResolutionFor,
  reviewedKieModel,
} from './src/agent/kie-web-provider'

/*
 * Budget for a test that reaches ./tools or ./routes itself (#3750, #3764).
 * That import is CPU-bound -- ~1.5-2.3 s cold on an idle machine, 4.4-5.0 s
 * at load ~25 -- and is free only when an earlier test already paid it. Run
 * alone (`-t`, a reorder) the test pays it under vitest's 5 s default.
 */
const SLOW_IMPORT_TIMEOUT_MS = 30_000

/** Invented id (9000000xx): no real person in the repository. */
const CALLER = '900000047'
const BUCKET = 'https://bucket.test/vibee-assets'
const RENDER = 'https://render.test'

describe('the arithmetic of a voice cut into parts', () => {
  it('a 20-second reel with 1.5 s of lead silence is three equal parts', () => {
    const parts = splitPlan(21.4)
    expect(parts).toHaveLength(3)
    for (const p of parts) {
      expect(p.duration).toBeCloseTo(21.4 / 3, 6)
      expect(p.duration).toBeLessThanOrEqual(LIPSYNC_PART_TARGET_SECONDS)
    }
    // Back to back, no gap and no overlap.
    expect(parts[1].start).toBeCloseTo(parts[0].duration, 6)
    expect(parts[2].start + parts[2].duration).toBeCloseTo(21.4, 6)
  })

  it('a voice under the target is one part, and nothing is one part of nothing', () => {
    expect(splitPlan(7)).toEqual([{ start: 0, duration: 7 }])
    expect(splitPlan(0)).toEqual([])
    expect(splitPlan(Number.NaN)).toEqual([])
  })

  it('each part is billed the way the route bills one call: rounded up', () => {
    // 3 x 7.133 s -> 3 x 8, not ceil(21.4) = 22: three calls, three roundings.
    expect(billedSecondsOf(splitPlan(21.4))).toBe(24)
    expect(billedSecondsOf(splitPlan(7))).toBe(7)
    expect(billedSecondsOf(splitPlan(9.5))).toBe(10)
  })

  it('a probe takes only the seconds asked for, within 1..30', () => {
    expect(maxSecondsOf(3)).toBe(3)
    expect(maxSecondsOf(0.2)).toBe(1)
    expect(maxSecondsOf(99)).toBe(LIPSYNC_TOOL_MAX_SECONDS)
    for (const none of [undefined, null, 0, -2, 'abc'])
      expect(maxSecondsOf(none), String(none)).toBe(LIPSYNC_TOOL_MAX_SECONDS)
  })

  it('lead silence is clamped to 0..3 s and junk means none', () => {
    expect(leadSilenceOf(1.5)).toBe(1.5)
    expect(leadSilenceOf('2')).toBe(2)
    expect(leadSilenceOf(9)).toBe(3)
    for (const junk of [undefined, null, -1, 'abc', Number.NaN])
      expect(leadSilenceOf(junk), String(junk)).toBe(0)
  })

  it('the tool and the route read ONE ceiling, and a planned part stays under it', () => {
    const server = fs.readFileSync(
      path.join(__dirname, 'render-server.ts'),
      'utf8'
    )
    // No second copy of the number to drift: the route asks the same function.
    expect(server).not.toMatch(/const MAX_LIPSYNC_SECONDS/)
    expect(server).toMatch(/lipsyncMaxSecondsFor\(model\)/)
    expect(server).toMatch(/attempts: lipsyncPollAttempts\(billedSeconds\)/)
    expect(lipsyncMaxSecondsFor(undefined)).toBe(LIPSYNC_ROUTE_MAX_SECONDS)
    expect(LIPSYNC_PART_TARGET_SECONDS).toBeLessThan(LIPSYNC_ROUTE_MAX_SECONDS)
    // The longest voice the tool takes plans into parts the route takes, for
    // every model it may name and for none.
    for (const m of [undefined, ...LIPSYNC_MODELS])
      for (const p of splitPlan(
        LIPSYNC_TOOL_MAX_SECONDS,
        partTargetSecondsFor(m)
      )) {
        expect(p.duration, String(m)).toBeLessThanOrEqual(
          partTargetSecondsFor(m)
        )
        expect(p.duration, String(m)).toBeLessThan(lipsyncMaxSecondsFor(m))
      }
  })

  it("Kling, the owner's pick, takes the whole reel in one pass; the rest stay at ten seconds", () => {
    // 2026-09-24: 21.4 s in three parts looked like "short animated photos".
    const kling = 'kie/kling/ai-avatar-standard'
    expect(splitPlan(21.4, partTargetSecondsFor(kling))).toHaveLength(1)
    expect(
      splitPlan(LIPSYNC_TOOL_MAX_SECONDS, partTargetSecondsFor(kling))
    ).toHaveLength(1)
    for (const m of LIPSYNC_MODELS.filter(x => x !== kling))
      expect(lipsyncMaxSecondsFor(m), m).toBe(LIPSYNC_ROUTE_MAX_SECONDS)
    // A name that is not a model, or none, never gets the long ceiling.
    for (const other of [undefined, '', 'kling/ai-avatar-standard', 42])
      expect(lipsyncMaxSecondsFor(other), String(other)).toBe(
        LIPSYNC_ROUTE_MAX_SECONDS
      )
  })

  it('the tool waits longer than the route polls, and past the five minutes fetch allows', () => {
    // Node's fetch drops a response whose headers take over 300 s; the old
    // flat wait was exactly that, sized for ten-second parts.
    for (const s of [1, 3, 9.5, 21.4, LIPSYNC_TOOL_MAX_SECONDS]) {
      const polls = lipsyncPollAttempts(s) * LIPSYNC_POLL_INTERVAL_MS
      expect(polls, String(s)).toBeGreaterThan(300_000)
      expect(lipsyncWaitMs(s), String(s)).toBeGreaterThan(polls)
    }
    // Longer voice, longer wait.
    expect(lipsyncPollAttempts(30)).toBeGreaterThan(lipsyncPollAttempts(10))
  })
})

describe('the models the tool may name', () => {
  it("are exactly the route's lipsync models, so none is swapped after the charge", () => {
    const server = fs.readFileSync(
      path.join(__dirname, 'render-server.ts'),
      'utf8'
    )
    const block = server.match(/const KIE_LIPSYNC = \[([\s\S]*?)\]/)
    expect(block, 'KIE_LIPSYNC not found in render-server.ts').not.toBeNull()
    const route = [...block![1].matchAll(/'([^']+)'/g)].map(m => `kie/${m[1]}`)
    expect([...LIPSYNC_MODELS].sort()).toEqual(route.sort())
  })

  it('each has its own positive price per second', () => {
    for (const m of LIPSYNC_MODELS) {
      const p = priceForModel('lipsync_generate', m)
      expect(typeof p, m).toBe('number')
      expect(p as number, m).toBeGreaterThan(0)
    }
  })

  it('each passes the route admission, which throws AFTER the charge', () => {
    for (const m of LIPSYNC_MODELS)
      expect(reviewedKieModel('lipsync', m), m).toBe(m.slice(4))
  })

  it('Veed Fabric keeps the price the owner approved, and is not sold while every job fails', () => {
    // Owner, 2026-09-24: 36 tokens a second, cost $0.09 a second at 720p.
    // A cheaper price sells it below cost; a dearer one is not what was agreed.
    expect(priceForModel('lipsync_generate', 'kie/veed/fabric-1')).toBe(36)
    expect(lipsyncResolutionFor('veed/fabric-1')).toBe('720p')
    // Its probe that day failed like nine tries in August: a person would pay,
    // fail and be refunded every time.
    expect(FAILS_AT_PROVIDER.has('veed/fabric-1')).toBe(true)
    expect(LIPSYNC_MODELS).not.toContain('kie/veed/fabric-1')
    expect(() => reviewedKieModel('lipsync', 'kie/veed/fabric-1')).toThrow()
    // The price-list models stay on the cheapest row they are priced at.
    for (const m of LIPSYNC_MODELS)
      expect(lipsyncResolutionFor(m.slice(4)), m).toBe('480p')
  })
})

describe('our shelf, in either spelling, and nothing else', () => {
  beforeEach(() => {
    vi.stubEnv('S3_PUBLIC_URL', BUCKET)
    vi.stubEnv('PUBLIC_URL', RENDER)
  })
  afterEach(() => vi.unstubAllEnvs())

  it('the proxy and the bucket name the same key', () => {
    expect(shelfKeyOf(`${RENDER}/s3/assets/a.png`)).toBe('assets/a.png')
    expect(shelfKeyOf(`${BUCKET}/assets/a.png?x=1`)).toBe('assets/a.png')
  })

  it('anybody else, or a walk out of the bucket, is not ours', () => {
    for (const other of [
      'https://evil.test/assets/a.png',
      `${BUCKET}/../secret`,
      `${BUCKET}/assets/./a.png`,
      '',
      'not a url',
    ])
      expect(shelfKeyOf(other), other).toBeNull()
  })
})

describe('the real handler', () => {
  /** Every SQL with its parameters; a wallet with 1000 tokens. */
  const recordingPool = () => {
    const sqls: { sql: string; params: unknown[] }[] = []
    return {
      sqls,
      query: async (sql: string, params: unknown[] = []) => {
        sqls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params })
        return {
          rows: [{ balance: 1000, n: 0, count: 0, id: 77 }],
          rowCount: 1,
        }
      },
    }
  }
  const debits = (sqls: { sql: string; params: unknown[] }[]) =>
    sqls
      .filter(q => /balance = balance - /i.test(q.sql))
      .map(q => Number(q.params[1]))
  const credits = (sqls: { sql: string; params: unknown[] }[]) =>
    sqls
      .filter(q => /balance = balance \+ /i.test(q.sql))
      .map(q => Number(q.params[1]))

  let calls: { url: string; body: unknown; waits: boolean }[]
  let failPart: number | null
  /** How many uploads were in flight at once, at most. */
  let maxUploadsInFlight: number
  /** Answer the next N uploads 429, as the shelf's gate does when busy. */
  let busyUploads: number
  beforeEach(() => {
    vi.stubEnv('S3_PUBLIC_URL', BUCKET)
    vi.stubEnv('PUBLIC_URL', RENDER)
    vi.stubEnv('SELF_URL', RENDER)
    vi.stubEnv('KIE_AI_API_KEY', 'test-kie')
    vi.stubEnv('HOUSE_TELEGRAM_IDS', '')
    ff.seconds = 21.4
    ff.cuts = []
    ff.joined = 0
    ff.voice = []
    calls = []
    failPart = null
    maxUploadsInFlight = 0
    busyUploads = 0
    let uploadsInFlight = 0
    let routeCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async (
          url: unknown,
          init?: { body?: unknown; dispatcher?: unknown }
        ) => {
          const u = String(url)
          let body: unknown = null
          try {
            body = JSON.parse(String(init?.body ?? 'null'))
          } catch {
            body = null
          }
          calls.push({ url: u, body, waits: Boolean(init?.dispatcher) })
          const json = (status: number, data: unknown) => ({
            ok: status < 400,
            status,
            json: async () => data,
            text: async () => JSON.stringify(data),
            arrayBuffer: async () => new ArrayBuffer(8),
            headers: new Headers(),
          })
          if (u.endsWith('/upload')) {
            uploadsInFlight += 1
            maxUploadsInFlight = Math.max(maxUploadsInFlight, uploadsInFlight)
            // The gate holds an upload for a moment; overlapping ones would
            // meet here.
            await new Promise(r => setTimeout(r, 5))
            uploadsInFlight -= 1
            if (busyUploads > 0) {
              busyUploads -= 1
              return json(429, { error: 'Upload capacity is busy' })
            }
            return json(200, {
              success: true,
              directUrl: `${BUCKET}/assets/up.bin`,
            })
          }
          if (u.endsWith('/api/generate/lipsync')) {
            routeCalls += 1
            if (failPart !== null && routeCalls === failPart)
              return json(500, { success: false, error: 'provider down' })
            return json(200, {
              success: true,
              url: `https://kie.test/part-${routeCalls}.mp4`,
              provider: 'kie/infinitalk/from-audio',
            })
          }
          return json(200, {})
        }
      )
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  const tool = async () => {
    const { TOOLS } = await import('./src/agent/tools')
    const t = TOOLS.find(x => x.name === 'lipsync_generate')
    expect(t, 'lipsync_generate is not in the registry').toBeDefined()
    return t!
  }
  const ask = async (args: Record<string, unknown>) => {
    const pool = recordingPool()
    const r = (await (
      await tool()
    ).handler(args, {
      telegramId: CALLER,
      pool,
    } as never)) as Record<string, unknown>
    return { r, pool }
  }

  it(
    'a file that is not on our shelf: nothing charged, nothing asked',
    async () => {
      const { r, pool } = await ask({
        image_url: 'https://evil.test/face.png',
        voice_url: `${BUCKET}/assets/voice.mp4`,
      })
      expect(r.done).toBe(false)
      expect(debits(pool.sqls)).toEqual([])
      expect(calls).toEqual([])
      expect(ff.voice).toEqual([])
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'a 20-second voice on a 10-second model: one charge for every second, three parts, one reel',
    async () => {
      const model = 'kie/omnihuman-1-5'
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${RENDER}/s3/assets/IMG_3522.mp4`,
        lead_silence_s: 1.5,
        model,
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      // One deduction, for 3 parts x 8 billed seconds at the per-second price.
      const price = priceForModel('lipsync_generate', model) as number
      expect(price).toBeGreaterThan(0)
      expect(debits(pool.sqls)).toEqual([24 * price])
      expect(credits(pool.sqls)).toEqual([])
      // The voice was prepared with the silence the owner asked for.
      expect(ff.voice).toEqual([
        { leadSilence: 1.5, maxSeconds: LIPSYNC_TOOL_MAX_SECONDS },
      ])
      // Three calls of the route, each with the face as a PUBLIC bucket URL.
      const routes = calls.filter(c => c.url.endsWith('/api/generate/lipsync'))
      expect(routes).toHaveLength(3)
      for (const c of routes)
        expect((c.body as { image_url: string }).image_url).toBe(
          `${BUCKET}/assets/glam.png`
        )
      expect(ff.cuts).toHaveLength(3)
      expect(ff.joined).toBe(1)
      expect(r.parts).toBe(3)
      expect(String(r.url)).toContain(BUCKET)
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'a short voice is one part and is not joined',
    async () => {
      ff.seconds = 6.2
      const { r, pool } = await ask({
        image_url: `${RENDER}/s3/assets/face.jpg`,
        voice_url: `${RENDER}/s3/assets/voice.ogg`,
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      expect(debits(pool.sqls)).toEqual([7 * TOKEN_PRICES.lipsync_generate])
      expect(ff.joined).toBe(0)
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  /*
   * THE FIRST LIVE RUN, 2026-09-24: three voice parts uploaded side by side,
   * the shelf's gate (two at a time) answered the third 429, and the whole
   * reel was refunded. Uploads now go one at a time, and a busy answer is
   * tried again.
   */
  it(
    'the voice parts go on the shelf one at a time',
    async () => {
      // A 10-second model, so there ARE several parts to upload.
      const { r } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
        lead_silence_s: 1.5,
        model: 'kie/omnihuman-1-5',
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      expect(ff.cuts.length).toBeGreaterThan(1)
      expect(maxUploadsInFlight).toBe(1)
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'a busy shelf is tried again, not taken for a failure',
    async () => {
      busyUploads = 2
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      expect(credits(pool.sqls)).toEqual([])
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'a 3-second probe cuts the voice at 3 s and is billed for 3',
    async () => {
      ff.seconds = 3
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
        max_seconds: 3,
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      expect(ff.voice[0].maxSeconds).toBe(3)
      expect(debits(pool.sqls)).toEqual([3 * TOKEN_PRICES.lipsync_generate])
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'a model outside the list is refused before anything is charged',
    async () => {
      // A model WITH a price of its own, so the refusal below is the list's
      // and not merely the charge finding no price.
      const outsider = 'kie/google/nano-banana'
      expect(priceForModel('lipsync_generate', outsider)).toBeGreaterThan(0)
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
        model: outsider,
      })
      expect(r.done).toBe(false)
      expect(debits(pool.sqls)).toEqual([])
      expect(calls).toEqual([])
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'a named model is charged at its own price per second and asked by name',
    async () => {
      const model = 'kie/omnihuman-1-5'
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
        model,
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      const unit = priceForModel('lipsync_generate', model) as number
      expect(debits(pool.sqls)).toEqual([24 * unit])
      const routes = calls.filter(c => c.url.endsWith('/api/generate/lipsync'))
      expect(routes).toHaveLength(3)
      for (const c of routes)
        expect((c.body as { model?: string }).model).toBe(model)
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'Kling makes the 21.4-second reel in ONE call: no seams, billed once for 22 s',
    async () => {
      const model = 'kie/kling/ai-avatar-standard'
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
        model,
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      expect(r.parts).toBe(1)
      const unit = priceForModel('lipsync_generate', model) as number
      expect(debits(pool.sqls)).toEqual([22 * unit])
      const routes = calls.filter(c => c.url.endsWith('/api/generate/lipsync'))
      expect(routes).toHaveLength(1)
      expect((routes[0].body as { model?: string }).model).toBe(model)
      expect(ff.cuts).toEqual([{ start: 0, duration: 21.4 }])
      expect(ff.joined).toBe(0)
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'every route call is waited for past the five minutes fetch allows by default',
    async () => {
      await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
        model: 'kie/kling/ai-avatar-standard',
      })
      const routes = calls.filter(c => c.url.endsWith('/api/generate/lipsync'))
      expect(routes.length).toBeGreaterThan(0)
      for (const c of routes) expect(c.waits).toBe(true)
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'the route is called in this process, never through the public edge that cuts at five minutes',
    async () => {
      // 2026-09-26: through SELF_URL (the public host) platform's edge closed the
      // owner's Kling reel at 300 013 ms. SELF_URL is set here to that kind of
      // address; the call must not use it.
      vi.stubEnv('PORT', '8080')
      await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
        model: 'kie/kling/ai-avatar-standard',
      })
      const routes = calls.filter(c => c.url.endsWith('/api/generate/lipsync'))
      expect(routes.length).toBeGreaterThan(0)
      for (const c of routes) {
        expect(c.url).toBe('http://127.0.0.1:8080/api/generate/lipsync')
        expect(c.url.startsWith(RENDER)).toBe(false)
      }
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    "an unnamed call is Kling, the owner's default: asked by name, one pass, priced as Kling",
    async () => {
      // Owner, 2026-09-26: "the best in quality and price -- make it the default".
      const kling = 'kie/kling/ai-avatar-standard'
      expect(LIPSYNC_DEFAULT_MODEL).toBe(kling)
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      const routes = calls.filter(c => c.url.endsWith('/api/generate/lipsync'))
      expect(routes).toHaveLength(1)
      expect((routes[0].body as { model?: string }).model).toBe(kling)
      const unit = priceForModel('lipsync_generate', kling) as number
      expect(debits(pool.sqls)).toEqual([22 * unit])
      // The operation's own price follows the default, so the Mini App's
      // unnamed press costs what Kling costs, not InfiniteTalk's old 6.
      expect(TOKEN_PRICES.lipsync_generate).toBe(unit)
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'a part the provider refuses: everything taken is given back, once',
    async () => {
      failPart = 2
      const model = 'kie/omnihuman-1-5'
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/voice.mp4`,
        lead_silence_s: 1.5,
        model,
      })
      expect(r.done).toBe(false)
      expect(String(r.reason)).toMatch(/возвращены/) // cyrillic-ok: the refusal copy
      const taken = debits(pool.sqls)
      expect(taken).toEqual([
        24 * (priceForModel('lipsync_generate', model) as number),
      ])
      expect(credits(pool.sqls)).toEqual(taken)
    },
    SLOW_IMPORT_TIMEOUT_MS
  )

  it(
    'a voice longer than the tool takes is cut at its ceiling, not refused after paying',
    async () => {
      ff.seconds = LIPSYNC_TOOL_MAX_SECONDS
      const { r, pool } = await ask({
        image_url: `${BUCKET}/assets/glam.png`,
        voice_url: `${BUCKET}/assets/long.mp4`,
      })
      expect(r.done, JSON.stringify(r)).toBe(true)
      expect(ff.voice[0].maxSeconds).toBe(LIPSYNC_TOOL_MAX_SECONDS)
      expect(debits(pool.sqls)).toEqual([
        billedSecondsOf(
          splitPlan(
            LIPSYNC_TOOL_MAX_SECONDS,
            partTargetSecondsFor(LIPSYNC_DEFAULT_MODEL)
          )
        ) *
          (priceForModel('lipsync_generate', LIPSYNC_DEFAULT_MODEL) as number),
      ])
    },
    SLOW_IMPORT_TIMEOUT_MS
  )
})
