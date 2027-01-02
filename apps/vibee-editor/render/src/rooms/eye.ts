/**
 * THE SIGHT OF BUILDER (automation/room-eye.t27).
 *
 * The browser of a member opens the page in a sealed frame, photographs it at
 * two widths and measures it. Here the picture is read by our vision model when
 * this server has one, everything is written down, and Builder gets it as data:
 * right away when its own page is wrong, and with its next question otherwise.
 *
 * No page of a room is ever opened on the server itself.
 */
import { FENCES } from './parts'
import { askVision, visionConfig } from '../agent/media-vision'
import type {
  EyeLook,
  EyeShot,
  EyeView,
} from '../../../packages/vibee-atoms/src/room-eye'
import * as SPEC from '../../../packages/vibee-atoms/src/spec/room-eye.gen'
import {
  isWrong,
  noChange,
  sendsBack,
} from '../../../packages/vibee-atoms/src/spec/room-eye.logic'

interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export type ReadShot = (shot: string) => Promise<string | null>

export const ensureEyeTable = (db: Db) =>
  db.query(
    `CREATE TABLE IF NOT EXISTS team_room_looks (
       room TEXT NOT NULL REFERENCES team_rooms(id) ON DELETE CASCADE,
       rev INT NOT NULL, round INT NOT NULL DEFAULT 0, by_builder BOOLEAN NOT NULL DEFAULT FALSE,
       look TEXT, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (room, rev))`
  )

/** Builder wrote this revision: the next look at it may come back to it. */
export const expectLook = (db: Db, room: string, rev: number, round: number) =>
  db.query(
    `INSERT INTO team_room_looks (room, rev, round, by_builder) VALUES ($1, $2, $3, TRUE)
     ON CONFLICT (room, rev) DO NOTHING`,
    [room, rev, round]
  )

export async function lastLook(db: Db, room: string): Promise<EyeLook | null> {
  const { rows } = await db.query(
    `SELECT look FROM team_room_looks WHERE room = $1 AND look IS NOT NULL ORDER BY rev DESC LIMIT 1`,
    [room]
  )
  return rows[0] ? (JSON.parse(rows[0].look) as EyeLook) : null
}

const line = (raw: unknown, max: number) =>
  String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
const lines = (raw: unknown) =>
  (Array.isArray(raw) ? raw : [])
    .slice(0, SPEC.LIST_MAX)
    .map(x => line(x, SPEC.TEXT_MAX))
const count = (raw: unknown) => Math.max(0, Math.round(Number(raw) || 0))

/** What came from a browser, cut to what the law allows; null when it is no look. */
export function cleanViews(raw: unknown): EyeShot[] | null {
  if (!Array.isArray(raw)) return null
  const views = raw
    .filter(v => (SPEC.WIDTHS as readonly number[]).includes(Number(v?.width)))
    .slice(0, SPEC.WIDTHS.length)
    .map(v => ({
      width: Number(v.width) as EyeShot['width'],
      errors: lines(v.errors),
      over: count(v.over),
      small: lines(v.small),
      empty: v.empty === true,
      words: line(v.words, SPEC.WORDS_MAX),
      changed: v.changed === null ? null : count(v.changed),
      shot:
        typeof v.shot === 'string' &&
        v.shot.length <= SPEC.SHOT_MAX &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.shot)
          ? v.shot
          : null,
    }))
  return views.length ? views : null
}

const LOOK_PROMPT =
  'This is a phone screenshot of a web page. In at most five short sentences: what is on it, what overlaps, is cut off or cannot be read, and what looks broken. Name only what you see.'
/** Our vision model, or null when this server has none: then nobody claims to have seen the picture. */
export const readShot: ReadShot = async shot => {
  const v = visionConfig()
  if (!v) return null
  try {
    return await askVision(
      v,
      LOOK_PROMPT,
      [shot],
      SPEC.VISION_MS,
      SPEC.VISION_TOKENS,
      'live'
    )
  } catch {
    return null
  }
}

const wrongView = (v: EyeView) =>
  isWrong(v.errors.length, v.over, v.small.length, v.empty)

/** Writes one look down. `back` says that Builder has to mend its page, `round` which time it is. */
export async function takeLook(
  db: Db,
  room: string,
  rev: number,
  shots: EyeShot[],
  read: ReadShot
): Promise<{ look: EyeLook; back: boolean; round: number } | null> {
  const wrong = shots.some(wrongView)
  const views = shots.map(({ shot: _, ...v }) => v)
  const first: EyeLook = { rev, views, seen: null, wrong }
  // One look for one revision: the second browser that has the room open changes nothing.
  const { rows } = await db.query(
    `INSERT INTO team_room_looks (room, rev, look) VALUES ($1, $2, $3)
     ON CONFLICT (room, rev) DO UPDATE SET look = EXCLUDED.look, at = now()
       WHERE team_room_looks.look IS NULL
     RETURNING round::int, by_builder`,
    [room, rev, JSON.stringify(first)]
  )
  if (!rows[0]) return null
  await db.query(
    `DELETE FROM team_room_looks WHERE room = $1 AND rev <= $2
        AND at < now() - interval '1 day'`,
    [room, rev - SPEC.LOOKS_KEEP]
  )
  const day = await db.query(
    `SELECT count(*)::int AS n FROM team_room_looks
      WHERE room = $1 AND at > now() - interval '1 day'`,
    [room]
  )
  const phone =
    day.rows[0].n <= SPEC.READS_A_DAY && shots.find(s => s.shot)?.shot
  const said = phone ? await read(phone) : null
  const look = { ...first, seen: said ? line(said, SPEC.WORDS_MAX) : null }
  if (look.seen)
    await db.query(
      `UPDATE team_room_looks SET look = $3 WHERE room = $1 AND rev = $2`,
      [room, rev, JSON.stringify(look)]
    )
  const round = Number(rows[0].round) || 0
  return {
    look,
    back: sendsBack(rows[0].by_builder === true, wrong, round),
    round,
  }
}

/** A look in words, for Builder. */
export function lookWords(look: EyeLook): string {
  const view = (v: EyeView) =>
    [
      `at ${v.width}px:`,
      v.empty ? 'the page is EMPTY.' : `a person reads "${v.words}".`,
      v.errors.length ? `Errors: ${v.errors.join(' | ')}.` : 'No errors.',
      v.over > SPEC.OVER_PX
        ? `It slides sideways by ${v.over}px.`
        : 'It fits the width.',
      v.small.length
        ? `Smaller than ${SPEC.TOUCH_PX}px to press: ${v.small.join(' | ')}.`
        : '',
      v.changed !== null && noChange(true, v.changed)
        ? 'NOTHING CHANGED on the screen since the look before.'
        : '',
    ]
      .filter(Boolean)
      .join(' ')
  return [
    `Revision ${look.rev} of the page, photographed and measured:`,
    ...look.views.map(view),
    look.seen
      ? `The vision model says about the phone picture: ${look.seen}`
      : 'Nobody read the picture itself: you know the measures only, so do not say that it looks good.',
  ]
    .join('\n')
    .replace(FENCES, '(')
}
