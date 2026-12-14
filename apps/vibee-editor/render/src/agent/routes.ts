/**
 * Входы агента: чат мини-аппа и MCP для ЛЮБОГО внешнего агента.
 *
 * СЕРВИС СПРОЕКТИРОВАН ПОД АГЕНТА КАК ГЛАВНОГО ПОЛЬЗОВАТЕЛЯ. Что это значит
 * на практике — каждое решение ниже принято из опыта работы агентом:
 *
 * 1. GET /mcp отдаёт КАРТОЧКУ ПОДКЛЮЧЕНИЯ обычным текстом. Агент, которому
 *    дали голый адрес, первым делом делает GET. Ответ «405 Method Not
 *    Allowed» стоит ему витка и ничего не объясняет.
 * 2. ОШИБКА ОБЯЗАНА ГОВОРИТЬ, ЧТО ДЕЛАТЬ ДАЛЬШЕ. Не «invalid arguments», а
 *    «поле description должно содержать хештег — добавь и повтори». Агент
 *    исправляется за один виток вместо трёх попыток вслепую.
 * 3. ЕСТЬ ДЕШЁВАЯ РАЗВЕДКА. whoami и feed_stats бесплатны и мгновенны:
 *    агенту нужно понять, где он оказался, не тратя денег и не меняя
 *    состояния.
 * 4. СЕРВИС ЧЕСТНО ГОВОРИТ, ЧЕГО НЕ УМЕЕТ. Список отсутствующих возможностей
 *    отдаётся прямо в карточке — иначе агент потратит витки, выясняя это
 *    перебором.
 * 5. ОДИН РЕЕСТР НА ВСЕ ВХОДЫ. Рукописный список возможностей в этом проекте
 *    уже расходился с реализацией: /compositions обещал шесть шаблонов при
 *    одной существующей композиции.
 */
import { randomUUID } from 'node:crypto'
import { TAB_CONVERSATION_PREFIX } from './profession'
import { TAB_KEYS } from '../spec/bot-topic-tabs.gen'
import {
  agentListingById,
  liveMarketplaceAgentById,
  marketplaceAgentById,
} from '../../../packages/vibee-atoms/src/agent-marketplace'
import { keepers } from '../hive/roles'
// The page roster's adapter gate (hermes / deepseek-harness / tri-claw).
import { rosterAdapterGate } from './roster-adapters'
import { assertArgs } from './tool-args'
import { toolFailureCode } from './tool-refusal'
import type { IncomingMessage, ServerResponse } from 'http'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import {
  verifyAppSession,
  isGameToken,
  verifyGameToken,
  SessionError,
} from '../../session'
import { TOOLS_BY_NAME, toMcpTools, countInitDataToolCall } from './tools'
import { scopeOf, t27Hidden } from './t27-tools'
import { runAgent, type ChatMessage } from './chat'
import { honestyLogFields, honestyNote } from './claimed-but-not-done'
import { rememberMiniAppFiles } from './miniapp-media'
import { widgetsOfTurn } from './client-widgets'
import { ownerWordsOf } from './assistant-opt-out'
import { heardFrom } from './printed-facts'
import { resolveProvider } from './provider'
import { roomGetsClientCard } from './office-crm'
import { verifiedTelegramId, hasServerKey, initDataBotOf } from '../../auth'
import {
  editorialAccess,
  editorialKeyOwner,
  EDITORIAL_SCOPE_VERSION,
  EDITORIAL_TOOLS,
  type AgentIdentity,
} from '../../editorial-key-scope'
import {
  записатьРеплику,
  прочитатьРазговор,
  собратьОтвет,
  удалитьРеплику,
  очиститьРазговор,
  РЕПЛИК_ПО_УМОЛЧАНИЮ,
  SELF_THREAD,
  CLIENT_ID_RE,
  clientThread,
  marketplaceAgentThread,
  supervisorThread,
  ROOM_ID_RE,
  roomThread,
  CONVERSATION_RE,
  conversationThread,
  splittable,
} from './conversation'

/**
 * WHICH THREAD A REQUEST TALKS TO, AND WHETHER IT MAY.
 *
 * `body.client` / `?client=` names a client; the thread is `client:<id>`.
 * Without it the request is about the caller's own thread and nothing here
 * changes. Spec: t27 specs/automation/crm-client-workspace.t27.
 *
 * Fail-closed and BEFORE any read of the thread: a malformed id is 400, a
 * caller who is not a seller is 403, and the owner naming themselves as a
 * client is 400. The seller check is the gate's own lookup of the caller's
 * row (`isSeller`), keyed by the verified id -- nothing about the client is
 * read here.
 */
/** Why a thread gate refused: the names a client may translate. */
export type GateCode = 'bad_request' | 'agent_unavailable' | 'agent_adapter_missing' | 'not_seller'

export type ThreadGate =
  | {
      ok: true
      thread: string
      client: string | null
      agent?: string
      /** The Queen's thread beside a client's: a supervisor, no tools. */
      supervisor?: boolean
      /** Set when the turn belongs to a room rather than to a person. */
      room?: string
      /** One of several conversations under the base thread (withConversation). */
      conversation?: string
      /** The kanban card the turn is about, "gHashTag/t27#5382" (withTask). */
      task?: string
    }
  /*
   * `code` names the refusal for a client that translates it
   * (agent-chat-codes.test.ts); `error` stays the developer's words.
   */
  | { ok: false; status: number; code: GateCode; error: string }

/**
 * A trainee that earned its place: STREAK_DAYS passing daily checks in a row
 * (agent-acceptance.ts). Asked only for a catalogued trainee and a caller
 * who is not a keeper; any failure to read the verdicts keeps it closed --
 * a client is never sold a trainee on an unanswered question.
 */
async function earnedAgent(
  getPool: () => any,
  rawAgent: unknown
): Promise<ReturnType<typeof marketplaceAgentById>> {
  const agent = marketplaceAgentById(rawAgent)
  if (!agent) return null
  try {
    const { streaks, STREAK_DAYS } = await import('./agent-acceptance')
    const days = await streaks(await getPool())
    return (days[agent.id] ?? 0) >= STREAK_DAYS ? agent : null
  } catch {
    return null
  }
}

/**
 * Which agent this caller may open, or null. A live agent is open to everybody;
 * a trainee to a keeper, or to anybody once it earned the market by
 * STREAK_DAYS passing daily checks. A keeper may also preview the page roster
 * (Hermes / DeepSeek Harness); those entries are deliberately not paid
 * listings, and normal users still cannot open them.
 */
async function availableAgent(
  rawAgent: unknown,
  owner: string,
  getPool: () => any
): Promise<ReturnType<typeof marketplaceAgentById>> {
  if (keepers().includes(String(owner))) return agentListingById(rawAgent)
  return (
    liveMarketplaceAgentById(rawAgent) ?? (await earnedAgent(getPool, rawAgent))
  )
}

export async function threadFor(
  rawClient: unknown,
  owner: string,
  getPool: () => any,
  rawAgent?: unknown,
  /** A group chat id, negative, when the turn belongs to a room. */
  rawRoom?: unknown,
  /**
   * `supervisor`: the Queen's conversation ABOUT this client, beside the
   * agent's (owner, 2026-09-24: "on the right, a chat with the Queen who has
   * the client card and history in context and can set the agent a task").
   * Only with a client; its own thread, so neither conversation leaks into
   * the other's memory. The same seller gate as the client thread.
   */
  rawRole?: unknown
): Promise<ThreadGate> {
  const supervisor = rawRole === 'supervisor'
  if (supervisor && (rawClient == null || rawClient === ''))
    return {
      ok: false,
      status: 400,
      code: 'bad_request',
      error: 'supervisor needs a client',
    }
  const wantsAgent = rawAgent != null && rawAgent !== ''
  const wantsClient = rawClient != null && rawClient !== ''
  // The Queen supervises a client's conversation; she brings no specialist.
  if (supervisor && wantsAgent)
    return {
      ok: false,
      status: 400,
      code: 'bad_request',
      error: 'supervisor takes no agent',
    }
  if (wantsAgent && !wantsClient) {
    /*
     * OWNER PREVIEW (#2957). A trainee goes live only after one real run,
     * and until now nobody could open a trainee at all -- so no run could
     * happen. A keeper (hive/roles.ts: HIVE_KEEPERS, or the platform owner)
     * may open any catalogued agent; everybody else still gets live ones
     * only, so a client is never sold a trainee.
     */
    const agent = await availableAgent(rawAgent, owner, getPool)
    if (!agent)
      return {
        ok: false,
        status: 400,
        code: 'agent_unavailable',
        error: 'agent is not available',
      }
    /*
     * AN AGENT'S OWN BOT IN THE HIVE GROUP (spec agent-hive-group.t27). The
     * memory is the room's, as for any group turn -- every agent of the hive
     * reads what the others said there -- and the agent brings its persona.
     * Before this branch the room was dropped and a group turn went into the
     * agent's private thread with the asker, in front of the whole group.
     */
    if (rawRoom != null && rawRoom !== '') {
      const room = String(rawRoom).trim()
      if (!ROOM_ID_RE.test(room))
        return {
          ok: false,
          status: 400,
          code: 'bad_request',
          error: 'bad room',
        }
      return {
        ok: true,
        thread: roomThread(room),
        client: null,
        agent: agent.id,
        room,
      }
    }
    return {
      ok: true,
      thread: marketplaceAgentThread(agent.id),
      client: null,
      agent: agent.id,
    }
  }
  /*
   * A ROOM, and the memory belongs to it (conversation.ts roomThread).
   *
   * Issue #2644 put "do not call the agent in the room" out of scope because
   * a group turn was keyed by the ASKER: the answer carried their private
   * correspondence and the turn was written back into it, in front of the
   * others. Keyed by the chat, neither happens.
   *
   * No seller check, unlike a client thread: a room is not somebody's lead,
   * it is a place, and everyone who can write in it is already inside. What
   * stays personal is IDENTITY -- tools, wallet and rights are still the
   * asker's, because the room does not own a person's money.
   */
  if (rawRoom != null && rawRoom !== '') {
    const room = String(rawRoom).trim()
    if (!ROOM_ID_RE.test(room))
      return { ok: false, status: 400, code: 'bad_request', error: 'bad room' }
    return { ok: true, thread: roomThread(room), client: null, room }
  }
  if (rawClient == null || rawClient === '')
    return { ok: true, thread: SELF_THREAD, client: null }
  const client = String(rawClient).trim()
  if (!CLIENT_ID_RE.test(client))
    return { ok: false, status: 400, code: 'bad_request', error: 'bad client' }
  if (client === String(owner))
    return { ok: false, status: 400, code: 'bad_request', error: 'bad client' }
  let seller = false
  try {
    const { isSeller } = await import('./telegram-tools')
    const pool = await getPool()
    seller = await isSeller({ telegramId: String(owner), pool })
  } catch {
    seller = false
  }
  if (!seller)
    return { ok: false, status: 403, code: 'not_seller', error: 'not a seller' }
  if (supervisor)
    return {
      ok: true,
      thread: supervisorThread(client),
      client,
      supervisor: true,
    }
  if (!wantsAgent) return { ok: true, thread: clientThread(client), client }
  /*
   * A SPECIALIST CALLED INTO A CLIENT'S CONVERSATION (owner, 2026-09-26:
   * "add the agents to the chat for working with clients"). The memory stays
   * the CLIENT's -- one conversation about one person, whoever helps with
   * it -- and the agent brings its contract and skills to that turn. The
   * seller check above still decides whether the caller may talk about this
   * client at all; the agent gate is the same one its own thread uses.
   */
  const agent = await availableAgent(rawAgent, owner, getPool)
  if (!agent)
    return {
      ok: false,
      status: 400,
      code: 'agent_unavailable',
      error: 'agent is not available',
    }
  return { ok: true, thread: clientThread(client), client, agent: agent.id }
}

/**
 * ONE OF SEVERAL CONVERSATIONS (conversation.ts CONVERSATION_RE).
 *
 * Applied after threadFor has said the caller may use the base thread at
 * all, so a conversation id never opens anything its base did not. Absent,
 * the gate is returned untouched: every existing caller -- the bot included --
 * keeps talking to exactly the thread it did.
 */
export function withConversation(gate: ThreadGate, raw: unknown): ThreadGate {
  if (!gate.ok || raw == null || raw === '') return gate
  const conversation = String(raw)
  if (!CONVERSATION_RE.test(conversation))
    return {
      ok: false,
      status: 400,
      code: 'bad_request',
      error: 'bad conversation',
    }
  if (gate.client || gate.room || gate.supervisor || !splittable(gate.thread))
    return {
      ok: false,
      status: 400,
      code: 'bad_request',
      error: 'only your own and a specialist thread have several conversations',
    }
  return {
    ...gate,
    thread: conversationThread(gate.thread, conversation),
    conversation,
  }
}

/**
 * A KANBAN CARD'S CONVERSATION (task-thread.ts; spec kanban-card-chat.t27).
 *
 * Applied after threadFor and withConversation, so it narrows and never
 * widens: the caller's own thread becomes the task's, a specialist may come
 * along (WITH_AGENT), and a client, a room, the Queen's seat or a ?c= under it
 * is refused rather than silently dropped. Absent, the gate is untouched.
 */
export async function withTask(
  gate: ThreadGate,
  raw: unknown
): Promise<ThreadGate> {
  if (!gate.ok || raw == null || raw === '') return gate
  const { resolveTask, taskThread, taskLabel, combines } = await import(
    './task-thread'
  )
  if (
    gate.supervisor ||
    !combines(!!gate.client, !!gate.room, !!gate.conversation)
  )
    return {
      ok: false,
      status: 400,
      code: 'bad_request',
      error: 'a task is its own conversation: no client, room or conversation',
    }
  const task = await resolveTask(raw)
  if (!task)
    return { ok: false, status: 400, code: 'bad_request', error: 'bad task' }
  return { ...gate, thread: taskThread(task), task: taskLabel(task) }
}

function taskParam(req: IncomingMessage): string | null {
  return new URL(req.url || '', 'http://x').searchParams.get('task')
}

function conversationParam(req: IncomingMessage): string | null {
  return new URL(req.url || '', 'http://x').searchParams.get('conversation')
}

/** The client id from the query string, or null when absent. */
function clientParam(req: IncomingMessage): string | null {
  return new URL(req.url || '', 'http://x').searchParams.get('client')
}

function agentParam(req: IncomingMessage): string | null {
  return new URL(req.url || '', 'http://x').searchParams.get('agent')
}

/*
 * The room a group turn was written into: the bot reads the history of the
 * same thread it posts to. Without it a group turn was sent with the asker's
 * PRIVATE history as context. Rows stay keyed by the asker (conversation.ts),
 * so a room read shows only their own turns there.
 */
function roomParam(req: IncomingMessage): string | null {
  return new URL(req.url || '', 'http://x').searchParams.get('room')
}

function roleParam(req: IncomingMessage): string | null {
  return new URL(req.url || '', 'http://x').searchParams.get('role')
}

/**
 * CONSTANT-TIME key comparison.
 *
 * A plain `a === b` returns at the first differing character, so response time
 * leaks the key prefix by prefix and it can be guessed piece by piece. initData
 * and X-Api-Key in auth.ts already use timingSafeEqual; the agent key lagged
 * behind.
 *
 * timingSafeEqual needs buffers of equal length and keys differ in length, so
 * the comparison runs over SHA-256 of each (always 32 bytes). That also stops
 * the key's length leaking through the buffer's length.
 */
function sameKey(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb)
}

/**
 * Ключи внешних агентов: AGENT_KEYS="ключ1:telegramId,ключ2:telegramId".
 *
 * Ключ ПРИВЯЗАН к человеку. Без привязки инструмент не знает, чью ленту
 * читать и от чьего имени публиковать, а «telegram_id в аргументах» означал
 * бы, что любой желающий публикует от чужого имени.
 */
export function agentKeyOwner(key: string): string | null {
  if (editorialKeyOwner(key) !== null) return null
  const raw = process.env.AGENT_KEYS || ''
  if (!key) return null
  let owner: string | null = null
  for (const pair of raw.split(',')) {
    const [k, id] = pair.split(':').map(s => s.trim())
    // Walk EVERY key instead of returning at the first hit: an early return
    // would reveal which key matched through the iteration count. The key set
    // is small and server-side, but keeping the comparison constant is cheap.
    if (k && id && sameKey(k, key)) owner = id
  }
  return owner
}

/**
 * Read a request body, bounded.
 *
 * The old version accumulated `b += c.toString()` with no cap, no deadline and
 * no error handler, and it is the shared body reader for ~10 POST/DELETE routes
 * (feed, assets, tokens, agent-chat, mcp, a2a). Three ways to hurt it: a huge
 * body exhausted memory; a client that never sent `end` left the promise
 * pending forever, holding the connection; a socket error left it pending with
 * no resolve and no reject. See #901.
 *
 * Now it rejects on any of the three. Every caller already does
 * `JSON.parse(await readBody(req))` inside a try/catch — bad JSON would crash
 * them otherwise — so a rejection is caught by the same handler that catches a
 * parse error, and turns into that route's error response.
 *
 * The limits are generous on purpose: bodies here are JSON, so 10 MB is far
 * above anything legitimate while still bounding the unbounded case, and 60 s
 * outlasts a slow-but-real upload while still bounding a client that stalls.
 */
export function readBody(
  req: IncomingMessage,
  maxBytes = 10 * 1024 * 1024,
  timeoutMs = 60_000
): Promise<string> {
  return new Promise((resolve, reject) => {
    let b = ''
    let size = 0
    let settled = false
    const settle = (fn: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn()
    }
    const timer = setTimeout(
      () =>
        settle(() => {
          req.destroy()
          reject(new Error('readBody: timed out'))
        }),
      timeoutMs
    )
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > maxBytes) {
        settle(() => {
          req.destroy()
          reject(new Error('readBody: body too large'))
        })
        return
      }
      b += c.toString()
    })
    req.on('end', () => settle(() => resolve(b)))
    req.on('error', err => settle(() => reject(err)))
    req.on('aborted', () =>
      settle(() => reject(new Error('readBody: client aborted')))
    )
  })
}

function json(res: ServerResponse, code: number, obj: unknown) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(obj))
}

const CARD = () => {
  let провайдер = 'не настроен'
  let размышление = false
  try {
    const p = resolveProvider()
    провайдер = `${p.id} / ${p.model}`
    размышление = p.thinking
  } catch (e) {
    провайдер = String(e).slice(0, 160)
  }
  return {
    сервис: 'Trinity S³AI — фабрика рилсов',
    протокол: 'MCP поверх JSON-RPC 2.0',
    как_подключиться: {
      шаг1: 'Получите ключ у владельца: он выдаётся на ваш telegram_id.',
      шаг2: 'Шлите POST на этот же адрес с заголовком X-Agent-Key: <ключ>.',
      шаг3: 'Начните с {"jsonrpc":"2.0","id":1,"method":"tools/list"}.',
      пример:
        'curl -s https://vibee-render-production.up.railway.app/mcp ' +
        "-H 'X-Agent-Key: КЛЮЧ' -H 'Content-Type: application/json' " +
        '-d \'{"jsonrpc":"2.0","id":1,"method":"tools/list"}\'',
    },
    методы: ['initialize', 'tools/list', 'tools/call'],
    инструментов: toMcpTools().length,
    модель: провайдер,
    видно_размышление: размышление,
    чего_сервис_НЕ_умеет: [
      'публикация от чужого имени: telegram_id берётся из ключа, а не из аргументов',
      'удаление записей ленты',
    ],
    производство: [
      'image_generate: картинка по описанию — файл сразу в S3; цепочка и кто нарисовал — в поле provider. Бесплатное звено ставит знак pollinations.ai (поле watermark): это черновик, не для клиента и не для поста', // cyrillic-ok: the manifest's own words
      'audio_generate: озвучка текста (Kie ElevenLabs; клон голоса недоступен — Replicate выключен)', // cyrillic-ok: the manifest's own words
      'video_generate: видеоролик по описанию на Kie (по умолчанию hailuo 02 pro, фотореалистично, если стиль не назван); цена до нажатия, как в приложении', // cyrillic-ok: the manifest's own words
      'reel_render: сборка рилса в mp4 (Remotion), ждёт окончания',
    ],
    совет:
      'Начните с whoami и feed_stats — они бесплатны, мгновенны и ничего не меняют.',
  }
}

/** GET /mcp — карточка подключения. Публичная намеренно. */
export function handleMcpCard(res: ServerResponse, accept = '') {
  // An MCP client over HTTP opens a server stream with GET and
  // Accept: text/event-stream. We push nothing unasked, and the transport
  // says so with 405; the card stays for a person or an agent reading JSON.
  if (
    /text\/event-stream/i.test(accept) &&
    !/application\/json/i.test(accept)
  ) {
    res.writeHead(405, { Allow: 'POST' })
    res.end()
    return
  }
  json(res, 200, CARD())
}

/** POST /mcp — JSON-RPC. */
/**
 * Identity including ISSUED keys -- the async layer above chatIdentity.
 *
 * WHY IT IS NEEDED. `handleAgentKeys` issues a key and, in its own response,
 * promises: "Connect with X-Agent-Key to POST /mcp or /a2a". The only resolver
 * was `chatIdentity`, which knows `AGENT_KEYS` from the environment and never
 * reads `agent_keys`. An issued key therefore worked NOWHERE while the endpoint
 * claimed otherwise. Until the issue route was wired (cycle 226) nobody could
 * hear that promise; now they can, so the gap became real.
 *
 * The source order matches chatIdentity, and the database comes LAST: a
 * signature and a session prove a person is present right now, while a key is
 * long-lived and revocable. A revoked key resolves to nobody -- `revoked =
 * FALSE` sits in the query, otherwise revocation would be a row change with no
 * consequence.
 *
 * A database error does NOT grant access: if it cannot be read we return null
 * and the caller answers 401. Refusing because the store is unreachable is
 * more honest than letting someone in unchecked.
 */
export async function resolveIdentity(
  req: IncomingMessage,
  getPool: () => any
): Promise<string | null> {
  // A string-only identity must never shed an editorial credential's scope.
  if (editorialAccess(req).kind !== 'none') return null
  const sync = chatIdentity(req, verifiedTelegramId(req))
  if (sync) return sync

  /*
   * ЧЕТВЁРТАЯ ЛИЧНОСТЬ: НАШ СОБСТВЕННЫЙ СЕРВИС БОТА.
   *
   * Сервис бота разговаривает с агентом ОТ ИМЕНИ ЧЕЛОВЕКА, который написал
   * ему в Telegram. Подписи мини-аппа у него нет и быть не может — она
   * существует только внутри WebView, — а личного ключа агента у каждого
   * пользователя тоже нет. Без этой ветки бот не мог бы позвать агента ни за
   * кого, и «вся работа в чате бота» осталась бы обещанием.
   *
   * Механизм тот же, что уже принят в этом сервисе для внутренних вызовов
   * (DELETE /api/feed/:id, GET /api/feed/pending): общий серверный ключ плюс
   * ЯВНО названный telegram_id.
   *
   * Два условия, оба обязательны:
   *
   *  1. Именно СЕРВЕРНЫЙ КЛЮЧ, а не «кто-то опознанный». Подпись мини-аппа
   *     есть у каждого пользователя, и разреши мы ей называть чужой id —
   *     любой читал бы и продолжал чужой разговор.
   *
   *     Проверка идёт через `hasServerKey`, а НЕ через `authenticate`:
   *     последний начинается с `isPublic`, а /api/agent/chat числится
   *     публичным (он проверяет личность сам), поэтому возвращал бы
   *     `via: 'public'`, не дойдя до ключа. Именно на этом условие сначала и
   *     не сработало — бот получал «не удалось определить пользователя» при
   *     верном ключе.
   *  2. id назван ЯВНО. Умолчания здесь быть не может: «не назвали — значит
   *     владелец» превратило бы каждый безымянный вызов в действие от лица
   *     владельца.
   */
  if (hasServerKey(req)) {
    const явный = new URL(req.url || '', 'http://x').searchParams.get(
      'telegram_id'
    )
    if (явный && /^\d{5,15}$/.test(явный)) return явный
  }

  const key = (req.headers['x-agent-key'] as string | undefined) || ''
  if (!key) return null
  try {
    const pool = await getPool()
    const r = await pool.query(
      `SELECT telegram_id FROM agent_keys
        WHERE key_hash = $1 AND revoked = FALSE LIMIT 1`,
      [keyHash(key)]
    )
    return r.rows?.[0]?.telegram_id ? String(r.rows[0].telegram_id) : null
  } catch {
    // The table may not exist on a fresh database -- still no reason to admit.
    return null
  }
}

/**
 * Tools a game token may call on /mcp: who the person is (whoami) and the hive
 * pulse their role may see (hive_pulse). A game token lives in the game origin,
 * whose code this service does not review, so anything that reads or changes a
 * person's data stays off this list.
 *
 * WHY `hive_board` IS NOT HERE, THOUGH IT WOULD PASS THE TEST ABOVE
 *
 * It was added here and taken back out, so the reasoning is left where the
 * next person will be standing when they consider adding it again.
 *
 * It would qualify on scope: like hive_pulse it decides everything from the
 * verified `ctx.telegramId`, cannot be made to name somebody else, and its one
 * argument may only narrow the answer to a bot the caller already owns. That
 * is the property this list is really about.
 *
 * It does not qualify on CONSENT. The prompt this token is minted under says
 * "t27.ai wants your TRI name and picture" (player/public/bridge/bridge.js).
 * hive_board also answers with client names, their stage, and whether they
 * have paid. Widening what a credential returns without widening the sentence
 * the person agreed to is how a consent prompt becomes decorative.
 *
 * And it is not needed. The board moved to https://app.t27.ai/queen/, which is
 * THIS origin: there it holds the app's own session, `gameTokenOf` returns null
 * for it, and it never reaches this list at all. A game token is now the
 * legacy path for a surface that still frames t27.ai. Granting new powers to a
 * credential minted for an origin the board is leaving is the wrong direction.
 */
export const GAME_TOKEN_TOOLS: readonly string[] = ['whoami', 'hive_pulse']

/**
 * The game token behind this request's Bearer, if the Bearer is one.
 *
 * null: no Bearer, or a Bearer whose header does not say game token -- the
 * ordinary identity path decides. A game token that fails verification is
 * refused, and never falls through to another credential on the same request:
 * the client said how it authenticates, as in authenticate().
 */
function gameTokenOf(
  req: IncomingMessage
): null | { ok: true; telegramId: string } | { ok: false; code: string } {
  const bearer = (req.headers['authorization'] as string | undefined) || ''
  if (!bearer.startsWith('Bearer ')) return null
  const token = bearer.slice(7).trim()
  if (!isGameToken(token)) return null
  const origin = String(req.headers['origin'] ?? '')
  try {
    return { ok: true, telegramId: verifyGameToken(token, origin).sub }
  } catch (e) {
    return { ok: false, code: e instanceof SessionError ? e.code : 'malformed' }
  }
}

export async function resolveAgentIdentity(
  req: IncomingMessage,
  getPool: () => any
): Promise<AgentIdentity | null> {
  const editorial = editorialAccess(req)
  if (editorial.kind !== 'none') {
    return editorial.kind === 'allowed' &&
      req.method === 'POST' &&
      (req.url || '').split('?')[0] === '/mcp'
      ? editorial.identity
      : null
  }
  const telegramId = await resolveIdentity(req, getPool)
  return telegramId ? { telegramId, scope: 'full' } : null
}

export async function handleMcp(
  req: IncomingMessage,
  res: ServerResponse,
  getPool: () => any
) {
  const editorial = editorialAccess(req)
  if (editorial.kind === 'denied') {
    return json(res, 403, { error: 'forbidden', detail: editorial.reason })
  }
  // THREE identities: the initData signature (the mini app itself), a key from
  // the environment, and a key the person issued to themselves through
  // /api/agent/keys. The last one resolves through the database, which is why
  // this entry point is async.
  // A game token is a narrower fourth identity: identity tools only (see
  // GAME_TOKEN_TOOLS below), and an invalid one is refused outright.
  const game = gameTokenOf(req)
  if (game && !game.ok) {
    return json(res, 401, {
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message: `Game token refused: ${game.code}. Mint a new one at POST /api/auth/game-token.`,
      },
    })
  }
  const identity = game
    ? { telegramId: game.telegramId, scope: 'full' as const }
    : await resolveAgentIdentity(req, getPool)
  if (!identity) {
    // Сообщение константно и не отражает содержимое заголовков: любое
    // эхо чужого ввода — путь к инъекции, даже в JSON.
    return json(res, 401, {
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message:
          'Нужна подпись Telegram (X-Telegram-Init-Data), сессия приложения (Authorization: Bearer) или корректный ключ агента (X-Agent-Key). Карточка: GET этот же адрес.',
      },
    })
  }

  let rpc: any
  try {
    rpc = JSON.parse((await readBody(req)) || '{}')
  } catch {
    return json(res, 400, {
      jsonrpc: '2.0',
      error: { code: -32700, message: 'Тело запроса не разобрано как JSON.' },
    })
  }

  const invalidRequest = () =>
    json(res, 400, {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid JSON-RPC request' },
    })
  const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
  // JSON.parse also accepts null and primitives. Reject them before accessing
  // rpc.id so a malformed authenticated request cannot reject the HTTP callback.
  if (
    !isObject(rpc) ||
    rpc.jsonrpc !== '2.0' ||
    typeof rpc.method !== 'string' ||
    !rpc.method.trim() ||
    (rpc.params !== undefined && !isObject(rpc.params))
  )
    return invalidRequest()

  // An MCP notification (no id, "notifications/...") is answered by nobody:
  // JSON-RPC forbids a reply, and an MCP client over HTTP (Claude Code, the
  // SDKs) sends notifications/initialized right after initialize and expects
  // 202. Our "no such method" error used to come back with id null instead.
  // A request that merely omits its id (initialize, say) is still answered,
  // with id null, as before.
  if (!('id' in rpc) && rpc.method.startsWith('notifications/')) {
    res.writeHead(202)
    res.end()
    return
  }

  const id = rpc.id ?? null
  if (
    id !== null &&
    typeof id !== 'string' &&
    !(typeof id === 'number' && Number.isFinite(id))
  )
    return invalidRequest()
  const ok = (result: unknown) => json(res, 200, { jsonrpc: '2.0', id, result })
  /*
   * `data.code` names the refusal for a screen that is not Russian: the
   * message is written for a model and stays as it was, the number stays the
   * JSON-RPC one. The CRM screen (player/src/lib/crmErrorText.ts) turns the
   * name into a sentence; crm-tool-codes.test.ts holds the two together.
   */
  const err = (code: number, message: string, data: { code: string }) =>
    json(res, 200, { jsonrpc: '2.0', id, error: { code, message, data } })
  const scoped = identity.scope === 'leela-editorial'
  // service.t27: who sees the mounted t27 tools. The allowlists already leave
  // them out of the editorial and game scopes; this is the spec saying so.
  const t27Scope = scopeOf(identity.scope, !!game)
  const visibleTools = () =>
    toMcpTools().filter(
      t =>
        (!scoped || EDITORIAL_TOOLS.has(t.name)) && !t27Hidden(t.name, t27Scope)
    )

  if (rpc.method === 'initialize') {
    return ok({
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'trinity-s3ai-reels', version: '1.0.0' },
      ...(scoped
        ? { _meta: { 'leela.editorial.scope': EDITORIAL_SCOPE_VERSION } }
        : {}),
      instructions: scoped
        ? 'Private Leela drafts only. Verify whoami before reading or writing. ' +
          'Skill names, goal titles and item titles must start with Leela:. No publication, paid actions or SOUL editing.'
        : 'Инструменты читают и меняют состояние приложения по-настоящему. ' +
          'Сначала посмотри (whoami, feed_stats, feed_list), потом действуй. ' +
          'Публикация требует текста поста с хештегами — это канон проекта.',
    })
  }

  if (rpc.method === 'tools/list') {
    const listed = game
      ? toMcpTools().filter(t => GAME_TOKEN_TOOLS.includes(t.name))
      : visibleTools()
    return ok({ tools: listed })
  }

  if (rpc.method === 'tools/call') {
    // Before the lookup, so a game token learns nothing about other tools,
    // not even whether a name exists.
    if (game && !GAME_TOKEN_TOOLS.includes(String(rpc.params?.name))) {
      return err(
        -32001,
        `A game token may call only: ${GAME_TOKEN_TOOLS.join(', ')}.`,
        { code: 'game_token_scope' }
      )
    }
    const toolName = rpc.params?.name
    if (
      scoped &&
      (typeof toolName !== 'string' || !EDITORIAL_TOOLS.has(toolName))
    ) {
      return err(-32003, 'Tool forbidden by editorial scope', {
        code: 'editorial_scope',
      })
    }
    if (typeof toolName !== 'string')
      return err(-32602, 'Tool name must be a string', {
        code: 'bad_tool_name',
      })
    if (t27Hidden(toolName, t27Scope))
      return err(-32003, 'Tool forbidden by scope', { code: 't27_scope' })
    const tool = toolName ? TOOLS_BY_NAME.get(toolName) : null
    if (!tool) {
      // Подсказываем ИМЕНА, а не просто отказываем: агент исправится за виток.
      return err(
        -32602,
        `Инструмента «${toolName}» нет. Доступны: ${visibleTools()
          .map(t => t.name)
          .join(', ')}.`,
        { code: 'unknown_tool' }
      )
    }
    try {
      const pool = await getPool()
      const ctx = {
        telegramId: identity.telegramId,
        scope: identity.scope,
        pool,
        // A caller that says it is only checking (tri journal --probes) -- journal.ts.
        probe:
          (rpc.params as { _meta?: { probe?: unknown } } | undefined)?._meta
            ?.probe === true,
        // Per-bot privileged path counters; a game token is not initData.
        initDataBot: game
          ? undefined
          : (initDataBotOf(req, identity.telegramId) ?? undefined),
      }
      countInitDataToolCall(ctx, toolName)
      assertArgs(tool, rpc.params?.arguments || {})
      const значение = await tool.handler(rpc.params?.arguments || {}, ctx)
      return ok({
        content: [{ type: 'text', text: JSON.stringify(значение, null, 1) }],
        structuredContent: значение,
      })
    } catch (e) {
      return err(
        -32603,
        `Инструмент «${toolName}» упал: ${String(e).slice(0, 400)}`,
        { code: toolFailureCode(e) }
      )
    }
  }

  return err(
    -32601,
    `Метода «${rpc.method}» нет. Поддерживаются: initialize, tools/list, tools/call.`,
    { code: 'unknown_method' }
  )
}

/**
 * POST /api/agent/chat — чат мини-аппа, поток NDJSON.
 *
 * NDJSON, а не SSE: EventSource не умеет ставить заголовки, а подпись
 * initData — заголовок. Обходить это через строку запроса значит класть
 * подпись в адрес, откуда она попадает в логи прокси.
 */
/**
 * Личность для чата: подпись мини-аппа ИЛИ ключ агента.
 *
 * Ключ агента добавлен НАРОЧНО и по прямой просьбе владельца: коннектор, через
 * который агента можно тестировать напрямую, curl-ом, без Telegram. initData
 * подделать нельзя (в этом смысл), а форжить её ради теста — значит ослабить
 * проверку навсегда. Ключ же привязан к человеку и отзывается одной строкой.
 */
/**
 * WHO IS ASKING, AND BY WHICH DOOR.
 *
 * Split out from `chatIdentity` (which is now a wrapper over it) because a
 * second place needed to tell a PERSON from an AGENT -- the remote browser
 * only announces itself when something other than the person started it.
 * Writing that ordering out twice is how two doors in `public_templates`
 * drifted apart; there is one implementation and one order.
 */
export type IdentitySource = 'signature' | 'session' | 'agent-key'

export function identityWithSource(
  req: IncomingMessage,
  verified: string | null
): { id: string; source: IdentitySource } | null {
  if (verified) return { id: verified, source: 'signature' }

  const bearer = (req.headers['authorization'] as string | undefined) || ''
  if (bearer.startsWith('Bearer ')) {
    try {
      return {
        id: verifyAppSession(bearer.slice(7).trim()).sub,
        source: 'session',
      }
    } catch {
      /* Down to the next door; explaining the failure is authenticate's job. */
    }
  }
  const key = (req.headers['x-agent-key'] as string | undefined) || ''
  const owner = key ? agentKeyOwner(key) : null
  return owner ? { id: owner, source: 'agent-key' } : null
}

/**
 * The person's OWN credential only: a mini-app initData signature or the app
 * session. Not an agent key, not the server key with a named telegram_id, not
 * an editorial key, not a game token. For routes where whoever can act can
 * redirect something of the person's -- the TRI payout wallet (src/tri-wallet.ts)
 * -- and so must not be reachable by a credential handed to somebody else.
 */
export function personIdentity(req: IncomingMessage): string | null {
  if (editorialAccess(req).kind !== 'none') return null
  const who = identityWithSource(req, verifiedTelegramId(req))
  return who && (who.source === 'signature' || who.source === 'session')
    ? who.id
    : null
}

export function chatIdentity(
  req: IncomingMessage,
  verified: string | null
): string | null {
  if (editorialAccess(req).kind !== 'none') return null
  /*
   * A WRAPPER, NOT A SECOND COPY.
   *
   * The order -- Mini App signature, then app session, then agent key -- is
   * written once, in `identityWithSource`. The signature wins because it
   * proves the person is in Telegram right now; the agent key comes last
   * because it is for debugging with curl.
   */
  return identityWithSource(req, verified)?.id ?? null
}

/**
 * The agent's side of a client conversation, as the Queen reads it: the last
 * turns of `client:<id>`, newest last, each cut to a paragraph. Text only --
 * the Queen supervises the conversation, she does not replay its tools.
 */
export async function agentLogFor(
  pool: any,
  owner: string,
  client: string,
  turns = 16
): Promise<string> {
  try {
    // cyrillic-ok-next-line
    const rows = await прочитатьРазговор(
      pool,
      owner,
      turns,
      clientThread(client)
    )
    return rows
      .map(
        r =>
          `${r.role === 'user' ? 'ВЛАДЕЛЕЦ' : 'АГЕНТ'}: ${String(
            r.content ?? ''
          ) // cyrillic-ok: speaker labels for the model
            .replace(/\s+/g, ' ')
            .slice(0, 600)}`
      )
      .join('\n')
  } catch {
    return ''
  }
}

export async function handleAgentChat(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  getPool: () => any
) {
  if (editorialAccess(req).kind !== 'none') {
    return json(res, 403, {
      error: 'forbidden',
      code: 'forbidden',
      detail: 'editorial credentials are MCP draft-only',
    })
  }
  let body: any
  try {
    body = JSON.parse((await readBody(req)) || '{}')
  } catch {
    return json(res, 400, {
      code: 'bad_request',
      error: 'тело запроса не разобрано как JSON',
    })
  }
  const history: ChatMessage[] = Array.isArray(body.messages)
    ? body.messages
    : []
  if (!history.length) {
    return json(res, 400, {
      code: 'bad_request',
      error: 'нужен непустой массив messages вида [{role:"user",content:"…"}]',
    })
  }
  /*
   * THE LANE THIS CHAT RUNS IN (browser/lanes.ts). Left out, it is main and
   * nothing below changes; any other shape is refused here, before a lane is
   * taken or a stream opened, rather than guessed at.
   */
  const lanes = await import('../browser/lanes')
  const laneRead = lanes.readLane(body.lane)
  if (!laneRead.ok)
    return json(res, 400, { code: 'bad_request', error: laneRead.error })
  const lane = laneRead.lane

  /*
   * The client thread gate answers before the stream opens: a 4xx must be a
   * real status, not an error event inside a 200.
   *
   * `room` is how a turn in a GROUP keeps its memory in the room instead of
   * in the asker's private history (conversation.ts roomThread, issue #2644).
   */
  const gate = await withTask(
    withConversation(
      await threadFor(
        body.client,
        telegramId,
        getPool,
        body.agent,
        body.room,
        body.role
      ),
      body.conversation
    ),
    body.task
  )
  if (!gate.ok)
    return json(res, gate.status, { code: gate.code, error: gate.error })
  /*
   * THE PAGE ROSTER NEEDS ITS ADAPTER (owner, 2026-12-14): a roster agent
   * whose adapter is not registered refuses with an explicit 501 before the
   * stream opens -- it never falls back to the general assistant's voice.
   */
  const rosterGate = rosterAdapterGate(gate.agent)
  if (!rosterGate.ok)
    return json(res, rosterGate.status, {
      code: rosterGate.code,
      error: rosterGate.error,
    })
  const thread = gate.thread
  /*
   * A specialist called into a client's conversation leaves one row for its
   * dashboard (agent-clients.ts): who, which client, how often. No words.
   */
  if (gate.client && gate.agent)
    void (async () => {
      const { noteAgentClientTurn } = await import('./agent-clients')
      await noteAgentClientTurn(
        await getPool(),
        String(telegramId),
        gate.agent!,
        gate.client!
      )
    })().catch(() => undefined)

  /*
   * One window per lane in the person's one browser, and only so many: a lane
   * past the cap is a real 409 before the stream opens, naming the lanes that
   * hold the windows -- not an error event inside a 200.
   */
  const laneClaim = lanes.claimLane(telegramId, lane)
  if (!laneClaim.ok)
    return json(res, 409, { code: 'lane_limit', error: laneClaim.error })

  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-cache, no-store',
    // Без этого nginx и прокси Railway копят ответ целиком, и поток
    // превращается в один пакет в конце — то есть в отсутствие потока.
    'X-Accel-Buffering': 'no',
  })

  /*
   * A LANE IS CONFIRMED FIRST. A render from before lanes reads no `lane` and
   * runs the chat in main -- answering 200 all the same -- so a client that
   * asked for a lane cannot tell, from the status, that it got one. The first
   * line names the lane that was taken; its absence is the old render. Main
   * sends nothing, so every existing client reads exactly what it read before.
   */
  if (lane !== lanes.MAIN_LANE)
    res.write(JSON.stringify({ тип: 'lane', lane }) + '\n') // cyrillic-ok: event envelope

  /*
   * ГДЕ ЧЕЛОВЕК ПИШЕТ. Бот и мини-апп — один разговор, но видеть, с какой
   * стороны пришла реплика, полезно и человеку, и агенту. Значение приходит
   * от клиента, поэтому НЕ доверяем ему слепо: берём короткое известное слово
   * или «unknown».
   */
  /*
   * ONE TOKEN PER TURN, SO A PREPARED ACTION GOES BACK TO ITS OWN CALLER.
   *
   * `remember()` happens during a tool call and the answer is written when the
   * turn ends; the model is still writing in between. Without this token,
   * `issueFor` only asked "is anything pending for this person?", and a
   * concurrent request -- which the shared server key makes possible for any
   * telegram_id -- could answer yes and take the secret. Reproduced: the
   * attacker's turn got the secret, the owner's turn got null, no card was
   * ever shown, and the message went out.
   */
  const turn = randomUUID()

  /**
   * 'queen' added 2026-09-20: t27.ai's Queen chat (gHashTag/trinity,
   * apps/website/src/components/QueenChat.tsx) gained a delegate-to-Trinity
   * path -- a signed-in visitor's content/bot question is forwarded here
   * instead of answered by the Queen's own spec-only model. Without this
   * name the turn would be stored as 'unknown' and every other surface's
   * transcript would show an unlabelled reply from nowhere.
   */
  const ИЗВЕСТНЫЕ_ПОВЕРХНОСТИ = new Set([
    'miniapp',
    'bot',
    'agent',
    'ios',
    'business',
    'queen',
    'kanban',
  ]) // cyrillic-ok: pre-existing name
  const поверхность = ИЗВЕСТНЫЕ_ПОВЕРХНОСТИ.has(String(body.surface))
    ? String(body.surface)
    : 'unknown'

  try {
    const pool = await getPool()

    /*
     * Записываем ПОСЛЕДНЮЮ реплику человека, а не всю присланную историю:
     * клиент шлёт весь свой транскрипт каждым запросом, и запись целиком
     * дублировала бы разговор на каждом витке.
     */
    /*
     * THE SWEEP'S BRIEF IS NOT THE OWNER'S CONVERSATION (CRM audit
     * 2026-09-12, P1 #5). `tools_only` turns come from the unattended
     * seller: a ~1 KB brief plus, often, a marker-only answer. Recorded
     * here they pushed the owner's own words out of the 40-turn window in
     * about ten sweeps and taught the next sweep to answer the same way.
     * The bot records the one turn worth keeping itself (crmProactive.ts);
     * the server records nothing for these.
     */
    const ephemeral = body.tools_only === true
    const последняя = history[history.length - 1]
    if (!ephemeral && последняя?.role === 'user') {
      await записатьРеплику(
        pool,
        telegramId,
        {
          role: 'user',
          content: roomLine(
            body.speaker,
            String(последняя.content ?? ''),
            gate.room
          ),
          surface: поверхность,
        },
        thread
      ).catch(() => {
        // Хранение — удобство, а не условие разговора. Упавшая запись не
        // должна лишать человека ответа: он и так уже ждёт.
      })
    }
    /*
     * The mini app's files join the person's media library (2026-09-22), the
     * way the bot's always have -- see miniapp-media.ts. Not awaited: a row
     * is memory for later turns, and this turn reads the file itself.
     */
    if (
      !ephemeral &&
      поверхность === 'miniapp' && // cyrillic-ok: pre-existing local
      последняя?.role === 'user' // cyrillic-ok: pre-existing local
    ) {
      void rememberMiniAppFiles(
        pool,
        telegramId,
        String(последняя.content ?? '') // cyrillic-ok: pre-existing local
      ).catch(e =>
        console.warn('[agent] mini app files not remembered:', String(e))
      )
    }

    /*
     * THE CALLER LEAVING IS NEWS THE TURN NEEDS.
     *
     * Until 20.09.2026 nothing here watched the socket, and the cost was
     * measured that evening: the bot hit its 180 s ceiling and asked again,
     * while the abandoned turn ran on to completion -- charging the client a
     * second time for the same picture and uploading it four minutes after
     * anybody could receive it. `runAgent` now checks this between steps and
     * before each tool, so work already paid for still finishes and is
     * recorded, and nothing new is started or spent for somebody who has gone.
     */
    const gone = new AbortController()
    res.on('close', () => {
      if (!res.writableEnded) gone.abort()
    })

    const события: Array<{ тип?: string; текст?: string }> = []
    /*
     * WHO ANSWERS, NAMED IN THE STREAM ITSELF (owner, 2026-12-14): the first
     * line carries the agent id the gate validated, so a client can check the
     * answer came from the agent it asked for. The player ignores unknown
     * event types, so this stays invisible to the reader.
     */
    res.write(JSON.stringify({ тип: 'мета', агент: gate.agent ?? null }) + '\n')
    // The work report covers the journal steps from here on (browser/report.ts).
    const turnStartedAt = Date.now()
    const { announcingWork } = await import('./thread-bus')
    // A card's open sheet sees the agent at work (spec v6, S19): names only.
    for await (const ev of announcingWork(
      runAgent(
        history,
        {
          telegramId,
          pool,
          turn,
          surface: поверхность, // cyrillic-ok: pre-existing local
          // Per-bot privileged path counters (src/auth/initdata-bot-counts.ts).
          initDataBot: initDataBotOf(req, telegramId) ?? undefined,
          // The caller's own words: the one draft a stopped client may still get.
          ownerSaid: ownerWordsOf(history, поверхность, ephemeral), // cyrillic-ok: pre-existing local
          // What a picture may print without asking first (#3661).
          heard: heardFrom(history),
          // A lane other than main works in its own browser window (lanes.ts).
          ...(lane !== lanes.MAIN_LANE ? { lane } : {}),
          // Where a picture that finishes after the answer is posted
          // (agent-claims-honest.t27 v2, late_file_posted).
          thread,
          ephemeral,
        },
        // The surface was already parsed and allow-listed above; the agent needs
        // it so that button markers are proposed in the bot and nowhere else.
        // tools_only: the caller (the seller's sweep) needs a model that calls
        // tools, not one that talks about them. Anything but `true` is false.
        // client: the thread is about this person; the agent reads their
        // profile and the owner's history with them before the first word.
        // person_note: what Telegram openly says about the person writing -- see
        // the block in chat.ts. A string or nothing; never an object, because
        // this service does not decide how the bot phrases it.
        {
          surface: поверхность, // cyrillic-ok: local defined earlier in this file
          signal: gone.signal,
          toolsOnly: body.tools_only === true,
          // The Manager Agent: words only. It can only remove tools, so it is
          // taken from any caller (client-facing.ts TEXT_ONLY_TOOLS).
          textOnly: body.text_only === true,
          /*
           * WHOSE CHAT A BUSINESS TURN IS -- AND ONLY FROM THE BOT.
           *
           * The seller is the account the Telegram business connection belongs
           * to; the bot reads it from the connection object and sends it here.
           * It decides which correspondence, which client packages and whose
           * debts the agent reads, so it is accepted ONLY behind the server key:
           * from a Mini App session it would be a way to ask for somebody
           * else's CRM by writing their id in a request body.
           *
           * Absent means absent. It must never fall back to the platform owner
           * -- that fallback is exactly the defect this fixes (owner,
           * 2026-09-23: the agent in his wife's profile answered as him).
           */
          seller:
            hasServerKey(req) &&
            typeof body.seller_id === 'string' &&
            /^\d{5,15}$/.test(body.seller_id)
              ? body.seller_id
              : undefined,
          // A room turn never carries a client's card (bot-office-crm.t27).
          client: roomGetsClientCard(!!gate.room)
            ? (gate.client ?? undefined)
            : undefined,
          /*
           * The widgets beside the client's chat (client-widgets.ts): what
           * the owner is looking at when he writes. Only in a client's
           * thread and not in the Queen's; checked there, never trusted.
           */
          widgets: widgetsOfTurn(
            body.widgets,
            Boolean(gate.client) && gate.supervisor !== true
          ),
          marketplaceAgent: gate.agent,
          // A fixed tab's conversation is that team member's (profession.ts).
          ...(gate.conversation
            ? { profession: gate.conversation }
            : officeMember(body.member, gate.room)
              ? // An office channel's member (bot-neuro-office.t27): the room
                // keeps its memory, the turn takes that member's trade.
                { profession: `${TAB_CONVERSATION_PREFIX}${body.member}` }
              : {}),
          office: officeMember(body.member, gate.room),
          supervisor: gate.supervisor === true,
          // What the agent has been doing with this client, for the Queen.
          agentLog:
            gate.supervisor && gate.client
              ? await agentLogFor(pool, telegramId, gate.client)
              : undefined,
          // What worked for this owner before (crm-move-stats.ts), for the Queen.
          movesLine: gate.supervisor
            ? await import('./crm-move-stats')
                .then(m =>
                  m.moveStatsFor(pool, telegramId).then(m.moveStatsLine)
                )
                .catch(() => '')
            : undefined,
          // face_of: the lead a scoped sweep makes pictures for; checked (numeric,
          // not the caller) in chat.ts clientTurnContext. Not a thread.
          faceOf: typeof body.face_of === 'string' ? body.face_of : undefined,
          personNote:
            typeof body.person_note === 'string' && body.person_note.trim()
              ? body.person_note.slice(0, 600)
              : undefined,
          // The card the person opened on the game's kanban (withTask).
          taskNote: gate.task
            ? await import('./task-thread').then(async m =>
                m.taskNote(m.parseTask(gate.task)!)
              )
            : undefined,
        }
      ),
      String(telegramId),
      thread
    )) {
      события.push(ev as { тип?: string; текст?: string })
      res.write(JSON.stringify(ev) + '\n')
    }

    /*
     * DESCRIBED BUT NOT DONE (claimed-but-not-done.ts): an answer that
     * claims browser actions or a made/sent picture no tool performed ends with a plain note, sent
     * and stored, so nobody is misled and the model sees it next turn.
     */
    const said = собратьОтвет(события) // cyrillic-ok: pre-existing helper
    const done = события as Array<Record<string, unknown>> // cyrillic-ok: pre-existing local
    const note = honestyNote(said, done)
    if (note) {
      // Which claimed action had no call, and what the turn really called.
      const fields = honestyLogFields(said, done)
      const ev = { тип: 'текст', текст: note } // cyrillic-ok: event envelope
      события.push(ev) // cyrillic-ok: pre-existing local
      res.write(JSON.stringify(ev) + '\n')
      console.warn(
        '[agent:honesty] ' +
          JSON.stringify({
            turn,
            telegram_id: telegramId,
            ...fields,
          })
      )
    }
    const ответ = собратьОтвет(события)
    if (ответ && !ephemeral) {
      await записатьРеплику(
        pool,
        telegramId,
        {
          role: 'assistant',
          content: ответ, // cyrillic-ok: pre-existing local
          surface: поверхность, // cyrillic-ok: pre-existing local
        },
        thread
      ).catch(() => {
        // Ответ человек уже получил потоком; потерянная запись — потеря
        // памяти, а не ответа.
      })
    }
    /*
     * THE PERSON SEES WHAT THE AGENT DID IN THEIR BROWSER, IN THEIR CHAT.
     *
     * Owner, 2026-09-22: watching needed a sign-in in some other browser, so
     * they saw nothing. After a turn that touched the browser a lab-notebook
     * report and a film of the steps go to their Telegram (browser/report.ts,
     * film.ts). Silent for a turn that did not; not awaited, never fatal.
     */
    if (!ephemeral) {
      void import('../browser/after-turn')
        .then(m =>
          m.reportAfterTurn(pool as any, telegramId, {
            since: turnStartedAt,
            task: m.taskText(последняя?.content), // cyrillic-ok: pre-existing local
            answer: ответ || '', // cyrillic-ok: pre-existing local
          })
        )
        .catch(e =>
          console.warn('[agent] browser work report:', String(e).slice(0, 200))
        )
    }
  } catch (e) {
    res.write(
      JSON.stringify({
        тип: 'ошибка',
        code: 'internal',
        текст: String(e).slice(0, 500),
      }) + '\n'
    )
  }

  /*
   * THE SECRET LEAVES HERE AND NOWHERE ELSE.
   *
   * If this turn prepared a message, the draft and its one-time secret go back
   * in the same answer -- to the caller whose request created it. The read
   * route (GET /api/tg/proposal) never returns a secret, so watching the queue
   * with the server key yields a draft that cannot be confirmed.
   *
   * ── OUTSIDE THE try, AND THAT IS THE POINT ────────────────────────────────
   *
   * A tool can succeed and the turn still fail afterwards -- the model errors,
   * the provider drops. The draft exists either way. Written inside the try,
   * the secret would never leave, `issued` would stay false, and the NEXT turn
   * would hand out a card for a message prepared during a conversation the
   * person has moved on from. The turn that created a draft is the turn that
   * accounts for it.
   *
   * Written as an event on the same stream rather than a second request, so
   * there is no window between "a draft exists" and "the client that caused it
   * holds the secret" for anybody to step into.
   *
   * The key is a string literal on purpose: it is this envelope's pre-existing
   * Cyrillic field name, and quoting keeps the no-cyrillic gate looking at code
   * rather than at data.
   */
  try {
    const { issueFor } = await import('./tg-proposals')
    const draft = issueFor(telegramId, turn)
    if (draft) {
      // cyrillic-ok: pre-existing envelope field name
      res.write(JSON.stringify({ тип: 'proposal', proposal: draft }) + '\n') // cyrillic-ok
    }
  } catch {
    // A missing draft event costs a confirmation card, not the answer the
    // person is reading. It must never take the reply down with it.
  }

  res.end()
}

/**
 * GET /api/agent/history — общий разговор владельца, откуда бы он ни писал.
 *
 * Пока этого маршрута не было, «синхронизировать» было нечего: история жила в
 * localStorage одного браузера. Теперь обе поверхности читают одно место.
 *
 * Личность НЕ берётся из запроса: telegramId приходит уже проверенным от
 * диспетчера. Иначе любой мог бы прочитать чужой разговор, назвав чужой id.
 */
/**
 * DELETE /api/agent/history — убрать реплику или начать разговор заново.
 *
 * Два действия одним маршрутом, потому что это одно и то же право: править
 * СВОЮ переписку. `?id=<n>` убирает одну реплику, без него — весь разговор.
 *
 * Личность приходит уже проверенной от диспетчера и НЕ берётся из тела: иначе
 * знание чужого telegram_id стало бы правом стирать чужое.
 *
 * Явное `?id` вместо «удалить последнее»: «последнее» зависит от того, что
 * успело записаться, и человек, нажавший дважды, снёс бы лишнее.
 */
export async function handleAgentHistoryDelete(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  getPool: () => any
) {
  const параметры = new URL(req.url || '', 'http://x').searchParams
  const сырой = параметры.get('id')
  // Gate first: a client thread is cleared only by a seller, and only that
  // thread -- the self thread is never touched through `?client=`.
  const gate = await withTask(
    withConversation(
      await threadFor(
        clientParam(req),
        telegramId,
        getPool,
        agentParam(req),
        roomParam(req),
        roleParam(req)
      ),
      conversationParam(req)
    ),
    taskParam(req)
  )
  if (!gate.ok)
    return json(res, gate.status, {
      ok: false,
      code: gate.code,
      error: gate.error,
    })
  try {
    const pool = await getPool()
    if (сырой != null) {
      const id = Number(сырой)
      if (!Number.isFinite(id) || id <= 0) {
        return json(res, 400, { ok: false, error: 'id должен быть числом' })
      }
      const убрано = await удалитьРеплику(pool, telegramId, id, gate.thread) // cyrillic-ok: pre-existing identifiers
      // 404, а не 200: «удалил ноль строк» и «удалил» — разные исходы, и
      // молчаливое «ок» на несуществующий id скрывало бы опечатку.
      if (!убрано)
        return json(res, 404, { ok: false, error: 'реплика не найдена' })
      return json(res, 200, { ok: true, убрано, thread: gate.thread }) // cyrillic-ok: pre-existing identifier
    }
    const убрано = await очиститьРазговор(pool, telegramId, gate.thread) // cyrillic-ok: pre-existing identifiers
    if (gate.conversation) {
      const { forgetConversationTitle } = await import('./conversation')
      await forgetConversationTitle(pool, telegramId, gate.thread)
    }
    return json(res, 200, { ok: true, убрано, thread: gate.thread }) // cyrillic-ok: pre-existing identifier
  } catch (e) {
    return json(res, 500, { ok: false, error: String(e).slice(0, 300) })
  }
}

/**
 * Which thread a history read is about: the client, specialist, conversation
 * and task parts of the query, resolved one way for every reader -- the
 * history and its live stream (thread-live.ts) must never disagree on whose
 * rows they show.
 */
export async function historyGate(
  req: IncomingMessage,
  telegramId: string,
  getPool: () => any
) {
  return withTask(
    withConversation(
      await threadFor(
        clientParam(req),
        telegramId,
        getPool,
        agentParam(req),
        roomParam(req),
        roleParam(req)
      ),
      conversationParam(req)
    ),
    taskParam(req)
  )
}

export async function handleAgentHistory(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  getPool: () => any
) {
  const предел = Number(
    new URL(req.url || '', 'http://x').searchParams.get('limit') || 0
  )
  const gate = await historyGate(req, telegramId, getPool)
  if (!gate.ok)
    return json(res, gate.status, {
      ok: false,
      code: gate.code,
      error: gate.error,
    })
  try {
    const pool = await getPool()
    const реплики = await прочитатьРазговор(
      // cyrillic-ok: pre-existing identifiers
      pool,
      telegramId,
      предел > 0 ? предел : РЕПЛИК_ПО_УМОЛЧАНИЮ, // cyrillic-ok: pre-existing identifiers
      gate.thread
    )
    // A card's thread also says what the board calls the card, so the sheet
    // can title itself before the frame tells it anything (task-thread.ts).
    const card = gate.task
      ? await import('./task-thread').then(m =>
          m.taskCard(m.parseTask(gate.task)!)
        )
      : undefined
    return json(res, 200, {
      ok: true,
      messages: реплики, // cyrillic-ok: pre-existing identifier
      thread: gate.thread,
      ...(card ? { card } : {}),
    })
  } catch (e) {
    return json(res, 500, { ok: false, error: String(e).slice(0, 300) })
  }
}

/**
 * APPEND TURNS TO THE SHARED CONVERSATION.
 *
 * Why this route has to exist at all.
 *
 * `handleAgentChat` records both sides of a turn on its way through, so for a
 * normal exchange nothing else is needed. But the bot has a FALLBACK: when the
 * agent is unreachable or returns nothing, it answers with a plain model
 * (`aiChatService`) so the person is not left in silence. That answer went
 * nowhere. Measured 2026-09-07: the user's question was already stored by the
 * server before `runAgent`, so the shared conversation ended on a question with
 * no answer -- and the next turn fed the model a transcript in which the bot
 * appeared to have ignored somebody.
 *
 * WHY IT ACCEPTS A PAIR AND NOT ONE TURN.
 *
 * The two failures differ in what was already stored. If the agent answered
 * with empty text, the server got the request and the question IS on record;
 * only the answer is missing. If the call never arrived -- no key, network
 * down, a 4xx before the handler -- neither is. The caller knows which case it
 * is in, so it sends one turn or two, in order, in a single request. A second
 * round trip could half-succeed and leave exactly the hole this fixes.
 *
 * WHAT IT REFUSES.
 *
 * Roles other than user/assistant: `system` here would let a caller write
 * instructions into someone's conversation that the model then reads as its
 * own. That is not a hypothetical -- the conversation is fed back verbatim on
 * every turn.
 */
export async function handleAgentHistoryAppend(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  getPool: () => any
) {
  let body: any
  try {
    body = JSON.parse((await readBody(req)) || '{}')
  } catch {
    return json(res, 400, {
      ok: false,
      error: 'тело запроса не разобрано как JSON',
    })
  }

  const incoming = Array.isArray(body.turns) ? body.turns : []
  if (!incoming.length) {
    return json(res, 400, {
      ok: false,
      error:
        'нужен непустой массив turns вида [{role:"assistant",content:"…"}]',
    })
  }
  // Two is a question and its answer. More would mean somebody is rewriting
  // the conversation, and this route is not for that.
  if (incoming.length > 2) {
    return json(res, 400, {
      ok: false,
      error: 'за один раз не больше двух реплик',
    })
  }

  const ALLOWED_ROLES = new Set(['user', 'assistant'])
  const turns: Array<{ role: 'user' | 'assistant'; content: string }> = []
  for (const raw of incoming) {
    const role = String(raw?.role ?? '')
    if (!ALLOWED_ROLES.has(role)) {
      return json(res, 400, {
        ok: false,
        error: `роль «${role.slice(0, 20)}» недопустима: только user или assistant`,
      })
    }
    const content = String(raw?.content ?? '').trim()
    if (!content) {
      return json(res, 400, {
        ok: false,
        error: 'пустая реплика не записывается',
      })
    }
    turns.push({ role: role as 'user' | 'assistant', content })
  }

  // Same check as the chat route: a word from the client, but only a known one.
  const KNOWN_SURFACES = new Set([
    'miniapp',
    'bot',
    'agent',
    'ios',
    'business',
    'queen',
    'kanban',
  ])
  const surface = KNOWN_SURFACES.has(String(body.surface))
    ? String(body.surface)
    : 'unknown'

  /*
   * `room`, the same as the chat route takes: the bot's fallback line for a
   * GROUP turn belongs to the room's memory, not to the asker's private one
   * (bot-agent-memory.t27; it used to land in the asker's base thread).
   */
  const gate = await withTask(
    withConversation(
      await threadFor(
        body.client,
        telegramId,
        getPool,
        body.agent,
        body.room,
        body.role
      ),
      body.conversation
    ),
    body.task
  )
  if (!gate.ok)
    return json(res, gate.status, {
      ok: false,
      code: gate.code,
      error: gate.error,
    })

  try {
    const pool = await getPool()
    let stored = 0
    for (const turn of turns) {
      const ok = await записатьРеплику(
        // cyrillic-ok: pre-existing writer
        pool,
        telegramId,
        {
          role: turn.role,
          content: turn.content,
          surface,
        },
        gate.thread
      )
      if (ok) stored++
    }
    return json(res, 200, { ok: true, stored, thread: gate.thread })
  } catch (e) {
    return json(res, 500, { ok: false, error: String(e).slice(0, 300) })
  }
}

/** SHA-256 hex ключа — то, что храним в БД вместо самого ключа (как пароль). */
function keyHash(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

/**
 * Выпуск/список/отзыв ключей агента (самообслуживание). Личность — из ПОДПИСИ
 * мини-аппа (передаётся telegramId вызывающим), чтобы агентским ключом нельзя
 * было плодить ключи.
 *
 *   POST   /api/agent/keys        {label?}  → выпускает ключ, показывает ОДИН раз
 *   GET    /api/agent/keys                  → список своих (префикс+метка, не ключ)
 *   DELETE /api/agent/keys/:prefix          → отзыв по префиксу
 *
 * Only the SHA-256 of the key is stored. Restored after the session refactor
 * (#891) deleted the function while leaving the route in render-server, which
 * broke the build on main.
 *
 * The other half -- RESOLVING issued keys -- lives in `resolveIdentity`:
 * `chatIdentity` is sync and never touches the database, so the `agent_keys`
 * lookup was moved into an async layer wired at the entry of /mcp and the agent
 * chat. Until it existed, this very response promised a way to connect that did
 * not.
 */
export async function handleAgentKeys(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  getPool: () => any
) {
  const pool = await getPool()
  await pool.query(
    `CREATE TABLE IF NOT EXISTS agent_keys (
       key_hash text PRIMARY KEY,
       key_prefix text NOT NULL,
       telegram_id text NOT NULL,
       label text,
       created_at timestamptz NOT NULL DEFAULT now(),
       revoked boolean NOT NULL DEFAULT FALSE
     )`
  )
  const method = req.method || 'GET'

  if (method === 'POST') {
    let body: any = {}
    try {
      body = JSON.parse((await readBody(req)) || '{}')
    } catch {
      /* тело необязательно */
    }
    const label = String(body.label || 'agent').slice(0, 60)
    const key = 'tri_' + randomBytes(20).toString('hex')
    const prefix = key.slice(0, 12)
    await pool.query(
      `INSERT INTO agent_keys (key_hash, key_prefix, telegram_id, label)
       VALUES ($1, $2, $3, $4)`,
      [keyHash(key), prefix, telegramId, label]
    )
    return json(res, 200, {
      ok: true,
      ключ: key,
      подсказка:
        'Сохраните ключ — он показан ОДИН раз. Подключение: X-Agent-Key к ' +
        'POST /mcp или /a2a. Отзыв: DELETE /api/agent/keys/' +
        prefix,
    })
  }

  if (method === 'GET') {
    const r = await pool.query(
      `SELECT key_prefix, label, created_at::text, revoked
       FROM agent_keys WHERE telegram_id = $1 ORDER BY created_at DESC`,
      [telegramId]
    )
    return json(res, 200, { ok: true, ключи: r.rows })
  }

  if (method === 'DELETE') {
    const prefix = (req.url || '').split('?')[0].split('/').pop() || ''
    const r = await pool.query(
      `UPDATE agent_keys SET revoked = TRUE
       WHERE telegram_id = $1 AND key_prefix = $2 AND revoked = FALSE
       RETURNING key_prefix`,
      [telegramId, prefix]
    )
    return json(res, 200, {
      ok: r.rows.length > 0,
      отозван: r.rows[0]?.key_prefix ?? null,
    })
  }

  return json(res, 405, { ok: false, error: 'метод не поддержан' })
}

/**
 * POST /api/crm/agent-sent — the bot asks: did the agent send this message?
 *
 * Telegram Business returns a confirmed proposal to the bot as a message
 * FROM THE OWNER, and the bot's rule "the owner typed here -> the AI pauses
 * for 30 minutes" fired on the agent's own sends (measured 2026-09-13; see
 * agent-sent.ts). Body: `{ lead, msg_id }`; the owner is the verified
 * identity. Answer: `{ ok: true, agent: boolean }`.
 */
export async function handleCrmAgentSent(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string
) {
  const answer = (code: number, body: unknown) => {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body))
  }
  let body: any = {}
  try {
    const chunks: Buffer[] = []
    for await (const chunk of req as AsyncIterable<Buffer | string>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
      if (chunks.reduce((n, c) => n + c.length, 0) > 4_000) break
    }
    body = chunks.length
      ? JSON.parse(Buffer.concat(chunks).toString('utf8'))
      : {}
  } catch {
    return answer(400, { error: 'body: JSON' })
  }
  const lead = String(body?.lead ?? '').trim()
  if (!/^\d{5,15}$/.test(lead)) {
    return answer(400, { error: 'lead: числовой telegram_id человека' })
  }
  const msgId = Number(body?.msg_id)
  if (!Number.isFinite(msgId) || msgId <= 0) {
    return answer(400, { error: 'msg_id: номер сообщения Telegram' })
  }
  const { wasAgentSent } = await import('./agent-sent')
  return answer(200, {
    ok: true,
    agent: wasAgentSent(String(telegramId), lead, msgId),
  })
}

/**
 * POST /api/crm/mirror — the bot puts a DM exchange into the memory AT ONCE.
 *
 * The business DM is served by the bot as the owner; the render never sees
 * the client's message or the answer as Telegram messages. The bot sends
 * both here with Telegram's own message ids, so the ingest that reads the
 * same dialog later keeps nothing twice, and Zep has the exchange before the
 * next question arrives.
 *
 * The identity comes verified from the dispatcher: the owner whose memory
 * this is. The body names the lead, an optional name, and the messages.
 */
export async function handleCrmMirror(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  getPool: () => any
) {
  const answer = (code: number, body: unknown) => {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body))
  }
  let body: any = {}
  try {
    const chunks: Buffer[] = []
    for await (const chunk of req as AsyncIterable<Buffer | string>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
      if (chunks.reduce((n, c) => n + c.length, 0) > 256_000) break
    }
    body = chunks.length
      ? JSON.parse(Buffer.concat(chunks).toString('utf8'))
      : {}
  } catch {
    return answer(400, { error: 'body: JSON' })
  }
  const lead = String(body?.lead ?? '').trim()
  if (!/^\d{5,15}$/.test(lead)) {
    return answer(400, { error: 'lead: числовой telegram_id человека' })
  }
  if (lead === String(telegramId)) {
    return answer(400, { error: 'lead: это вы сами' })
  }
  const raw: unknown[] = Array.isArray(body?.messages) ? body.messages : []
  const when = (v: unknown): Date => {
    if (typeof v === 'string') {
      const t = Date.parse(v)
      return Number.isFinite(t) ? new Date(t) : new Date()
    }
    const n = Number(v)
    if (!Number.isFinite(n) || n <= 0) return new Date()
    return new Date(n > 1e12 ? n : n * 1000)
  }
  const msgs = raw
    .map((m: any) => ({
      msgId: Number(m?.msg_id),
      at: when(m?.at),
      out: Boolean(m?.out),
      text: String(m?.text ?? ''),
    }))
    .filter(m => Number.isFinite(m.msgId) && m.text.trim())
    .slice(0, 50)
  if (!msgs.length) {
    return answer(400, {
      error: 'messages: [{ msg_id, at, out, text }] — хотя бы одно с текстом',
    })
  }
  try {
    const { mirrorNow } = await import('./crm-mirror')
    const pool = await getPool()
    const r = await mirrorNow(
      pool,
      String(telegramId),
      lead,
      msgs,
      body?.name ? String(body.name).slice(0, 64) : null
    )
    return answer(200, { ok: true, ...r })
  } catch (e) {
    return answer(500, { error: String(e).slice(0, 200) })
  }
}

/**
 * GET  /api/agent/conversations[?agent=<id>] -- the caller's conversations
 *      with themselves or with one specialist, most recent first.
 * POST /api/agent/conversations {agent?, conversation, title} -- name one.
 *
 * The same gates as the history: threadFor says whether the base thread is
 * the caller's to open, withConversation whether the id is well formed.
 * Clients' threads are not listed here -- they are one conversation each.
 */
export async function handleAgentConversations(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  getPool: () => any
) {
  const { listConversations, renameConversation } = await import(
    './conversation'
  )
  if (req.method === 'GET') {
    const gate = await threadFor(null, telegramId, getPool, agentParam(req))
    if (!gate.ok)
      return json(res, gate.status, {
        ok: false,
        code: gate.code,
        error: gate.error,
      })
    try {
      const conversations = await listConversations(
        await getPool(),
        telegramId,
        gate.thread
      )
      return json(res, 200, { ok: true, conversations })
    } catch (e) {
      return json(res, 500, { ok: false, error: String(e).slice(0, 300) })
    }
  }
  if (req.method !== 'POST')
    return json(res, 405, { ok: false, error: 'GET or POST' })
  let body: any
  try {
    body = JSON.parse((await readBody(req)) || '{}')
  } catch {
    return json(res, 400, { ok: false, error: 'body is not JSON' })
  }
  const gate = withConversation(
    await threadFor(null, telegramId, getPool, body.agent),
    body.conversation
  )
  if (!gate.ok)
    return json(res, gate.status, {
      ok: false,
      code: gate.code,
      error: gate.error,
    })
  try {
    await renameConversation(
      await getPool(),
      telegramId,
      gate.thread,
      String(body.title ?? '')
    )
    return json(res, 200, { ok: true, thread: gate.thread })
  } catch (e) {
    return json(res, 500, { ok: false, error: String(e).slice(0, 300) })
  }
}

/**
 * /api/agent/team -- the person's team of agents in the mini-app
 * (bot-agent-team.t27): GET the members (?lang=ru), POST {kind, lang} to hire
 * one, which makes its tab in the bot too. The same identity as the history.
 */
export async function handleAgentTeam(
  req: IncomingMessage,
  res: ServerResponse,
  telegramId: string,
  getPool: () => any
) {
  const { teamView, hireFromApp } = await import('./topic-tabs-tools')
  try {
    if (req.method === 'GET') {
      const isRu =
        new URL(req.url || '', 'http://x').searchParams.get('lang') === 'ru'
      const view = await teamView(await getPool(), telegramId, isRu)
      return json(res, 200, { ok: true, ...view })
    }
    if (req.method !== 'POST')
      return json(res, 405, { ok: false, error: 'GET or POST' })
    let body: any = {}
    try {
      body = JSON.parse((await readBody(req)) || '{}')
    } catch {
      return json(res, 400, { ok: false, error: 'bad json' })
    }
    const kind = String(body?.kind ?? '')
    if (!/^[a-z]{2,16}$/.test(kind))
      return json(res, 400, { ok: false, error: 'bad kind' })
    const r = await hireFromApp(
      await getPool(),
      telegramId,
      kind,
      body?.lang === 'ru'
    )
    return json(res, r.ok ? 200 : 400, r)
  } catch (e) {
    return json(res, 500, { ok: false, error: String(e).slice(0, 300) })
  }
}

/**
 * The question as a room's memory keeps it (bot-neuro-office.t27 v2
 * names_speaker): "Anna: ..." when the turn is in a room and the bot named
 * who asked, the text as it came anywhere else. The bot cuts the name to the
 * spec's bound; here it is only kept on one line. The model is asked the bare
 * text, so a member named first ("Treasurer, ...") is still found.
 */
export function roomLine(
  speaker: unknown,
  content: string,
  room: unknown
): string {
  if (!room || typeof speaker !== 'string') return content
  const name = speaker.replace(/\s+/g, ' ').trim()
  return name ? `${name}: ${content}` : content
}

/**
 * A member an office room turn may name (bot-neuro-office.t27): a team tab
 * kind, and only with a room. It shapes the prompt and nothing else.
 */
export function officeMember(member: unknown, room: unknown): boolean {
  return (
    typeof member === 'string' &&
    !!room &&
    (TAB_KEYS as readonly string[]).includes(member)
  )
}
