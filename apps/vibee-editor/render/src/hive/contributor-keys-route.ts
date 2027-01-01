import type { IncomingMessage } from 'node:http'
import { authenticate, verifiedTelegramId } from '../../auth'
import { canSeal, seal, unseal } from '../agent/meta-connect'
import {
  personalKeyCheck,
  personalLabel,
  personalProvider,
  vendorCode,
  type Provider,
} from '../agent/provider'
import * as SPEC from '../spec/hive-contributor-keys.gen'
import * as RULES from '../spec/hive-contributor-keys.logic'

/**
 * A person's own model provider keys: one sealed row per person and provider,
 * the door that manages them, and the door the person's own turn reads them
 * through. Every rule is hive-contributor-keys.t27's and runs from its compiled
 * body; this file is the I/O around it.
 */
type Json = Record<string, unknown>
type Reply = { status: number; body: Json }
type Auth = { via: string; allowed: boolean; telegramId: string | null }
type Env = Record<string, string | undefined>
export interface KeyDb {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export interface ContributorKeyDeps {
  identity?: (req: IncomingMessage) => Auth
  readBody?: (req: IncomingMessage) => Promise<string>
  fetchImpl?: typeof fetch
  db?: () => Promise<KeyDb | null>
  env?: Env
}

const PROVIDERS = SPEC.PROVIDERS.split(',')
const ACTIONS = SPEC.ACTIONS.split(',')

export function contributorRequestIdentity(req: IncomingMessage): Auth {
  const auth = authenticate(req)
  return {
    via: auth.via,
    allowed: auth.allowed && !auth.wouldReject,
    telegramId:
      auth.via === 'session'
        ? auth.telegramId || null
        : auth.via === 'telegram'
          ? verifiedTelegramId(req)
          : null,
  }
}

/** Only a verified person can manage credentials; delegated tokens cannot. */
export function isContributorIdentity(
  via: string,
  allowed: boolean,
  telegramId: string | null
): string | null {
  const id = telegramId ?? ''
  const signed = RULES.subjectFits(
    id.length,
    !/[^0-9]/.test(id),
    /^[1-9]/.test(id)
  )
  return RULES.mayManage(
    allowed,
    via === 'session' || via === 'telegram',
    signed
  )
    ? `telegram:${id}`
    : null
}

export function isContributorKeyPath(path: string): boolean {
  return path === '/api/hive/keys' || path.startsWith('/api/hive/keys/')
}

function record(value: unknown): value is Json {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function safeContributionBody(
  raw: string
): { provider: string; apiKey: string } | null {
  if (!RULES.bodyFits(Buffer.byteLength(raw))) return null
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (!record(value)) return null
  const { provider, apiKey } = value
  if (
    !RULES.bodyAllowed(
      true,
      typeof provider === 'string' && PROVIDERS.includes(provider),
      Object.keys(value).every(k => k === 'provider' || k === 'apiKey')
    ) ||
    typeof apiKey !== 'string' ||
    !RULES.secretFits(apiKey.length, !/[^\x21-\x7e]/.test(apiKey))
  )
    return null
  return { provider: provider as string, apiKey }
}

/** Bounded streaming read; oversized input is drained without keeping the secret. */
export function readContributorBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = []
    let bytes = 0
    const data = (chunk: Buffer | string) => {
      const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      bytes += part.length
      if (!RULES.bodyFits(bytes)) {
        parts.length = 0
        req.off('data', data)
        req.off('end', end)
        req.resume()
        reject(new Error('body_too_large'))
      } else parts.push(part)
    }
    const end = () => resolve(Buffer.concat(parts).toString('utf8'))
    req.on('data', data)
    req.once('end', end)
    req.once('error', () => reject(new Error('invalid_body')))
    req.once('aborted', () => reject(new Error('invalid_body')))
  })
}

/* ---------------------------------------------------------------------------
 * The table. Every statement but its creation names the person first.
 * ------------------------------------------------------------------------- */

const ready = new WeakSet<object>()
async function ensureTable(db: KeyDb): Promise<void> {
  if (ready.has(db)) return
  await db.query(`CREATE TABLE IF NOT EXISTS person_provider_keys (
    person text NOT NULL,
    provider text NOT NULL,
    sealed text NOT NULL,
    mask text NOT NULL,
    enabled boolean NOT NULL DEFAULT true,
    state text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    checked_at timestamptz,
    PRIMARY KEY (person, provider)
  )`)
  ready.add(db)
}

type Row = {
  provider: string
  sealed: string
  mask: string
  enabled: boolean
  state: string
  created_at: Date | string
  checked_at: Date | string | null
}
const COLUMNS = 'provider, sealed, mask, enabled, state, created_at, checked_at'

async function rowsOf(db: KeyDb, person: string): Promise<Row[]> {
  await ensureTable(db)
  const out = await db.query(
    `SELECT ${COLUMNS} FROM person_provider_keys WHERE person = $1`,
    [person]
  )
  return (out.rows as Row[])
    .filter(r => PROVIDERS.includes(r.provider))
    .sort(
      (a, b) => PROVIDERS.indexOf(a.provider) - PROVIDERS.indexOf(b.provider)
    )
}

const time = (v: Date | string | null) => (v ? new Date(v).toISOString() : null)

/** What leaves the store: never the sealed value, never the key. */
const shown = (r: Row): Json => ({
  provider: r.provider,
  mask: r.mask,
  state: r.state,
  enabled: r.enabled,
  createdAt: time(r.created_at),
  checkedAt: time(r.checked_at),
})

/**
 * The key is sealed together with whose it is and which provider it is for, so
 * a sealed value moved to another row opens to the wrong names and is refused.
 */
function open(row: Row, person: string, env: Env): string | null {
  try {
    const held = JSON.parse(unseal(row.sealed, env))
    return held.person === person && held.provider === row.provider
      ? String(held.key)
      : null
  } catch {
    return null
  }
}

async function setState(
  db: KeyDb,
  person: string,
  row: Row,
  state: string
): Promise<Row | null> {
  // Only the value that was asked about: a key replaced meanwhile keeps its own.
  const out = await db.query(
    `UPDATE person_provider_keys SET state = $3, checked_at = now()
      WHERE person = $1 AND provider = $2 AND sealed = $4 RETURNING ${COLUMNS}`,
    [person, row.provider, state, row.sealed]
  )
  return (out.rows[0] as Row) ?? null
}

/** A provider's words are read for Kie's embedded code only, then dropped. */
async function check(
  provider: string,
  key: string,
  ask: typeof fetch
): Promise<string> {
  const { url, init, emptyRequest } = personalKeyCheck(provider, key)
  let status = 0
  try {
    const res = await ask(url, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(SPEC.CHECK_TIMEOUT_MS),
    })
    status = res.status
    const text = await res.text().catch(() => '')
    if (provider === 'kie' && res.ok)
      status = Number(vendorCode(text)) || status
  } catch {
    /* No answer. The error's words stay here. */
  }
  return RULES.checkState(status, emptyRequest)
}

/* ---------------------------------------------------------------------------
 * The turn's door.
 * ------------------------------------------------------------------------- */

export interface OwnKeys {
  providers: Provider[]
  /** The provider would not take this key: the page says so. */
  refused(provider: Provider): Promise<void>
}

export async function ownKeys(
  db: KeyDb,
  telegramId: string,
  env: Env = process.env
): Promise<OwnKeys> {
  const none: OwnKeys = { providers: [], refused: async () => {} }
  if (
    !RULES.mayStore(canSeal(env), Boolean(db)) ||
    !isContributorIdentity('session', true, telegramId)
  )
    return none
  const held = new Map<string, Row>()
  const providers: Provider[] = []
  try {
    for (const row of await rowsOf(db, telegramId)) {
      const key = open(row, telegramId, env)
      if (
        !RULES.turnMayUse(
          row.enabled,
          row.state === SPEC.STATE_REFUSED,
          key !== null
        )
      )
        continue
      held.set(row.provider, row)
      providers.push(personalProvider(row.provider, key as string))
    }
  } catch {
    console.warn('[own-keys] the store did not answer')
    return none
  }
  return {
    providers,
    async refused(p) {
      const row = held.get(p.own ?? '')
      if (!row) return
      await setState(db, telegramId, row, SPEC.STATE_REFUSED).catch(() =>
        console.warn('[own-keys] a refusal was not recorded')
      )
    },
  }
}

/* ---------------------------------------------------------------------------
 * The person's door.
 * ------------------------------------------------------------------------- */

export async function handleContributorKeys(
  req: IncomingMessage,
  deps: ContributorKeyDeps
): Promise<Reply> {
  const fail = (status: number, error: string): Reply => ({
    status,
    body: { error },
  })
  const auth = (deps.identity ?? contributorRequestIdentity)(req)
  const subject = isContributorIdentity(auth.via, auth.allowed, auth.telegramId)
  if (!subject) return fail(401, 'authentication_required')
  const person = subject.slice('telegram:'.length)

  const path = (req.url || '').split('?')[0]
  const route = /^\/api\/hive\/keys(?:\/([a-z]+)(?:\/([a-z]+))?)?$/.exec(path)
  if (!route || route[0] !== path) return fail(404, 'not_found')
  const [, provider, action] = route
  const method = req.method ?? ''
  if (provider) {
    if (
      !RULES.routeAllowed(
        true,
        PROVIDERS.includes(provider),
        action ? ACTIONS.includes(action) : method === 'DELETE'
      )
    )
      return fail(404, 'not_found')
    if (method !== (action ? 'POST' : 'DELETE'))
      return fail(405, 'method_not_allowed')
  } else if (method !== 'GET' && method !== 'POST')
    return fail(405, 'method_not_allowed')

  const env = deps.env ?? process.env
  const ask = deps.fetchImpl ?? fetch
  try {
    const db = (await deps.db?.()) ?? null
    if (!RULES.mayStore(canSeal(env), db !== null) || !db)
      return fail(SPEC.STORE_OFF_STATUS, 'not_configured')

    if (!provider && method === 'GET')
      return {
        status: 200,
        body: {
          keys: (await rowsOf(db, person)).map(shown),
          providers: PROVIDERS.map(id => ({ id, label: personalLabel(id) })),
        },
      }

    if (!provider) {
      if (
        !String(req.headers['content-type'] || '')
          .toLowerCase()
          .startsWith('application/json')
      )
        return fail(415, 'json_required')
      let raw: string
      try {
        raw = await (deps.readBody ?? readContributorBody)(req)
      } catch {
        return fail(400, 'invalid_body')
      }
      const sent = safeContributionBody(raw)
      if (!sent) return fail(400, 'invalid_body')
      await ensureTable(db)
      const sealed = seal(
        JSON.stringify({ person, provider: sent.provider, key: sent.apiKey }),
        env
      )
      const state = await check(sent.provider, sent.apiKey, ask)
      const out = await db.query(
        `INSERT INTO person_provider_keys (person, provider, sealed, mask, state, checked_at)
         VALUES ($1, $2, $3, $4, $5, now())
         ON CONFLICT (person, provider) DO UPDATE SET sealed = $3, mask = $4,
           state = $5, enabled = true, checked_at = now()
         RETURNING ${COLUMNS}`,
        [
          person,
          sent.provider,
          sealed,
          sent.apiKey.slice(-SPEC.MASK_CHARS),
          state,
        ]
      )
      return { status: 200, body: { key: shown(out.rows[0] as Row) } }
    }

    const row = (await rowsOf(db, person)).find(r => r.provider === provider)
    if (!row) return fail(404, 'not_found')
    let next: Row | null
    if (!action) {
      await db.query(
        `DELETE FROM person_provider_keys WHERE person = $1 AND provider = $2 RETURNING provider`,
        [person, provider]
      )
      return { status: 200, body: { deleted: provider } }
    } else if (action === 'check') {
      const key = open(row, person, env)
      // A row that does not open was sealed for another secret or another row.
      if (key === null) return fail(409, 'key_unreadable')
      next = await setState(db, person, row, await check(provider, key, ask))
    } else {
      const out = await db.query(
        `UPDATE person_provider_keys SET enabled = $3
          WHERE person = $1 AND provider = $2 RETURNING ${COLUMNS}`,
        [person, provider, action === 'enable']
      )
      next = (out.rows[0] as Row) ?? null
    }
    return next
      ? { status: 200, body: { key: shown(next) } }
      : fail(404, 'not_found')
  } catch {
    // A database or cipher error may quote what it was handed. It stays here.
    console.error('[own-keys] the store failed')
    return fail(SPEC.STORE_OFF_STATUS, 'store_unavailable')
  }
}
