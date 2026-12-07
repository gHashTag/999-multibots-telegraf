/**
 * THE BOT'S OWN BUSINESS SENDS MUST NOT SILENCE THE ASSISTANT.
 * Spec: business-self-echo.t27 (vendored at src/spec/business-self-echo.t27;
 * the render holds the same copy beside its own writer).
 *
 * The bug (2026-12-06, Andrey's chat): the assistant answered a client
 * through the business connection, Telegram echoed that message back to the
 * bot as an update "from the owner", and the owner branch of
 * admitBusinessMessage armed the 30-minute takeover against the assistant's
 * own words. The remote wasAgentSent() lookup could not save it: it asks the
 * RENDER, whose in-memory map is fed only by GramJS proposal sends -- a bot
 * business send is invisible to it -- and any failure or timeout answered
 * "not the agent", which read as the owner's own words.
 *
 * The fix is local first (RECORD_AT_SEND, RECORD_IS_A_ROW_FIRST): the bot is
 * the ONLY writer of business messages -- no business_connection_id anywhere
 * in the render server -- so the send itself records its row HERE, before
 * anything can echo it back. The row is durable (survives a redeploy inside
 * the echo window); the in-memory set is the cache for the event-loop fast
 * path. Classification is three-valued and follows the spec's predicates:
 *
 *   echo   -- we recorded this send ourselves, or the remote says "agent";
 *             the AI stays on, nothing is paused, no countdown is touched
 *   owner  -- the remote lookup ANSWERED "not the agent"
 *   unknown -- the remote did not answer and we hold no record:
 *             UNKNOWN PAUSES NOTHING; the AI stays on and the countdown
 *             keeps its remaining time
 */
import { Pool } from 'pg'
// Relative imports, not '@/': the render's spec test (render/src/spec/
// business-self-echo.test.ts) compiles THIS file into the render typecheck,
// where the bot's '@/*' paths do not exist. Paths that resolve the same in
// both tsconfigs keep the one-table parity test alive.
import { logger } from '../utils/logger'
import {
  AGENT_SENDS_TABLE,
  ECHO_WINDOW_MIN,
} from '../spec/business-self-echo.gen'
import {
  selfEchoKnown,
  ownerWordsConfirmed,
} from '../spec/business-self-echo.logic'

/** timestamptz rows inside the echo window only; the window is the spec's. */
const WINDOW_MIN = ECHO_WINDOW_MIN

export const AGENT_SENDS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS ${AGENT_SENDS_TABLE} (
  owner_id text NOT NULL,
  chat_id  text NOT NULL,
  msg_id   bigint NOT NULL,
  sent_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, chat_id, msg_id)
)`

const AGENT_SENDS_INSERT = `INSERT INTO ${AGENT_SENDS_TABLE} (owner_id, chat_id, msg_id)
VALUES ($1, $2, $3)
ON CONFLICT (owner_id, chat_id, msg_id) DO NOTHING`

const AGENT_SENDS_LOOKUP = `SELECT 1 FROM ${AGENT_SENDS_TABLE}
WHERE owner_id = $1 AND chat_id = $2 AND msg_id = $3
  AND sent_at > now() - make_interval(mins => $4::int)`

const keyOf = (
  owner: string | number,
  chatId: string | number,
  msgId: number
): string => `${owner}:${chatId}:${msgId}`

let pool: Pool | null = null
let tableReady = false

export function setBusinessAgentSendsDbForTests(d: Pool | null): void {
  pool = d
  tableReady = d !== null
}

export function resetBusinessAgentSendsForTests(): void {
  memory.clear()
}

/** owner:chat:msgId -> the wall clock of the record (TTL = the echo window). */
const memory = new Map<string, number>()

function sweep(now: number): void {
  const ttlMs = WINDOW_MIN * 60 * 1000
  for (const [k, at] of memory) if (now - at > ttlMs) memory.delete(k)
}

async function ensureTable(): Promise<Pool | null> {
  if (!pool) return null
  if (tableReady) return pool
  try {
    await pool.query(AGENT_SENDS_TABLE_SQL)
    tableReady = true
  } catch (e) {
    logger.warn(
      '[AgentSends] table not ready; memory cache still holds the send',
      {
        err: String(e),
      }
    )
  }
  return tableReady ? pool : null
}

/**
 * RECORD AT SEND: called with the message_id Telegram itself returned to the
 * send. Best effort in both stores; memory is written even when the DB is
 * unreachable, so a DB outage cannot resurrect the self-echo bug.
 * Returns true when at least the memory record landed.
 */
export async function recordBusinessAgentSend(
  owner: string | number,
  chatId: string | number,
  msgId: number | undefined,
  now: number = Date.now()
): Promise<boolean> {
  if (!Number.isFinite(msgId as number) || (msgId as number) <= 0) return false
  const key = keyOf(owner, chatId, msgId as number)
  memory.set(key, now)
  sweep(now)
  const p = await ensureTable()
  if (!p) return true
  try {
    await p.query(AGENT_SENDS_INSERT, [
      String(owner),
      String(chatId),
      msgId as number,
    ])
  } catch (e) {
    logger.warn(
      '[AgentSends] row insert failed; memory cache still holds the send',
      {
        err: String(e),
      }
    )
  }
  return true
}

// t27-plumbing: TTL cache read, not a rule; verdicts come from the spec
function memoryHit(
  owner: string | number,
  chatId: string | number,
  msgId: number
): boolean {
  const at = memory.get(keyOf(owner, chatId, msgId))
  if (at === undefined) return false
  if (Date.now() - at > WINDOW_MIN * 60 * 1000) {
    memory.delete(keyOf(owner, chatId, msgId))
    return false
  }
  return true
}

/** The durable half of the record: a row inside the echo window. */
async function rowHit(
  owner: string | number,
  chatId: string | number,
  msgId: number
): Promise<boolean> {
  const p = await ensureTable()
  if (!p) return false
  try {
    const r = await p.query(AGENT_SENDS_LOOKUP, [
      String(owner),
      String(chatId),
      msgId,
      WINDOW_MIN,
    ])
    return (r.rowCount ?? 0) > 0
  } catch (e) {
    logger.warn(
      '[AgentSends] row lookup failed; treated as no row, not as a verdict',
      {
        err: String(e),
      }
    )
    return false
  }
}

/**
 * The strict remote lookup. Unlike the old boolean helper, a failure, a
 * timeout or a missing key is 'unknown' -- never 'not-agent'. Three states,
 * because collapsing the third into the second is what armed the takeover
 * against the assistant's own words on 2026-12-06.
 */
async function remoteAgentSent(
  owner: string | number,
  chatId: string | number,
  msgId: number,
  timeoutMs = 3000
): Promise<'agent' | 'not-agent' | 'unknown'> {
  const base =
    process.env.RENDER_BASE_URL ||
    'https://vibee-render-production.up.railway.app'
  const key = process.env.RENDER_API_KEY || ''
  if (!key) return 'unknown'
  try {
    const r = await fetch(
      `${base}/api/crm/agent-sent?telegram_id=${encodeURIComponent(String(owner))}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': key },
        body: JSON.stringify({ lead: String(chatId), msg_id: msgId }),
        signal: AbortSignal.timeout(timeoutMs),
      }
    )
    if (!r.ok) return 'unknown'
    const data = (await r.json()) as { agent?: boolean }
    return data.agent === true ? 'agent' : 'not-agent'
  } catch {
    return 'unknown'
  }
}

export type EchoVerdict = 'echo' | 'owner' | 'unknown'

/**
 * THE ONE CLASSIFIER the owner branch of admitBusinessMessage must use.
 * Spec laws it realises: self_echo_known (our own record OR the remote says
 * agent), owner_words_confirmed (the remote ANSWERED and said not-agent --
 * the answer must be positive evidence), unknown_pauses_nothing.
 */
export async function classifyBusinessMessage(
  owner: string | number,
  chatId: string | number,
  msgId: number
): Promise<EchoVerdict> {
  const [inMemory, inDb, remote] = await Promise.all([
    Promise.resolve(memoryHit(owner, chatId, msgId)),
    rowHit(owner, chatId, msgId),
    remoteAgentSent(owner, chatId, msgId),
  ])
  const recordedLocally = inMemory || inDb
  const remoteSaysAgent = remote === 'agent'
  if (selfEchoKnown(recordedLocally, remoteSaysAgent)) return 'echo'
  if (ownerWordsConfirmed(remote !== 'unknown', remoteSaysAgent)) return 'owner'
  return 'unknown'
}

export const _internal = { keyOf, WINDOW_MIN }
