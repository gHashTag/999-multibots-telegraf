/**
 * Auth routes for the native client.
 *
 * Three endpoints, and deliberately not four: exchange, refresh, logout. There
 * is no "register" — identity comes from Telegram, and a person who has a
 * Telegram account already exists to us.
 *
 * WHY THE EXCHANGE TAKES initData RATHER THAN AN OIDC CODE, FOR NOW.
 *
 * The full OIDC flow needs the app to open a Telegram authorization page and
 * our server to swap the resulting code as a confidential client. That is
 * worth building and is designed in #820. But it is also several days of work
 * on both sides, and until it exists the native app has no way in at all —
 * it is stuck holding an agent key typed in by hand.
 *
 * initData is a signature we ALREADY verify, on every mini-app request, with
 * an implementation that has tests. Accepting it here means: open the mini-app
 * once inside Telegram, and the session it hands back works in the native app
 * for sixty days. No new trust, no new crypto, no key typed by a person.
 *
 * The OIDC path lands beside this one later; both mint the same session, so
 * nothing downstream changes when it does.
 */

import { notifySignIn, safeDeviceName } from './src/auth/notify-sign-in'
import { sendToTelegram } from './src/auth/telegram-sender'
import { record } from './src/hive/journal'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { пуститьВход, allowPerKey } from './src/entry-throttle'
import {
  clearedRefreshCookie,
  isSecureRequest,
  readRefreshCookie,
  refreshCookie,
  wantsCookieTransport,
} from './src/auth/refresh-cookie'
import crypto from 'node:crypto'
import {
  verifyTelegramInitData,
  verifyTelegramLoginWidget,
  type VerifiedTelegramWidgetUser,
} from './auth'
import {
  signAccessToken,
  issueRefreshToken,
  rotateRefreshToken,
  verifyAppSession,
  digest,
  revokeNow,
  markNotBefore,
  markGameNotBefore,
  signGameToken,
  GAME_AUDIENCES,
  GAME_TOKEN_TTL_SECONDS,
  SESSION_TUNING,
  SessionError,
} from './session'
import { rememberTelegramIdentity } from './src/passport/store'
import { identityFromTelegramUser } from './src/passport/telegram-identity'
import { countInitDataBot } from './src/auth/initdata-bot-counts'
import {
  ensureAuthTables,
  refreshStore,
  revokeAllFamiliesOf,
  setNotBefore,
  setGameNotBefore,
  signedOutSince,
  pairingCodeSignedOut,
  issuePairingCode,
  claimPairingCode,
  PAIRING,
} from './session-store'

/**
 * Digits from `randomInt`, not from `Math.random`. How many — PAIRING.DIGITS.
 *
 * `Math.random` is seeded predictably enough that a stream of its output can
 * be extrapolated; that is fine for shuffling a playlist and disqualifying for
 * anything someone would want to guess. `randomInt` draws from the same source
 * as key material and has no modulo bias.
 */
function mintPairingCode(): string {
  /*
   * ДИАПАЗОН ВЫВОДИТСЯ ИЗ ДЛИНЫ, А НЕ ЗАДАН ОТДЕЛЬНО.
   *
   * Здесь стояло `randomInt(0, 1_000_000)` с добавлением нулей до
   * `PAIRING.DIGITS`. Пока цифр было шесть, всё сходилось. Стоило поднять
   * длину до восьми ради стойкости — и генератор молча продолжил бы выдавать
   * миллион значений, дополняя их нулями: восемь цифр на экране, энтропия
   * прежняя. Косметика вместо защиты, и заметить это можно было бы только
   * посчитав.
   *
   * Теперь верхняя граница — производная от длины: разойтись они не могут.
   */
  const верх = 10 ** PAIRING.DIGITS
  return String(crypto.randomInt(0, верх)).padStart(PAIRING.DIGITS, '0')
}

/**
 * Both ways in produce the SAME session — one function, called twice.
 *
 * Written as a helper rather than copied because the two paths differ only in
 * how identity was proved, and everything after that must not drift. A second
 * copy is where the refresh row quietly stops being written, and the symptom
 * lands weeks later as "the app logs itself out".
 */
async function mintSession(
  pool: Pick<PoolClient, 'query'>,
  telegramId: string,
  body: Record<string, unknown>,
  /** How the person proved who they are; stored on the session row. */
  kind: SessionKind,
  /**
   * Отпечаток подписанной строки, по которой входят.
   *
   * Передаётся только для initData: она живёт сутки и предъявляется столько
   * раз, сколько захочет предъявляющий. Без этого КАЖДОЕ предъявление заводило
   * новую независимую семью на шестьдесят дней — суточный пропуск превращался
   * в двухмесячный, во множестве несвязанных копий.
   *
   * Для кода спаривания и подписи виджета отпечаток не нужен: первый
   * одноразовый по своей записи, вторая — по первичному ключу
   * `app_widget_assertions`.
   */
  отпечатокЗапуска?: string, // cyrillic-ok: existing parameter
  /**
   * The token is about to be written into the HttpOnly jar (a Login Widget
   * sign-in with cookie transport). Recorded in the same INSERT that creates
   * it, so it cannot be lost to a failed follow-up write (fourth review).
   */
  toJar = false
): Promise<Minted> {
  let sessionId: string = crypto.randomUUID()
  let familyId: string = crypto.randomUUID()
  const dkt = deviceThumbprint(body)
  const refresh = issueRefreshToken()

  /*
   * ПОВТОР ПО ТОЙ ЖЕ СТРОКЕ — ТА ЖЕ СЕМЬЯ, А НЕ ВТОРАЯ РЯДОМ.
   *
   * Запрет повтора здесь был бы ошибкой того же рода, что гашение семьи за
   * гонку вкладок: initData выдаётся на ЗАПУСК, а входов внутри запуска может
   * быть больше одного — повтор после обрыва сети, второе окно. Поэтому не
   * «нельзя дважды», а «дважды — то же самое».
   *
   * Живой сессии может уже не быть (человек вышел, семью погасили). Тогда
   * заводим новую и переписываем отображение: иначе повторный вход по ещё
   * действующей initData возвращал бы токены к погашенной семье, то есть
   * мёртвые.
   */
  if (отпечатокЗапуска) {
    const было = await pool.query(
      `SELECT f.family_id, f.session_id
         FROM app_launch_families f
         JOIN app_sessions s ON s.id = f.session_id
        WHERE f.assertion_hash = $1 AND s.revoked_at IS NULL
        LIMIT 1`,
      [отпечатокЗапуска]
    )
    if (было.rows.length) {
      familyId = String(было.rows[0].family_id)
      sessionId = String(было.rows[0].session_id)
      await pool.query(
        `INSERT INTO app_refresh_tokens (token_hash, family_id, session_id, expires_at)
         VALUES ($1, $2, $3, $4)`,
        [refresh.hash, familyId, sessionId, refresh.expiresAt.toISOString()]
      )
      return {
        response: {
          access_token: signAccessToken({
            telegramId,
            sessionId,
            deviceKeyThumbprint: dkt,
          }),
          refresh_token: refresh.token,
          expires_in: SESSION_TUNING.ACCESS_TTL_SECONDS,
          telegram_id: telegramId,
        },
        sessionId,
      }
    }
  }

  await pool.query(
    `INSERT INTO app_sessions (id, telegram_id, device_pubkey, device_name, family_id, kind)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [sessionId, telegramId, dkt, String(body.device_name ?? ''), familyId, kind]
  )
  await pool.query(
    `INSERT INTO app_refresh_tokens (token_hash, family_id, session_id, expires_at, to_jar)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      refresh.hash,
      familyId,
      sessionId,
      refresh.expiresAt.toISOString(),
      toJar && kind === 'web',
    ]
  )
  if (отпечатокЗапуска) {
    // cyrillic-ok: existing parameter
    await pool.query(
      `INSERT INTO app_launch_families (assertion_hash, telegram_id, family_id, session_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (assertion_hash) DO UPDATE
         SET family_id = EXCLUDED.family_id,
             session_id = EXCLUDED.session_id,
             telegram_id = EXCLUDED.telegram_id,
             created_at = now()`,
      [отпечатокЗапуска, telegramId, familyId, sessionId]
    )
  }

  return {
    response: {
      access_token: signAccessToken({
        telegramId,
        sessionId,
        deviceKeyThumbprint: dkt,
      }),
      refresh_token: refresh.token,
      expires_in: SESSION_TUNING.ACCESS_TTL_SECONDS,
      telegram_id: telegramId,
    },
    sessionId,
  }
}

/** What a sign-in minted: the JSON for the client, and the session it made. */
type Minted = { response: Record<string, unknown>; sessionId: string }

/**
 * How a session's person proved who they are, stored in app_sessions.kind:
 *   web    -- Login Widget, verified with the one login bot (BOT_TOKEN_12);
 *   launch -- Mini App initData at /api/auth/telegram, from ANY accepted bot;
 *   app    -- a pairing code, issued at pair/start for initData from any
 *             accepted bot.
 * Rows minted before the column existed read 'legacy'.
 */
type SessionKind = 'web' | 'launch' | 'app'

/**
 * Undo a session this request just minted, because the person signed out
 * everywhere after the credential it rests on was issued (session-store.ts
 * signedOutSince). In the database, and at once in this process.
 */
async function revokeMinted(
  pool: Pick<PoolClient, 'query'>,
  sessionId: string
): Promise<void> {
  await pool.query(
    `UPDATE app_sessions SET revoked_at = now()
      WHERE id = $1 AND revoked_at IS NULL`,
    [sessionId]
  )
  await pool.query(
    `UPDATE app_refresh_tokens SET revoked_at = now()
      WHERE session_id = $1 AND revoked_at IS NULL`,
    [sessionId]
  )
  revokeNow(sessionId)
}

function refuseSignedOut(res: ServerResponse): true {
  json(res, 401, {
    error: 'auth_signed_out_everywhere',
    detail:
      'this sign-in rests on a credential issued before sign-out everywhere; sign in again',
  })
  return true
}

/** auth_date of an initData string that verifyTelegramInitData accepted. */
function authDateOf(initData: string): number {
  return Number(new URLSearchParams(initData).get('auth_date'))
}

class StaleWidgetProfileAssertion extends Error {}
class ReplayedWidgetAssertion extends Error {}

/** Persist only identity attributes covered by Telegram's widget HMAC. */
async function syncVerifiedWidgetProfileWithClient(
  client: PoolClient,
  user: VerifiedTelegramWidgetUser
): Promise<void> {
  const telegramId = String(user.id)
  const username =
    user.username && /^[A-Za-z0-9_]{5,32}$/.test(user.username)
      ? user.username
      : null
  const displayName = [user.first_name, user.last_name]
    .filter(Boolean)
    .join(' ')
    .slice(0, 256)
  const photoUrl = user.photo_url?.slice(0, 512) || null
  await client.query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id serial PRIMARY KEY,
        telegram_id text,
        username text,
        display_name text,
        bio text DEFAULT '',
        avatar_url text,
        cover_url text,
        social_links jsonb DEFAULT '[]',
        is_public boolean DEFAULT TRUE,
        is_verified boolean DEFAULT FALSE,
        telegram_auth_date bigint NOT NULL DEFAULT 0,
        created_at timestamptz DEFAULT now()
      )`)
  await client.query(
    `ALTER TABLE profiles
         ADD COLUMN IF NOT EXISTS telegram_auth_date bigint NOT NULL DEFAULT 0`
  )
  // Legacy data can contain duplicate rows for the same Telegram owner.
  // Repairing those inside this transaction makes the idempotent index safe
  // and prevents one old duplicate from breaking every future browser login.
  await client.query(
    `DELETE FROM profiles p USING profiles q
        WHERE p.telegram_id = q.telegram_id AND p.id < q.id`
  )
  await client.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS profiles_tg_uniq ON profiles (telegram_id)`
  )

  // Make legacy username ownership deterministic before installing the
  // invariant. The most recently authenticated row wins; id is only a
  // stable tie-breaker for rows that predate telegram_auth_date.
  await client.query(`
      WITH ranked AS (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY LOWER(username)
                 ORDER BY telegram_auth_date DESC, id DESC
               ) AS position
          FROM profiles
         WHERE username IS NOT NULL AND username <> ''
      )
      UPDATE profiles p
         SET username = NULL
        FROM ranked r
       WHERE p.id = r.id AND r.position > 1`)
  await client.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_uniq
         ON profiles (LOWER(username))
      WHERE username IS NOT NULL AND username <> ''`
  )

  // Serialize both one owner's replays and claims for one normalized
  // username. A unique index prevents duplicate committed state; these
  // locks additionally let us compare auth_date before changing ownership.
  // The order is fixed for every caller to avoid lock-order inversions.
  if (username) {
    await client.query(
      `SELECT pg_advisory_xact_lock(hashtext('username:' || LOWER($1)))`,
      [username]
    )
  }
  await client.query(
    `SELECT pg_advisory_xact_lock(hashtext('telegram:' || $1))`,
    [telegramId]
  )

  const existing = await client.query(
    `SELECT telegram_id, username, telegram_auth_date
         FROM profiles
        WHERE telegram_id = $1
           OR ($2::text IS NOT NULL AND LOWER(username) = LOWER($2))
        FOR UPDATE`,
    [telegramId, username]
  )
  const own = existing.rows.find(row => String(row.telegram_id) === telegramId)
  const conflict = existing.rows.find(
    row => String(row.telegram_id) !== telegramId
  )
  const incomingAuthDate = user.auth_date
  if (
    Number(own?.telegram_auth_date || 0) > incomingAuthDate ||
    Number(conflict?.telegram_auth_date || 0) >= incomingAuthDate
  ) {
    throw new StaleWidgetProfileAssertion('stale Telegram profile assertion')
  }

  if (username) {
    // A Telegram username has one current owner. A freshly HMAC-verified
    // payload wins over stale local rows. All displacement and installation
    // happens in the same transaction, so a failure cannot leave it ownerless.
    await client.query(
      `UPDATE profiles SET username = NULL
          WHERE LOWER(username) = LOWER($1) AND telegram_id <> $2`,
      [username, telegramId]
    )
    await client.query(
      `UPDATE users SET username = NULL
          WHERE LOWER(username) = LOWER($1) AND telegram_id::text <> $2`,
      [username, telegramId]
    )
  }

  const updated = await client.query(
    `UPDATE users SET username = $2, first_name = $3
        WHERE telegram_id::text = $1 RETURNING id`,
    [telegramId, username, displayName]
  )
  if (!updated.rows.length) {
    await client.query(
      `INSERT INTO users (telegram_id, username, first_name)
         VALUES ($1, $2, $3)`,
      [telegramId, username, displayName]
    )
  }

  const saved = await client.query(
    `INSERT INTO profiles (
         telegram_id, username, display_name, avatar_url, telegram_auth_date
       )
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (telegram_id)
       DO UPDATE SET username = EXCLUDED.username,
                     display_name = EXCLUDED.display_name,
                     avatar_url = COALESCE(EXCLUDED.avatar_url, profiles.avatar_url),
                     telegram_auth_date = EXCLUDED.telegram_auth_date
             WHERE profiles.telegram_auth_date <= EXCLUDED.telegram_auth_date
       RETURNING telegram_id`,
    [telegramId, username, displayName, photoUrl, incomingAuthDate]
  )
  if (!saved.rows.length)
    throw new StaleWidgetProfileAssertion('stale Telegram profile assertion')
}

export async function syncVerifiedWidgetProfile(
  pool: Pool,
  user: VerifiedTelegramWidgetUser
): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await syncVerifiedWidgetProfileWithClient(client, user)
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

async function mintWidgetSession(
  pool: Pool,
  user: VerifiedTelegramWidgetUser,
  body: Record<string, unknown>,
  /** The reply will carry the token in the HttpOnly jar (mintSession). */
  toJar = false
): Promise<Minted> {
  const assertion = String(body.hash || '')
  const assertionHash = digest(`telegram-widget:${assertion}`)
  const telegramId = String(user.id)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const consumed = await client.query(
      `INSERT INTO app_widget_assertions (assertion_hash, telegram_id)
       VALUES ($1, $2)
       ON CONFLICT (assertion_hash) DO NOTHING
       RETURNING assertion_hash`,
      [assertionHash, telegramId]
    )
    if (!consumed.rows.length) throw new ReplayedWidgetAssertion()
    await syncVerifiedWidgetProfileWithClient(client, user)
    const session = await mintSession(
      client,
      telegramId,
      body,
      'web',
      undefined,
      toJar
    )
    await client.query('COMMIT')
    return session
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

/**
 * Keep every auth failure inside the HTTP boundary.
 *
 * Node's HTTP server ignores the Promise returned by an async request
 * callback. Without this wrapper a database error after the initial pool
 * check becomes an unhandled rejection and can terminate the whole process.
 * The response is deliberately constant and never serializes the exception.
 */
export async function handleAuthRouteSafely(
  req: IncomingMessage,
  res: ServerResponse,
  getPool: () => Pool
): Promise<boolean> {
  try {
    return await handleAuthRoute(req, res, getPool)
  } catch {
    console.error('[auth] request failed')
    if (res.headersSent) {
      res.destroy()
      return true
    }
    json(res, 503, { error: 'authentication service unavailable' })
    return true
  }
}

/**
 * telegram_id из УЖЕ ПРОВЕРЕННОЙ строки initData.
 *
 * `verifiedTelegramId` в auth.ts берёт строку из запроса; здесь она приходит
 * телом, поэтому разбор тот же, а источник другой. Дублирование намеренно
 * маленькое и держится рядом с местом использования: вынести его в auth.ts
 * значило бы дать соседям функцию, читающую тело чужого запроса.
 */
function verifiedTelegramIdFrom(initData: string): string | null {
  if (!verifyTelegramInitData(initData).ok) return null
  try {
    const raw = new URLSearchParams(initData).get('user')
    if (!raw) return null
    const id = JSON.parse(raw)?.id
    return id != null ? String(id) : null
  } catch {
    return null
  }
}

/**
 * Which bot's token verified an initData, as a journal note: `bot <id>`.
 *
 * WHY IT IS RECORDED. Both initData doors below accept a signature from ANY
 * token in auth.ts botTokens() and, until this note, left no trace of which
 * one. Narrowing that set to the bots that really launch the app must be done
 * from evidence, not from memory: a restriction written blind locks out
 * whoever signs in through the bot nobody remembered. Nothing about which
 * tokens are accepted changes here.
 *
 * WHY DIGITS ONLY. The id is the part of a token before the colon -- the bot's
 * own public user id. Everything after the colon is the secret.
 * `verifyTelegramInitData` returns `token.split(':')[0]`, and for a token
 * pasted without its colon that is the WHOLE secret. So only a plain run of
 * digits is written; anything else becomes `bot unknown`.
 */
function signedByBot(botId: string | undefined): string {
  return /^\d{1,20}$/.test(botId ?? '') ? `bot ${botId}` : 'bot unknown'
}

/**
 * Why a Login Widget sign-in was refused, as a class. Only the class reaches
 * the journal and the console; the verifier's own text stays in the response.
 */
type WidgetRefusal =
  | 'rate'
  | 'malformed'
  | 'signature'
  | 'expired'
  | 'unconfigured'
  | 'replay'
  | 'stale'
  | 'signed-out'

function widgetRefusalOf(reason: string): WidgetRefusal {
  if (reason === 'widget signature mismatch') return 'signature'
  if (reason === 'widget authorization is expired') return 'expired'
  if (reason === 'login bot token is not configured') return 'unconfigured'
  return 'malformed'
}

let widgetRateNotedAt = 0

/**
 * A refused Login Widget sign-in: one console line and one journal row with no
 * subject. Before verification nobody is known, and after it the row is the
 * keeper's business rather than a note in the person's own feed (the journal
 * shows a subjectless event to keepers only). `signature` is attention: a
 * payload that fails the HMAC is somebody trying.
 *
 * A 429 costs its sender nothing, and a row per 429 would turn a flood into
 * database writes, so rate refusals are noted at most once a minute.
 */
function noteWidgetRefused(pool: Pool, reason: WidgetRefusal): void {
  if (reason === 'rate') {
    const now = Date.now()
    if (now - widgetRateNotedAt < 60_000) return
    widgetRateNotedAt = now
  }
  console.warn(`[widget] outcome=refused reason=${reason}`)
  void record(pool, {
    kind: 'sign-in-refused',
    what: `widget: ${reason}`,
    severity: reason === 'signature' ? 'attention' : 'normal',
  })
}

/**
 * Numeric ids of the bots whose initData may mint a game token.
 *
 * Read on every call, like the bot tokens in auth.ts, so a change needs no
 * restart. Anything that is not a plain run of digits is ignored. Empty means
 * no bot is trusted yet: the list is to be built from the observed bot ids
 * (sign-in journal notes and the per-request counters), not from memory.
 */
function launchBotIds(): string[] {
  return (process.env.LAUNCH_BOT_IDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(s => /^\d{1,20}$/.test(s))
}

/**
 * Game tokens one person may mint per limiter window (60 s). The game renews
 * about every four minutes per frame; ten leaves room for several tabs and
 * retries and still stops a loop from minting thousands.
 */
const GAME_TOKENS_PER_WINDOW = 10

/**
 * The only Origin that may ask for a game token: the player, which holds the
 * person's credential (a Login Widget session or Telegram initData) and hands
 * the game its token by postMessage, from Hive's frame or the bridge page. The
 * game's own origin must never hold that credential, so it is refused here.
 * A non-browser client can send any Origin; this narrows browsers only.
 */
const PLAYER_ORIGIN = 'https://app.t27.ai'

type PairingIdentity =
  /*
   * `issuedAt` is when the proof itself was issued, in seconds: the initData's
   * auth_date, or the browser session's iat. "Sign out everywhere" is checked
   * against it. Reading auth_date off an EMPTY initData on the Bearer door gave
   * 0, and anybody who had ever pressed "sign out everywhere" was refused a
   * code for good, however fresh the session presenting the request.
   */
  | { ok: true; telegramId: string; issuedAt: number }
  | { ok: false; reason?: string }

const PAIRING_IDENTITY_FAILURE = Object.freeze({
  error: 'identity_not_verified',
  detail: 'подтверждённый вход не принят',
  hint: 'откройте Mini App через @t27ai_bot и повторите',
})

/**
 * Pairing accepts either proof the server already trusts: fresh Telegram
 * initData inside the Mini App, or a server-signed browser session minted
 * after Login Widget verification. The account id is derived from that proof
 * and is never accepted from client JSON.
 */
function pairingIdentity(
  req: IncomingMessage,
  initData: string
): PairingIdentity {
  if (initData) {
    const verification = verifyTelegramInitData(initData)
    const telegramId = verifiedTelegramIdFrom(initData)
    return verification.ok && telegramId
      ? { ok: true, telegramId, issuedAt: authDateOf(initData) }
      : { ok: false, reason: verification.reason }
  }

  const authorization = String(req.headers.authorization ?? '')
  if (authorization.startsWith('Bearer ')) {
    try {
      const claims = verifyAppSession(authorization.slice(7).trim())
      return { ok: true, telegramId: claims.sub, issuedAt: claims.iat }
    } catch {
      return { ok: false }
    }
  }

  return { ok: false }
}

type PoolClient = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>
  release: () => void
}

type Pool = {
  query: PoolClient['query']
  connect: () => Promise<PoolClient>
}

function json(res: ServerResponse, code: number, body: unknown): void {
  res.writeHead(code, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(body))
}

/**
 * Hand the refresh token over the way the client asked for it.
 *
 * A client that sent `X-Session-Transport: cookie` gets it as an HttpOnly
 * cookie on app.t27.ai and NOT in the JSON, so no script ever holds the 60-day
 * credential (src/auth/refresh-cookie.ts says why each attribute is there). The
 * body says `refresh_transport: "cookie"` in its place, so the client knows the
 * token went to the jar rather than having to infer it from an absence.
 *
 * Every other client -- the iOS app, the Mini App, a cached copy of the old
 * player -- gets the body unchanged. Nothing that signs in today stops working.
 */
function withRefreshTransport(
  req: IncomingMessage,
  res: ServerResponse,
  body: Record<string, unknown>,
  expiresAt: Date
): Record<string, unknown> {
  if (!wantsCookieTransport(req) || typeof body.refresh_token !== 'string') {
    return body
  }
  res.setHeader(
    'Set-Cookie',
    refreshCookie(body.refresh_token, expiresAt, isSecureRequest(req))
  )
  const { refresh_token: _spent, ...rest } = body
  void _spent
  return { ...rest, refresh_transport: 'cookie' }
}

/** A freshly minted refresh token lives exactly this long (session.ts). */
function mintedRefreshExpiry(): Date {
  return new Date(Date.now() + SESSION_TUNING.REFRESH_TTL_SECONDS * 1000)
}

/*
 * A COOKIE THIS REPLY REMOVES OR REPLACES IS REVOKED, NOT ORPHANED.
 *
 * The browser holds one cookie. A reply that clears it (logout, logout-all) or
 * overwrites it (a new widget sign-in) leaves the family it named with no
 * holder -- and alive on the server for up to 60 days, out of reach of any
 * later sign-out (review, 2026-09-22). So that family is revoked here, unless
 * it is the one this reply keeps.
 */
async function revokeJarFamily(
  pool: Pick<PoolClient, 'query'>,
  req: IncomingMessage,
  keepFamilyId: string | null = null
): Promise<void> {
  const jarToken = readRefreshCookie(req) // secret-guard-ok: reads the request's cookie, holds no value
  if (!jarToken) return
  const jar = await pool.query(
    `SELECT family_id FROM app_refresh_tokens
      WHERE token_hash = $1 AND revoked_at IS NULL
      LIMIT 1`,
    [digest(jarToken)]
  )
  const family = jar.rows.length ? String(jar.rows[0].family_id) : ''
  if (!family || family === keepFamilyId) return
  await pool.query(
    `UPDATE app_sessions SET revoked_at = now()
      WHERE family_id = $1 AND revoked_at IS NULL`,
    [family]
  )
  const sessions = await pool.query(
    `UPDATE app_refresh_tokens SET revoked_at = now()
      WHERE family_id = $1 AND revoked_at IS NULL
      RETURNING session_id`,
    [family]
  )
  for (const row of sessions.rows) revokeNow(String(row.session_id))
}

async function readBody(req: IncomingMessage): Promise<string> {
  const parts: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    // A body this small cannot be legitimate here, and an unbounded read is
    // how a single request becomes a memory problem.
    if (size > 64 * 1024) throw new Error('body too large')
    parts.push(chunk as Buffer)
  }
  return Buffer.concat(parts).toString('utf8')
}

/** Extracts the device key fingerprint a client claims. Optional by design. */
function deviceThumbprint(body: Record<string, unknown>): string {
  const raw = String(body.device_pubkey ?? '')
  // No key is not an error yet: binding a session to a Secure Enclave key is
  // the next step, and refusing clients that predate it would break them for
  // a protection they cannot yet offer. The column is there; it fills in.
  return raw ? digest(raw) : ''
}

/**
 * Handle an auth route. Returns false if the URL is not ours, so the caller's
 * if-cascade can go on looking — the same shape every other route here uses.
 */
export async function handleAuthRoute(
  req: IncomingMessage,
  res: ServerResponse,
  getPool: () => Pool
): Promise<boolean> {
  const path = req.url?.split('?')[0] ?? ''
  if (!path.startsWith('/api/auth/')) return false

  // getPool() throws SYNCHRONOUSLY. Outside a try it escapes an async handler
  // and Node kills the process — a one-request denial of service, already
  // paid for once in this file's history.
  let pool: Pool
  try {
    pool = getPool()
    await ensureAuthTables(pool)
  } catch (e) {
    console.error('[auth] database unavailable')
    json(res, 503, {
      error: 'база недоступна',
    })
    return true
  }

  // ─── Exchange: a verified Telegram signature becomes a session ─────────
  if (path === '/api/auth/telegram' && req.method === 'POST') {
    /*
     * ТОРМОЗ: дверь неаутентифицированная и подпись сверяется с КАЖДЫМ токеном ботов платформы — до четырнадцати HMAC на попытку.
     *
     * Подпись защищает от подделки, но не от потока: без ограничения любой
     * может заставить сервис считать и ходить в базу столько, сколько
     * пропустит сеть. Тот же тормоз, что на подборе кода.
     */
    {
      const пуск = пуститьВход(req)
      if (!пуск.можно) {
        res.setHeader('Retry-After', String(пуск.ждатьСекунд))
        json(res, 429, {
          error: 'слишком часто — подождите и попробуйте снова',
          ждать_секунд: пуск.ждатьСекунд,
        })
        return true
      }
    }
    let body: Record<string, unknown>
    try {
      body = JSON.parse((await readBody(req)) || '{}')
    } catch {
      json(res, 400, { error: 'тело запроса не разобрано как JSON' })
      return true
    }

    const initData = String(body.init_data ?? '')
    const v = verifyTelegramInitData(initData)
    /**
     * Личность достаётся ОТДЕЛЬНО от проверки подписи.
     *
     * `verifyTelegramInitData` отвечает только «сошлось или нет» — она не
     * возвращает telegram_id вовсе. Разбирает строку `verifiedTelegramId`,
     * и она же проверяет подпись повторно, поэтому здесь нужны обе: первая
     * даёт ПРИЧИНУ отказа для ответа человеку, вторая — сам идентификатор.
     *
     * Первая версия этого файла звала `v.telegramId` — поля, которого нет.
     * Ошибка не всплыла, потому что файл не входил в программу tsc: он не
     * импортирован ниоткуда, и проверка типов его просто не видела. Ноль
     * ошибок означал «не проверено», а не «верно».
     */
    const telegramId = verifiedTelegramIdFrom(initData)
    if (!v.ok || !telegramId) {
      json(res, 401, {
        error: 'подпись Telegram не принята',
        detail: v.reason ?? 'в подписанной строке нет поля user.id',
        hint: 'откройте мини-апп внутри Telegram и повторите — подпись выдаёт он',
      })
      return true
    }
    countInitDataBot(v.botId, 'auth_telegram')

    /*
     * THE MOST COMMON SIGN-IN WAS THE LEAST VISIBLE ONE.
     *
     * Measured 2026-09-07: this route -- the ordinary Mini App sign-in -- wrote
     * NOTHING on success, while pair/start and pair/claim both log. So the logs
     * showed the rare code sign-ins and hid the main path. "Quiet" meant both
     * "all is well" and "nobody came".
     */
    const minted = await mintSession(
      pool,
      telegramId,
      body,
      'launch',
      digest(`telegram-initdata:${initData}`)
    )
    // After the insert, from the database: see signedOutSince.
    if (await signedOutSince(pool, telegramId, authDateOf(initData))) {
      await revokeMinted(pool, minted.sessionId)
      return refuseSignedOut(res)
    }

    void record(pool, {
      kind: 'sign-in',
      who: telegramId,
      what: `${safeDeviceName(body.device_name)}; ${signedByBot(v.botId)}`,
    })

    // NEVER a cookie on this door. initData is launch material the person
    // did not type: telegram-web-app.js reads it from `#tgWebAppData` in ANY
    // browser, so a link carrying someone else's launch would have minted
    // THEIR session into this browser's jar -- for sixty days, under the
    // victim's own name in the header -- and everything uploaded after that
    // would land in the attacker's account. The Mini App signs in from
    // initData on every launch anyway, so it gains nothing from persisting;
    // the answer here stays the per-tab JSON it has always been.
    json(res, 200, minted.response)
    return true
  }

  // ─── Browser login: verified Login Widget payload becomes a session ───
  if (path === '/api/auth/widget' && req.method === 'POST') {
    /*
     * ТОРМОЗ: дверь неаутентифицированная и проверка подписи считает SHA256+HMAC на каждую попытку.
     *
     * Подпись защищает от подделки, но не от потока: без ограничения любой
     * может заставить сервис считать и ходить в базу столько, сколько
     * пропустит сеть. Тот же тормоз, что на подборе кода.
     */
    {
      const пуск = пуститьВход(req)
      if (!пуск.можно) {
        noteWidgetRefused(pool, 'rate')
        res.setHeader('Retry-After', String(пуск.ждатьСекунд))
        json(res, 429, {
          error: 'слишком часто — подождите и попробуйте снова',
          ждать_секунд: пуск.ждатьСекунд,
        })
        return true
      }
    }
    let body: Record<string, unknown>
    try {
      body = JSON.parse((await readBody(req)) || '{}')
    } catch {
      noteWidgetRefused(pool, 'malformed')
      json(res, 400, { error: 'тело запроса не разобрано как JSON' })
      return true
    }
    const verified = verifyTelegramLoginWidget(body)
    if (!verified.ok) {
      noteWidgetRefused(pool, widgetRefusalOf(verified.reason))
      json(res, 401, {
        error: 'подпись Telegram Login Widget не принята',
        detail: verified.reason,
      })
      return true
    }
    try {
      const session = await mintWidgetSession(
        pool,
        verified.user,
        body,
        wantsCookieTransport(req)
      )
      // After COMMIT, so the check cannot run ahead of its own session row.
      if (
        await signedOutSince(pool, verified.telegramId, verified.user.auth_date)
      ) {
        await revokeMinted(pool, session.sessionId)
        noteWidgetRefused(pool, 'signed-out')
        return refuseSignedOut(res)
      }
      /*
       * The only session kind that can mint a game token wrote nothing here,
       * the same blind spot /api/auth/telegram had. The journal row carries its
       * subject, as every sign-in row does; the console line names no one.
       */
      console.log('[widget] outcome=sign-in')
      // The verified name and photo link, for the digital passport. A passport
      // without them shows a monogram; the sign-in never fails over it.
      void rememberTelegramIdentity(
        pool,
        identityFromTelegramUser(verified.user)
      ).catch(() => console.error('[passport] identity not saved'))
      void record(pool, {
        kind: 'sign-in',
        who: verified.telegramId,
        what: `widget; ${safeDeviceName(body.device_name)}`,
      })
      // The new cookie replaces whatever the jar held; that family has no
      // other holder, so it ends here rather than lingering for 60 days. (The
      // new token was recorded as handed over through the jar when minted.)
      if (wantsCookieTransport(req)) {
        try {
          await revokeJarFamily(pool, req)
        } catch (error) {
          console.warn('[widget] replaced cookie family not revoked', error)
        }
      }
      json(
        res,
        200,
        withRefreshTransport(
          req,
          res,
          { ...session.response, telegram_user: verified.user },
          mintedRefreshExpiry()
        )
      )
    } catch (error) {
      if (
        error instanceof StaleWidgetProfileAssertion ||
        error instanceof ReplayedWidgetAssertion
      ) {
        noteWidgetRefused(
          pool,
          error instanceof ReplayedWidgetAssertion ? 'replay' : 'stale'
        )
        json(res, 409, { error: 'Telegram assertion already used or stale' })
        return true
      }
      throw error
    }
    return true
  }

  // ─── Pairing: start (needs a Telegram signature) ───────────────────────
  if (path === '/api/auth/pair/start' && req.method === 'POST') {
    let body: Record<string, unknown>
    try {
      body = JSON.parse((await readBody(req)) || '{}')
    } catch {
      json(res, 400, { error: 'тело запроса не разобрано как JSON' })
      return true
    }

    /**
     * Подпись берём из ЗАГОЛОВКА, а тело — запасной путь.
     *
     * Весь мини-апп ходит через `apiFetch`, который ставит
     * `X-Telegram-Init-Data` сам, на каждый запрос. Требовать здесь ещё и поле
     * в теле значило бы завести для одного маршрута особый способ
     * представиться — а особый способ ровно один раз забудут применить.
     *
     * Тело оставлено для тех, кто зовёт маршрут напрямую (curl, тесты): это
     * не вторая дверь, а та же самая строка, просто в другом кармане. Проверка
     * подписи одна и та же в обоих случаях.
     */
    const initData =
      (req.headers['x-telegram-init-data'] as string | undefined) ||
      String(body.init_data ?? '')
    const identity = pairingIdentity(req, initData)
    if (!identity.ok) {
      /**
       * THE LOG RECORDS THE OUTCOME, NOT THE ARRIVAL OF A REQUEST.
       *
       * Until this line the server printed only `📥 POST /api/auth/pair/start`
       * -- "a request arrived". Issued and refused are indistinguishable in
       * that line, and on 2026-09-03 it cost a whole investigation: someone
       * reported that the code did not work, the logs showed one start and
       * three claims, and `app_pairing_codes` held NOT ONE new row. The answer
       * ("start is refusing, so there is nothing to type") had to be dug out
       * of the database instead of read from the log.
       *
       * The reason is printed verbatim: "empty initData" and "no bot tokens
       * configured" are two completely different repairs, and the person
       * holding the phone needs to know which one. A refused browser session
       * is its own reason.
       *
       * `initData` itself is NEVER printed: it carries the signature that
       * would let someone present themselves as that person.
       */
      const why = initData
        ? (verifyTelegramInitData(initData).reason ??
          'в подписанной строке нет user.id')
        : 'веб-сессия не принята'
      console.warn(`🔑 [pair] start ОТКАЗ: ${why}`)
      /*
       * A REFUSED CODE REQUEST LEAVES A LINE, BECAUSE OTHERWISE IT LEAVES NONE.
       *
       * Owner, 2026-09-17: "why does the code not reach the user?" The journal
       * held 23 sign-ins and NOT ONE `code-issued` -- so no code had been minted
       * at all, and the refusals that explain why were in a log line nobody
       * reads and in no channel at all. The one question a person asks
       * ("I pressed sign in and nothing came") could not be answered from the
       * journal, which is the place we look first.
       *
       * The reason travels; `initData` never does -- it carries the signature
       * that would let somebody present themselves as that person. Nobody is
       * named: a refusal happens precisely because the signature did not name
       * anybody, and inventing a person for it would pollute a per-person
       * journal. The reason is what tells the two repairs apart.
       */
      void record(pool, {
        kind: 'code-refused',
        who: '-',
        what: `код не выдан: ${why}`, // cyrillic-ok: journal text
        severity: 'attention',
      })
      /*
       * ONE refusal is not redacted: a person whose launch predates their own
       * "sign out everywhere" holds a VALID signature and must hear that, in
       * the same words as every other minting door -- the repair (open the app
       * again) is theirs to make, and the reason cannot serve a guesser, who
       * would need the valid-but-stale signature to ever see it. The wording
       * lives in initDataCutoffRefusal (session.ts); matched by substring,
       * exactly as not-before.test.ts matches it.
       */
      if (
        identity.reason &&
        identity.reason.includes('before sign-out everywhere')
      ) {
        return refuseSignedOut(res)
      }
      json(res, 401, PAIRING_IDENTITY_FAILURE)
      return true
    }
    // `v` still names WHICH bot signed an initData start (journal note and
    // the per-bot census); undefined on the browser-session door.
    const v = verifyTelegramInitData(initData)
    const telegramId = identity.telegramId
    countInitDataBot(v.botId, 'pair_start')

    const { code, expiresAt } = await issuePairingCode(
      pool,
      identity.telegramId,
      mintPairingCode
    )
    // After the insert, from the database: see signedOutSince. A code minted
    // here from a launch older than the cutoff is spent before anyone sees it.
    if (await signedOutSince(pool, telegramId, identity.issuedAt)) {
      await pool.query(
        `UPDATE app_pairing_codes SET consumed_at = now()
          WHERE code_hash = $1 AND consumed_at IS NULL`,
        [digest(code)]
      )
      return refuseSignedOut(res)
    }
    // The code is NOT logged -- it is a live credential for 120 seconds. Who
    // it was issued to and for how long is enough to tie an issue to the
    // claim that follows from the same telegram_id.
    console.log(
      `🔑 [pair] start ВЫДАН telegram_id=${telegramId}, живёт ${PAIRING.TTL_SECONDS}с`
    )
    // The code mints a session on claim, so this door is an initData sign-in
    // too: same note as /api/auth/telegram, and never the code itself.
    void record(pool, {
      kind: 'code-issued',
      who: telegramId,
      what: signedByBot(v.botId),
    })
    json(res, 200, {
      code,
      expires_in: PAIRING.TTL_SECONDS,
      expires_at: expiresAt.toISOString(),
    })
    return true
  }

  // ─── Pairing: claim (the native app, holding no signature at all) ──────
  if (path === '/api/auth/pair/claim' && req.method === 'POST') {
    /*
     * ТОРМОЗ ДО РАЗБОРА ТЕЛА.
     *
     * Дверь не требует личности и не может её требовать: у входящего ещё
     * ничего нет. Единственное, чем можно ограничить перебор
     * кода, — частота обращений с источника.
     *
     * Стоит ПЕРВЫМ: считать попытку после разбора тела значит позволить
     * заваливать сервис телами, которые всё равно будут отвергнуты.
     */
    const пуск = пуститьВход(req)
    if (!пуск.можно) {
      res.setHeader('Retry-After', String(пуск.ждатьСекунд))
      json(res, 429, {
        code: 'too_often',
        error: 'слишком часто — подождите и попробуйте снова',
        ждать_секунд: пуск.ждатьСекунд,
      })
      return true
    }

    let body: Record<string, unknown>
    try {
      body = JSON.parse((await readBody(req)) || '{}')
    } catch {
      json(res, 400, {
        code: 'bad_body',
        error: 'тело запроса не разобрано как JSON',
      })
      return true
    }

    // Strip what a person types: spaces, and the dash they add themselves
    // when the screen shows the code grouped as 123-456.
    const code = String(body.code ?? '').replace(/[\s-]/g, '')
    /*
     * Длина проверяется ПО PAIRING.DIGITS, а не числом в регулярке. Иначе
     * при смене длины кода дверь молча перестала бы принимать собственные
     * коды — а сообщение продолжало бы называть прежнее число.
     */
    if (!new RegExp(`^\\d{${PAIRING.DIGITS}}$`).test(code)) {
      json(res, 400, {
        code: 'bad_length',
        digits: PAIRING.DIGITS,
        error: `код должен быть из ${PAIRING.DIGITS} цифр`,
      })
      return true
    }

    const outcome = await claimPairingCode(pool, code)
    if (!outcome.ok) {
      /**
       * Одно и то же 400 на «нет такого» и «истёк» было бы честнее по объёму
       * выдаваемого, но человек, набравший код на десять секунд позже, должен
       * узнать ИМЕННО это — иначе он будет перенабирать верный код. Разница в
       * утечке нулевая: у того, кто угадывает, всё равно нет живого кода.
       */
      const detail = {
        unknown: 'код не найден — проверьте цифры и запросите новый',
        expired: 'код уже использован или истёк — запросите новый',
        exhausted: 'слишком много попыток — запросите новый код',
      }[outcome.reason]
      /*
       * The refusal reason goes to the log because its three values mean three
       * different faults that look identical from outside:
       *   unknown   -- no such code in the database. Most often this means
       *                start refused and there was nothing to issue (see the
       *                start line above).
       *   expired   -- the code existed but the 120 seconds ran out: the
       *                person did not switch apps in time.
       *   exhausted -- guessing.
       * The digits are never printed in any form.
       */
      console.warn(`🔑 [pair] claim ОТКАЗ: ${outcome.reason} — ${detail}`)
      /*
       * Into the journal as an ALARM and with NO SUBJECT.
       *
       * No subject is not forgetfulness: on refusal `claimPairingCode` returns
       * only a reason, and whose code it was is unknown here. So the event
       * belongs to nobody, and a nobody event is visible to the hive keeper
       * alone -- there is nothing to show a bot owner in "somebody was guessing
       * a code", and no reason to.
       *
       * An alarm, because `exhausted` means brute force. In the log that sank:
       * one line among thousands, and nobody goes looking for it.
       */
      void record(pool, {
        kind: 'code-refused',
        what: outcome.reason,
        severity: outcome.reason === 'exhausted' ? 'alarm' : 'attention',
      })
      // `code` repeats `reason` so every refusal on this door names itself
      // in one field; `reason` stays for the clients already reading it.
      json(res, 401, {
        error: 'pairing_failed',
        code: outcome.reason,
        reason: outcome.reason,
        detail,
      })
      return true
    }

    // Success is logged too: without it the log shows only refusals, and
    // "quiet" would mean both "all is well" and "nobody tried".
    console.log(
      `🔑 [pair] claim ПРИНЯТ telegram_id=${outcome.telegramId}, ` +
        `устройство=${String(body.device_name ?? 'без имени').slice(0, 40)}`
    )
    const minted = await mintSession(pool, outcome.telegramId, body, 'app')
    // After the insert, from the database: see pairingCodeSignedOut. Closes a
    // claim that spent its code before logout-all and inserts its session after.
    if (await pairingCodeSignedOut(pool, code)) {
      await revokeMinted(pool, minted.sessionId)
      return refuseSignedOut(res)
    }

    /*
     * СООБЩАЕМ В TELEGRAM — И НЕ ЖДЁМ ОТПРАВКИ.
     *
     * Владелец 07.09.2026: «только в боте не видно, что я зашёл с другого
     * устройства». Он прав, и это не косметика: код виден на экране две
     * минуты, он одноразовый, и кто набрал первым — тот и вошёл. До сих пор
     * единственным следом чужого входа было ОТСУТСТВИЕ следов: настоящий
     * владелец видел «код не подошёл» и думал, что опечатался.
     *
     * `void` намеренный. Вход уже состоялся: сессия выдана, код погашен.
     * Недоступный Telegram, протухший токен бота, заблокированный бот — всё
     * это должно кончаться потерянным уведомлением и НИЧЕМ больше. Ждать
     * отправку значит поставить успех входа в зависимость от чужой сети.
     */
    void notifySignIn(sendToTelegram, {
      telegramId: outcome.telegramId,
      device: body.device_name,
      when: new Date(),
    })

    /*
     * Into the journal too -- for the same reason as the notification, but for
     * a different reader. The notification tells a PERSON "somebody signed in
     * to your account"; the event lets the KEEPER see the shape: three code
     * sign-ins within an hour across three different people is no longer a
     * coincidence.
     *
     * `void` for the same reason: the sign-in already happened and the session
     * was issued. A failed journal write must not undo it.
     */
    void record(pool, {
      kind: 'code-claimed',
      who: outcome.telegramId,
      what: safeDeviceName(body.device_name),
      severity: 'attention',
    })

    // Answered in the body only, like /api/auth/telegram: a pairing session is
    // the iOS app's, and the browser's cookie must never carry it (review,
    // 2026-09-22 -- any script on app.t27.ai could otherwise claim a code
    // into the jar and replace the person's own session).
    json(res, 200, minted.response)
    return true
  }

  // ─── Refresh ───────────────────────────────────────────────────────────
  if (path === '/api/auth/refresh' && req.method === 'POST') {
    /*
     * ТОРМОЗ: дверь неаутентифицированная и обмен ходит в базу на КАЖДУЮ попытку — незнакомый токен стоит запроса.
     *
     * Подпись защищает от подделки, но не от потока: без ограничения любой
     * может заставить сервис считать и ходить в базу столько, сколько
     * пропустит сеть. Тот же тормоз, что на подборе кода.
     */
    {
      const пуск = пуститьВход(req)
      if (!пуск.можно) {
        res.setHeader('Retry-After', String(пуск.ждатьСекунд))
        json(res, 429, {
          error: 'слишком часто — подождите и попробуйте снова',
          ждать_секунд: пуск.ждатьСекунд,
        })
        return true
      }
    }
    let body: Record<string, unknown>
    try {
      body = JSON.parse((await readBody(req)) || '{}')
    } catch {
      json(res, 400, { error: 'тело запроса не разобрано как JSON' })
      return true
    }

    // The body first, so a client that still holds a token from before the
    // move keeps working; then the HttpOnly cookie a cookie-transport client
    // cannot read and does not send (src/auth/refresh-cookie.ts).
    const bodyToken = String(body.refresh_token ?? '')
    const jarToken = readRefreshCookie(req) // secret-guard-ok: reads the request's cookie, holds no value
    const presented = bodyToken || jarToken
    /*
     * WHERE THE TOKEN CAME FROM DECIDES WHAT THE COOKIE MAY DO.
     *
     * The first version set the cookie for any token a cookie client sent and
     * cleared it on any refusal. Review, 2026-09-22, found both wrong:
     *
     *   - A tab can hold a token the cookie must never carry: a Mini App launch
     *     session from /api/auth/telegram, whose initData can arrive in any
     *     browser from a link. Rotated into the cookie, a stranger's link
     *     would sign this browser in as the stranger for 60 days.
     *   - The jar holds ONE cookie. A tab's own token rotated into it replaced
     *     another tab's healthy session, and a tab's dead token cleared it.
     *
     * So: a token read from the jar rotates the jar. A token from the body
     * moves into the jar only when it is a Login Widget session (kind 'web')
     * and the jar is empty; otherwise it is answered in the body, as before.
     * A refusal clears the cookie only when the refused token was the cookie.
     */
    const fromCookie = !bodyToken && !!jarToken
    if (!presented) {
      // A cookie-transport client with no cookie is signed out, and must hear
      // that as final. It keeps 400 for everyone else: that is what an older
      // render answers a cookie client with, and the player retries a 400 as a
      // deploy in progress rather than ending a session over it.
      if (wantsCookieTransport(req)) {
        res.setHeader('Set-Cookie', clearedRefreshCookie(isSecureRequest(req)))
        json(res, 401, {
          error: 'auth_refresh_failed',
          reason: 'no_cookie',
          detail: 'сессии в этом браузере нет — войдите',
        })
        return true
      }
      json(res, 400, { error: 'нужен refresh_token' })
      return true
    }

    // A body token sent beside a live cookie: the family that cookie names,
    // so a stale copy of this browser's own family is told so (session.ts).
    let jarFamily = ''
    if (bodyToken && jarToken) {
      // Named by provenance, not by being unused: the jar token may have
      // rotated a moment ago (another tab's refresh in flight, a lost reply),
      // and it still names this browser's family (fourth review, 2026-09-22).
      const jar = await pool.query(
        `SELECT family_id FROM app_refresh_tokens
          WHERE token_hash = $1 AND revoked_at IS NULL AND to_jar
          LIMIT 1`,
        [digest(jarToken)]
      )
      jarFamily = jar.rows.length ? String(jar.rows[0].family_id) : ''
    }
    const store = refreshStore(pool)
    const outcome = await rotateRefreshToken(presented, store, undefined, {
      jar: fromCookie,
      jarFamily,
      // The successor will be written into the jar if this is a Login Widget
      // session (the store checks the kind in the same statement).
      toJar: wantsCookieTransport(req) && (fromCookie || !jarToken),
    })

    if (!outcome.ok) {
      /*
       * ГОНКА — НЕ КРАЖА, И ОТВЕТ ДОЛЖЕН ЭТО РАЗЛИЧАТЬ.
       *
       * Две вкладки обновляются в одну миллисекунду; проигравшему нужно не
       * «всё отозвано», а «перечитай хранилище»: победитель уже положил туда
       * новый токен. Отдельный код нужен именно клиенту — по общему
       * `auth_refresh_failed` он вычистил бы сессию и отправил человека за
       * восьмизначным кодом на ровном месте.
       *
       * 409, а не 401: конфликт одновременных запросов, а не «вас не пускают».
       */
      if (outcome.reason === 'raced') {
        json(res, 409, {
          error: 'auth_refresh_raced',
          // The family lives on in this request's own cookie: the tab's copy
          // is stale, and the player rides the jar instead of retrying it.
          ...(outcome.inJar ? { reason: 'successor_in_jar' } : {}),
          detail:
            'этот токен обновляют прямо сейчас — перечитайте хранилище и повторите',
        })
        return true
      }
      /**
       * `reused` gets its own code, and the client must treat it as final.
       *
       * Every other reason means "log in again". Reuse means someone else may
       * be holding this token: the family is already revoked by the time we
       * answer, and a client that retried would only churn. The code exists
       * so the app can wipe its Keychain instead of looping.
       */
      const code =
        outcome.reason === 'reused'
          ? 'auth_reuse_detected'
          : 'auth_refresh_failed'
      // A refused token is refused for good. If it came from the cookie, take
      // the cookie out too, or the browser presents a dead credential on every
      // load for the rest of its Max-Age. A refused BODY token says nothing
      // about the cookie, which may be another tab's healthy session.
      if (fromCookie) {
        res.setHeader('Set-Cookie', clearedRefreshCookie(isSecureRequest(req)))
      }
      json(res, 401, {
        error: code,
        // The class a client may branch on, e.g. family_expired after 60 days.
        reason: outcome.reason,
        detail:
          outcome.reason === 'reused'
            ? 'этот токен уже использован — все сессии этого устройства отозваны'
            : `refresh отклонён: ${outcome.reason}`,
      })
      return true
    }

    // The rotation returned a new token; the session it belongs to is the one
    // recorded against the family.
    const row = await pool.query(
      `SELECT s.id, s.telegram_id, s.device_pubkey, s.kind
         FROM app_refresh_tokens t
         JOIN app_sessions s ON s.id = t.session_id
        WHERE t.token_hash = $1 AND s.revoked_at IS NULL`,
      [outcome.next.hash]
    )
    if (!row.rows.length) {
      json(res, 401, {
        error: 'auth_refresh_failed',
        detail: 'сессия отозвана',
      })
      return true
    }

    const s = row.rows[0]

    /*
     * ЕСЛИ У СЕССИИ ЕСТЬ КЛЮЧ УСТРОЙСТВА — ПРЕДЪЯВИ ЕГО.
     *
     * До этой правки записанный при входе `device_pubkey` не проверялся
     * НИГДЕ: ни при обмене, ни при использовании токена доступа. Колонка
     * заполнялась и не работала, а комментарий в session.ts утверждал, что
     * токен «привязан к одному устройству».
     *
     * Правило намеренно одностороннее: требуем совпадения ТОЛЬКО у сессий, у
     * которых ключ записан. Клиенты, которые его не присылают (сегодня —
     * все), продолжают работать; тот, кто пришлёт, сразу получает настоящую
     * привязку. Именно этого хотел автор `deviceThumbprint`: «колонка есть,
     * она заполнится».
     *
     * Это не криптографическое доказательство владения — предъявленный ключ
     * такой же предъявляемый секрет, как и сам refresh-токен. Но украсть
     * теперь нужно оба, а не один, и это честная разница, которую можно
     * назвать вслух, не выдавая за большее.
     */
    const записанный = String(s.device_pubkey ?? '')
    if (записанный) {
      const предъявленный = deviceThumbprint(body)
      if (предъявленный !== записанный) {
        json(res, 401, {
          error: 'auth_refresh_failed',
          detail:
            'этот refresh-токен выдан другому устройству — войдите заново',
        })
        return true
      }
    }

    /*
     * NOTHING AFTER THE ROTATION MAY FAIL THE REPLY.
     *
     * rotateRefreshToken has already committed: the presented token is spent
     * and its successor exists only in the reply being built. A throw from
     * here on answers 503 without that successor, the client keeps the spent
     * token, and its retry past the grace window is judged reuse -- which
     * revokes the whole family (review, 2026-09-22). So the bookkeeping below
     * is best-effort: a lost last_seen_at or a reply without the person's
     * name costs nothing a person would notice.
     */
    try {
      await pool.query(
        `UPDATE app_sessions SET last_seen_at = now() WHERE id = $1`,
        [s.id]
      )
    } catch (error) {
      console.warn('[auth] refresh: last_seen_at not written', error)
    }

    const reply: Record<string, unknown> = {
      access_token: signAccessToken({
        telegramId: String(s.telegram_id),
        sessionId: String(s.id),
        deviceKeyThumbprint: String(s.device_pubkey ?? ''),
      }),
      refresh_token: outcome.next.token,
      expires_in: SESSION_TUNING.ACCESS_TTL_SECONDS,
    }
    /*
     * WHO THIS IS, FOR A TAB THAT HAS NEVER SEEN THEM.
     *
     * A cookie session renews in a new tab that holds no one: the person is
     * kept per tab, beside the access token, on purpose -- the first version
     * kept them in localStorage and a new tab showed them before it had a
     * token, which Header's guest sweep answered with a logout that revoked
     * the whole family. So the person arrives WITH the token, here, and the
     * tab never holds one without the other. Only for cookie transport: every
     * other client gets the reply it always got.
     */
    const isWeb = String(s.kind ?? '') === 'web'
    const toCookie =
      wantsCookieTransport(req) && isWeb && (fromCookie || !jarToken)
    // Only a Login Widget session belongs in the jar. Anything else found
    // there leaves it, and its successor goes back in the body.
    if (fromCookie && !isWeb) {
      res.setHeader('Set-Cookie', clearedRefreshCookie(isSecureRequest(req)))
    }
    if (toCookie) {
      type ProfileRow = {
        username?: string | null
        display_name?: string | null
        avatar_url?: string | null
        telegram_auth_date?: string | number | null
      }
      let p: ProfileRow | undefined
      try {
        const who = await pool.query(
          `SELECT username, display_name, avatar_url, telegram_auth_date
             FROM profiles WHERE telegram_id = $1 LIMIT 1`,
          [String(s.telegram_id)]
        )
        p = who.rows[0] as ProfileRow | undefined
      } catch (error) {
        console.warn('[auth] refresh: profile not read for the reply', error)
      }
      reply.telegram_user = {
        id: Number(s.telegram_id),
        first_name: p?.display_name || p?.username || '',
        ...(p?.username ? { username: p.username } : {}),
        ...(p?.avatar_url ? { photo_url: p.avatar_url } : {}),
        auth_date: Number(p?.telegram_auth_date ?? 0),
      }
      json(
        res,
        200,
        withRefreshTransport(req, res, reply, outcome.next.expiresAt)
      )
      return true
    }

    // The body's token stays in the body: a launch or pairing session, a
    // session from before kinds were recorded, or a jar that already holds
    // another session. The tab keeps it where it always did.
    json(res, 200, reply)
    return true
  }

  // ─── Game token: identity only, for the game origin ────────────────────
  /*
   * The game on https://t27.ai may learn who the person is, and nothing more.
   * It never receives a refresh token, an app access token or initData; it gets
   * a 300 s v:2 token under a derived key (session.ts signGameToken), which
   * every app-session route refuses and /mcp accepts only for identity tools.
   *
   * Parent credential, and nothing else:
   *   - a live Bearer access token of a Login Widget session (kind 'web').
   *     A failing Bearer is refused, not skipped, and a game token is not a
   *     Bearer (no chaining). A session minted from initData or a pairing code,
   *     or one minted before kinds were recorded, is refused: see below.
   *   - X-Telegram-Init-Data from a bot in LAUNCH_BOT_IDS. While that list is
   *     unset every initData parent is refused. No initData-derived session is
   *     accepted either, so nothing from Telegram mints until the list is set.
   * Agent keys and the service key are never read here, so they mint nothing.
   *
   * The caller is the player (Origin exactly PLAYER_ORIGIN), never the game.
   * The body names the audience, {"aud": "<game origin>"}, which must be in
   * GAME_AUDIENCES exactly; /mcp then accepts the token only from that Origin.
   * Public (auth.ts PUBLIC_EXACT): this block is the whole identity check.
   */
  if (path === '/api/auth/game-token' && req.method === 'POST') {
    /*
     * ONE LOG LINE PER OUTCOME, AND NOTHING IN IT THAT NAMES OR WORKS AS A PERSON.
     *
     * Measured 2026-09-15: 14 h of live logs held four '📥 POST' lines for this
     * route and no outcome, so a wave of refusals and silence looked alike.
     * Every answer below leaves exactly one line:
     *   [game-token] outcome=<code|minted|error> parent=<web|initdata|none> aud=<aud|none|invalid>
     * `parent` is the credential class the request presented (a Bearer is the
     * web path, whatever its session turns out to be). `aud` is printed only
     * when it is a game origin, so a caller cannot write into the log. No
     * telegram_id, no token, no initData.
     */
    const bearer = (req.headers['authorization'] as string | undefined) || ''
    const initData =
      (req.headers['x-telegram-init-data'] as string | undefined) ||
      (req.headers['x-telegram-initdata'] as string | undefined) ||
      ''
    const presented = bearer.startsWith('Bearer ')
      ? 'web'
      : initData
        ? 'initdata'
        : 'none'
    let aud: unknown
    let logged = false
    const logOutcome = (outcome: string) => {
      if (logged) return
      logged = true
      const audience =
        aud === undefined
          ? 'none'
          : typeof aud === 'string' && GAME_AUDIENCES.includes(aud)
            ? aud
            : 'invalid'
      const line = `[game-token] outcome=${outcome} parent=${presented} aud=${audience}`
      if (outcome === 'minted') console.log(line)
      else if (outcome === 'error') console.error(line)
      else console.warn(line)
    }
    const answer = (status: number, body: Record<string, unknown>): true => {
      logOutcome(typeof body.error === 'string' ? body.error : 'minted')
      json(res, status, body)
      return true
    }
    try {
      const origin = String(req.headers['origin'] ?? '')
      if (origin !== PLAYER_ORIGIN) {
        return answer(403, {
          error: 'game_token_origin_refused',
          detail: `Origin must be exactly ${PLAYER_ORIGIN}`,
        })
      }
      try {
        aud = JSON.parse((await readBody(req)) || '{}')?.aud
      } catch {
        return answer(400, {
          error: 'game_token_bad_request',
          detail: 'the body must be JSON: {"aud": "<game origin>"}',
        })
      }
      if (typeof aud !== 'string' || !GAME_AUDIENCES.includes(aud)) {
        return answer(400, {
          error: 'game_token_audience_refused',
          detail: `aud must be exactly one of: ${GAME_AUDIENCES.join(', ')}`,
        })
      }

      let telegramId: string
      if (bearer.startsWith('Bearer ')) {
        let sid: string
        try {
          const claims = verifyAppSession(bearer.slice(7).trim())
          telegramId = claims.sub
          sid = claims.sid
        } catch (e) {
          const code = e instanceof SessionError ? e.code : 'malformed'
          return answer(401, {
            error: 'game_token_credential_rejected',
            detail: `session rejected: ${code}`,
          })
        }
        /*
         * Only a Login Widget session stands behind a game token. A session
         * minted from initData (kind launch, or app through a pairing code) rests
         * on a signature from any bot this server accepts. Accepting it let any
         * of those bots mint here with one extra request -- exchange the initData
         * at /api/auth/telegram, present the access token -- past the
         * LAUNCH_BOT_IDS check below. A legacy row cannot show which it is, so it
         * is refused as well. Read from the database, which also refuses a session
         * revoked on a replica this one has not heard from yet.
         */
        const parent = await pool.query(
          `SELECT kind FROM app_sessions WHERE id = $1 AND revoked_at IS NULL`,
          [sid]
        )
        if (!parent.rows.length) {
          return answer(401, {
            error: 'game_token_credential_rejected',
            detail: 'session rejected: revoked',
          })
        }
        if (parent.rows[0].kind !== 'web') {
          return answer(403, {
            error: 'game_token_parent_not_web',
            detail:
              'only a browser sign-in (Telegram Login Widget) session may mint a game token; inside Telegram send X-Telegram-Init-Data',
          })
        }
      } else if (initData) {
        const launchBots = launchBotIds()
        if (!launchBots.length) {
          return answer(403, {
            error: 'game_token_launch_bots_unset',
            detail:
              'LAUNCH_BOT_IDS is not configured, so Telegram initData cannot mint a game token yet',
          })
        }
        const v = verifyTelegramInitData(initData)
        const id = v.ok ? verifiedTelegramIdFrom(initData) : null
        if (!v.ok || !id) {
          return answer(401, {
            error: 'game_token_credential_rejected',
            detail: `initData rejected: ${v.reason ?? 'no user.id in the signed string'}`,
          })
        }
        if (!launchBots.includes(v.botId ?? '')) {
          return answer(403, {
            error: 'game_token_bot_not_allowed',
            detail:
              'the bot that signed this initData is not in LAUNCH_BOT_IDS',
          })
        }
        // A replica that has not polled yet admits a launch older than the
        // cutoff; the database does not.
        if (await signedOutSince(pool, id, authDateOf(initData))) {
          return answer(401, {
            error: 'game_token_credential_rejected',
            detail: 'initData rejected: issued before sign-out everywhere',
          })
        }
        telegramId = id
      } else {
        return answer(401, {
          error: 'game_token_credential_required',
          detail:
            'send Authorization: Bearer <access token> or X-Telegram-Init-Data',
        })
      }

      const allowed = allowPerKey(
        `game-token:${telegramId}`,
        GAME_TOKENS_PER_WINDOW
      )
      if (!allowed.ok) {
        res.setHeader('Retry-After', String(allowed.retryAfterSeconds))
        return answer(429, {
          error: 'game_token_rate_limited',
          retry_after_seconds: allowed.retryAfterSeconds,
        })
      }

      return answer(200, {
        game_token: signGameToken({ telegramId, audience: aud }),
        expires_in: GAME_TOKEN_TTL_SECONDS,
        telegram_id: telegramId,
      })
    } catch (error) {
      // A database failure answers 503 in handleAuthRouteSafely: still one line.
      logOutcome('error')
      throw error
    }
  }

  // ─── Logout everywhere ─────────────────────────────────────────────────
  /*
   * SIGN OUT EVERYWHERE: every live family of the person, not only this one.
   *
   * Logout below revokes the family that presented the token. After a token
   * theft the thief holds a different family, so recovery needs all of them:
   * Mini App launches, pairing claims, widget sign-ins, other browsers.
   *
   * Only a live app session access token may ask:
   *   - initData alone is refused. It lives 24 hours and can be replayed by
   *     whoever saw it, and a leaked launch string must not be able to sign
   *     the person out of every device.
   *   - agent keys and the service key are refused. The global guard admits
   *     them on this non-public path, so this check is the one that counts.
   *   - an expired or revoked token is refused, and unlike logout there is no
   *     refresh-token fallback: a stolen refresh token alone must not be
   *     enough to sign the owner out everywhere.
   *
   * Not in PUBLIC_EXACT on purpose; auth-public.test.ts names it as guarded.
   */
  if (path === '/api/auth/logout-all' && req.method === 'POST') {
    const bearer = (req.headers['authorization'] as string | undefined) || ''
    if (!bearer.startsWith('Bearer ')) {
      json(res, 401, {
        error: 'auth_session_required',
        detail: 'sign out everywhere takes only a Bearer access token',
      })
      return true
    }
    let who: { sub: string; sid: string }
    try {
      who = verifyAppSession(bearer.slice(7).trim())
    } catch (e) {
      const code = e instanceof SessionError ? e.code : 'malformed'
      json(res, 401, {
        error: 'auth_session_required',
        detail: `session rejected: ${code}`,
      })
      return true
    }

    /*
     * The cutoff goes first. Revoking families does not reach a captured Mini
     * App launch string: it stays valid for 24 hours and would mint a new
     * family right after this call. Anything of this person's issued before
     * `cutoff` is now refused (session.ts `notBefore`): in this process at
     * once, on other replicas from the next poll. Every route that mints a
     * session, a pairing code or a game token also reads the cutoff from the
     * database (session-store.ts signedOutSince), so a replay on a replica
     * that has not polled yet mints nothing that outlives that poll.
     *
     * Order matters for that check: the cutoff is committed BEFORE the
     * revocation UPDATE below.
     */
    const cutoff = Math.floor(Date.now() / 1000)
    await setNotBefore(pool, who.sub, cutoff)
    markNotBefore(who.sub, cutoff)

    const revoked = await revokeAllFamiliesOf(pool, who.sub)
    // Immediately in this process; other replicas follow on the poll.
    for (const sid of revoked) revokeNow(sid)
    // The presenting session too, even if its row is gone -- as logout does.
    revokeNow(who.sid)

    void record(pool, {
      kind: 'sign-out',
      who: who.sub,
      what: `everywhere; ${revoked.length} sessions`,
      severity: 'attention',
    })

    // Every family of this person is revoked. The cookie may name another
    // person's (a second account in this browser): it is taken out below, so
    // it is revoked too rather than left alive with no holder.
    if (wantsCookieTransport(req)) {
      await revokeJarFamily(pool, req)
      res.setHeader('Set-Cookie', clearedRefreshCookie(isSecureRequest(req)))
    }
    json(res, 200, { logged_out: revoked.length })
    return true
  }

  // ─── Logout ────────────────────────────────────────────────────────────
  if (path === '/api/auth/logout' && req.method === 'POST') {
    const bearer = (req.headers['authorization'] as string | undefined) || ''
    let sid: string | null = null
    let familyId: string | null = null
    /** Whose sign-out this is, for the game-token cutoff below. */
    let who: string | null = null
    try {
      if (bearer.startsWith('Bearer ')) {
        const claims = verifyAppSession(bearer.slice(7).trim())
        sid = claims.sid
        who = claims.sub
      }
    } catch {
      // An expired access token is ordinary. The one-time refresh secret in
      // the body is the proof that lets logout revoke the whole family rather
      // than merely clearing the browser and leaving a 60-day token alive.
    }

    if (!sid) {
      let body: Record<string, unknown> = {}
      try {
        body = JSON.parse((await readBody(req)) || '{}')
      } catch {
        json(res, 400, { error: 'тело запроса не разобрано как JSON' })
        return true
      }
      // A cookie-transport client never holds the token, so it cannot put it
      // in the body; the cookie is the same proof (src/auth/refresh-cookie.ts).
      const refreshToken =
        String(body.refresh_token || '') || readRefreshCookie(req)
      if (refreshToken) {
        const found = await pool.query(
          `SELECT family_id, session_id FROM app_refresh_tokens
            WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()
            LIMIT 1`,
          [digest(refreshToken)]
        )
        if (found.rows.length) {
          familyId = String(found.rows[0].family_id)
          sid = String(found.rows[0].session_id)
        }
      }
    }

    if (!sid) {
      if (wantsCookieTransport(req)) {
        res.setHeader('Set-Cookie', clearedRefreshCookie(isSecureRequest(req)))
      }
      json(res, 401, { error: 'нужен действующий access или refresh token' })
      return true
    }

    /*
     * ВЫХОД ГАСИТ СЕМЬЮ ВСЕГДА — И ПУТЬ С ЖИВЫМ ТОКЕНОМ ТОЖЕ.
     *
     * Раньше веток было две. Живой access-токен давал `sid` — и гасилась одна
     * сессия. Протухший заставлял читать refresh из тела — и гасилась вся
     * семья. То есть обычный случай (человек нажал «Выйти», не выходя из
     * приложения) шёл по СЛАБОЙ ветке, а сильная работала только у того, у
     * кого токен успел протухнуть.
     *
     * Сегодня разницы нет: вход заводит одну сессию с одной семьёй, а ротация
     * сохраняет и `session_id`, и `family_id`. Но это совпадение, а не
     * договорённость: первая же правка, заводящая вторую сессию в семье,
     * молча оставит после «Выйти» живой шестидесятидневный токен — и ничего
     * не упадёт, потому что упасть тут нечему.
     *
     * Поэтому семья определяется ОДНИМ запросом из `app_sessions`, и дальше
     * путь один. Ветка «по sid» осталась только на случай, когда строки сессии
     * уже нет.
     */
    if (!familyId) {
      const own = await pool.query(
        `SELECT family_id FROM app_sessions WHERE id = $1 LIMIT 1`,
        [sid]
      )
      if (own.rows.length) familyId = String(own.rows[0].family_id)
    }

    /*
     * THIS PERSON'S GAME TOKENS END HERE TOO, NOT ONLY THIS FAMILY'S SESSIONS.
     *
     * A game token names no session, so revoking the family below does not
     * reach it: a token minted a moment before "Sign out" kept answering on the
     * game origin for up to five minutes. The cutoff refuses every game token
     * of the person issued before now (session.ts gameNotBefore), here at once
     * and on other replicas from the next poll. Their other browser keeps its
     * session and mints a new game token.
     *
     * Written before the revocation, as logout-all writes its cutoff first. A
     * sign-out proved by the refresh token alone names its person through the
     * session row; that proof is enough, since whoever holds the refresh token
     * can already do more than end five-minute tokens.
     */
    if (!who) {
      const owner = await pool.query(
        `SELECT telegram_id FROM app_sessions WHERE id = $1 LIMIT 1`,
        [sid]
      )
      if (owner.rows.length) who = String(owner.rows[0].telegram_id)
    }
    if (who) {
      const cutoff = Math.floor(Date.now() / 1000)
      await setGameNotBefore(pool, who, cutoff)
      markGameNotBefore(who, cutoff)
    }

    if (familyId) {
      await pool.query(
        `UPDATE app_sessions SET revoked_at = now()
          WHERE family_id = $1 AND revoked_at IS NULL`,
        [familyId]
      )
      const familySessions = await pool.query(
        `UPDATE app_refresh_tokens SET revoked_at = now()
          WHERE family_id = $1 AND revoked_at IS NULL
          RETURNING session_id`,
        [familyId]
      )
      for (const row of familySessions.rows) revokeNow(String(row.session_id))
    } else {
      await pool.query(
        `UPDATE app_sessions SET revoked_at = now()
          WHERE id = $1 AND revoked_at IS NULL`,
        [sid]
      )
      await pool.query(
        `UPDATE app_refresh_tokens SET revoked_at = now()
          WHERE session_id = $1 AND revoked_at IS NULL`,
        [sid]
      )
    }
    // Immediately, not on the next poll: a person pressing "log out" expects
    // it to have happened by the time the screen changes.
    revokeNow(sid)

    /*
     * THE COOKIE THIS REPLY TAKES OUT IS REVOKED TOO.
     *
     * The session above is named by the Bearer first, and a tab's Bearer can
     * belong to another family than the browser's cookie: a tab signed in
     * before the move, a second account. Clearing the cookie while its family
     * stayed live left a 60-day credential valid on the server with no one
     * holding it to sign it out (review, 2026-09-22). Revoke what we remove.
     */
    await revokeJarFamily(pool, req, familyId)

    if (wantsCookieTransport(req)) {
      res.setHeader('Set-Cookie', clearedRefreshCookie(isSecureRequest(req)))
    }
    json(res, 200, { logged_out: true })
    return true
  }

  /**
   * A known path reached with the wrong verb answers 405, not 404.
   *
   * Every route above matches on path AND method together, so POSTing to a
   * real path with GET fell through to this catch-all and came back as "no
   * such auth route" -- indistinguishable from a typo in the path. A client
   * looking at that has no way to learn which verb is correct, and the
   * obvious next move is to change the path, which is the wrong repair.
   *
   * The Allow header is what carries the answer, and RFC 9110 makes it
   * mandatory on a 405 rather than optional. Sending the status without it
   * would name the category of mistake while withholding the fix.
   */
  const known: Record<string, string> = {
    '/api/auth/telegram': 'POST',
    '/api/auth/widget': 'POST',
    '/api/auth/refresh': 'POST',
    '/api/auth/logout': 'POST',
    '/api/auth/logout-all': 'POST',
    '/api/auth/game-token': 'POST',
    '/api/auth/pair/start': 'POST',
    '/api/auth/pair/claim': 'POST',
  }
  const allowed = known[path]
  if (allowed) {
    res.writeHead(405, { 'Content-Type': 'application/json', Allow: allowed })
    res.end(
      JSON.stringify({
        error: 'метод не подходит',
        detail: `${req.method ?? '?'} сюда нельзя, нужен ${allowed}`,
      })
    )
    return true
  }

  json(res, 404, { error: 'нет такого маршрута аутентификации' })
  return true
}
