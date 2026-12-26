/**
 *   POST /api/onboarding/step   {step, state, note?}   the app reports the person's own step
 *   GET  /api/onboarding/next                          the step the person left open
 *   GET  /api/onboarding/soul?lang=ru                  the first draft of the person's own SOUL.md
 *   GET  /api/onboarding/map?days=&admins=1            admins: the heat map and who stands where
 *   POST /api/onboarding/call   {id} | {step}          admins: call one person, or all of a step
 *
 * A person reports only about themselves: the id comes from the session or the
 * Mini App signature, never from the body.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  CALL_AT_ONCE_MAX,
  MAP_DAYS,
  MAP_DAYS_MAX,
  ROAD_STEPS,
} from '../spec/onboarding-road.gen'
import { doorId } from '../../../packages/vibee-atoms/src/welcome-doors'
import { callFor, callPerson } from './calls'
import { collect, draftOf } from './soul-draft'
import {
  readRoad,
  roadMap,
  stepOf,
  whyNotCalled,
  writeRoad,
  type Db,
  type Person,
} from './road'

export interface RoadDeps {
  db: Db
  who: (req: IncomingMessage) => string | null
  isAdmin: (id: string) => Promise<boolean>
  call?: typeof callPerson
  collect?: typeof collect
  now?: () => number
}

const MAX_BODY = 4096 // t27-plumbing: a transport bound on a three-field body

async function bodyOf(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > MAX_BODY) return {}
  }
  try {
    return (JSON.parse(raw || '{}') ?? {}) as Record<string, unknown>
  } catch {
    return {}
  }
}

/** The map with names, as the page and the MCP tool both read it. */
export async function mapFor(
  db: Db,
  days = MAP_DAYS as number,
  withAdmins = false,
  now = Date.now(),
  door: unknown = null
) {
  const span = Math.min(Math.max(1, Math.round(days) || MAP_DAYS), MAP_DAYS_MAX)
  const map = roadMap(await readRoad(db, span), withAdmins, doorId(door))
  const ids = map.standing.map(p => p.id)
  const names = new Map<string, any>()
  if (ids.length) {
    try {
      const { rows } = await db.query(
        'SELECT * FROM users WHERE telegram_id::text = ANY($1)',
        [ids]
      )
      for (const u of rows) names.set(String(u.telegram_id), u)
    } catch {
      // Names are a help, not the map.
    }
  }
  return {
    days: span,
    ...map,
    texts: Object.fromEntries(ROAD_STEPS.map(s => [s, callFor(s, 'ru').text])),
    standing: map.standing.map(p => {
      const u = names.get(p.id)
      return {
        ...p,
        name:
          [u?.first_name, u?.last_name].filter(Boolean).join(' ') || undefined,
        username: u?.username || undefined,
        wait: whyNotCalled(p, now),
      }
    }),
  }
}

export async function callMany(
  deps: RoadDeps,
  people: Person[]
): Promise<{ sent: number; no_chat: number; failed: number; waiting: number }> {
  const now = deps.now?.() ?? Date.now()
  const out = { sent: 0, no_chat: 0, failed: 0, waiting: 0 }
  let tried = 0
  for (const p of people) {
    if (whyNotCalled(p, now) || tried >= CALL_AT_ONCE_MAX) {
      out.waiting += 1
      continue
    }
    tried += 1
    const r = await (deps.call ?? callPerson)(deps.db, p.id, p.step)
    out[r] += 1
    if (r === 'sent')
      await writeRoad(deps.db, p.id, 'road_called', { step: p.step })
  }
  return out
}

export async function handleRoad(
  req: IncomingMessage,
  res: ServerResponse,
  deps: RoadDeps
): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://x')
  if (!url.pathname.startsWith('/api/onboarding/')) return false
  const json = (code: number, body: unknown) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(body))
    return true
  }
  const who = deps.who(req)
  if (!who) return json(401, { ok: false, error: 'unauthorized' })
  const door = `${req.method} ${url.pathname.slice('/api/onboarding/'.length)}`

  if (door === 'POST step') {
    const said = stepOf(await bodyOf(req))
    if (!said) return json(400, { ok: false, error: 'unknown_step' })
    const admin = await deps.isAdmin(who)
    await writeRoad(deps.db, who, `road_${said.state}`, {
      step: said.step,
      ...(said.note ? { note: said.note } : {}),
      ...(said.door ? { door: said.door } : {}),
      ...(admin ? { admin: true } : {}),
    })
    return json(200, { ok: true })
  }

  if (door === 'GET next') {
    const map = roadMap(await readRoad(deps.db, MAP_DAYS_MAX, who), true)
    const open = map.standing[0]
    return json(200, {
      ok: true,
      step: open?.step ?? null,
      index: open ? ROAD_STEPS.indexOf(open.step) + 1 : null,
      total: ROAD_STEPS.length,
    })
  }

  if (door === 'GET soul') {
    const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'ru'
    const facts = await (deps.collect ?? collect)(deps.db, who)
    return json(200, { ok: true, ...draftOf(facts, lang) })
  }

  if (door === 'GET map' || door === 'POST call') {
    if (!(await deps.isAdmin(who)))
      return json(403, { ok: false, error: 'admins_only' })
    if (door === 'GET map')
      return json(200, {
        ok: true,
        ...(await mapFor(
          deps.db,
          Number(url.searchParams.get('days')) || undefined,
          url.searchParams.get('admins') === '1',
          deps.now?.(),
          url.searchParams.get('door')
        )),
      })
    const b = await bodyOf(req)
    const { standing } = roadMap(
      await readRoad(deps.db, MAP_DAYS_MAX),
      false,
      doorId(b.door)
    )
    const chosen = b.id
      ? standing.filter(p => p.id === String(b.id))
      : standing.filter(p => p.step === b.step)
    if (!b.id && !b.step) return json(400, { ok: false, error: 'id_or_step' })
    return json(200, { ok: true, ...(await callMany(deps, chosen)) })
  }
  return json(404, { ok: false, error: 'not_found' })
}
