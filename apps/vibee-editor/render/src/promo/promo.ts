/**
 * THE FACTORY OF PROMOTION (automation/promo-factory.t27).
 *
 *   GET  /api/promo                 the plan, what is missing, what came of it
 *   GET  /api/promo?places=1        channels and groups this person runs
 *   PUT  /api/promo/media?s&k&n     a picture or a film taken on a device
 *   GET  /api/promo/media?s&k&n     the same, open: Instagram reads it by address
 *   GET  /api/promo/go?p            a link in a post: counted, tagged, sent on
 *   POST /api/promo {do}            start, pause, now, skip, text, manager, join
 *
 * Nothing leaves before `start`, which only a person's press can say. After it
 * the clock sends what is due, once: a row is taken before it is sent, and a
 * row whose fate is unknown is never sent again (NEVER_TWICE).
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  DAY_MS as DAY,
  INSTAGRAM_A_DAY_MAX,
  LATE_MAX_MIN,
  LOOK,
  MEDIA_MAX,
  PLACES_MAX,
  PLAN_DAYS,
  REPEAT_DAYS,
  slotsOf,
  topicAt,
  type PromoKind,
  type PromoSlide,
} from '../../../packages/vibee-atoms/src/promo-factory'
import { tagged } from '../agent/utm'
import type { Instagram } from './instagram'
import { nameOfError, type Place, type Telegram } from './telegram'
import {
  BUTTON,
  SUBJECTS,
  lessonSubject,
  type Lesson,
  type Subject,
} from './words'

export interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export interface PromoDeps {
  db: Db
  who: (req: IncomingMessage) => string | null
  isAdmin: (who: string) => Promise<boolean>
  telegram: Telegram
  instagram: Instagram
  lessons?: () => Promise<Lesson[]>
  /** One line to the owner from their own bot. */
  tell?: (who: string, text: string) => Promise<unknown>
  now?: () => number
}

const APP = 'https://app.t27.ai'
const FACTS = 'https://t27.ai/widgets/t27-chat/facts.ru.json'
const PARTS: Record<PromoKind, number> = { post: 3, story: 1 }

const TABLES = [
  `CREATE TABLE IF NOT EXISTS promo_state (
     owner TEXT PRIMARY KEY, running BOOLEAN NOT NULL DEFAULT false,
     places JSONB NOT NULL DEFAULT '[]', stories BOOLEAN NOT NULL DEFAULT true,
     instagram BOOLEAN NOT NULL DEFAULT false, started_at TIMESTAMPTZ, told DATE)`,
  `CREATE TABLE IF NOT EXISTS promo_posts (
     id SERIAL PRIMARY KEY, owner TEXT NOT NULL, at BIGINT NOT NULL, kind TEXT NOT NULL,
     subject TEXT NOT NULL, body JSONB NOT NULL, state TEXT NOT NULL DEFAULT 'planned',
     went JSONB NOT NULL DEFAULT '[]', changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     UNIQUE (owner, at))`,
  `CREATE TABLE IF NOT EXISTS promo_media (
     subject TEXT NOT NULL, kind TEXT NOT NULL, n INT NOT NULL, type TEXT NOT NULL,
     bytes BYTEA NOT NULL, made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (subject, kind, n))`,
  `ALTER TABLE promo_media ADD COLUMN IF NOT EXISTS look INT NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS promo_clicks (
     post INT NOT NULL, day DATE NOT NULL DEFAULT current_date, n INT NOT NULL DEFAULT 1,
     PRIMARY KEY (post, day))`,
  `CREATE TABLE IF NOT EXISTS promo_managers (username TEXT PRIMARY KEY, added_by TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS promo_links (
     owner TEXT NOT NULL, bot TEXT NOT NULL, url TEXT NOT NULL, PRIMARY KEY (owner, bot))`,
]
let ready: Promise<unknown> | null = null
const tables = (db: Db) =>
  (ready ??= (async () => {
    for (const t of TABLES) await db.query(t)
  })().catch(e => {
    ready = null
    throw e
  }))
export const forgetPromoTables = () => {
  ready = null
}

let read: { at: number; list: Lesson[] } | null = null
export async function siteLessons(): Promise<Lesson[]> {
  if (read && Date.now() - read.at < DAY) return read.list
  try {
    const r = await fetch(FACTS, { signal: AbortSignal.timeout(8000) })
    const all = (await r.json()) as Lesson[]
    read = { at: Date.now(), list: all.filter(x => x.kind === 'lesson' && x.p) }
    return read.list
  } catch {
    // The site does not answer: the subjects written here are enough for today.
    return read?.list ?? []
  }
}

/** A person the owner has let work with his own account beside him. */
export async function isPromoManager(
  db: { query: (sql: string, p?: unknown[]) => Promise<{ rows: any[] }> },
  who: string
): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1 FROM promo_managers m JOIN users u ON lower(u.username) = m.username WHERE u.telegram_id::text = $1`,
    [who]
  )
  return rows.length > 0
}

/** What this turn is about: of its topic, the one said longest ago; a lesson when all of ours are fresh. */
export function choose(
  n: number,
  at: number,
  said: ReadonlyMap<string, number>,
  lessons: readonly Lesson[]
): Subject {
  const topic = topicAt(n)
  const old = (id: string) => at - (said.get(id) ?? 0) >= REPEAT_DAYS * DAY
  const mine = SUBJECTS.filter(x => x.topic === topic)
  // Every other turn of the language is a lesson, so its own words do not run out.
  const lesson = () => {
    const l =
      lessons.find(x => !said.has(`lesson:${x.p}`)) ??
      lessons.find(x => old(`lesson:${x.p}`))
    return l && lessonSubject(l)
  }
  const fresh = mine.find(x => old(x.id))
  if (topic === 't27') {
    const first = n % 4 === 2 ? lesson() : undefined
    const other = first ?? fresh ?? lesson()
    if (other) return other
  }
  return (
    fresh ??
    [...mine].sort((a, b) => (said.get(a.id) ?? 0) - (said.get(b.id) ?? 0))[0]
  )
}

async function plan(d: PromoDeps, owner: string, now: number) {
  const { rows } = await d.db.query(
    `SELECT at::text AS at, subject FROM promo_posts WHERE owner = $1 ORDER BY at`,
    [owner]
  )
  const has = new Set(rows.map(r => Number(r.at)))
  const said = new Map<string, number>()
  for (const r of rows) said.set(r.subject, Number(r.at))
  const lessons = await (d.lessons ?? siteLessons)()
  for (let i = 0; i < PLAN_DAYS; i++)
    for (const s of slotsOf(now + i * DAY)) {
      if (s.at <= now || has.has(s.at)) continue
      const x = choose(s.n, s.at, said, lessons)
      said.set(x.id, s.at)
      await d.db.query(
        `INSERT INTO promo_posts (owner, at, kind, subject, body)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
        [
          owner,
          s.at,
          s.kind,
          x.id,
          JSON.stringify({
            topic: x.topic,
            slides: x.slides,
            text: x.text,
            to: x.to,
          }),
        ]
      )
    }
}

const linkOf = (id: number, from: 'telegram' | 'instagram') =>
  `${APP}/api/promo/go?p=${id}${from === 'instagram' ? '&s=ig' : ''}`

/** The address behind a counted link, with where it came from. Pure. */
export function target(
  to: string,
  x: {
    id: number
    kind: string
    subject: string
    from: 'telegram' | 'instagram'
  }
): string {
  const u = new URL(to)
  if (/(^|\.)t27\.ai$/.test(u.hostname))
    u.searchParams.set('utm_medium', x.kind)
  return tagged(u.toString(), x.from, {
    campaign: x.subject,
    content: `promo-${x.id}`,
  })
}

interface Row {
  id: number
  owner: string
  at: string
  kind: PromoKind
  subject: string
  body: {
    topic: keyof typeof BUTTON
    slides: PromoSlide[]
    text: string
    to: string
  }
  state: string
  went: { place: string; title: string; id?: number | string; error?: string }[]
}

const mediaOf = async (db: Db, subject: string, kind: PromoKind) =>
  (
    await db.query(
      `SELECT bytes FROM promo_media WHERE subject = $1 AND kind = $2 AND look = ${LOOK} ORDER BY n`,
      [subject, kind]
    )
  ).rows.map(r => r.bytes as Buffer)

/** One row to all its places. It is taken first, so two clocks never send one thing. */
export async function sendRow(
  d: PromoDeps,
  id: number,
  owner: string
): Promise<Row | null> {
  const { rows } = await d.db.query(
    `UPDATE promo_posts SET state = 'sending', changed_at = now()
      WHERE id = $1 AND owner = $2 AND state = 'planned' RETURNING *`,
    [id, owner]
  )
  const row = rows[0] as Row | undefined
  if (!row) return null
  const st = (
    await d.db.query(`SELECT * FROM promo_state WHERE owner = $1`, [owner])
  ).rows[0]
  const media = await mediaOf(d.db, row.subject, row.kind)
  const went: Row['went'] = []
  const end = async (state: string) => {
    await d.db.query(
      `UPDATE promo_posts SET state = $2, went = $3, changed_at = now() WHERE id = $1`,
      [id, state, JSON.stringify(went)]
    )
    return { ...row, state, went }
  }
  if (media.length < PARTS[row.kind]) {
    went.push({ place: '', title: '', error: 'no_media' })
    return end('skipped')
  }
  const attempt = async (
    place: string,
    title: string,
    job: () => Promise<number | string>
  ) => {
    try {
      went.push({ place, title, id: await job() })
    } catch (e) {
      went.push({ place, title, error: nameOfError(e) })
    }
  }
  const letter = {
    text: row.kind === 'story' ? row.body.slides[0].t : row.body.text,
    link: linkOf(id, 'telegram'),
    button: BUTTON[row.body.topic],
    media,
  }
  if (row.kind === 'post')
    for (const p of (st?.places ?? []) as Place[])
      await attempt(p.id, p.title, () => d.telegram.post(owner, p.id, letter))
  else if (st?.stories)
    await attempt('story', 'Telegram', () => d.telegram.story(owner, letter))
  if (st?.instagram) {
    const today = await d.db.query(
      `SELECT count(*)::int AS n FROM promo_posts, jsonb_array_elements(went) w
        WHERE owner = $1 AND changed_at > now() - interval '1 day'
          AND w->>'place' = 'instagram' AND w->>'error' IS NULL`,
      [owner]
    )
    if (Number(today.rows[0]?.n) < INSTAGRAM_A_DAY_MAX)
      await attempt('instagram', 'Instagram', () =>
        d.instagram.publish(
          owner,
          row.kind,
          media.map(
            (_, n) =>
              `${APP}/api/promo/media?s=${encodeURIComponent(row.subject)}&k=${row.kind}&n=${n}`
          ),
          `${row.body.text}\n\nt27.ai`
        )
      )
  }
  if (!went.length) return end('skipped')
  return end(went.some(w => !w.error) ? 'sent' : 'failed')
}

/** One turn of the clock. */
export async function promoTick(d: PromoDeps): Promise<void> {
  await tables(d.db)
  const now = (d.now ?? Date.now)()
  // A service that died in the middle of a sending cannot say whether it went.
  await d.db.query(
    `UPDATE promo_posts SET state = 'unknown' WHERE state = 'sending' AND changed_at < now() - interval '15 minutes'`
  )
  const { rows } = await d.db.query(
    `SELECT owner, told::text AS told FROM promo_state WHERE running`
  )
  for (const { owner, told } of rows) {
    await plan(d, owner, now)
    await d.db.query(
      `UPDATE promo_posts SET state = 'skipped', went = '[{"place":"","title":"","error":"late"}]'
        WHERE owner = $1 AND state = 'planned' AND at < $2`,
      [owner, now - LATE_MAX_MIN * 60_000]
    )
    const due = await d.db.query(
      `SELECT id FROM promo_posts WHERE owner = $1 AND state = 'planned' AND at <= $2 ORDER BY at LIMIT 1`,
      [owner, now]
    )
    for (const r of due.rows) await sendRow(d, r.id, owner)
    const today = new Date(now).toISOString().slice(0, 10)
    if (d.tell && told !== today && now % DAY > 6 * 3_600_000) {
      await d.db.query(`UPDATE promo_state SET told = $2 WHERE owner = $1`, [
        owner,
        today,
      ])
      await d.tell(owner, await digest(d.db, owner, now)).catch(() => undefined)
    }
  }
  // Films are heavy: one that is in no plan any more is taken again when needed.
  await d.db.query(
    `DELETE FROM promo_media m WHERE kind = 'story' AND made_at < now() - interval '3 days'
       AND NOT EXISTS (SELECT 1 FROM promo_posts p WHERE p.subject = m.subject AND p.kind = 'story' AND p.state = 'planned')`
  )
}

const moscow = (at: number) =>
  new Date(at + 3 * 3_600_000).toISOString().slice(11, 16)
async function digest(db: Db, owner: string, now: number): Promise<string> {
  const [clicks, next] = [
    await db.query(
      `SELECT coalesce(sum(c.n), 0)::int AS n FROM promo_clicks c JOIN promo_posts p ON p.id = c.post
        WHERE p.owner = $1 AND c.day = current_date - 1`,
      [owner]
    ),
    await db.query(
      `SELECT at::text AS at, kind, body FROM promo_posts
        WHERE owner = $1 AND state = 'planned' AND at BETWEEN $2 AND $3 ORDER BY at`,
      [owner, now, now + DAY]
    ),
  ]
  return [
    `Продвижение. Вчера по ссылкам перешли: ${clicks.rows[0].n}.`, // cyrillic-ok
    'Сегодня выйдет (время московское):', // cyrillic-ok
    ...next.rows.map(
      r =>
        `${moscow(Number(r.at))} ${r.kind === 'story' ? 'сторис' : 'пост'}: ${r.body.slides[0].t}` // cyrillic-ok
    ),
  ].join('\n')
}

async function view(d: PromoDeps, owner: string, admin: boolean) {
  const now = (d.now ?? Date.now)()
  await plan(d, owner, now)
  const { db } = d
  const st = (
    await db.query(`SELECT * FROM promo_state WHERE owner = $1`, [owner])
  ).rows[0]
  const { rows } = await db.query(
    `SELECT p.id, p.at::text AS at, p.kind, p.subject, p.body, p.state, p.went,
            coalesce((SELECT sum(n)::int FROM promo_clicks c WHERE c.post = p.id), 0) AS clicks,
            (SELECT count(*)::int FROM promo_media m WHERE m.subject = p.subject AND m.kind = p.kind AND m.look = ${LOOK}) AS parts
       FROM promo_posts p WHERE p.owner = $1 AND p.at > $2 ORDER BY p.at`,
    [owner, now - 7 * DAY]
  )
  return {
    ok: true,
    running: st?.running === true,
    places: st?.places ?? [],
    stories: st?.stories !== false,
    instagram: {
      on: st?.instagram === true,
      account: await d.instagram.account(owner),
    },
    admin,
    managers: admin
      ? (
          await db.query(`SELECT username FROM promo_managers ORDER BY 1`)
        ).rows.map(r => r.username)
      : [],
    links: Object.fromEntries(
      (
        await db.query(`SELECT bot, url FROM promo_links WHERE owner = $1`, [
          owner,
        ])
      ).rows.map(r => [r.bot, r.url])
    ),
    plan: rows.map(r => ({
      id: r.id,
      at: Number(r.at),
      kind: r.kind,
      subject: r.subject,
      topic: r.body.topic,
      slides: r.body.slides,
      text: r.body.text,
      state: r.state,
      went: (r.went as Row['went']).map(({ title, error }) => ({
        title,
        error,
      })),
      clicks: r.clicks,
      filmed: r.parts >= PARTS[r.kind as PromoKind],
    })),
  }
}

/** For MCP and for the agent: the same plan in few words, reading only. */
export async function promoStatus(d: PromoDeps, owner: string) {
  await tables(d.db)
  const v = await view(d, owner, false)
  return {
    running: v.running,
    places: (v.places as Place[]).map(p => p.title),
    stories: v.stories,
    instagram: v.instagram,
    clicks: v.plan.reduce((n, p) => n + p.clicks, 0),
    plan: v.plan.map(p => ({
      when: new Date(p.at).toISOString(),
      kind: p.kind,
      subject: p.subject,
      title: p.slides[0].t,
      state: p.state,
      filmed: p.filmed,
      clicks: p.clicks,
      ...(p.went.some(w => w.error)
        ? { errors: p.went.filter(w => w.error) }
        : {}),
    })),
  }
}

const TYPES = { post: 'image/jpeg', story: 'video/mp4' } as const

export async function handlePromo(
  req: IncomingMessage,
  res: ServerResponse,
  d: PromoDeps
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
  const url = new URL(req.url ?? '/', 'http://x')
  const q = url.searchParams
  await tables(db)

  // ---- open: a counted link, a picture
  if (url.pathname === '/api/promo/go') {
    const id = Number(q.get('p'))
    const row = Number.isSafeInteger(id)
      ? (
          await db.query(
            `SELECT id, owner, kind, subject, body FROM promo_posts WHERE id = $1`,
            [id]
          )
        ).rows[0]
      : null
    if (row && req.method === 'GET')
      await db.query(
        `INSERT INTO promo_clicks (post) VALUES ($1) ON CONFLICT (post, day) DO UPDATE SET n = promo_clicks.n + 1`,
        [id]
      )
    let to = 'https://t27.ai/'
    if (row) {
      const bot = /^https:\/\/t\.me\/(\w+)/
        .exec(row.body.to)?.[1]
        ?.toLowerCase()
      const own = bot
        ? (
            await db.query(
              `SELECT url FROM promo_links WHERE owner = $1 AND bot = $2`,
              [row.owner, bot]
            )
          ).rows[0]?.url
        : null
      to =
        own ??
        target(row.body.to, {
          id,
          kind: row.kind,
          subject: row.subject,
          from: q.get('s') === 'ig' ? 'instagram' : 'telegram',
        })
    }
    res.writeHead(302, {
      Location: to,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    })
    res.end()
    return true
  }
  const subject = String(q.get('s') ?? '')
  const kind = q.get('k') === 'story' ? 'story' : 'post'
  const n = Number(q.get('n') ?? 0)
  const media = url.pathname === '/api/promo/media'
  if (media && req.method === 'GET') {
    const m = (
      await db.query(
        `SELECT bytes, type FROM promo_media WHERE subject = $1 AND kind = $2 AND n = $3`,
        [subject, kind, n]
      )
    ).rows[0]
    if (!m) return json(404, { ok: false, error: 'no_media' })
    res.writeHead(200, {
      'Content-Type': m.type,
      'Content-Length': m.bytes.length,
      'Cache-Control': 'public, max-age=3600',
    })
    res.end(m.bytes)
    return true
  }

  // ---- a person's own factory
  const owner = d.who(req)
  if (!owner) return json(401, { ok: false, error: 'unauthorized' })
  const admin = await d.isAdmin(owner)
  if (!admin && !(await isPromoManager(db, owner)))
    return json(403, { ok: false, error: 'managers_only' })

  if (media && req.method === 'PUT') {
    const known = await db.query(
      `SELECT 1 FROM promo_posts WHERE owner = $1 AND subject = $2 AND kind = $3 LIMIT 1`,
      [owner, subject, kind]
    )
    if (!known.rows.length || !(n >= 0 && n < PARTS[kind]))
      return json(400, { ok: false, error: 'subject' })
    const parts: Buffer[] = []
    let size = 0
    for await (const p of req) {
      size += (p as Buffer).length
      if (size > MEDIA_MAX) return json(413, { ok: false, error: 'long' })
      parts.push(p as Buffer)
    }
    const bytes = Buffer.concat(parts)
    const right =
      kind === 'story'
        ? bytes.subarray(4, 8).toString('latin1') === 'ftyp'
        : bytes[0] === 0xff && bytes[1] === 0xd8
    if (!right) return json(400, { ok: false, error: 'not a jpeg or an mp4' })
    // Pictures are shared by all factories; only an admin takes one anew.
    await db.query(
      `INSERT INTO promo_media (subject, kind, n, type, bytes, look) VALUES ($1, $2, $3, $4, $5, ${LOOK})
       ON CONFLICT (subject, kind, n) DO UPDATE SET bytes = EXCLUDED.bytes, look = EXCLUDED.look, made_at = now()
       ${admin ? '' : 'WHERE promo_media.look < EXCLUDED.look'}`,
      [subject, kind, n, TYPES[kind], bytes]
    )
    return json(200, { ok: true })
  }
  if (req.method === 'GET') {
    if (q.has('places'))
      try {
        return json(200, { ok: true, places: await d.telegram.places(owner) })
      } catch (e) {
        return json(200, { ok: false, error: nameOfError(e) })
      }
    return json(200, await view(d, owner, admin))
  }
  if (req.method !== 'POST') return json(405, { ok: false, error: 'method' })
  let raw = ''
  for await (const p of req) {
    raw += p
    if (raw.length > 60_000) return json(413, { ok: false, error: 'long' })
  }
  let b: Record<string, any> = {}
  try {
    b = Object(JSON.parse(raw))
  } catch {
    // Answered below: nothing to do.
  }
  const id = Number(b.id)
  const name = String(b.name ?? '')
    .replace(/^@/, '')
    .toLowerCase()
  switch (b.do) {
    case 'start': {
      const wanted = new Set(
        (Array.isArray(b.places) ? b.places : []).map(String)
      )
      // Names and rights come from Telegram, not from the page.
      const places = wanted.size
        ? (await d.telegram.places(owner))
            .filter(p => wanted.has(p.id))
            .slice(0, PLACES_MAX)
        : []
      if (!places.length && !b.stories && !b.instagram)
        return json(400, { ok: false, error: 'places' })
      await db.query(
        `INSERT INTO promo_state (owner, running, places, stories, instagram, started_at)
         VALUES ($1, true, $2, $3, $4, now())
         ON CONFLICT (owner) DO UPDATE SET running = true, places = $2, stories = $3, instagram = $4, started_at = now()`,
        [
          owner,
          JSON.stringify(places),
          b.stories === true,
          b.instagram === true,
        ]
      )
      break
    }
    case 'pause':
      await db.query(
        `UPDATE promo_state SET running = false WHERE owner = $1`,
        [owner]
      )
      break
    case 'now': {
      const st = (
        await db.query(`SELECT running FROM promo_state WHERE owner = $1`, [
          owner,
        ])
      ).rows[0]
      if (!st?.running) return json(409, { ok: false, error: 'start first' })
      const row = await sendRow(d, id, owner)
      if (!row) return json(409, { ok: false, error: 'already went' })
      break
    }
    case 'skip':
      await db.query(
        `UPDATE promo_posts SET state = 'skipped' WHERE id = $1 AND owner = $2 AND state = 'planned'`,
        [id, owner]
      )
      break
    case 'text': {
      const text = String(b.text ?? '')
        .trim()
        .slice(0, 900)
      if (!text) return json(400, { ok: false, error: 'text' })
      await db.query(
        `UPDATE promo_posts SET body = jsonb_set(body, '{text}', to_jsonb($3::text))
          WHERE id = $1 AND owner = $2 AND state = 'planned'`,
        [id, owner, text]
      )
      break
    }
    case 'manager':
      if (!admin) return json(403, { ok: false, error: 'admins_only' })
      if (!/^[a-z][a-z0-9_]{3,31}$/.test(name))
        return json(400, { ok: false, error: 'name' })
      if (b.off === true)
        await db.query(`DELETE FROM promo_managers WHERE username = $1`, [name])
      else
        await db.query(
          `INSERT INTO promo_managers (username, added_by) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [name, owner]
        )
      break
    case 'join':
      if (!/^\w{4,32}$/.test(name))
        return json(400, { ok: false, error: 'name' })
      try {
        const link = await d.telegram.join(owner, name)
        await db.query(
          `INSERT INTO promo_links (owner, bot, url) VALUES ($1, $2, $3) ON CONFLICT (owner, bot) DO UPDATE SET url = $3`,
          [owner, name, link]
        )
      } catch (e) {
        return json(200, { ok: false, error: nameOfError(e) })
      }
      break
    default:
      return json(400, { ok: false, error: 'do' })
  }
  return json(200, await view(d, owner, admin))
}
