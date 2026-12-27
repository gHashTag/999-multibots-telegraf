/**
 * THE CRM SCREEN TALKS THROUGH THE AGENT'S OWN TOOLS.
 *
 * Not a new set of `/api/crm/*` routes. The tools on `/mcp` already carry the
 * rule about who may see whom -- `visibilityOf` in `hive/roles.ts`, one place,
 * measured and tested -- and a second path to the same data is a second place
 * for that rule to be forgotten. The price of forgetting it here is a
 * stranger's clients on a stranger's screen.
 *
 * `/mcp` accepts a Mini App signature (`X-Telegram-Init-Data`), which is what
 * `authHeaders` already sends, so the browser is identified exactly as it is
 * everywhere else in this app.
 *
 * ── EVERY LOADER SAYS WHETHER IT REACHED ANYTHING ──────────────────────────
 *
 * `reachable` travels with each result. A panel that renders zeros when the
 * server is unreachable tells the owner their business is dead; the same shape
 * is used by the Hive page for the same reason.
 */
import { faceOf } from '@/lib/face'
import { API_BASE } from '../config'
import { END_CARD_COLOURS, type StoryEndCard } from './storyPalette'
import type { MoveExperience, MoveStat } from './clientStrategy'
import type { MapEdgeData, MapNodeData } from './crmMap'
import { authHeaders } from '@/lib/apiFetch'
import { markEmbedSignInNeeded } from '@/lib/embedGuest'

export interface Reached<T> {
  reachable: boolean
  data: T | null
  /**
   * What failed, as it came: the server's refusal text (Russian -- it is
   * written for a model), `HTTP <status>`, or the browser's own message. For
   * comparing failures, not for showing: the screen words it with
   * `crmErrorText` (lib/crmErrorText.ts) from `code`.
   */
  error?: string
  /**
   * Why it failed, by name: `http_<status>`, `empty`, `network`, `bad_reply`
   * from `callTool` itself, or the server's `error.data.code` (`refused` when
   * the server named nothing). Set exactly when `error` is.
   */
  code?: string
  /**
   * The tool itself said no (a JSON-RPC error: "only the owner may..."), as
   * opposed to a server that could not be reached. A panel that is not for
   * this viewer hides on it; a panel that failed to load still says so.
   */
  refused?: boolean
}

/**
 * One tool call. Errors are returned, never thrown: a screen with four panels
 * must not lose three of them because one endpoint is having a bad minute.
 */
async function callTool<T>(
  name: string,
  args: Record<string, unknown> = {}
): Promise<Reached<T>> {
  const failed = (code: string, error: string): Reached<T> => ({
    reachable: false,
    data: null,
    error,
    code,
  })
  const said = (e: unknown) => (e instanceof Error ? e.message : String(e))
  let r: Response
  try {
    r = await fetch(`${API_BASE}/mcp`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    })
  } catch (e) {
    return failed('network', said(e))
  }
  if (!r.ok) {
    // In the game's TRI frame a refused credential means "sign in", and the
    // route gate swaps the CRM for the sign-in panel (lib/embedGuest.ts).
    if (r.status === 401) markEmbedSignInNeeded()
    // `HTTP 401` keeps the status in the text: refusalRules.isSignInReason
    // reads it there.
    return failed(`http_${r.status}`, `HTTP ${r.status}`)
  }
  try {
    const body = await r.json()
    if (body?.error) {
      const code = body.error.data?.code
      return {
        ...failed(
          typeof code === 'string' && code ? code : 'refused',
          String(body.error.message ?? 'refused')
        ),
        refused: true,
      }
    }
    /*
     * `structuredContent` first, the text block second. MCP servers may send
     * either; reading only the text would mean parsing JSON out of a string
     * that is allowed to be prose.
     */
    const structured = body?.result?.structuredContent
    if (structured) return { reachable: true, data: structured as T }
    const text = body?.result?.content?.[0]?.text
    if (typeof text === 'string') {
      return { reachable: true, data: JSON.parse(text) as T }
    }
    return failed('empty', 'empty answer')
  } catch (e) {
    return failed('bad_reply', said(e))
  }
}

/**
 * The server answers with Russian keys, because the agent's tools are read by
 * a model in Russian. The screen should not have to know that: keys are
 * translated ONCE here, at the boundary, so the component stays in one
 * language and a rename on the server breaks one file rather than several.
 */
export interface Overview {
  people: number | null
  paying: number | null
  payingShare: string | null
  came7: number | null
  came30: number | null
}

export interface Lead {
  telegramId: string
  name: string | null
  link: string | null
  bot: string | null
  quietDays: number | null
}

export interface HotLeads {
  found: number
  shown: number
  setAsideTouched: number
  leads: Lead[]
}

export interface WaitingRow {
  telegramId: string
  name: string | null
  link: string | null
  bot: string | null
  waiting: 'ours' | 'theirs' | 'due'
  days: number
  stage: string
  because: string
  /**
   * The server's advice (crm_waiting): what to do about it and why that and
   * not something else. Dropped here until 2026-09-27, so the list said who
   * waits but never what to do (CRM audit #6). Empty when an older server
   * does not send it.
   */
  nextWhy: string
  /**
   * The same two reasons as codes (`because_code`, `next_why_code`), for the
   * screen's own language: the words above are Russian, and an English
   * screen printed them as they came (loop tick 12). Null from an older
   * server, and then the words are shown. See `reasonLine`.
   */
  becauseCode: string | null
  nextWhyCode: string | null
  nextWhyVars: Record<string, string | number> | null
  urgency: string | null
}

export interface WaitingList {
  total: number
  ours: number
  theirs: number
  due: number
  waiting: WaitingRow[]
}

/** The raw shapes the tools return. Named here and nowhere else. */
type RawOverview = Record<string, unknown>
type RawLeads = Record<string, unknown>

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null

function toOverview(r: RawOverview): Overview {
  return {
    people: num(r['всего_людей']),
    paying: num(r['платящих']),
    payingShare:
      typeof r['доля_платящих'] === 'string' ? r['доля_платящих'] : null,
    came7: num(r['пришли_за_7_дней']),
    came30: num(r['пришли_за_30_дней']),
  }
}

function toLeads(r: RawLeads): HotLeads {
  const rows = Array.isArray(r['люди']) ? (r['люди'] as RawLeads[]) : []
  return {
    found: num(r['найдено']) ?? 0,
    shown: num(r['показано']) ?? 0,
    setAsideTouched: num(r['set_aside_touched']) ?? 0,
    leads: rows.map(p => ({
      telegramId: String(p['telegram_id'] ?? ''),
      name: typeof p['имя'] === 'string' ? p['имя'] : null,
      link: typeof p['ссылка'] === 'string' ? p['ссылка'] : null,
      bot: typeof p['бот'] === 'string' ? p['бот'] : null,
      quietDays: num(p['молчит_дней']),
    })),
  }
}

const map = <A, B>(r: Reached<A>, f: (a: A) => B): Reached<B> =>
  r.data === null
    ? {
        reachable: r.reachable,
        data: null,
        error: r.error,
        code: r.code,
        refused: r.refused,
      }
    : { reachable: r.reachable, data: f(r.data), error: r.error, code: r.code }

export const loadOverview = async () =>
  map(await callTool<RawOverview>('crm_overview'), toOverview)

/*
 * WHERE PEOPLE COME FROM (tick 9, epic #2974): per channel, visits on our
 * pages and starts of our bots (render traffic.ts `crm_traffic`, owner only).
 */
export interface TrafficSource {
  source: string
  arrivals: number
  starts: number
}
export interface Traffic {
  days: number
  total: number
  totalStarts: number
  sources: TrafficSource[]
}

/**
 * The tool's answer as the panel reads it. A server from before bot starts
 * were counted answers `channels` only: the sources are then built from
 * them, with no starts, rather than drawn empty. Pure.
 */
export function toTraffic(r: Record<string, unknown>): Traffic {
  const rows = (k: string) =>
    Array.isArray(r[k]) ? (r[k] as Array<Record<string, unknown>>) : []
  let sources: TrafficSource[] = rows('sources').map(x => ({
    source: String(x['source'] ?? ''),
    arrivals: num(x['arrivals']) ?? 0,
    starts: num(x['starts']) ?? 0,
  }))
  if (!Array.isArray(r['sources'])) {
    const m = new Map<string, number>()
    for (const c of rows('channels')) {
      const k = String(c['source'] ?? '')
      m.set(k, (m.get(k) ?? 0) + (num(c['arrivals']) ?? 0))
    }
    sources = [...m]
      .map(([source, arrivals]) => ({ source, arrivals, starts: 0 }))
      .sort((a, b) => b.arrivals - a.arrivals)
  }
  sources = sources.filter(x => x.source)
  return {
    days: num(r['days']) ?? 0,
    total: num(r['total']) ?? sources.reduce((n, x) => n + x.arrivals, 0),
    totalStarts:
      num(r['totalStarts']) ?? sources.reduce((n, x) => n + x.starts, 0),
    sources,
  }
}

export const loadTraffic = async (days: number) =>
  map(
    await callTool<Record<string, unknown>>('crm_traffic', { days }),
    toTraffic
  )
/*
 * `telegram_id` becomes `telegramId` HERE and not in the component.
 *
 * Caught by mutation and then by a real type-check: the component read
 * `telegramId` while this interface still said `telegram_id`, so every row key
 * and every touch id would have been `undefined` in production -- the waiting
 * buttons dead. The test had gone green because its fixture was written to
 * match the component instead of the server, which is the fake agreeing with
 * the code rather than with the world.
 */
export function toWaiting(r: Record<string, unknown>): WaitingList {
  const rows = Array.isArray(r['waiting'])
    ? (r['waiting'] as Array<Record<string, unknown>>)
    : []
  return {
    total: num(r['total']) ?? 0,
    ours: num(r['ours']) ?? 0,
    theirs: num(r['theirs']) ?? 0,
    due: num(r['due']) ?? 0,
    waiting: rows.map(x => ({
      telegramId: String(x['telegram_id'] ?? ''),
      name: typeof x['name'] === 'string' ? x['name'] : null,
      link: typeof x['link'] === 'string' ? x['link'] : null,
      bot: typeof x['bot'] === 'string' ? x['bot'] : null,
      waiting: (x['waiting'] as WaitingRow['waiting']) ?? 'theirs',
      days: num(x['days']) ?? 0,
      stage: String(x['stage'] ?? 'new'),
      because: String(x['because'] ?? ''),
      nextWhy: String(x['next_why'] ?? ''),
      becauseCode: str(x['because_code']),
      nextWhyCode: str(x['next_why_code']),
      nextWhyVars: reasonVars(x['next_why_vars']),
      urgency: str(x['urgency']),
    })),
  }
}

/*
 * A REASON IN THE SCREEN'S LANGUAGE, OR THE SERVER'S WORDS.
 *
 * The server sends each reason twice: Russian words for the agent, and a
 * code. A code the dictionary knows becomes `crm.why.<code>` with its
 * numbers; a code it does not know (a server newer than this screen), or no
 * code at all (a server older than it), shows the words, which are at least
 * true. Never the bare key: `t` returns the key for a missing line, and
 * "crm.why.promise_late" on a phone says nothing to anybody.
 */
export function reasonLine(
  t: (key: string, vars?: Record<string, string | number>) => string,
  code: string | null,
  vars: Record<string, string | number> | null,
  words: string
): string {
  if (!code) return words
  const key = `crm.why.${code}`
  const line = t(key, vars ?? undefined)
  return line === key ? words : line
}

function reasonVars(v: unknown): Record<string, string | number> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const out: Record<string, string | number> = {}
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (typeof x === 'string' || typeof x === 'number') out[k] = x
  }
  return out
}

/*
 * WHAT THE OWNER'S CLIENTS HAVE BROUGHT (render crm-revenue-tool.ts
 * `crm_revenue`): stars from the live wallet. Every number may be null --
 * unknown, which the panel shows as a dash and never as zero.
 */
export interface RevenueClient {
  telegramId: string
  name: string | null
  stars: number
}
export interface Revenue {
  total: number | null
  last30: number | null
  paying: number | null
  ltv: number | null
  top: RevenueClient[]
}

export function toRevenue(r: Record<string, unknown>): Revenue {
  const top = Array.isArray(r['top'])
    ? (r['top'] as Array<Record<string, unknown>>)
    : []
  return {
    total: num(r['total']),
    last30: num(r['last_30d']),
    paying: num(r['paying_clients']),
    ltv: num(r['ltv']),
    top: top
      .map(x => ({
        telegramId: String(x['id'] ?? ''),
        name: typeof x['name'] === 'string' ? x['name'] : null,
        stars: num(x['stars']) ?? 0,
      }))
      .filter(x => x.telegramId),
  }
}

export const loadRevenue = async () =>
  map(await callTool<Record<string, unknown>>('crm_revenue', {}), toRevenue)

/**
 * THE OWNER'S NETWORKS (tool `social_status`, render social-tools.ts): which
 * of Threads, Facebook, LinkedIn and X his agent can post to, and where to
 * connect the rest. The tool is the owner's only; anyone else is refused.
 */
export const SOCIAL_NETWORKS = ['threads', 'facebook', 'linkedin', 'x'] as const
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number]
/** connected: posts go out; expired: reconnect; noApp: our side is missing
 * the app keys; off: never connected. */
export type SocialState = 'connected' | 'expired' | 'noApp' | 'off'

export interface SocialRow {
  network: SocialNetwork
  state: SocialState
  account: string | null
  instagram: string | null
  daysLeft: number | null
}

export interface Social {
  rows: SocialRow[]
  connect: string | null
}

const textOf = (v: unknown): string | null =>
  typeof v === 'string' && v ? v : null

export function toSocial(r: Record<string, unknown>): Social {
  const apps = (r['apps'] ?? {}) as Record<string, unknown>
  const held = Array.isArray(r['networks'])
    ? (r['networks'] as Array<Record<string, unknown>>)
    : []
  const connect = textOf(r['connect'])
  return {
    connect: connect && connect.startsWith('https://') ? connect : null,
    rows: SOCIAL_NETWORKS.map(network => {
      const t = held.find(x => x['network'] === network)
      const state: SocialState = t
        ? t['usable'] === true
          ? 'connected'
          : 'expired'
        : apps[network] === false
          ? 'noApp'
          : 'off'
      return {
        network,
        state,
        account: t ? textOf(t['account']) : null,
        instagram: t ? textOf(t['instagram']) : null,
        daysLeft: t ? num(t['daysLeft']) : null,
      }
    }),
  }
}

export const loadSocial = async () =>
  map(await callTool<Record<string, unknown>>('social_status', {}), toSocial)

export const loadWaiting = async () =>
  map(await callTool<Record<string, unknown>>('crm_waiting'), toWaiting)
export const loadHotLeads = async () =>
  map(await callTool<RawLeads>('crm_hot_leads'), toLeads)

/** Record a touch. Changes our memory only -- it sends nothing to anybody. */
export const recordTouch = (telegramId: string, kind: string, note?: string) =>
  callTool<{ saved: boolean; why?: string }>('crm_touch', {
    telegram_id: telegramId,
    kind,
    ...(note ? { note } : {}),
  })

/**
 * What this owner's clients did after each move pressed on a card (tool
 * `crm_move_stats`, render crm-move-stats.ts). The card ranks its allowed
 * moves by it; a failed read is `null` and the card keeps its rule order.
 */
export async function loadMoveStats(): Promise<MoveExperience | null> {
  const r = await callTool<{ moves?: Record<string, Partial<MoveStat>> }>(
    'crm_move_stats',
    {}
  )
  if (!r.reachable || !r.data?.moves) return null
  const out: MoveExperience = {}
  for (const [id, m] of Object.entries(r.data.moves)) {
    const n = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) ? v : 0
    out[id] = {
      used: n(m.used),
      replied: n(m.replied),
      bought: n(m.bought),
      refused: n(m.refused),
      score: n(m.score),
    }
  }
  return out
}

/**
 * The owner's people as a map (tool `crm_map`, render crm-map.ts): a sphere
 * per person from their own words, and links between people who wrote in
 * the same group. Keys become camelCase here, once.
 */
export async function loadCrmMap(): Promise<
  Reached<{ nodes: MapNodeData[]; edges: MapEdgeData[] }>
> {
  return map(
    await callTool<Record<string, unknown>>('crm_map', {}),
    (r: Record<string, unknown>) => ({
      nodes: rows(r['nodes']).map(n => ({
        id: String(n['id'] ?? ''),
        name: str(n['name']),
        username: str(n['username']),
        avatarUrl: faceOf(
          str(n['avatar_url']),
          str(n['username']),
          str(n['id'])
        ),
        sphere: str(n['sphere']) ?? 'other',
        talk: typeof n['talk'] === 'number' ? (n['talk'] as number) : 0,
      })),
      edges: rows(r['edges']).map(e => ({
        a: String(e['a'] ?? ''),
        b: String(e['b'] ?? ''),
        shared: typeof e['shared'] === 'number' ? (e['shared'] as number) : 1,
      })),
    })
  )
}

/** A move pressed on a card, remembered so its outcome can be measured. */
export const recordMoveUse = (telegramId: string, move: string) =>
  recordTouch(telegramId, 'note', `move:${move}`)

/* ───────────────────────────────────────────────────────────────────────────
 * ONE CLIENT, ON A SCREEN. Loaders for `/crm/:clientId`.
 *
 * Contract: research/crm-client-workspace-contract.md §3. Same rule as above:
 * every loader goes through `/mcp`, so the seller gate lives in the tools and
 * nowhere here. Keys are translated to camelCase ONCE, at this boundary.
 * ─────────────────────────────────────────────────────────────────────────── */

const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
const rows = (v: unknown): Array<Record<string, unknown>> =>
  Array.isArray(v) ? (v as Array<Record<string, unknown>>) : []

/** A row of the clients list on `/crm` (tool `crm_clients`). */
export interface ClientRow {
  telegramId: string
  name: string | null
  username: string | null
  client: string | null
  hasProfile: boolean
  hasSoul: boolean
  skills: number
  stage: string
  /** Read from payments on the server; `false` when payments were unreadable. */
  paid: boolean
  lastSeen: string | null
  duets: number
  /** The picture the rail draws; null means initials (ChatThreads.tsx). */
  avatarUrl: string | null
  /** The bots this person owns on the platform; only the keeper is sent any. */
  bots: string[]
  /** Content-plan cards, of them done, and faults still open. */
  tasksTotal: number
  tasksDone: number
  faultsOpen: number
}

/**
 * The list plus one fact about the list itself: whether the server could read
 * payments at all. `paidKnown: false` means every `paid` is `false` for lack
 * of data, not for lack of money, and the screen must say so rather than
 * show a client list with nobody paying.
 */
export interface ClientsList {
  clients: ClientRow[]
  paidKnown: boolean
  /**
   * Where the next page starts (#2947); null when there is no next page or
   * the list was asked for without paging.
   */
  nextOffset: number | null
}

/** An older server sends no `tasks`: zero work recorded, not an error. */
function tasksOf(
  t: unknown
): Pick<ClientRow, 'tasksTotal' | 'tasksDone' | 'faultsOpen'> {
  const o = t && typeof t === 'object' ? (t as Record<string, unknown>) : {}
  return {
    tasksTotal: num(o['total']) ?? 0,
    tasksDone: num(o['done']) ?? 0,
    faultsOpen: num(o['faults_open']) ?? 0,
  }
}

function toClients(r: Record<string, unknown>): ClientsList {
  return {
    clients: rows(r['clients']).map(c => ({
      telegramId: String(c['telegram_id'] ?? ''),
      name: str(c['name']),
      username: str(c['username']),
      client: str(c['client']),
      hasProfile: bool(c['has_profile']) ?? false,
      hasSoul: bool(c['has_soul']) ?? false,
      skills: num(c['skills']) ?? 0,
      stage: String(c['stage'] ?? 'new'),
      paid: bool(c['paid']) ?? false,
      lastSeen: str(c['last_seen']),
      duets: num(c['duets']) ?? 0,
      avatarUrl: faceOf(
        str(c['avatar_url']),
        str(c['username']),
        str(c['telegram_id'])
      ),
      bots: Array.isArray(c['bots'])
        ? (c['bots'] as unknown[]).filter(
            (b): b is string => typeof b === 'string' && b !== ''
          )
        : [],
      ...tasksOf(c['tasks']),
    })),
    // An older server that does not send the flag is treated as knowing:
    // the note is for a server that SAID it could not read payments.
    paidKnown: bool(r['paid_known']) ?? true,
    nextOffset: num(r['next_offset']) ?? null,
  }
}

/**
 * What a typed search looks for, the same for every list on the page.
 *
 * A leading @ is how Telegram shows a username, so it is how people type
 * one. The server's clientQuery drops it; the player did not, and "@lapin"
 * hid the very person the server had just found (CRM mobile loop, tick 2).
 */
export const searchNeedle = (q: string) =>
  q.trim().replace(/^@/, '').toLowerCase()

/** One search for every list of people: name, @username, package, id. */
export const matches = (x: ClientRow, q: string) => {
  const needle = searchNeedle(q)
  if (!needle) return true
  return [x.name, x.username, x.client, x.telegramId, ...x.bots]
    .filter(Boolean)
    .some(v => String(v).toLowerCase().includes(needle))
}

/**
 * A text cut where the search found it, so a row can show WHY it is among
 * the results (Telegram and iOS Contacts mark the typed letters). Only the
 * first place: a name is short, and one mark is where the eye goes.
 *
 * Lowercasing can change a string's length (Turkish dotted I); then an
 * index into the lowercase copy is not an index into the text, so nothing
 * is marked rather than the wrong letters.
 *
 * `keepBefore`: a found part far into a long text would sit past the
 * line's ellipsis; the text before it is then cut to that many letters
 * after a "…", the way Telegram's search shows a hit inside a message.
 */
export function splitByNeedle(
  text: string,
  q: string,
  keepBefore?: number
): Array<{ text: string; hit: boolean }> {
  const needle = searchNeedle(q)
  const low = text.toLowerCase()
  const at = needle && low.length === text.length ? low.indexOf(needle) : -1
  if (at < 0) return [{ text, hit: false }]
  const end = at + needle.length
  const from =
    keepBefore !== undefined && at > keepBefore + 1 ? at - keepBefore : 0
  return [
    { text: (from > 0 ? '…' : '') + text.slice(from, at), hit: false },
    { text: text.slice(at, end), hit: true },
    { text: text.slice(end), hit: false },
  ].filter(p => p.text !== '')
}

/**
 * Found by the id alone. A row shows no id, so such a row sits in the
 * results with nothing on it that was typed; the row then names the id.
 */
export const foundOnlyById = (x: ClientRow, q: string) => {
  const needle = searchNeedle(q)
  if (!needle || !x.telegramId.toLowerCase().includes(needle)) return false
  return ![x.name, x.username, x.client]
    .filter(Boolean)
    .some(v => String(v).toLowerCase().includes(needle))
}

/**
 * One page of the clients list, or a search over ALL of them (#2947). The
 * contact book puts hundreds of people in the CRM; the first fifty is not
 * "the clients".
 */
export const loadClientsPage = async (o: {
  limit?: number
  offset?: number
  query?: string
}) =>
  map(
    await callTool<Record<string, unknown>>('crm_clients', {
      offset: o.offset ?? 0,
      ...(o.limit ? { limit: o.limit } : {}),
      ...(o.query?.trim() ? { query: o.query.trim() } : {}),
    }),
    toClients
  )

/** Rows of `more` that `list` does not have yet, appended in order. */
export function appendClients(
  list: ClientRow[],
  more: ClientRow[]
): ClientRow[] {
  const have = new Set(list.map(r => r.telegramId))
  return [...list, ...more.filter(r => !have.has(r.telegramId))]
}

/*
 * THE ALL-CLIENTS PICKER'S RULES (components/Chat/ClientPicker.tsx), here so
 * the component file exports components only.
 */
export type PickerFilter = 'all' | 'paid' | 'leads'

/** One page of people; the next arrives on "more". */
export const PICKER_PAGE = 100

export function pickClients(
  rows: ClientRow[],
  q: string,
  filter: PickerFilter
): ClientRow[] {
  const recency = (r: ClientRow) =>
    r.lastSeen ? Date.parse(r.lastSeen) || 0 : 0
  return rows
    .filter(r => /^\d{5,15}$/.test(r.telegramId))
    .filter(r =>
      filter === 'paid' ? r.paid : filter === 'leads' ? !r.paid : true
    )
    .filter(r => matches(r, q))
    .sort((a, b) => recency(b) - recency(a))
}

export const loadClients = async (limit?: number) =>
  map(
    await callTool<Record<string, unknown>>(
      'crm_clients',
      limit ? { limit } : {}
    ),
    toClients
  )

/**
 * Start a duet with a client (tool `crm_duet`). Owner-only ON THE SERVER: a
 * non-owner gets the tool's own refusal back as `error`, and the screen shows
 * that text instead of guessing the role and hiding the button.
 *
 * `dryRun: false` makes the agent send REAL Telegram messages to the client,
 * which is why the screen confirms first and defaults to a dry run. Errors
 * are returned, never thrown, like every other loader here.
 */
export interface DuetStart {
  started: boolean
  duetId: string | null
  buyer: string | null
  turns: number | null
  dryRun: boolean | null
  hint: string | null
  /** Why it did not start (a duet already running, usually). */
  reason: string | null
}

function toDuetStart(r: Record<string, unknown>): DuetStart {
  return {
    started: bool(r['started']) ?? false,
    duetId:
      r['duet_id'] === undefined || r['duet_id'] === null
        ? null
        : String(r['duet_id']),
    buyer: str(r['buyer']),
    turns: num(r['turns']),
    dryRun: bool(r['dry_run']),
    hint: str(r['hint']),
    reason: str(r['reason']),
  }
}

export const startDuet = async (
  buyer: string,
  turns: number,
  dryRun: boolean
) =>
  map(
    await callTool<Record<string, unknown>>('crm_duet', {
      buyer,
      turns,
      dry_run: dryRun,
    }),
    toDuetStart
  )

/**
 * THE STORY-REEL TEMPLATE OF ONE CLIENT (tool `crm_story_reel`): whether they
 * have a face and a voice, their last reels, and the start of a new one on
 * any topic. The reel is made in the background and comes to the seller in
 * the bot first; nothing reaches the client from this screen.
 */
export interface StoryJob {
  id: number
  topic: string
  status: string
  url: string | null
  /** Its poster, drawn by the server (plan-reel v3); absent: the frame. */
  poster?: string
  error: string | null
  createdAt: string
}

export interface StoryReady {
  ready: boolean
  why: string | null
  face: string | null
  /** The seller's own photo stands over her avatar. */
  faceCustom: boolean
  /** Her avatar: the default face to go back to. */
  avatar: string | null
  /** All her profile photos, newest first (crm-story-reel v31). */
  avatars: string[]
  /** The photo of each scene, up to the most a reel takes (v31). */
  sceneFaces: string[]
  /** Whether the seller picked that scene's photo herself. */
  scenePicked: boolean[]
  voice: boolean
  vip: boolean
  link: string | null
  jobs: StoryJob[]
  /** Her own page only (my_story_reel): the plan's next topic. */
  nextTopic: string | null
  /** What one reel costs her, in tokens; null when it is a gift. */
  priceTokens: number | null
  /** Her seller pays for her reels (a VIP profile). */
  gift: boolean
  /**
   * The card the next reel ends on (crm-story-reel v11), as the server
   * merged it; null -- no end card, the reel ends on its last frame.
   */
  endCard: StoryEndCard | null
  /** The palette kept for her by this seller (v10), or null. */
  endCardKept: StoryEndCard | null
  /** What does not read on that card, in the server's words; null when all does. */
  endCardWhy: string | null
  /**
   * The shade of her colour that reads, for each field that does not
   * (crm-story-reel v12, end_card_fix); null when all reads.
   */
  endCardFix: StoryEndCard | null
  /** Her own card colour that reads there (v13, end_card_fix_palette). */
  endCardFixPalette: StoryEndCard | null
  /** Her background, shaded until every line reads (v13, end_card_fix_bg). */
  endCardFixBg: StoryEndCard | null
  /**
   * How many scenes a reel may have and what each count costs (the server
   * reads both from crm-story-reel.t27); null from an older server.
   */
  scenes: StoryScenes | null
  /** The look and the call the next reel uses when nothing is typed. */
  style: string | null
  cta: string | null
  /**
   * Finished scripts the seller can press for her (crm-story-reel v20,
   * TEMPLATES_FROM_SERVER): the gallery draws exactly these; [] from an
   * older server.
   */
  templates: StoryTemplate[]
}

/** One template of the gallery, as the server lists it. */
export interface StoryTemplate {
  id: string
  language: 'ru' | 'en'
  /** Spoken lines, one per studio shot, the hook first. */
  lines: string[]
  /** The call on the end card. */
  call: string
  /** The end card's button. */
  button: string
  scenes: number
  /** The longest the reel can run, seconds. */
  maxSeconds: number
}

/** One template's identity in the gallery: the same id comes in two languages. */
export const templateKey = (t: Pick<StoryTemplate, 'id' | 'language'>) =>
  `${t.id}:${t.language}`

const toStoryTemplates = (v: unknown): StoryTemplate[] =>
  (Array.isArray(v) ? v : [])
    .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object')
    .map(t => ({
      id: str(t['id']) ?? '',
      language: (t['language'] === 'en' ? 'en' : 'ru') as 'ru' | 'en',
      lines: (Array.isArray(t['lines']) ? t['lines'] : [])
        .map(l => (typeof l === 'string' ? l : ''))
        .filter(Boolean),
      call: str(t['call']) ?? '',
      button: str(t['button']) ?? '',
      scenes: num(t['scenes']) ?? 0,
      maxSeconds: num(t['max_seconds']) ?? 0,
    }))
    .filter(t => t.id && t.lines.length)

export interface StoryScenes {
  default: number
  min: number
  max: number
  /** Tokens by scene count; a count the server did not price is absent. */
  priceTokens: Record<number, number>
}

/** Optional overrides of one press: the count of scenes, the look, the call. */
export interface StoryStartOptions {
  sceneCount?: number
  style?: string
  cta?: string
  /** Send the finished reel to her DM as a gift (the tool's `to: "dm"`). */
  toDm?: boolean
  /** A template from the gallery, with the seller's edits (v20). */
  template?: {
    id: string
    language: 'ru' | 'en'
    lines: string[]
    button?: string
  }
}

const toStoryScenes = (v: unknown): StoryScenes | null => {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const d = num(o['default'])
  const min = num(o['min'])
  const max = num(o['max'])
  if (d == null || min == null || max == null || min > max) return null
  const prices: Record<number, number> = {}
  const raw = o['price_tokens']
  if (raw && typeof raw === 'object')
    for (const [k, p] of Object.entries(raw as Record<string, unknown>)) {
      const n = Number(k)
      const t = num(p)
      if (Number.isInteger(n) && t != null) prices[n] = t
    }
  return { default: d, min, max, priceTokens: prices }
}

export interface StoryStart {
  started: boolean
  topic: string | null
  why: string | null
}

/** An end card from the server's answer: its string fields, nothing else. */
export function toEndCard(v: unknown): StoryEndCard | null {
  if (!v || typeof v !== 'object') return null
  const raw = v as Record<string, unknown>
  const out: StoryEndCard = {}
  for (const k of [...END_CARD_COLOURS, 'button'] as const) {
    const x = str(raw[k])
    if (x) out[k] = x
  }
  return Object.keys(out).length ? out : null
}

const strList = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((u): u is string => typeof u === 'string' && u.length > 0)
    : []

export function toStoryReady(r: Record<string, unknown>): StoryReady {
  const jobs = Array.isArray(r['jobs']) ? (r['jobs'] as unknown[]) : []
  return {
    ready: bool(r['ready']) ?? false,
    why: str(r['why']),
    face: str(r['face']),
    faceCustom: bool(r['face_custom']) ?? false,
    avatar: str(r['avatar']),
    avatars: strList(r['avatars']),
    sceneFaces: strList(r['scene_faces']),
    scenePicked: Array.isArray(r['scene_picked'])
      ? (r['scene_picked'] as unknown[]).map(v => v === true)
      : [],
    voice: bool(r['voice']) ?? false,
    vip: bool(r['vip']) ?? false,
    link: str(r['one_tap_link']),
    nextTopic: str(r['next_topic']),
    priceTokens: num(r['price_tokens']),
    gift: bool(r['gift']) ?? false,
    endCard: toEndCard(r['end_card']),
    endCardKept: toEndCard(r['end_card_kept']),
    endCardWhy: str(r['end_card_why']),
    endCardFix: toEndCard(r['end_card_fix']),
    endCardFixPalette: toEndCard(r['end_card_fix_palette']),
    endCardFixBg: toEndCard(r['end_card_fix_bg']),
    scenes: toStoryScenes(r['scenes']),
    style: str(r['style']),
    cta: str(r['cta']),
    templates: toStoryTemplates(r['templates']),
    jobs: jobs
      .filter((j): j is Record<string, unknown> => !!j && typeof j === 'object')
      .map(j => ({
        id: num(j['id']) ?? 0,
        topic: str(j['topic']) ?? '',
        status: str(j['status']) ?? '',
        url: str(j['url']),
        ...(str(j['poster']) ? { poster: str(j['poster']) as string } : {}),
        error: str(j['error']),
        createdAt: str(j['created_at']) ?? '',
      })),
  }
}

export const loadStoryReel = async (lead: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_story_reel', { lead }),
    toStoryReady
  )

/**
 * The seller's own photo for her reels instead of her avatar; '' puts the
 * avatar back. The answer is the panel's new state.
 */
/**
 * The seller's photo for each scene (crm-story-reel v31): a list by scene,
 * '' -- as by default. The answer is the panel's new state.
 */
export const saveStoryScenes = async (lead: string, faces: string[]) =>
  map(
    await callTool<Record<string, unknown>>('crm_story_reel', {
      lead,
      scene_faces: faces,
    }),
    toStoryReady
  )

export const saveStoryFace = async (lead: string, url: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_story_reel', {
      lead,
      face_url: url,
    }),
    toStoryReady
  )

/**
 * The same template for the person HERSELF (tool `my_story_reel`): the /story
 * page. No lead argument -- the server reads who is asking from the session.
 */
export const loadMyStory = async () =>
  map(
    await callTool<Record<string, unknown>>('my_story_reel', {}),
    toStoryReady
  )

/** Her own photo for her reels instead of her avatar; '' puts it back. */
export const saveMyStoryFace = async (url: string) =>
  map(
    await callTool<Record<string, unknown>>('my_story_reel', { face_url: url }),
    toStoryReady
  )

export const startMyStory = async (topic: string) =>
  map(
    await callTool<Record<string, unknown>>('my_story_reel', {
      start: true,
      ...(topic.trim() ? { topic: topic.trim() } : {}),
    }),
    (r): StoryStart => ({
      started: bool(r['started']) ?? false,
      topic: str(r['topic']),
      why: str(r['why']),
    })
  )

/**
 * A CHECK OF A PALETTE IS A READ (crm-story-reel v11, PANEL_CHECK_IS_READ):
 * the tool without `start` answers what the reel would end on with this card
 * and what does not read on it. Nothing is spent, nothing is kept.
 */
export const checkStoryPalette = async (lead: string, card: StoryEndCard) =>
  map(
    await callTool<Record<string, unknown>>('crm_story_reel', {
      lead,
      end_card: card,
    }),
    toStoryReady
  )

export interface StoryPaletteSaved {
  /** The server kept (or took off) the palette. */
  saved: boolean
  kept: StoryEndCard | null
  /** The server's note on what it did, or why it did nothing. */
  note: string | null
}

/**
 * Keep this card for her, or -- with null -- take the kept one off (v10,
 * save_end_card). The server checks the card again before keeping it; a
 * refusal comes back in its words and nothing is kept. Never `start`.
 */
export const keepStoryPalette = async (
  lead: string,
  card: StoryEndCard | null
) =>
  map(
    await callTool<Record<string, unknown>>('crm_story_reel', {
      lead,
      end_card: card ?? {},
      save_end_card: true,
    }),
    (r): StoryPaletteSaved => {
      const note = str(r['end_card_saved'])
      return {
        saved: r['kept'] !== false && note !== null,
        kept: toEndCard(r['end_card_kept']),
        note: note ?? str(r['why']),
      }
    }
  )

/**
 * Topic ideas for her next reel, written from what the seller and she
 * agreed on and her SOUL (`ideas: true`). Nothing is spent but one short
 * model call; an empty list when there is nothing to go on.
 */
export const loadStoryIdeas = async (lead: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_story_reel', {
      lead,
      ideas: true,
    }),
    (r): string[] =>
      Array.isArray(r['ideas'])
        ? (r['ideas'] as unknown[]).map(String).filter(Boolean)
        : []
  )

export const startStoryReel = async (
  lead: string,
  topic: string,
  opts: StoryStartOptions = {}
) =>
  map(
    await callTool<Record<string, unknown>>('crm_story_reel', {
      lead,
      start: true,
      ...(topic.trim() ? { topic: topic.trim() } : {}),
      ...(opts.template
        ? {
            template: opts.template.id,
            language: opts.template.language,
            scenes: opts.template.lines.map(line => ({ line: line.trim() })),
            ...(opts.template.button?.trim()
              ? { end_card: { button: opts.template.button.trim() } }
              : {}),
          }
        : opts.sceneCount != null
          ? { scene_count: opts.sceneCount }
          : {}),
      ...(opts.style?.trim() ? { style: opts.style.trim() } : {}),
      ...(opts.cta?.trim() ? { cta: opts.cta.trim() } : {}),
      ...(opts.toDm ? { to: 'dm' } : {}),
    }),
    (r): StoryStart => ({
      started: bool(r['started']) ?? false,
      topic: str(r['topic']),
      why: str(r['why']),
    })
  )

/** Profile, SOUL and skills of one client (tool `crm_client_profile`). */
export interface ClientProfile {
  telegramId: string
  client: string | null
  hasProfile: boolean
  hasSoul: boolean
  skills: string[]
  profile: Record<string, unknown> | null
  updatedAt: string | null
  /**
   * The first 400 characters of their SOUL, when the caller may read it.
   * The card beside a conversation shows it: a reply written without the
   * person's own words about themselves is written to a stranger.
   */
  soulExcerpt: string | null
  soulIsDraft: boolean
  /** The whole SOUL (the server caps it at 12 000 characters). */
  soul: string | null
  /** Its real length, so the screen can say when something was left out. */
  soulChars: number
  /** The server declined to show SOUL and skills: not yours to read. */
  privateWithheld: boolean
}

/**
 * The tool predates this screen and is read by a model, so the exact key set
 * is not promised. The mapper accepts both a `profile` object and the older
 * spelling, and treats a missing `skills` list as zero skills rather than as
 * an error -- the panel itself is still `reachable`.
 */
function toClientProfile(r: Record<string, unknown>): ClientProfile {
  const profile =
    r['profile'] && typeof r['profile'] === 'object'
      ? (r['profile'] as Record<string, unknown>)
      : null
  const skillsRaw = r['skills']
  const skills = Array.isArray(skillsRaw)
    ? skillsRaw.map(s =>
        typeof s === 'string'
          ? s
          : String((s as Record<string, unknown>)?.['name'] ?? '')
      )
    : []
  return {
    telegramId: String(r['telegram_id'] ?? ''),
    client: str(r['client']) ?? str(profile?.['client']),
    hasProfile: bool(r['has_profile']) ?? profile !== null,
    hasSoul: bool(r['has_soul']) ?? false,
    skills: skills.filter(Boolean),
    profile,
    updatedAt: str(r['updated_at']),
    soulExcerpt: str(r['soul_excerpt'])?.trim() || null,
    soulIsDraft: bool(r['soul_is_draft']) ?? false,
    soul: str(r['soul'])?.trim() || null,
    soulChars: num(r['soul_chars']) ?? 0,
    privateWithheld: bool(r['private_withheld']) ?? false,
  }
}

export const loadClientProfile = async (telegramId: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_client_profile', {
      telegram_id: telegramId,
    }),
    toClientProfile
  )

/** Content plan of one client (tool `crm_client_plan`). */
export interface PlanGoal {
  id: number
  title: string
  intent: string | null
  total: number
  done: number
  byStatus: Record<string, number>
}

export interface PlanItem {
  id: number
  goalId: number | null
  title: string
  status: string
  templateId: string | null
  updatedAt: string | null
}

export interface ClientPlan {
  total: number
  done: number
  goals: PlanGoal[]
  items: PlanItem[]
}

function toClientPlan(r: Record<string, unknown>): ClientPlan {
  return {
    total: num(r['total']) ?? 0,
    done: num(r['done']) ?? 0,
    goals: rows(r['goals']).map(g => {
      const items = (g['items'] ?? {}) as Record<string, unknown>
      const by = (items['by_status'] ?? {}) as Record<string, unknown>
      const byStatus: Record<string, number> = {}
      for (const [k, v] of Object.entries(by)) {
        const n = num(v)
        if (n !== null) byStatus[k] = n
      }
      return {
        id: num(g['id']) ?? 0,
        title: String(g['title'] ?? ''),
        intent: str(g['intent']),
        total: num(items['total']) ?? 0,
        done: num(items['done']) ?? 0,
        byStatus,
      }
    }),
    items: rows(r['items']).map(i => ({
      id: num(i['id']) ?? 0,
      goalId: num(i['goal_id']),
      title: String(i['title'] ?? ''),
      status: String(i['status'] ?? 'idea'),
      templateId: str(i['template_id']),
      updatedAt: str(i['updated_at']),
    })),
  }
}

export const loadClientPlan = async (telegramId: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_client_plan', {
      telegram_id: telegramId,
    }),
    toClientPlan
  )

/** One persisted duet run (tool `crm_duet_runs`). */
export interface DuetCoverage {
  tool: string
  calls: number
  ok: number
  fail: number
}

export interface DuetRun {
  id: string
  buyer: string
  state: 'done' | 'running' | 'failed' | 'lost' | string
  dryRun: boolean
  turns: number
  startedAt: string | null
  finishedAt: string | null
  paidCalls: number
  mediaSent: number
  profileUsed: boolean | null
  coverage: DuetCoverage[]
  violations: string[]
  voiceFlags: string[]
  lines: number
  /** Why a `failed` run stopped (the turn and its error); null otherwise. */
  error: string | null
}

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(x => String(x)) : []

function toDuetRuns(r: Record<string, unknown>): DuetRun[] {
  return rows(r['runs']).map(x => {
    const cov = (x['coverage'] ?? {}) as Record<string, unknown>
    return {
      id: String(x['id'] ?? ''),
      buyer: String(x['buyer'] ?? ''),
      state: String(x['state'] ?? 'lost'),
      dryRun: bool(x['dry_run']) ?? false,
      turns: num(x['turns']) ?? 0,
      startedAt: str(x['started_at']),
      finishedAt: str(x['finished_at']),
      paidCalls: num(x['paid_calls']) ?? 0,
      mediaSent: num(x['media_sent']) ?? 0,
      profileUsed: bool(x['profile_used']),
      coverage: Object.entries(cov).map(([tool, c]) => {
        const cc = (c ?? {}) as Record<string, unknown>
        return {
          tool,
          calls: num(cc['calls']) ?? 0,
          ok: num(cc['ok']) ?? 0,
          fail: num(cc['fail']) ?? 0,
        }
      }),
      violations: strings(x['violations']),
      voiceFlags: strings(x['voice_flags']),
      lines: num(x['lines']) ?? 0,
      error: str(x['error']),
    }
  })
}

export const loadDuetRuns = async (buyer: string, limit = 10) =>
  map(
    await callTool<Record<string, unknown>>('crm_duet_runs', { buyer, limit }),
    toDuetRuns
  )

/** Touches and derived stage of one lead (tool `crm_history {chat}`). */
export interface Touch {
  kind: string
  at: string | null
  note: string | null
  bot: string | null
}

export interface ClientHistory {
  stage: string | null
  waiting: string | null
  touches: Touch[]
}

/*
 * `crm_history` was written for the model, so its keys may be Russian like
 * the overview's. Both spellings are read; the English one wins when present.
 */
function toClientHistory(r: Record<string, unknown>): ClientHistory {
  // Server shape (crm_history {telegram_id}): {total, stage, because,
  // waiting: 'ours'|'theirs'|'due'|null, touches[] {kind, at, note, bot_name}}.
  const list = rows(r['touches'])
  return {
    stage: str(r['stage']),
    waiting: str(r['waiting']),
    touches: list.map(x => ({
      kind: String(x['kind'] ?? ''),
      at: str(x['at']),
      note: str(x['note']),
      bot: str(x['bot_name']) ?? str(x['bot']),
    })),
  }
}

export const loadClientHistory = async (chat: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_history', {
      telegram_id: chat,
    }),
    toClientHistory
  )

/** Last DM turns with a lead (tool `crm_lead_context {chat}`). */
export interface LeadMessage {
  at: string | null
  out: boolean
  text: string
}

export interface LeadContext {
  name: string | null
  username: string | null
  waitingOnUs: boolean | null
  messages: LeadMessage[]
  /**
   * The three facts the card beside a conversation is for. The tool has
   * always returned them; the mapper used to drop them, so the screen asked
   * the server for a person's whole context and showed a name.
   */
  stage: string | null
  balanceTokens: number | null
  /** Their last inbound line, ready to read: the first thing a reply needs. */
  lastWords: string | null
  /** When they last wrote, and when we did (ISO), for "silent N days". */
  lastInbound: string | null
  lastOutbound: string | null
  /** Buying words found in their messages: price, buy, service, urgency, objection. */
  signals: string[]
  intentScore: number | null
  /** The free portrait: given, being drawn, or ready to send. */
  portrait: { given: boolean; drawing: boolean; ready: boolean } | null
  /** They asked the assistant to stop writing; only the owner writes then. */
  assistantOff: boolean
  /** What long-term memory (Zep) knows about them, stripped of markers. */
  memory: string | null
  /** Their profile photo, when the CRM has one. */
  avatarUrl: string | null
}

/**
 * The server wraps inbound lead text in a prompt-injection guard
 * (`[FOREIGN CONTENT — …]` … `[END FOREIGN CONTENT]`) meant for the model,
 * not for a human reading the dashboard. Strip it for display only.
 */
export function stripForeignMarkers(text: string): string {
  return text
    .replace(/^\s*\[FOREIGN CONTENT[^\]]*\]\s*/u, '')
    .replace(/\s*\[END FOREIGN CONTENT\]\s*$/u, '')
    .trim()
}

function toLeadContext(r: Record<string, unknown>): LeadContext {
  // Server shape (crm_lead_context): dialog[] {at, who: 'owner'|'person', text},
  // waiting_for_reply = count of unanswered inbound messages.
  const list = rows(r['dialog'] ?? r['messages'])
  const waiting = num(r['waiting_for_reply'])
  const messages = list.map(x => ({
    at: str(x['at']),
    out: x['who'] === 'owner' || (bool(x['out']) ?? false),
    text: stripForeignMarkers(String(x['text'] ?? '')),
  }))
  // Their last words, not ours: a card that quoted our own message back at us
  // would answer the wrong question.
  const theirs = [...messages].reverse().find(m => !m.out && m.text)
  return {
    name: str(r['name']),
    username: str(r['username']),
    waitingOnUs: waiting === null ? bool(r['waiting_on_us']) : waiting > 0,
    messages,
    stage: str(r['stage']),
    balanceTokens: num(r['balance_tokens']),
    lastWords: str(r['last_words']) ?? theirs?.text ?? null,
    lastInbound: str(r['last_inbound']),
    lastOutbound: str(r['last_outbound']),
    signals: strings(r['signals']),
    intentScore: num(r['intent_score']),
    portrait: toPortrait(r['portrait']),
    assistantOff: !!r['assistant_off'],
    avatarUrl: faceOf(
      str(r['avatar_url']),
      str(r['username']),
      str(r['telegram_id'])
    ),
    memory: str(r['zep_context'])
      ? stripForeignMarkers(String(r['zep_context'])) || null
      : null,
  }
}

function toPortrait(v: unknown): LeadContext['portrait'] {
  if (!v || typeof v !== 'object') return null
  const p = v as Record<string, unknown>
  return {
    given: bool(p['given']) ?? false,
    drawing: bool(p['drawing']) ?? false,
    ready: bool(p['ready']) ?? false,
  }
}

export const loadLeadContext = async (chat: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_lead_context', { chat }),
    toLeadContext
  )

/**
 * FACES FOR THE CRM (tool `crm_client_avatars`).
 *
 * The owner's session fetches the profile photos the list has no picture
 * for, a batch at a time. Once per ten minutes per page load at most: a
 * screen reopened ten times must not open ten Telegram sessions. Resolves
 * to how many new faces arrived, so the caller reloads only when it helps.
 */
let avatarsAsked = 0
export async function ensureAvatars(now = Date.now()): Promise<number> {
  if (now - avatarsAsked < 10 * 60 * 1000) return 0
  avatarsAsked = now
  const r = await callTool<Record<string, unknown>>('crm_client_avatars', {
    limit: 30,
  })
  return r.reachable ? (num(r.data?.['fetched']) ?? 0) : 0
}

/** Files exchanged with a lead (tool `crm_lead_media {lead}`). */
export interface LeadMedia {
  id: string
  kind: string
  name: string | null
  at: string | null
  out: boolean
  url: string | null
}

function toLeadMedia(r: Record<string, unknown>): LeadMedia[] {
  // Server shape (crm_lead_media): items[] {at, who, kind, name, url, ...}.
  return rows(r['items'] ?? r['media']).map(x => ({
    id: String(x['id'] ?? x['url'] ?? ''),
    kind: String(x['kind'] ?? 'file'),
    name: str(x['name']),
    at: str(x['at']),
    out: x['who'] === 'owner' || (bool(x['out']) ?? false),
    url: str(x['url']),
  }))
}

export const loadLeadMedia = async (lead: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_lead_media', { lead }),
    toLeadMedia
  )

/* ────────────────────────── AUTOPILOT ───────────────────────────────────── */

/**
 * THE SWITCH THAT ANSWERS "WILL IT SEND WITHOUT ME".
 *
 * One row per seller, the same one the bot's buttons flip (`crm_autopilot`).
 * The screen shows the two numbers a person actually needs -- when the window
 * closes and how many automatic sends are left today -- because a switch that
 * only says "on" invites exactly those two questions.
 */
export type AutopilotScope = 'all' | 'chosen'

export interface Autopilot {
  on: boolean
  /** Everybody the sweep drew a card for, or only the people he picked. */
  scope: AutopilotScope
  /** How many are picked; 0 with `chosen` means nothing sends by itself. */
  chosen: number
  until: string | null
  minutesLeft: number
  sentToday: number
  leftToday: number
  cap: number
  hours: number
}

const toAutopilot = (r: Record<string, unknown>): Autopilot => ({
  on: bool(r['on']) ?? false,
  scope: r['scope'] === 'chosen' ? 'chosen' : 'all',
  chosen: num(r['chosen']) ?? 0,
  until: str(r['until']),
  minutesLeft: num(r['minutes_left']) ?? 0,
  sentToday: num(r['sent_today']) ?? 0,
  leftToday: num(r['left_today']) ?? 0,
  cap: num(r['cap']) ?? 0,
  hours: num(r['hours']) ?? 0,
})

export const loadAutopilot = async () =>
  map(await callTool<Record<string, unknown>>('autopilot_status'), toAutopilot)

/** on=false stops it at once; `hours` is clamped on the server (1..24). */
export const setAutopilot = async (
  on: boolean,
  hours?: number,
  scope?: AutopilotScope
) =>
  map(
    await callTool<Record<string, unknown>>('autopilot_set', {
      on,
      ...(on && hours ? { hours } : {}),
      ...(on && scope ? { scope } : {}),
    }),
    toAutopilot
  )

/** Pick one person for AUTO, or unpick them (tool `autopilot_lead`). */
export const pickForAutopilot = async (telegramId: string, on: boolean) =>
  map(
    await callTool<Record<string, unknown>>('autopilot_lead', {
      lead: telegramId,
      on,
    }),
    toAutopilot
  )

/** Whom he picked (tool `autopilot_leads`). */
export const loadAutopilotLeads = async () =>
  map(
    await callTool<Record<string, unknown>>('autopilot_leads', {}),
    (r: Record<string, unknown>) =>
      (Array.isArray(r['leads']) ? (r['leads'] as unknown[]) : []).map(String)
  )

/* ──────────────────────── REMOVE FROM THE CRM ───────────────────────────── */

export interface DropResult {
  lead: string
  dropped?: boolean
  restored?: boolean
  removedMessages: number
  note?: string | null
}

const toDrop = (r: Record<string, unknown>): DropResult => {
  const removed = (r['removed'] ?? {}) as Record<string, unknown>
  return {
    lead: String(r['lead'] ?? ''),
    dropped: bool(r['dropped']) ?? undefined,
    restored: bool(r['restored']) ?? undefined,
    removedMessages: num(removed['crm_messages']) ?? 0,
    note: str(r['note']),
  }
}

/**
 * Remove a person from the CRM, or put them back.
 *
 * The cached correspondence is deleted and a mark is written so the next
 * ingest does not bring them back; nothing leaves Telegram and no money table
 * is touched. The screen asks a second time before calling this -- it is the
 * one action here that destroys something.
 */
export const dropClient = async (telegramId: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_drop', { lead: telegramId }),
    toDrop
  )

export const restoreClient = async (telegramId: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_drop', {
      lead: telegramId,
      restore: true,
    }),
    toDrop
  )

/* ─────────────────────── LEADS BY SEGMENT ───────────────────────────────── */

/** The segments the server sorts people into; `all` asks for no segment. */
export const SEGMENTS = [
  'all',
  'hot',
  'objection',
  'waiting',
  'talk',
  'due',
  'ours',
  'warm',
  'winback',
] as const
export type Segment = (typeof SEGMENTS)[number]

export interface SegmentLead {
  telegramId: string
  name: string | null
  username: string | null
  segment: string
  next: string | null
  because: string | null
  unanswered: number
  lastInbound: string | null
  paid: boolean
}

const toSegmentLeads = (r: Record<string, unknown>): SegmentLead[] =>
  rows(r['leads'] ?? r['люди'] ?? r['list']).map(l => ({
    telegramId: String(l['lead'] ?? l['telegram_id'] ?? ''),
    name: str(l['name']),
    username: str(l['username']),
    segment: String(l['segment'] ?? ''),
    next: str(l['next']),
    because: str(l['because']),
    unanswered: num(l['unanswered']) ?? 0,
    lastInbound: str(l['last_inbound']),
    paid: bool(l['paid']) ?? false,
  }))

export const loadSegment = async (segment: Segment, limit = 30) =>
  map(
    await callTool<Record<string, unknown>>('crm_leads', {
      limit,
      ...(segment === 'all' ? {} : { segment }),
    }),
    toSegmentLeads
  )

/* ─────────────────── HOW MUCH WENT OUT WITHOUT YOU ─────────────────────── */

/**
 * The one measured figure this product can honestly publish about itself.
 * Counted on the server from journal rows that already exist, so it is true
 * about the past too -- see render/src/agent/outcomes-tool.ts for what it
 * deliberately does NOT claim.
 */
export interface Outcomes {
  days: number
  /** Answers the agent gave clients in his chats, with no press at all. */
  dmAnswered: number
  autoSent: number
  pressedSent: number
  cancelled: number
  cardsDrawn: number
  quiet: number
  failed: number
  /** 0..100, or null when nothing left at all -- never a made-up zero. */
  withoutYouPercent: number | null
  note: string | null
  /** The same window before this one; null means there is nothing to compare. */
  before: {
    autoSent: number
    pressedSent: number
    dmAnswered: number
    left: number
    withoutYouPercent: number | null
  } | null
}

const toOutcomes = (r: Record<string, unknown>): Outcomes => ({
  days: num(r['days']) ?? 7,
  dmAnswered: num(r['dm_answered']) ?? 0,
  autoSent: num(r['auto_sent']) ?? 0,
  pressedSent: num(r['pressed_sent']) ?? 0,
  cancelled: num(r['cancelled']) ?? 0,
  cardsDrawn: num(r['cards_drawn']) ?? 0,
  quiet: num(r['quiet']) ?? 0,
  failed: num(r['failed']) ?? 0,
  withoutYouPercent: num(r['without_you_percent']),
  note: str(r['note']),
  before: (() => {
    const b = r['before']
    if (!b || typeof b !== 'object') return null
    const o = b as Record<string, unknown>
    return {
      autoSent: num(o['auto_sent']) ?? 0,
      dmAnswered: num(o['dm_answered']) ?? 0,
      pressedSent: num(o['pressed_sent']) ?? 0,
      left: num(o['left']) ?? 0,
      withoutYouPercent: num(o['without_you_percent']),
    }
  })(),
})

export const loadOutcomes = async (days = 7) =>
  map(
    await callTool<Record<string, unknown>>('crm_outcomes', { days }),
    toOutcomes
  )

/* ── Groups (#2950): read-only, the tools `crm_groups` / `crm_group_context` ── */

/** A Telegram group id: basic groups are negative, supergroups -100…. */
export const GROUP_CHAT_ID = /^-\d{5,20}$/

export interface GroupRow {
  chatId: string
  kind: 'group' | 'channel'
  title: string | null
  username: string | null
  membersCount: number | null
  messages: number
  lastAt: string | null
}

export interface GroupMember {
  id: string
  name: string | null
  messages: number
  lastAt: string | null
}

export interface GroupContext {
  group: GroupRow | null
  messages: Array<{
    msgId: number
    senderId: string | null
    at: string | null
    out: boolean
    text: string
  }>
  members: GroupMember[]
  signals: string[]
}

const toGroup = (g: Record<string, unknown>): GroupRow => ({
  chatId: String(g['chat_id'] ?? ''),
  kind: g['kind'] === 'channel' ? 'channel' : 'group',
  title: str(g['title']),
  username: str(g['username']),
  membersCount: num(g['members_count']),
  messages: num(g['messages']) ?? 0,
  lastAt: str(g['last_at']),
})

export const loadGroups = async () =>
  map(
    await callTool<Record<string, unknown>>('crm_groups', { limit: 200 }),
    r => rows(r['groups']).map(toGroup)
  )

export const loadGroupContext = async (chat: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_group_context', {
      chat,
      limit: 100,
    }),
    (r): GroupContext => {
      const g = r['group']
      return {
        group:
          g && typeof g === 'object'
            ? toGroup(g as Record<string, unknown>)
            : null,
        messages: rows(r['messages']).map(m => ({
          msgId: num(m['msg_id']) ?? 0,
          senderId: str(m['sender_id']),
          at: str(m['at']),
          out: bool(m['out']) ?? false,
          // The model's injection fence is not for a person's eyes.
          text: stripForeignMarkers(String(m['text'] ?? '')),
        })),
        members: rows(r['members']).map(m => ({
          id: String(m['id'] ?? ''),
          name: str(m['name']),
          messages: num(m['messages']) ?? 0,
          lastAt: str(m['last_at']),
        })),
        signals: strings(r['signals']),
      }
    }
  )

/* ── A client's group (tool `crm_client_group`, render crm-client-group.ts) ── */

/** The group bound to one client: where the agent may post beside the DM. */
export interface ClientGroupLink {
  chatId: string
  title: string | null
  membersCount: number | null
}

const toClientGroup = (g: unknown): ClientGroupLink | null => {
  if (!g || typeof g !== 'object') return null
  const x = g as Record<string, unknown>
  const chatId = String(x['chat_id'] ?? '')
  return GROUP_CHAT_ID.test(chatId)
    ? { chatId, title: str(x['title']), membersCount: num(x['members_count']) }
    : null
}

export const loadClientGroup = async (client: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_client_group', { client }),
    r => toClientGroup(r['group'])
  )

/** Bind a group to the client, or unbind with `null`. Sends nothing. */
export const setClientGroup = async (client: string, chat: string | null) =>
  map(
    await callTool<Record<string, unknown>>(
      'crm_client_group',
      chat ? { client, chat } : { client, unbind: true }
    ),
    r => toClientGroup(r['group'])
  )

/* ── One client's feed and summary (tool `crm_client_timeline`) ── */

export interface TimelineEvent {
  at: string
  kind: 'in' | 'out' | 'group' | 'touch'
  text: string
  touch: string | null
  chat: string | null
  chatTitle: string | null
}

export interface ClientTimeline {
  stats: {
    inbound: number
    outbound: number
    groupPosts: number
    touches: number
    firstAt: string | null
    lastInAt: string | null
    lastOutAt: string | null
    /** null: payments could not be read -- unknown, not "never". */
    paid: boolean | null
    /** Stars paid into the live wallet; null when it could not be read. */
    revenue: number | null
    lastPaidAt: string | null
  }
  events: TimelineEvent[]
}

/**
 * The server frames a client's own words as foreign content for the model;
 * on the owner's screen they are just the words.
 */
export function stripForeign(text: string): string {
  return text
    .replace(/\[FOREIGN CONTENT[^\]]*\]\s*/g, '')
    .replace(/\s*\[END FOREIGN CONTENT\]/g, '')
    .trim()
}

export const loadClientTimeline = async (client: string) =>
  map(
    await callTool<Record<string, unknown>>('crm_client_timeline', {
      client,
      limit: 80,
    }),
    (r): ClientTimeline => {
      const s = (r['stats'] ?? {}) as Record<string, unknown>
      const kinds = new Set(['in', 'out', 'group', 'touch'])
      return {
        stats: {
          inbound: num(s['inbound']) ?? 0,
          outbound: num(s['outbound']) ?? 0,
          groupPosts: num(s['group_posts']) ?? 0,
          touches: num(s['touches']) ?? 0,
          firstAt: str(s['first_at']),
          lastInAt: str(s['last_in_at']),
          lastOutAt: str(s['last_out_at']),
          paid: typeof s['paid'] === 'boolean' ? (s['paid'] as boolean) : null,
          revenue: num(s['revenue']) ?? null,
          lastPaidAt: str(s['last_paid_at']),
        },
        events: rows(r['events'])
          .filter(e => kinds.has(String(e['kind'])))
          .map(e => ({
            at: String(e['at'] ?? ''),
            kind: e['kind'] as TimelineEvent['kind'],
            text: stripForeign(String(e['text'] ?? '')),
            touch: str(e['touch']),
            chat: str(e['chat']),
            chatTitle: str(e['chat_title']),
          })),
      }
    }
  )

/*
 * THE FUNNEL BY STAGE (`crm_summary`, render crm-summary-tool.ts).
 *
 * The tool counts everybody the memory knows into `by_stage`, with the same
 * `stageOf` the list uses. The screen only puts those counts in funnel order;
 * it never invents a stage the server does not send.
 */
export interface FunnelStage {
  stage: string
  count: number
}
export interface Funnel {
  /** People with messages; null when the server did not say. */
  people: number | null
  /** In funnel order; empty when the answer carried no `by_stage`. */
  stages: FunnelStage[]
}

/** The order a person moves through. Stages not listed go last, as sent. */
export const FUNNEL_ORDER = [
  'new',
  'written',
  'talking',
  'client',
  'winback',
  'later',
  'refused',
] as const

export function toFunnel(r: Record<string, unknown>): Funnel {
  const raw = r['by_stage']
  const byStage =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {}
  const known: readonly string[] = FUNNEL_ORDER
  const keys = [
    ...known.filter(k => k in byStage),
    ...Object.keys(byStage).filter(k => !known.includes(k)),
  ]
  const stages: FunnelStage[] = []
  for (const stage of keys) {
    const count = num(byStage[stage])
    if (count !== null) stages.push({ stage, count })
  }
  return { people: num(r['people_with_messages']), stages }
}

export const loadFunnel = async () =>
  map(await callTool<Record<string, unknown>>('crm_summary'), toFunnel)

/*
 * WHOM TO WIN BACK (`crm_winback`, render crm-tools.ts): people who PAID
 * before and went quiet, longest silence first. Every row the tool returns
 * is a former buyer -- that is its filter -- so `bought` is always true
 * here; it is kept on the row so the screen does not have to know that.
 */
export interface WinbackRow {
  telegramId: string
  name: string | null
  link: string | null
  bot: string | null
  daysQuiet: number | null
  bought: boolean
}
export interface WinbackList {
  thresholdDays: number | null
  found: number
  shown: number
  rows: WinbackRow[]
}

export function toWinback(r: Record<string, unknown>): WinbackList {
  const people = rows(r['люди']) // cyrillic-ok: server keys
  return {
    thresholdDays: num(r['порог_дней']), // cyrillic-ok: server keys
    found: num(r['найдено']) ?? 0, // cyrillic-ok: server keys
    shown: num(r['показано']) ?? people.length, // cyrillic-ok: server keys
    rows: people
      .map(p => ({
        telegramId: String(p['telegram_id'] ?? ''),
        name: str(p['имя']), // cyrillic-ok: server keys
        link: str(p['ссылка']), // cyrillic-ok: server keys
        bot: str(p['бот']), // cyrillic-ok: server keys
        daysQuiet: num(p['молчит_дней']), // cyrillic-ok: server keys
        bought: true,
      }))
      .filter(p => p.telegramId !== ''),
  }
}

export const loadWinback = async () =>
  map(await callTool<Record<string, unknown>>('crm_winback'), toWinback)
