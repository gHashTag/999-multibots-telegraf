/**
 * THE RENDER'S HALF OF "THE AGENT'S OWN MESSAGES MUST NOT SILENCE THE AGENT".
 *
 * The bot keeps the authoritative record of its own business sends
 * (src/services/businessAgentSends.ts, memory + the `business_agent_sends`
 * row). But the bot is not the only writer: the render's GramJS session sends
 * proposals as the owner (tg-proposals), and those messages come back to the
 * bot as "the owner typed" in the very same way. So the send writes a row
 * HERE too, into the same table in the same Postgres, keyed the same way.
 * The numbers are the spec's (automation/business-self-echo): the table name,
 * the row-first rule, the echo window.
 *
 * The CREATE and the INSERT are the bot's strings, byte for byte; the
 * parity test beside the spec compares the two files so they cannot drift.
 */
import { AGENT_SENDS_TABLE } from '../spec/business-self-echo.gen'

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

type Pool = {
  query(sql: string, params?: unknown[]): Promise<{ rows?: any[] }>
}

/** Created once per pool; a test's fresh double gets its own CREATE. */
const ready = new WeakSet<object>()

/**
 * Record one message the render itself sent as the owner. False means the
 * row did not land (bad id, or the base refused): the echo detection then
 * falls back to the lookup, which answers 'unknown' rather than 'not-agent'
 * -- fail-open, as the spec demands. Never throws.
 */
export async function recordBusinessAgentSendRow(
  pool: Pool,
  owner: string | number,
  chatId: string | number,
  msgId: unknown
): Promise<boolean> {
  if (typeof msgId !== 'number' || !Number.isFinite(msgId) || msgId <= 0) {
    return false
  }
  try {
    if (!ready.has(pool as object)) {
      await pool.query(AGENT_SENDS_TABLE_SQL)
      ready.add(pool as object)
    }
    await pool.query(AGENT_SENDS_INSERT, [String(owner), String(chatId), msgId])
    return true
  } catch (e) {
    console.error('[AgentSends] render row write failed', String(e))
    return false
  }
}
