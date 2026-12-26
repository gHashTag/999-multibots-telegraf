/**
 * WHERE PEOPLE STAND ON THE WELCOME ROAD.
 *
 * Owner, 2026-12-26: a heat map of the onboarding -- on which screen people
 * stopped, and a way to call them on. The numbers and the closed lists are in
 * automation/onboarding-road.t27.
 *
 * The rows go into `user_events`, the bot's funnel table in this same
 * database, as `road_<state>` with the step in `detail`. So the start of the
 * way (the bot's /start, the menu, the club card, the invoice) and the road in
 * the app are read from one place, and the map has a past on its first day.
 *
 * `roadMap` is pure: rows in, map out.
 */
import {
  BOT_EVENTS,
  CALLS_MAX,
  CALL_QUIET_HOURS,
  ROAD_STATES,
  ROAD_STEPS,
  STUCK_AFTER_MIN,
} from '../spec/onboarding-road.gen'
import {
  doorId,
  type DoorId,
} from '../../../packages/vibee-atoms/src/welcome-doors'
import { USER_EVENTS_TABLE_SQL } from '../agent/user-events'

export type RoadStep = (typeof ROAD_STEPS)[number]
export type RoadState = (typeof ROAD_STATES)[number]

export interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}

export interface EventRow {
  telegram_id: string
  event: string
  step: string | null
  note?: string | null
  door?: string | null
  admin?: string | null
  at: string | Date
}

const LAST = ROAD_STEPS.length - 1
const at = (step: string | null) =>
  (ROAD_STEPS as readonly string[]).indexOf(String(step))

/** What the app said, or null when it is not on the lists. */
export function stepOf(raw: unknown): {
  step: RoadStep
  state: RoadState
  note?: string
  door?: DoorId
} | null {
  const r = (raw ?? {}) as Record<string, unknown>
  if (at(String(r.step)) < 0) return null
  if (!(ROAD_STATES as readonly unknown[]).includes(r.state)) return null
  const note = typeof r.note === 'string' ? r.note.slice(0, 80) : ''
  const door = doorId(r.door)
  return {
    step: r.step as RoadStep,
    state: r.state as RoadState,
    ...(note ? { note } : {}),
    ...(door ? { door } : {}),
  }
}

export interface Person {
  id: string
  step: RoadStep
  since: string
  trouble?: string
  calls: number
  calledAt?: string
  admin: boolean
  /** The entrance the person came through last. */
  door: DoorId
}

export interface RoadMap {
  steps: Array<{
    step: RoadStep
    seen: number
    done: number
    /** People whose road stops here: seen, not done, and nothing after it. */
    here: number
    trouble: number
    /** Half of those who did the step needed no more than this. */
    medianSeconds: number | null
  }>
  bot: Array<{ event: string; people: number }>
  standing: Person[]
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}

/** `rows` in the order of time. Admins walk the road to test it: they are kept out of the counts. */
export function roadMap(
  rows: EventRow[],
  withAdmins = false,
  door: DoorId | null = null
): RoadMap {
  type Walk = {
    seen: Map<number, number>
    done: Map<number, number>
    trouble: Map<number, string>
    far: number
    last: number
    calls: number
    calledAt: number
    admin: boolean
    door: DoorId
  }
  const walks = new Map<string, Walk>()
  const bot = new Map<string, Set<string>>()
  for (const r of rows) {
    const id = String(r.telegram_id)
    const t = new Date(r.at).getTime()
    if ((BOT_EVENTS as readonly string[]).includes(r.event)) {
      const set = bot.get(r.event) ?? new Set<string>()
      bot.set(r.event, set.add(id))
      continue
    }
    const w: Walk = walks.get(id) ?? {
      seen: new Map(),
      done: new Map(),
      trouble: new Map(),
      far: -1,
      last: 0,
      calls: 0,
      calledAt: 0,
      admin: false,
      door: 't27',
    }
    walks.set(id, w)
    if (r.admin === 'true') w.admin = true
    w.door = doorId(r.door) ?? w.door
    if (r.event === 'road_called') {
      w.calls += 1
      w.calledAt = t
      continue
    }
    const i = at(r.step)
    if (i < 0) continue
    w.last = Math.max(w.last, t)
    if (r.event === 'road_trouble') w.trouble.set(i, r.note || 'error')
    else if (r.event === 'road_seen') {
      if (!w.seen.has(i)) w.seen.set(i, t)
      w.far = Math.max(w.far, i)
    } else if (r.event === 'road_done') {
      if (!w.done.has(i)) w.done.set(i, t)
      w.trouble.delete(i)
      w.far = Math.max(w.far, i)
    }
  }
  const people = [...walks].filter(
    ([, w]) =>
      w.far >= 0 && (withAdmins || !w.admin) && (!door || w.door === door)
  )
  // The last card is the end itself: seeing it is having arrived.
  const stops = (w: Walk) => (w.far === LAST ? -1 : w.far)
  const steps = ROAD_STEPS.map((step, i) => {
    const seen = people.filter(([, w]) => w.seen.has(i) || w.done.has(i))
    const done = people.filter(
      ([, w]) => w.done.has(i) || (i === LAST && w.seen.has(i))
    )
    return {
      step,
      seen: seen.length,
      done: done.length,
      here: people.filter(([, w]) => stops(w) === i).length,
      trouble: people.filter(([, w]) => w.trouble.has(i)).length,
      medianSeconds: median(
        done
          .filter(([, w]) => w.seen.has(i) && w.done.has(i))
          .map(([, w]) =>
            Math.max(0, Math.round((w.done.get(i)! - w.seen.get(i)!) / 1000))
          )
      ),
    }
  })
  return {
    steps,
    bot: BOT_EVENTS.map(event => ({
      event,
      people: bot.get(event)?.size ?? 0,
    })),
    standing: people
      .filter(([, w]) => stops(w) >= 0)
      .map(([id, w]) => ({
        id,
        step: ROAD_STEPS[w.far],
        since: new Date(w.last).toISOString(),
        ...(w.trouble.has(w.far) ? { trouble: w.trouble.get(w.far) } : {}),
        calls: w.calls,
        ...(w.calledAt ? { calledAt: new Date(w.calledAt).toISOString() } : {}),
        admin: w.admin,
        door: w.door,
      }))
      .sort((a, b) => b.since.localeCompare(a.since)),
  }
}

/** Why this person is not called now, or null when they may be. */
export function whyNotCalled(p: Person, now: number): string | null {
  if (now - Date.parse(p.since) < STUCK_AFTER_MIN * 60_000) return 'on_the_step'
  if (p.calls >= CALLS_MAX) return 'called_enough'
  if (p.calledAt && now - Date.parse(p.calledAt) < CALL_QUIET_HOURS * 3_600_000)
    return 'called_today'
  return null
}

let ready = false
export function forgetRoadTableForTests(): void {
  ready = false
}

export async function writeRoad(
  db: Db,
  id: string,
  event: string,
  detail: Record<string, unknown>
): Promise<void> {
  if (!ready) {
    await db.query(USER_EVENTS_TABLE_SQL)
    ready = true
  }
  await db.query(
    `INSERT INTO user_events (telegram_id, event, detail) VALUES ($1, $2, $3)`,
    [id, event, JSON.stringify(detail)]
  )
}

export async function readRoad(
  db: Db,
  days: number,
  id?: string
): Promise<EventRow[]> {
  if (!ready) {
    await db.query(USER_EVENTS_TABLE_SQL)
    ready = true
  }
  const events = [
    'road_seen',
    'road_done',
    'road_skipped',
    'road_trouble',
    'road_called',
    ...(id ? [] : BOT_EVENTS),
  ]
  const { rows } = await db.query(
    `SELECT telegram_id, event, detail->>'step' AS step, detail->>'note' AS note,
            detail->>'admin' AS admin, detail->>'door' AS door, created_at AS at
       FROM user_events
      WHERE event = ANY($1) AND created_at > now() - make_interval(days => $2)
        ${id ? 'AND telegram_id = $3' : ''}
      ORDER BY created_at, id`,
    id ? [events, days, id] : [events, days]
  )
  return rows as EventRow[]
}
