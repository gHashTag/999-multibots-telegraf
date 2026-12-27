/**
 * WHERE A PASSPORT LIVES, AND HOW IT IS TAKEN APART.
 *
 * THE FILES ARE IN POSTGRES, NOT ON THE SHELF. `/s3/<key>` serves every
 * picture and sound to anyone holding the link (src/lib/shelf-access.ts, rule
 * 1), and a passport's face and voice are for their owner only. A row has an
 * owner to compare with, and deleting the row deletes the bytes.
 *
 * Every statement names the owner in its WHERE. The two reads that do not are
 * the public page's, and those go through `publicPassport`, which answers only
 * what the person switched on.
 */
import { createHmac, randomBytes } from 'node:crypto'
import {
  CONSENT_SCOPES,
  CONSENT_VERSION,
  NUMBER_TRIES,
  PAUSED_HIDES_MEDIA,
  STEPS,
} from '../../../packages/vibee-atoms/src/spec/digital-passport.gen'
import {
  passportNumberFrom,
  passportStatus,
  passportStepState,
  type PassportStatus,
  type PassportStep,
  type PassportStepState,
} from '../../../packages/vibee-atoms/src/digital-passport'
import type { TelegramIdentity } from './telegram-identity'

export type Row = Record<string, unknown>

export type Pool = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }>
}

export type FileKind = 'avatar' | 'face' | 'voice'
export type ConsentKind = 'voice' | 'face'
/** A leave that holds no data of its own: given on the film, seen and taken back in the passport. */
export type AnyConsent = ConsentKind | 'voiceover'

export interface StoredFile {
  bytes: Buffer
  mime: string
}

const ready = new WeakMap<Pool, Promise<void>>()

/** Create the tables on first use, like every other table of this service. */
export function ensurePassportTables(pool: Pool): Promise<void> {
  let p = ready.get(pool)
  if (!p) {
    p = (async () => {
      // The privacy columns default to false here as well: a row written by
      // any other hand starts closed.
      await pool.query(`
        CREATE TABLE IF NOT EXISTS digital_passports (
          telegram_id  text PRIMARY KEY,
          number       text NOT NULL UNIQUE,
          public_token text NOT NULL UNIQUE,
          issued_at    timestamptz NOT NULL DEFAULT now(),
          paused       boolean NOT NULL DEFAULT false,
          is_public    boolean NOT NULL DEFAULT false,
          show_face    boolean NOT NULL DEFAULT false,
          show_voice   boolean NOT NULL DEFAULT false
        )`)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS passport_files (
          telegram_id text NOT NULL,
          kind        text NOT NULL,
          mime        text NOT NULL,
          bytes       bytea NOT NULL,
          created_at  timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (telegram_id, kind)
        )`)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS passport_consents (
          id          bigserial PRIMARY KEY,
          telegram_id text NOT NULL,
          kind        text NOT NULL,
          scope       text NOT NULL,
          version     int NOT NULL,
          granted_at  timestamptz NOT NULL DEFAULT now(),
          revoked_at  timestamptz
        )`)
      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS passport_consents_one_live
          ON passport_consents (telegram_id, kind) WHERE revoked_at IS NULL`)
      await pool.query(`
        CREATE TABLE IF NOT EXISTS passport_identity (
          telegram_id text PRIMARY KEY,
          name        text NOT NULL,
          username    text,
          photo_url   text,
          copied_url  text
        )`)
      // The SOUL belongs to the agent tools (soul_get, soul_edit); this is
      // their table, named here so a first visit can read it.
      await pool.query(`
        CREATE TABLE IF NOT EXISTS user_soul (
          telegram_id text PRIMARY KEY,
          content     text NOT NULL,
          updated_at  timestamptz NOT NULL DEFAULT now()
        )`)
    })().catch(e => {
      ready.delete(pool)
      throw e
    })
    ready.set(pool, p)
  }
  return p
}

/* ---- identity ------------------------------------------------------------ */

export async function rememberTelegramIdentity(
  pool: Pool,
  who: TelegramIdentity
): Promise<void> {
  await ensurePassportTables(pool)
  await pool.query(
    `INSERT INTO passport_identity (telegram_id, name, username, photo_url)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (telegram_id) DO UPDATE
        SET name = EXCLUDED.name,
            username = EXCLUDED.username,
            photo_url = EXCLUDED.photo_url`,
    [who.id, who.name, who.username, who.photoUrl]
  )
}

/** Copy the Telegram avatar once per link, so the card needs no Telegram. */
export async function copyTelegramAvatar(
  pool: Pool,
  owner: string,
  fetchPhoto: (link: string) => Promise<Buffer | null>,
  mimeOf: (bytes: Buffer) => string | undefined
): Promise<void> {
  const r = await pool.query(
    `SELECT photo_url, copied_url FROM passport_identity WHERE telegram_id = $1`,
    [owner]
  )
  const row = r.rows[0]
  if (!row?.photo_url || row.photo_url === row.copied_url) return
  const bytes = await fetchPhoto(String(row.photo_url))
  const mime = bytes && mimeOf(bytes)
  if (!bytes || !mime) return
  await saveFile(pool, owner, 'avatar', { bytes, mime })
  await pool.query(
    `UPDATE passport_identity SET copied_url = $2 WHERE telegram_id = $1`,
    [owner, row.photo_url]
  )
}

/* ---- the passport itself ------------------------------------------------- */

/**
 * The person's row, issued on the first visit.
 *
 * The number is a keyed digest: without the key, trying every Telegram id
 * against a printed number proves nothing. It is stored, so changing the key
 * later does not renumber anybody.
 */
export async function issuePassport(
  pool: Pool,
  owner: string,
  key: Buffer
): Promise<Row> {
  await ensurePassportTables(pool)
  for (let attempt = 0; attempt < NUMBER_TRIES; attempt += 1) {
    const mine = await pool.query(
      `SELECT * FROM digital_passports WHERE telegram_id = $1`,
      [owner]
    )
    if (mine.rows[0]) return mine.rows[0]
    const digest = createHmac('sha256', key)
      .update(`${owner}:${attempt}`)
      .digest()
    // DO NOTHING covers both races: this person in a second tab, and another
    // person who already holds this number -- the next attempt draws again.
    await pool.query(
      `INSERT INTO digital_passports (telegram_id, number, public_token)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [owner, passportNumberFrom(digest), randomBytes(16).toString('hex')]
    )
  }
  const last = await pool.query(
    `SELECT * FROM digital_passports WHERE telegram_id = $1`,
    [owner]
  )
  if (!last.rows[0]) throw new Error('no free passport number')
  return last.rows[0]
}

export type PassportSettings = Partial<
  Record<'paused' | 'is_public' | 'show_face' | 'show_voice', boolean>
>

export async function saveSettings(
  pool: Pool,
  owner: string,
  s: PassportSettings
): Promise<void> {
  await pool.query(
    `UPDATE digital_passports
        SET paused     = COALESCE($2, paused),
            is_public  = COALESCE($3, is_public),
            show_face  = COALESCE($4, show_face),
            show_voice = COALESCE($5, show_voice)
      WHERE telegram_id = $1`,
    [
      owner,
      s.paused ?? null,
      s.is_public ?? null,
      s.show_face ?? null,
      s.show_voice ?? null,
    ]
  )
}

/* ---- files and consents -------------------------------------------------- */

export async function saveFile(
  pool: Pool,
  owner: string,
  kind: FileKind,
  file: StoredFile
): Promise<void> {
  await pool.query(
    `INSERT INTO passport_files (telegram_id, kind, mime, bytes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (telegram_id, kind) DO UPDATE
        SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes, created_at = now()`,
    [owner, kind, file.mime, file.bytes]
  )
}

export async function readFile(
  pool: Pool,
  owner: string,
  kind: FileKind
): Promise<StoredFile | null> {
  const r = await pool.query(
    `SELECT mime, bytes FROM passport_files
      WHERE telegram_id = $1 AND kind = $2`,
    [owner, kind]
  )
  const row = r.rows[0]
  return row ? { mime: String(row.mime), bytes: row.bytes as Buffer } : null
}

export async function grantConsent(
  pool: Pool,
  owner: string,
  kind: ConsentKind
): Promise<void> {
  await pool.query(
    `INSERT INTO passport_consents (telegram_id, kind, scope, version)
     VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
    [owner, kind, CONSENT_SCOPES[STEPS.indexOf(kind)], CONSENT_VERSION]
  )
}

export async function consentOf(
  pool: Pool,
  owner: string,
  kind: ConsentKind
): Promise<Row | null> {
  const r = await pool.query(
    `SELECT id FROM passport_consents
      WHERE telegram_id = $1 AND kind = $2 AND revoked_at IS NULL`,
    [owner, kind]
  )
  return r.rows[0] ?? null
}

/* ---- reading it back ----------------------------------------------------- */

export interface PassportFacts {
  number: string
  token: string
  issued_at: string
  status: PassportStatus
  paused: boolean
  name: string
  username: string | null
  is_public: boolean
  show_face: boolean
  show_voice: boolean
  photo: 'face' | 'avatar' | null
  has_avatar: boolean
  steps: Array<{
    id: PassportStep
    state: PassportStepState
    at: string | null
  }>
  soul: string | null
  /** A clone made by the bot. It is not the sample this page plays. */
  voice_cloned: boolean
  consents: Array<{
    kind: AnyConsent
    scope: string
    granted_at: string
    revoked_at: string | null
  }>
}

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null)

/** A table another service owns may not exist in this environment. */
async function rowsOrNone(
  pool: Pool,
  sql: string,
  params: unknown[]
): Promise<Row[]> {
  try {
    return (await pool.query(sql, params)).rows
  } catch (e) {
    if ((e as { code?: string }).code === '42P01') return []
    throw e
  }
}

const voiceColumns = ['voice_id_elevenlabs', 'voice_id'] as const

/** Which voice pointers this person's `users` rows hold, by column name. */
async function clonedVoiceColumns(
  pool: Pool,
  owner: string
): Promise<string[]> {
  // SELECT * for the reason clone-readiness.ts gives: naming a column that an
  // environment does not have would fail the whole read.
  const rows = await rowsOrNone(
    pool,
    `SELECT * FROM users WHERE telegram_id::text = $1`,
    [owner]
  )
  return voiceColumns.filter(c => rows.some(r => r[c]))
}

export async function passportFacts(
  pool: Pool,
  row: Row
): Promise<PassportFacts> {
  const owner = String(row.telegram_id)
  const [who, files, soul, consents, columns, clones] = await Promise.all([
    pool.query(
      `SELECT name, username FROM passport_identity WHERE telegram_id = $1`,
      [owner]
    ),
    pool.query(
      `SELECT kind, created_at FROM passport_files WHERE telegram_id = $1`,
      [owner]
    ),
    pool.query(
      `SELECT content, updated_at FROM user_soul WHERE telegram_id = $1`,
      [owner]
    ),
    pool.query(
      `SELECT kind, scope, granted_at, revoked_at FROM passport_consents
        WHERE telegram_id = $1 ORDER BY granted_at DESC, id DESC`,
      [owner]
    ),
    clonedVoiceColumns(pool, owner),
    rowsOrNone(pool, `SELECT 1 FROM lead_voices WHERE lead_id = $1 LIMIT 1`, [
      owner,
    ]),
  ])
  const text = String(soul.rows[0]?.content ?? '')
  const added: Record<string, string | null> = {
    soul: text.trim() ? iso(soul.rows[0].updated_at) : null,
  }
  for (const f of files.rows) added[String(f.kind)] = iso(f.created_at)
  const live = new Set(
    consents.rows.filter(c => !c.revoked_at).map(c => String(c.kind))
  )
  const steps = STEPS.map(id => ({
    id,
    at: added[id] ?? null,
    state: passportStepState(id, {
      hasData: Boolean(added[id]),
      consent: live.has(id),
    }),
  }))
  const done = (id: PassportStep) =>
    steps.some(s => s.id === id && s.state === 'ready')
  return {
    number: String(row.number),
    token: String(row.public_token),
    issued_at: iso(row.issued_at) as string,
    paused: Boolean(row.paused),
    status: passportStatus({
      soul: done('soul'),
      voice: done('voice'),
      face: done('face'),
      paused: Boolean(row.paused),
    }),
    name: String(who.rows[0]?.name ?? ''),
    username: (who.rows[0]?.username as string | null) ?? null,
    is_public: Boolean(row.is_public),
    show_face: Boolean(row.show_face),
    show_voice: Boolean(row.show_voice),
    photo: done('face') ? 'face' : added.avatar ? 'avatar' : null,
    has_avatar: Boolean(added.avatar),
    steps,
    soul: text.trim() ? text : null,
    voice_cloned: columns.length > 0 || clones.length > 0,
    consents: consents.rows.map(c => ({
      kind: c.kind as AnyConsent,
      scope: String(c.scope),
      granted_at: iso(c.granted_at) as string,
      revoked_at: iso(c.revoked_at),
    })),
  }
}

/* ---- the public page ----------------------------------------------------- */

/**
 * What a stranger with the link may know, or null when the page is off.
 *
 * Built field by field (spec PUBLIC_FIELDS) instead of by removing fields from
 * the owner's answer: a fact added there later stays private by default.
 */
export async function publicPassport(pool: Pool, token: string) {
  await ensurePassportTables(pool)
  const r = await pool.query(
    `SELECT * FROM digital_passports WHERE public_token = $1 AND is_public`,
    [token]
  )
  if (!r.rows[0]) return null
  const f = await passportFacts(pool, r.rows[0])
  const media = !(f.paused && PAUSED_HIDES_MEDIA)
  const shows = (id: ConsentKind, on: boolean) =>
    media && on && f.steps.some(s => s.id === id && s.state === 'ready')
  return {
    owner: String(r.rows[0].telegram_id),
    card: {
      number: f.number,
      name: f.name,
      username: f.username,
      status: f.status,
      issued_at: f.issued_at,
      face: shows('face', f.show_face),
      voice: shows('voice', f.show_voice),
    },
  }
}

/* ---- taking it apart ----------------------------------------------------- */

/**
 * Remove one step's data everywhere this service keeps it.
 *
 * Voice and face also leave the places outside the passport that point at the
 * same person: the bot's voice pointers, clones trained from their notes, and
 * the avatar photos of the profile. The switch that showed the file goes off
 * with it, so a new file is never public without being asked about.
 */
export async function eraseStep(
  pool: Pool,
  owner: string,
  step: PassportStep
): Promise<void> {
  if (step === 'soul') {
    await pool.query(`DELETE FROM user_soul WHERE telegram_id = $1`, [owner])
    return
  }
  await pool.query(
    `DELETE FROM passport_files WHERE telegram_id = $1 AND kind = $2`,
    [owner, step]
  )
  if (step === 'voice') {
    await saveSettings(pool, owner, { show_voice: false })
    for (const column of await clonedVoiceColumns(pool, owner))
      await pool.query(
        `UPDATE users SET ${column} = NULL WHERE telegram_id::text = $1`,
        [owner]
      )
    await rowsOrNone(pool, `DELETE FROM lead_voices WHERE lead_id = $1`, [
      owner,
    ])
    return
  }
  await saveSettings(pool, owner, { show_face: false })
  await rowsOrNone(
    pool,
    `DELETE FROM assets WHERE telegram_id::text = $1 AND type = 'avatar_photo'`,
    [owner]
  )
}

/** Withdrawing a consent removes what it allowed, then closes it. */
export async function revokeConsent(
  pool: Pool,
  owner: string,
  kind: AnyConsent
): Promise<void> {
  if (kind !== 'voiceover') await eraseStep(pool, owner, kind)
  await pool.query(
    `UPDATE passport_consents SET revoked_at = now()
      WHERE telegram_id = $1 AND kind = $2 AND revoked_at IS NULL`,
    [owner, kind]
  )
}

/** Everything, the passport row last: a failure half-way can be repeated. */
export async function erasePassport(pool: Pool, owner: string): Promise<void> {
  for (const step of STEPS) await eraseStep(pool, owner, step)
  for (const table of [
    'passport_files',
    'passport_consents',
    'passport_identity',
    'digital_passports',
  ])
    await pool.query(`DELETE FROM ${table} WHERE telegram_id = $1`, [owner])
}
