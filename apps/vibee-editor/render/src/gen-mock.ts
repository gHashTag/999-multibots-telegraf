/*
 * GEN_MODE=mock — THE PAID-FREE QA MODE.
 *
 * Owner, 2026-12-14: "end-to-end testing without paying". Real pages, real
 * render, but every PAID provider is replaced by a fixture so the test can
 * press every button without a single ruble leaving. The mode is ON only
 * when the environment says so (`GEN_MODE=mock`); nothing in a production
 * launch sets it, and a build with it absent behaves exactly as before.
 *
 * WHAT IS ALLOWED TO STAY REAL: our own hosts (loopback) and one free rank
 * of z.ai, the script step, which the owner named explicitly. Everything
 * else that leaves the machine is answered from fixtures ON THE WAY OUT —
 * the request never reaches the provider, so it cannot spend.
 *
 * THE COUNT IS THE PROOF. Every outbound call passes `instrumentedFetch`,
 * which counts by host and serves the fixture. `GET /__qa/net-stats` reads
 * the counters, so a test report says how many external calls happened
 * instead of trusting that none did.
 *
 * FAILURE INJECTION (mock-only): a request body containing `QA-FAIL-500`
 * is refused with a provider-shaped 500, and `QA-FAIL-TIMEOUT` answers
 * late. Both exist so the UI's error paths can be exercised without a
 * provider that misbehaves on cue.
 */
import { createHash } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export const GEN_MODE = process.env.GEN_MODE === 'mock'

/** Our own hosts plus the one free rank the owner allowed for the script. */
const ALLOWED_HOSTS = new Set([
  '127.0.0.1',
  'localhost',
  '::1',
  '0.0.0.0',
  '[::1]',
])

const FREE_SCRIPT_URL = 'https://api.z.ai/api/coding/paas/v4/chat/completions'

export interface MockStats {
  mode: boolean
  externalTotal: number
  externalMocked: number
  externalReal: number
  byHost: Record<string, number>
  fixturesServed: number
}

const stats: MockStats = {
  mode: GEN_MODE,
  externalTotal: 0,
  externalMocked: 0,
  externalReal: 0,
  byHost: {},
  fixturesServed: 0,
}

/**
 * How many polls a kie-style task needs before it reports ready.
 */
// t27-plumbing: the poll count of a TEST FIXTURE, not a product rule — no service threshold, price or limit is decided by it; it only walks the mock's task from running to ready so the status path can be seen.
const TASK_POLLS_BEFORE_READY = 2

/**
 * What a task turned out to be, remembered when it was CREATED. A poll is a
 * bare GET with no body: the words that name the thing (video/speech/image)
 * are in the create request, so classifying at poll time answered a PNG for
 * an audio task. Read from kie-speech.ts → runKieJob → the shared recordInfo
 * on 2026-12-14; the poll URL is identical for every kie model.
 */
type TaskKind = 'video' | 'speech' | 'image'
const taskKinds = new Map<string, TaskKind>()
const taskPolls = new Map<string, number>()

/** What a task asked for, remembered when it was created. */
interface TaskSpec {
  kind: TaskKind
  width: number
  height: number
}
const taskSpecs = new Map<string, TaskSpec>()

/**
 * The size the requester asked for, from the create body. The image chain
 * (render-server.ts /api/generate/image) is fal → replicate → kie, and every
 * step carries the shape either as width/height or as aspect_ratio — so the
 * fixture can answer at the size the acceptance asks for instead of a
 * fixed 64×64 that no ratio matches.
 */
function sizeFromBody(body: string): { width: number; height: number } {
  try {
    const b = JSON.parse(body || '{}')
    if (Number(b?.width) > 0 && Number(b?.height) > 0) {
      return { width: Number(b.width), height: Number(b.height) }
    }
    // Replicate nests everything under `input`; FAL keeps it flat — both
    // shapes reach the same readers here.
    const flat = b?.input ?? b
    if (Number(flat?.width) > 0 && Number(flat?.height) > 0) {
      return { width: Number(flat.width), height: Number(flat.height) }
    }
    const ar = String(
      flat?.aspect_ratio ?? b?.aspect_ratio ?? b?.aspectRatio ?? ''
    )
    const map: Record<string, [number, number]> = {
      '1:1': [1024, 1024],
      '16:9': [1344, 768],
      '9:16': [768, 1344],
      '4:3': [1152, 896],
      '3:4': [896, 1152],
      '21:9': [1536, 640],
    }
    if (map[ar]) {
      const [width, height] = map[ar]
      return { width, height }
    }
  } catch {
    /* not JSON: the default below */
  }
  return { width: 1024, height: 1024 }
}

/**
 * The model id a create body names, or '' -- never throws and never guesses.
 *
 * A Kie createTask body is `{model, input}`; FAL and Replicate bodies carry
 * no model id at all, so this returns '' for them and the classifier falls
 * back to its word list. Parsing defensively on purpose: a body that is not
 * JSON must classify the same way it did before this helper existed.
 */
function modelIdOf(body: string): string {
  try {
    const m = (JSON.parse(body || '{}') as { model?: unknown })?.model
    return typeof m === 'string' ? m : ''
  } catch {
    return ''
  }
}

function kindOfBody(body: string): TaskKind {
  const b = body.toLowerCase()
  /*
   * EDIT IS AN IMAGE, AND ITS OWN WORDS SAY SO BEFORE ANY HEURISTIC.
   *
   * `image-to-image` contains "to-image", which the old word-list below
   * never matched on -- the classifier had to lean on the rest of the body
   * instead. The danger of leaning: `avatar` and `portrait` are also VIDEO
   * words in that same list, and a seedream/5-pro-image-to-image request
   * whose prompt says "portrait" was filed as VIDEO and answered with an
   * mp4 the player cannot show as a picture. The model's own name is the
   * most reliable witness in the body, so it is asked FIRST -- an edit or
   * image-to-image request is an image task whatever else the body says.
   */
  const modelId = String(modelIdOf(body)).toLowerCase()
  if (/edit|image-to-image/.test(modelId)) return 'image'
  if (
    /video|kling|hailuo|veo|seedance|veed|fabric|lipsync|avatar|portrait|morph/.test(
      b
    )
  )
    return 'video'
  if (/tts|speech|voice|multilingual|elevenlabs|clone_voice/.test(b))
    return 'speech'
  return 'image'
}

function assetPathFor(kind: TaskKind): string {
  return kind === 'video'
    ? '/__mock/asset.mp4'
    : kind === 'speech'
      ? '/__mock/asset.m4a'
      : '/__mock/asset.png'
}

function countExternal(host: string): void {
  stats.externalTotal += 1
  stats.byHost[host] = (stats.byHost[host] ?? 0) + 1
}

/* ── fixtures ────────────────────────────────────────────────────────────── */

/** A PNG of solid green, built from raw scanlines (no image dependency). */
function pngBytes(width = 64, height = 64): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  let p = 0
  for (let y = 0; y < height; y += 1) {
    raw[(p += 1)] = 0 // filter type 0 — the writer's name for "no filter"
    for (let x = 0; x < width; x += 1) {
      raw[(p += 1)] = 0x00
      raw[(p += 1)] = 0x00
      raw[(p += 1)] = 0x00
    }
  }
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(td))
    return Buffer.concat([len, td, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // colour type: truecolour
  const idat = deflateSync(raw)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

let crcTable: number[] | null = null
function crc32(buf: Buffer): number {
  if (!crcTable) {
    crcTable = []
    for (let n = 0; n < 256; n += 1) {
      let c = n
      for (let k = 0; k < 8; k += 1)
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      crcTable[n] = c
    }
  }
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** A short mono WAV tone — enough for a player to report duration > 0. */
function wavBytes(seconds = 0.5, rate = 8000): Buffer {
  const samples = Math.floor(seconds * rate)
  const data = Buffer.alloc(samples * 2)
  for (let i = 0; i < samples; i += 1) {
    const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / rate) * 12000)
    data.writeInt16LE(v, i * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(1, 22) // mono
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

/** Test assets that ship with the render (public/test-assets). */
const TEST_ASSETS = join(process.cwd(), 'public', 'test-assets')

function asset(name: string): Buffer | null {
  const path = join(TEST_ASSETS, name)
  return existsSync(path) ? readFileSync(path) : null
}

/* ── what the mock answers ───────────────────────────────────────────────── */

export interface Fixture {
  status: number
  contentType: string
  body: Buffer | string
}

function json(body: unknown, status = 200): Fixture {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  }
}

/** Which fixture a URL wants, by the words that name the thing. */
function fixtureFor(url: string, method: string, body: string): Fixture {
  const u = url.toLowerCase()

  // Failure injection first: the test's own words outrank every shape.
  if (body.includes('QA-FAIL-TIMEOUT')) {
    return json(
      { msg: 'QA: provider did not answer (mock timeout)', code: 504 },
      504
    )
  }
  if (body.includes('QA-FAIL-500')) {
    return json({ msg: 'QA: provider refused (mock 500)', code: 500 }, 500)
  }

  // Kie tasks: a create returns an id, a poll walks running → ready.
  if (u.includes('api.kie.ai')) {
    if (u.includes('recordinfo') || u.includes('taskstatus')) {
      const taskId =
        new URL(url, 'http://x').searchParams.get('taskId') ?? 'mock-task'
      const kind = taskKinds.get(taskId) ?? 'image'
      const spec = taskSpecs.get(taskId)
      const seen = (taskPolls.get(taskId) ?? 0) + 1
      taskPolls.set(taskId, seen)
      if (seen < TASK_POLLS_BEFORE_READY) {
        return json({ code: 200, data: { state: 'running' } })
      }
      const size =
        kind === 'image' && spec ? `?w=${spec.width}&h=${spec.height}` : ''
      const file = `${assetPathFor(kind)}${size}`
      const resultUrls = [`http://127.0.0.1:3333${file}`]
      /*
       * BOTH SHAPES, BECAUSE THE TWO READERS DISAGREE. kie-run.ts reads
       * `data.resultUrls[0]` and falls back to resultJson; kie-image.ts reads
       * ONLY `JSON.parse(data.resultJson).resultUrls` — read from their
       * sources 2026-12-14, not from a live run. The object and its
       * stringified twin travel together so either reader finds the file.
       */
      return json({
        code: 200,
        data: {
          state: 'success',
          resultUrls,
          resultJson: JSON.stringify({ resultUrls }),
        },
      })
    }
    const taskId = `mock-${Date.now()}`
    taskKinds.set(taskId, kindOfBody(body))
    taskSpecs.set(taskId, { kind: kindOfBody(body), ...sizeFromBody(body) })
    return json({ code: 200, data: { taskId } })
  }

  /*
   * FAL queue (render-server.ts: the FIRST step of the image chain). Submit
   * answers a request id, the status poll walks IN_QUEUE → COMPLETED, and
   * the result carries images[0].url — the shapes generateImageViaFal reads.
   * Without this branch the first step of the chain fails to parse and the
   * page only ever sees the fallback providers. The size asked for on submit
   * rides on the asset URL, so the PNG is at the requested ratio.
   */
  if (u.includes('queue.fal.run') || u.includes('fal.run')) {
    if (u.includes('/status')) {
      const key = new URL(url, 'http://x').pathname
      const seen = (taskPolls.get(key) ?? 0) + 1
      taskPolls.set(key, seen)
      return json({ status: seen < 2 ? 'IN_QUEUE' : 'COMPLETED' })
    }
    if (u.includes('/requests/')) {
      const requestId = u.split('/requests/')[1]?.split('/')[0] ?? 'r'
      const spec = taskSpecs.get(`fal:${requestId}`)
      const size = spec ? `?w=${spec.width}&h=${spec.height}` : ''
      return json({
        images: [
          {
            url: `http://127.0.0.1:3333/__mock/asset.png${size}`,
            content_type: 'image/png',
          },
        ],
      })
    }
    const requestId = `fal-mock-${Date.now()}`
    taskSpecs.set(`fal:${requestId}`, { kind: 'image', ...sizeFromBody(body) })
    return json({ request_id: requestId })
  }

  // Replicate predictions: starting on create, succeeded on read. The size
  // the create asked for rides on the asset URL, same rule as FAL.
  if (u.includes('api.replicate.com')) {
    if (method === 'GET') {
      const id = new URL(url, 'http://x').pathname.split('/').pop() ?? 'r'
      const spec = taskSpecs.get(`rep:${id}`)
      const size = spec ? `?w=${spec.width}&h=${spec.height}` : ''
      return json({
        id,
        status: 'succeeded',
        output: [`http://127.0.0.1:3333/__mock/asset.png${size}`],
      })
    }
    const id = `rep-mock-${Date.now()}`
    taskSpecs.set(`rep:${id}`, { kind: 'image', ...sizeFromBody(body) })
    return json({ id, status: 'starting' })
  }

  // Anything else paid: an empty success. The shape is generic on purpose —
  // a new provider cannot silently reach the network through this mode.
  return json({ mock: true, url })
}

/* ── the instrumented fetch ──────────────────────────────────────────────── */

type FetchLike = typeof fetch

let realFetch: FetchLike | null = null

export function mockStats(): MockStats {
  return { ...stats, byHost: { ...stats.byHost } }
}

/**
 * Wrap the global fetch so that, in mock mode, nothing paid leaves the box.
 * Returns the wrapper so tests can assert it is installed; the real fetch
 * stays reachable for the allowlisted hosts.
 */
export function instrumentedFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  /*
   * Mode off: the REAL fetch, read live from the global. The captured
   * `realFetch` cannot be used here — installGenMock no-ops when the mode
   * is off (it must not touch the global), so nothing ever fills it, and a
   * production caller of this wrapper crashed with "realFetch is not a
   * function" — gen-mode-gate.test.ts is the receipt. Reading the global
   * each time also means a later install of another patcher is respected.
   */
  if (!GEN_MODE) return (globalThis.fetch as FetchLike)(input, init)

  const raw =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input.url
  const method = (init?.method ?? 'GET').toUpperCase()
  const body = typeof init?.body === 'string' ? init.body : ''
  const host = new URL(raw).hostname

  if (ALLOWED_HOSTS.has(host)) {
    // Our own machine: not an external call at all.
    return realFetch!(input, init)
  }
  countExternal(host)
  if (host === 'api.z.ai' && raw === FREE_SCRIPT_URL) {
    // The one free rank the owner allowed, for the script, counted as real.
    stats.externalReal += 1
    return realFetch!(input, init)
  }
  stats.externalMocked += 1
  stats.fixturesServed += 1
  const fixture = fixtureFor(raw, method, body)
  return Promise.resolve(
    new Response(fixture.body as BodyInit, {
      status: fixture.status,
      headers: { 'Content-Type': fixture.contentType },
    })
  )
}

/** Install the wrapper. Idempotent; a no-op when the mode is off. */
export function installGenMock(): void {
  if (!GEN_MODE) return
  if (realFetch) return
  realFetch = globalThis.fetch
  globalThis.fetch = instrumentedFetch as FetchLike
}

/* ── the fixtures over HTTP (what the mocked URLs point at) ──────────────── */

/** Serve a fixture for the player to actually load, or null to 404. */
export function mockAssetResponse(url: string): Fixture | null {
  const q = url.indexOf('?')
  const pathname = q === -1 ? url : url.slice(0, q)
  const query = new URLSearchParams(q === -1 ? '' : url.slice(q + 1))
  const width = Number(query.get('w')) || undefined
  const height = Number(query.get('h')) || undefined
  let body: Buffer | null = null
  let contentType = 'application/octet-stream'
  if (pathname === '/__mock/asset.mp4') {
    body = asset('scene.mp4') ?? asset('lip.mp4')
    contentType = 'video/mp4'
  } else if (pathname === '/__mock/asset.m4a') {
    body = asset('voice.m4a') ?? asset('silence.m4a')
    contentType = 'audio/mp4'
  } else if (pathname === '/__mock/asset.png') {
    /* The requested size when the asset URL carries one — a fixed PNG would
       fail the acceptance "размеры совпадают с запросом". */
    body = pngBytes(width, height)
    contentType = 'image/png'
  } else if (pathname === '/__mock/asset.wav') {
    body = wavBytes()
    contentType = 'audio/wav'
  }
  return body ? { status: 200, contentType, body } : null
}

/** A stable name for a fixture, for the report's screenshot captions. */
export function mockStamp(): string {
  return createHash('sha256')
    .update(`${GEN_MODE}:${Date.now()}`)
    .digest('hex')
    .slice(0, 8)
}
