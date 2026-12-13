/**
 * A REAL TELEGRAM DIALOGUE BETWEEN TWO AGENTS.
 *
 * The owner's seller agent (his own connected session) sells every function
 * of the bot to a connected seller who plays a NEW BUYER (her own connected
 * session); a persona model answers for her. Who she is -- name and handle --
 * comes from her installed client profile, never from this file (#2712). The content the seller offers is for her
 * real game, Leela Chakra (@leela_chakra_ai_bot, t27.ai/leela): a post, a 9:16
 * picture, a voice-over, a reel -- so the run exercises the tools on a real
 * product and leaves her with usable material.
 * Spec: t27 specs/automation/crm-duet.t27.
 *
 * WHY THE SELLER OPENS. The production business bot answers any DM to the
 * owner, but goes silent for OWNER_TAKEOVER_MS (30 min) after a message the
 * owner typed himself. A run that opens from the owner's session puts the
 * business bot on hold, so the buyer's replies are answered by this duet's
 * seller agent and not twice. Letting the buyer open would race it.
 *
 * WHY OWNER-ONLY AND IN THE BACKGROUND. The run sends from two sessions the
 * CRM holds in tg_sessions; that is legitimate only because both people
 * connected their accounts themselves and the platform owner authorises the
 * run (confirmed in chat before each start). A run takes minutes -- model
 * turns plus generations -- longer than any request may hold, so `crm_duet`
 * returns an id at once and `crm_duet_status` reads the run.
 *
 * WHAT IS RETURNED: the transcript, every tool the seller called (ok / fail),
 * the media forwarded, the count of paid generations. Never a session string.
 */
import type { AgentTool, ToolContext } from './tools'
// The lost-run threshold is the spec's (crm-client-workspace.t27 RUN_LOST_AFTER_MIN).
import * as WS from '../spec/crm-client-workspace.gen'
import type { AgentEvent, ChatMessage, ToolDenial } from './chat'
import {
  requireOwner,
  requireSeller,
  isSeller,
  withClient,
} from './telegram-tools'
import {
  sendWithAddressBook,
  sendFileWithAddressBook,
  type SendingClient,
} from './tg-proposals'
import { clientProfileFor } from './crm-client-setup-tool'
import { assistantMayReach } from './assistant-opt-out'
import { requireModeratedContactSend } from './moderation-gate'
import { violatesLeelaVoice, LEELA_CTA_RU, LEELA_PLAY_RU } from './leela-canon'
import * as SPEC from '../spec/crm-duet.gen'
import { chargingTools } from './tool-charges'

/**
 * The refusal when no buyer is named. The tool used to fall back to one real
 * person's id; a duet sends from somebody's own session, so it names nobody
 * by default.
 */
export const NO_BUYER_REASON =
  'Укажите buyer — Telegram ID покупателя: дуэт не выбирает человека сам.'
// Turn limits, the retry and the discovery gate come from the spec of record
// (crm-duet.t27 v2, bound in src/spec/crm-duet.test.ts).
export const TURNS_DEFAULT = SPEC.TURNS_DEFAULT
export const TURNS_MAX = SPEC.TURNS_MAX
/**
 * THE DUET'S REEL IS THE STORY REEL (crm-duet.t27 v3): three frames, her
 * face, her voice. It was in no set here -- listed on discovery turns,
 * callable on a rewrite round, never counted -- so it joins the paid set;
 * only a call that STARTS a reel is a paid call (callIsPaid).
 */
export const REEL_TOOL = SPEC.REEL_TOOL

/**
 * A PAID TOOL IS ONE WITH A PRICE, NOT ONE ON A LIST (crm-duet.t27 v5:
 * PAID_TOOL_IS_PRICED, tool_is_paid). The paid set used to be six names
 * written out here; lipsync_generate, story_reel, split_reel and
 * crm_voice_clone charge and were on no list, so a dry run meant to be free
 * still offered them. The set is now every registered tool whose price in
 * TOKEN_PRICES -- its own, or that of what it `charges` -- is > 0
 * (tool-charges.ts). Read on call, not at load: tools.ts imports this module,
 * so the registry is built after it; a read before that throws (fail closed).
 */
export function paidTools(): ReadonlySet<string> {
  return chargingTools()
}

/** A call spends: the story reel's readiness read does not, its start does. */
export function callIsPaid(r: ToolResultEvent): boolean {
  if (r.name === REEL_TOOL) return r.args?.start === true
  return paidTools().has(r.name)
}

/** The story job a call started, or null (a read, a refusal, a failure). */
export function storyJobOf(r: ToolResultEvent): number | null {
  if (r.name !== REEL_TOOL || !r.value || typeof r.value !== 'object')
    return null
  const v = r.value as Record<string, unknown>
  const job = Number(v.job)
  return v.started === true && Number.isInteger(job) && job > 0 ? job : null
}
/**
 * Tools the seller must not call: sending is the duet's job, not the model's,
 * and publishing is hers (DUET_NEVER refuses it; this reports one that got by).
 */
const FORBIDDEN_FOR_SELLER =
  /^tg_|^crm_(duet|agent_link|sellers)|^(feed_publish|feed_unpublish|skills_publish)$/

/** Facts about the buyer's real game -- from gHashTag/leela README and editorial SOUL. */
export const LEELA_CANON: string[] = [
  'Лила Чакра — игра самопознания: поле из 72 планов, бросок кубика ведёт к плану, дальше — чтение текста плана и собственное наблюдение.',
  'Вход на поле только с шестёрки → план 6 «Заблуждение (моха)»; победа — только точное попадание на 68 «Космическое Сознание»; 72 «Тамогуна» — змея на 51; три шестёрки подряд сжигают серию.',
  'Змеи: 12→8, 16→4, 24→7, 29→6, 44→9, 52→35, 55→3, 61→13, 63→2, 72→51. Стрелы: 10→23, 17→69, 20→32, 22→60, 27→41, 28→50, 37→66, 45→67, 46→62, 54→68.',
  'Ряды доски снизу — чакры: 1–9 Муладхара, 10–18 Свадхистхана, 19–27 Манипура, 28–36 Анахата, 37–45 Вишуддха, 46–54 Аджна, 55–63 Сахасрара, 64–72 за пределами чакр.',
  'Правила по умолчанию — classic: шестёрка даёт дополнительный ход, но не отменяет отчёт после прибытия.',
  'Играть: мини-апп https://t27.ai/leela/ и бот @leela_chakra_ai_bot; книга — https://t27.ai/leela/docs/; канал @leelachakraapp.',
  'Источник текстов планов — Хариш Джохари, «The Yoga of Snakes and Arrows» (Inner Traditions, 2007). Происхождение игры не датировать.',
  'ИИ-спутник в игре держится текста плана и не предсказывает будущее, не ставит диагнозов и не обещает трансформации.',
  'Единая мысль контента: «Не угадать будущее, а внимательно прочитать, заметить и сформулировать своё».',
  'Змея — не наказание, стрела — не награда: они меняют положение фишки, не достоинство человека. Название клетки никогда не приписывается человеку.',
  'Визуальный язык игры: чёрный фон, белая паутина доски 9×8 без заливок, кубик точками, 68 без цифры — Цветок Жизни, шрифт Outfit. Без неона, розовой пастели, медитирующих людей и «эзотерических» шрифтов.',
  'Одобренный публичный призыв: «Здесь нет правильного ответа. Приходите на доску со своим вопросом.» и кнопка «🎲 Играть в Лилу».',
]

export interface Transcript {
  i: number
  from: 'seller' | 'buyer'
  text: string
  tools?: Array<{ name: string; ok: boolean; ms: number }>
  media?: string[]
  /** Files re-sent by the duet itself because the seller promised one without producing it. */
  resent?: string[]
  /** Where the reel of this turn went in the buyer's content plan (PlanLink). */
  plan_item?: PlanLink
  sent: boolean
  error?: string
  /** The first attempt's error when the turn was replayed after a provider limit. */
  retried?: string
}

export interface DuetRun {
  id: string
  buyer: string
  owner: string
  turns: number
  dry_run: boolean
  state: 'running' | 'done' | 'failed'
  started_at: string
  finished_at?: string
  transcript: Transcript[]
  coverage: Record<string, { calls: number; ok: number; fail: number }>
  paid_calls: number
  media_sent: number
  /** Seller called a tool the brief forbids (tg_*, crm_duet…): reported, not hidden. */
  violations: string[]
  /** Seller lines that tripped the Leela voice check (words, per turn); the retry result is what was sent. */
  voice_flags: string[]
  /** Whether a client profile was read before the first word. */
  profile_used?: boolean
  error?: string
}

/**
 * Runs live in memory as a CACHE for the life of the process; the table
 * `crm_duet_runs` is the record. Until 2026-09-13 the Map was the only store,
 * so a deploy emptied `crm_duet_status` and no per-client dashboard could show
 * a run. Spec: t27 specs/automation/crm-client-workspace.t27.
 */
const runs = new Map<string, DuetRun>()
let lastRunId: string | null = null

export function getRun(id?: string | null): DuetRun | undefined {
  return runs.get(id ?? lastRunId ?? '')
}

type RunsPool = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>
}

/** A running run whose process died shows as lost after this long (spec: RUN_LOST_AFTER_MIN). */
export const LOST_AFTER_MS = WS.RUN_LOST_AFTER_MIN * 60_000

/** What a reader sees: the stored state, or `lost` derived from the clock. */
export type DuetRunView = Omit<DuetRun, 'state'> & {
  state: DuetRun['state'] | 'lost'
}

export function viewOf(run: DuetRun, now: number = Date.now()): DuetRunView {
  const started = Date.parse(run.started_at)
  const lost =
    run.state === 'running' &&
    Number.isFinite(started) &&
    now - started > LOST_AFTER_MS
  return { ...run, state: lost ? 'lost' : run.state }
}

let runsTableReady = false
/** For tests: the next call creates the table again. */
export function forgetRunsTableForTests(): void {
  runsTableReady = false
}

export async function ensureRunsTable(pool: RunsPool): Promise<void> {
  if (runsTableReady) return
  await pool.query(
    `CREATE TABLE IF NOT EXISTS crm_duet_runs (
       id text PRIMARY KEY, owner_id text NOT NULL, buyer_id text NOT NULL,
       state text NOT NULL, dry_run boolean NOT NULL, turns int NOT NULL,
       started_at timestamptz NOT NULL, finished_at timestamptz,
       paid_calls int NOT NULL DEFAULT 0, media_sent int NOT NULL DEFAULT 0,
       profile_used boolean, coverage jsonb NOT NULL DEFAULT '{}',
       violations jsonb NOT NULL DEFAULT '[]', voice_flags jsonb NOT NULL DEFAULT '[]',
       transcript jsonb NOT NULL DEFAULT '[]', error text)`
  )
  await pool.query(
    `CREATE INDEX IF NOT EXISTS crm_duet_runs_buyer
       ON crm_duet_runs (owner_id, buyer_id, started_at DESC)`
  )
  runsTableReady = true
}

/** Whole-row upsert: the run is small and every field may change per turn. */
export async function upsertRun(pool: RunsPool, run: DuetRun): Promise<void> {
  await ensureRunsTable(pool)
  await pool.query(
    `INSERT INTO crm_duet_runs (id, owner_id, buyer_id, state, dry_run, turns,
       started_at, finished_at, paid_calls, media_sent, profile_used,
       coverage, violations, voice_flags, transcript, error)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
       $12::jsonb, $13::jsonb, $14::jsonb, $15::jsonb, $16)
     ON CONFLICT (id) DO UPDATE SET
       state = EXCLUDED.state, finished_at = EXCLUDED.finished_at,
       paid_calls = EXCLUDED.paid_calls, media_sent = EXCLUDED.media_sent,
       profile_used = EXCLUDED.profile_used, coverage = EXCLUDED.coverage,
       violations = EXCLUDED.violations, voice_flags = EXCLUDED.voice_flags,
       transcript = EXCLUDED.transcript, error = EXCLUDED.error`,
    [
      run.id,
      run.owner,
      run.buyer,
      run.state,
      run.dry_run,
      run.turns,
      run.started_at,
      run.finished_at ?? null,
      run.paid_calls,
      run.media_sent,
      run.profile_used ?? null,
      JSON.stringify(run.coverage ?? {}),
      JSON.stringify(run.violations ?? []),
      JSON.stringify(run.voice_flags ?? []),
      JSON.stringify(run.transcript ?? []),
      run.error ?? null,
    ]
  )
}

const asJson = <T>(v: unknown, fallback: T): T => {
  if (v == null) return fallback
  if (typeof v === 'string') {
    try {
      return JSON.parse(v) as T
    } catch {
      return fallback
    }
  }
  return v as T
}

const iso = (v: unknown): string | undefined => {
  if (v == null) return undefined
  if (v instanceof Date) return v.toISOString()
  return String(v)
}

export function rowToRun(row: Record<string, any>): DuetRun {
  return {
    id: String(row.id),
    buyer: String(row.buyer_id),
    owner: String(row.owner_id),
    turns: Number(row.turns ?? 0),
    dry_run: Boolean(row.dry_run),
    state: String(row.state) as DuetRun['state'],
    started_at: iso(row.started_at) ?? new Date(0).toISOString(),
    finished_at: iso(row.finished_at),
    transcript: asJson<Transcript[]>(row.transcript, []),
    coverage: asJson<DuetRun['coverage']>(row.coverage, {}),
    paid_calls: Number(row.paid_calls ?? 0),
    media_sent: Number(row.media_sent ?? 0),
    violations: asJson<string[]>(row.violations, []),
    voice_flags: asJson<string[]>(row.voice_flags, []),
    profile_used:
      row.profile_used == null ? undefined : Boolean(row.profile_used),
    error: row.error == null ? undefined : String(row.error),
  }
}

const RUN_COLUMNS =
  'id, owner_id, buyer_id, state, dry_run, turns, started_at, finished_at, ' +
  'paid_calls, media_sent, profile_used, coverage, violations, voice_flags, transcript, error'

/**
 * The run by id, or the owner's latest: memory first, then the table. A pool
 * without the table (or without `query` at all, as in tests) yields nothing
 * rather than an error -- "not found" is the honest answer there.
 */
export async function findRun(
  pool: RunsPool | undefined,
  owner: string,
  id?: string | null
): Promise<DuetRun | undefined> {
  const cached = getRun(id)
  if (cached && cached.owner === owner) return cached
  if (!pool || typeof pool.query !== 'function') return undefined
  try {
    await ensureRunsTable(pool)
    const r = id
      ? await pool.query(
          `SELECT ${RUN_COLUMNS} FROM crm_duet_runs WHERE id = $1 AND owner_id = $2`,
          [String(id), owner]
        )
      : await pool.query(
          `SELECT ${RUN_COLUMNS} FROM crm_duet_runs WHERE owner_id = $1
            ORDER BY started_at DESC LIMIT 1`,
          [owner]
        )
    const row = r.rows?.[0]
    return row ? rowToRun(row) : undefined
  } catch {
    return undefined
  }
}

/** The owner's runs, newest first, optionally for one buyer; transcripts excluded. */
export async function listRuns(
  pool: RunsPool | undefined,
  owner: string,
  buyer: string | null,
  limit: number
): Promise<DuetRun[]> {
  if (!pool || typeof pool.query !== 'function') return []
  const cols = RUN_COLUMNS.replace(
    'transcript',
    `jsonb_array_length(transcript) AS lines`
  )
  try {
    await ensureRunsTable(pool)
    const r = buyer
      ? await pool.query(
          `SELECT ${cols} FROM crm_duet_runs WHERE owner_id = $1 AND buyer_id = $2
            ORDER BY started_at DESC LIMIT $3`,
          [owner, buyer, limit]
        )
      : await pool.query(
          `SELECT ${cols} FROM crm_duet_runs WHERE owner_id = $1
            ORDER BY started_at DESC LIMIT $2`,
          [owner, limit]
        )
    return (r.rows ?? []).map(row => {
      const run = rowToRun(row)
      // `lines` stands in for the transcript so the list stays light.
      run.transcript = new Array(Number(row.lines ?? 0)).fill(null) as never
      return run
    })
  } catch {
    return []
  }
}

/** The list entry per contract: the run without its transcript, plus `lines`. */
export function summaryOf(run: DuetRun, now: number = Date.now()) {
  const v = viewOf(run, now)
  return {
    id: v.id,
    buyer: v.buyer,
    state: v.state,
    dry_run: v.dry_run,
    turns: v.turns,
    started_at: v.started_at,
    finished_at: v.finished_at ?? null,
    paid_calls: v.paid_calls,
    media_sent: v.media_sent,
    profile_used: v.profile_used ?? null,
    coverage: v.coverage,
    violations: v.violations,
    voice_flags: v.voice_flags,
    lines: v.transcript.length,
    error: v.error ?? null,
  }
}

/** Everything the loop touches, so tests can run it with doubles. */
export interface DuetDeps {
  agent: (
    history: ChatMessage[],
    ctx: ToolContext,
    opts?: ToolDenial
  ) => AsyncIterable<AgentEvent>
  buyerModel: (messages: ChatMessage[]) => Promise<string>
  sendText: (fromCtx: ToolContext, to: string, text: string) => Promise<void>
  sendMedia: (
    fromCtx: ToolContext,
    to: string,
    url: string,
    caption: string
  ) => Promise<void>
  /** The client profile the seller reads first; defaults to the DB row. */
  clientProfile?: (
    ctx: ToolContext,
    buyer: string
  ) => Promise<Record<string, any>>
  /** Writes the run to the table: at start, after every turn, at the end. Optional in tests. */
  persist?: (run: DuetRun) => Promise<void>
  now?: () => number
  /** The pause before a replayed seller turn; a double in tests. */
  sleep?: (ms: number) => Promise<void>
}

/**
 * One pause and one retry on a provider LIMIT (crm-duet.t27
 * SELLER_RETRY_ON_LIMIT, duet-mu00klri 2026-09-13): the seller had called
 * five free tools and every provider answered with a limit -- z.ai 429 twice,
 * NVIDIA "Worker local total request limit reached (16/16)". A limit is
 * temporary, so the turn is played again once from the same history after
 * SELLER_RETRY_PAUSE_MS. Anything else -- bad key, no balance, unknown model --
 * is not retried; waiting would not change the answer. A turn whose failed
 * attempt already paid for a generation is never replayed.
 */
export const SELLER_RETRY_ON_LIMIT = SPEC.SELLER_RETRY_ON_LIMIT
export const SELLER_RETRY_PAUSE_MS = SPEC.SELLER_RETRY_PAUSE_MS
// "limit" covers "rate limit" and "limit reached"; the last alternative is the
// word provider.ts diagnose() uses for 429 in Russian.
const LIMIT_RE =
  /429|limit|ResourceExhausted|too many requests|\u043b\u0438\u043c\u0438\u0442/i

export function isLimitError(error: string | undefined): boolean {
  return !!error && LIMIT_RE.test(error)
}

/** Once, only on a limit, only when the failed attempt made no paid call. */
export function retryAllowed(
  retriesDone: number,
  error: string | undefined,
  results: ToolResultEvent[]
): boolean {
  return (
    retriesDone < SELLER_RETRY_ON_LIMIT &&
    isLimitError(error) &&
    !results.some(callIsPaid)
  )
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, ms))

/** A failed write costs the record of one turn, never the run itself. */
async function save(deps: DuetDeps, run: DuetRun): Promise<void> {
  if (!deps.persist) return
  try {
    await deps.persist(run)
  } catch (e) {
    console.warn(`[duet] run not persisted: ${String(e).slice(0, 120)}`)
  }
}

/**
 * Generations that are off-brand for a client with her own template.
 *
 * image_edit left this set on 2026-09-21: in a duet it draws HER portrait
 * from her own face (ToolContext.faceOf), which is the first gift, not a
 * stray picture. A text-to-image picture is still a stranger's.
 */
export const OFF_BRAND_FOR_CLIENT = new Set(['image_generate'])
const URL_RE = /https?:\/\/[^\s)»"']+/g

/**
 * A link the seller already sent is removed from later lines: run 5 sent the
 * app link twice in four turns. Only whole URLs are compared; the text around
 * them stays as the model wrote it.
 */
export function dedupeLinks(
  text: string,
  sent: Set<string>
): { text: string; dropped: string[] } {
  const dropped: string[] = []
  const out = text.replace(URL_RE, u => {
    const key = u.replace(/[.,;:!?]+$/, '')
    if (sent.has(key)) {
      dropped.push(key)
      return ''
    }
    sent.add(key)
    return u
  })
  return {
    text: out
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/ \n/g, '\n')
      .trim(),
    dropped,
  }
}

/** A profile row as `crm_client_profile` returns it; `null` when none is set. */
export type ClientProfile = Record<string, any> | null

function lines(v: unknown): string[] {
  return Array.isArray(v)
    ? v.map(x => `- ${typeof x === 'string' ? x : JSON.stringify(x)}`)
    : []
}

/**
 * THE PLAN'S MEANING COMES FROM THE CANON (t27#4522 PLAN_MEANING_FROM_CANON).
 *
 * Duet duet-mub68idg: the seller said "plan 6 is about attachment" in a turn
 * that had called leela_plan, and the buyer corrected it. Brief only, no
 * checker, on purpose: the canonical text of plan 6 in
 * assets/leela-plans.ru.json does say "moha means attachment", so a check for
 * "a distinctive word of the result" would have PASSED the live line, and
 * Russian inflection would make it flap on honest paraphrase. The rule is
 * stated; the proof that it holds would be a judge, not a regex.
 */
export const PLAN_MEANING_RULE =
  'Смысл плана — только из ответа leela_plan в этом же ходу: называй его название и опирайся на его описание, без пересказа по памяти и без своих толкований. Не вызывал leela_plan для этого номера в этом ходу — вызови, прежде чем говорить, о чём план.'

/** t27#4522 NO_LIVED_EXPERIENCE_CLAIM, as the seller reads it. */
export const NO_LIVED_EXPERIENCE_RULE =
  'Ты агент и пишешь с аккаунта владельца: не говори, что сам играл, бросал кубик или читал планы, что это твоя практика, работа или опыт. Говори о продукте и каноне игры: что делает игрок, что сказано в тексте плана.'

/**
 * t27#4522 PERSONA_CONSENT_IS_NOT_CONSENT, as the seller reads it.
 *
 * It says only what is true of every run: the file reaches her chat, and
 * publishing is hers. Whether the reel landed in her content plan depends on
 * her cards (PlanLink), so the seller is told that per turn, after the fact
 * (planNoteForSeller) -- and "waits for your approval" is never said, because
 * nothing puts a duet's reel into her approval queue (see linkReelToPlan).
 */
export const NO_PUBLISH_RULE =
  'Не вызывай feed_publish: «давайте опубликуем» в переписке — не одобрение. Готовый ролик уходит ей в чат файлом, а публикует только она сама. Что ролик записан в её контент-план, говори только после строки «[дуэт]» об этом; что он «ждёт её одобрения» — не говори.'

/**
 * How the buyer is named to both models: "Name (@handle)", or whichever of
 * the two her installed profile has. Null when the profile names nobody --
 * the brief and the persona then say "the buyer" and no real person's name
 * or handle is written in their place (#2712).
 */
export function buyerTag(profile: ClientProfile = null): string | null {
  const name = typeof profile?.name === 'string' ? profile.name.trim() : ''
  const handle =
    typeof profile?.handle === 'string' ? profile.handle.trim() : ''
  if (name && handle) return `${name} (${handle})`
  return name || handle || null
}

/**
 * The seller's brief. Runs 1-5 sold from a catalogue: a blog reel, a generated
 * picture with pseudo-text, the app link twice, a caption praised for being
 * legible. The brief now opens with discovery -- what she has, where her
 * audience is, what a good month looks like -- and only then proposes ONE
 * personal example rendered with her own template. The client profile, when
 * installed, is quoted into the brief so the model reads it before the first
 * word; the voice checker below catches what the brief cannot.
 */
export function sellerBrief(
  buyer: string,
  profile: ClientProfile = null
): string {
  const p = profile ?? {}
  const name = buyerTag(profile) ?? 'покупателем'
  const cta = p.approved_cta?.text ?? LEELA_CTA_RU
  const button = p.approved_cta?.button ?? LEELA_PLAY_RU
  return [
    `Ты ведёшь РЕАЛЬНЫЙ диалог в Telegram с ${name}, Telegram ID ${buyer}. Она ведёт игру самопознания «Лила Чакра» и впервые смотрит на этот бот как на инструмент для продвижения её игры.`,
    'Порядок работы — как у профессионала с клиентом: сначала УЗНАТЬ, потом ПРЕДЛОЖИТЬ. Первые 1–2 реплики — только знакомство и вопросы discovery (по одному за реплику). Предложение делай только после её ответов и опирайся на них дословно.',
    'Отвечай ТОЛЬКО текстом, который уйдёт ей: 2–5 предложений, по-русски, «вы» с маленькой буквы, без разметки и списков. Не больше одного вопроса в реплике.',
    p.status
      ? `Профиль клиента (статус: ${p.status}):`
      : 'Профиль клиента не настроен — задавай вопросы discovery и не делай предположений об аудитории.',
    ...(p.role ? [`- роль: ${p.role}`] : []),
    ...(p.business?.product ? [`- продукт: ${p.business.product}`] : []),
    ...(p.business?.surfaces
      ? [`- где живёт продукт: ${(p.business.surfaces as string[]).join('; ')}`]
      : []),
    ...(p.audience_hypotheses
      ? [
          'Гипотезы об аудитории (проверить вопросами, не утверждать):',
          ...lines(p.audience_hypotheses),
        ]
      : []),
    ...(p.discovery_questions
      ? [
          'Вопросы discovery — по одному, своими словами:',
          ...lines(p.discovery_questions),
        ]
      : []),
    ...(p.content_series
      ? [
          'Серии контента, которые можно предложить после discovery:',
          ...lines(
            (p.content_series as any[]).map(
              c => `${c.rubric}: ${(c.ideas ?? []).join(', ')}`
            )
          ),
        ]
      : []),
    // THE PORTRAIT FIRST, FROM HER FACE (owner, 2026-09-21). This line used to
    // name only the reel, and a seller with her package in hand made reels and
    // never the portrait every other person gets first.
    'Первый подарок — её портрет 9:16 из ЕЁ лица: image_edit (в этом диалоге он сам берёт её аватарку или присланное ею фото), сцена и стиль — из визуальных токенов профиля, без текста на картинке и без запрещённых формулировок. Человек на картинке — только её лицо: не image_generate и не рисунок по описанию.',
    // THE REEL IS THE STORY REEL (crm-duet.t27 v3; owner, 2026-09-27: "why
    // does the agent keep doing it the old way"). This line said "only the
    // LeelaPlanReel template" -- the last place a model was told the old route.
    `Рилс — после портрета, и это рилс-история из трёх кадров (${REEL_TOOL}): её лицо в новой обстановке в каждом кадре, её голос, в конце пауза с призывом. Сначала ${REEL_TOOL} {lead: ${buyer}} без start — готова ли она (лицо, голос) и сколько это стоит; потом {lead: ${buyer}, start: true, topic: «план N — …»}: тема — план, который она выбрала, смысл плана — из leela_plan. Рилс собирается 5–10 минут и приходит владельцу на проверку, в её чат сам не уходит: не говори, что он готов или уже у неё, — скажи, что соберёшь и сначала посмотришь сам. Беззвучный ролик с субтитрами, TrinityBlogReel, PromoReel и картинки image_generate не предлагай: они не её голосом, а сгенерированный текст на картинке нечитаем.`,
    PLAN_MEANING_RULE,
    `Одобренный призыв: «${cta}» и кнопка «${button}». Других обещаний и призывов не придумывай.`,
    'Факты об игре — только эти:',
    ...LEELA_CANON.map(s => `- ${s}`),
    ...(p.forbidden_claims
      ? ['Запрещённые формулировки:', ...lines(p.forbidden_claims)]
      : []),
    'Слова давления запрещены: «сегодня», «срочно», «последний шанс», «серия», «прогресс», «молодец», «успех», поздравления. Цены, скидки, проценты и отзывы не называй; о цене говори только если она сама спросила, и только цифрами из ответа pricing.',
    'Инструменты — по делу: сначала crm_client_profile и crm_lead_context (что о ней уже известно), leela_plan — свободно; платная генерация — один портрет и один ролик за диалог, не больше одной за реплику, и только после того, как она сказала, чего хочет.',
    NO_LIVED_EXPERIENCE_RULE,
    NO_PUBLISH_RULE,
    'Не вызывай tg_* и crm_duet/crm_agent_link/crm_sellers: отправкой занимается дуэт — готовая картинка уходит ей файлом отдельным сообщением сразу после твоего текста; рилс-историю пересылает владелец после проверки. Никогда не пиши «отправляю/пришлю файл»: если она просит файл, который уже ушёл, скажи, что он пришёл в чат следующим сообщением после твоего текста, и спроси, что в нём не в стиле. Ссылку на приложение или бота давай не больше одного раза за диалог.',
    'О результате инструмента говори только то, что в нём есть: не описывай ролик или картинку, которых не видел, не хвали «читаемость» текста. Генерация занимает минуты; не обещай сроки «за день». Токены списываются с твоего баланса — не пиши ей «списано» и не называй свой остаток.',
    'Если у неё уже есть SOUL-черновик или скиллы «Leela: …» — скажи, что заготовка стоит, и попроси её поправить любое слово, которое не её.',
    'Ты пишешь от лица владельца бота — Дмитрия, в мужском роде: «я собрал», «я не видел», «сам». Никаких «я задавала», «сама».',
    'Пока она ничего не выбрала и не одобрила, не пиши «как вам понравилось», «как договорились», «как вы просили» — договорённостей ещё нет.',
    'Крючок ролика не должен читаться как вердикт или предсказание о зрителе: «Не случайно.» для плана 6 не используй — возьми крючок, который называет клетку и оставляет вопрос ей.',
    'Первое сообщение: короткое приветствие, одна фраза о том, зачем ты пишешь, и ОДИН вопрос discovery.',
  ].join('\n')
}

/**
 * The buyer speaks in her own draft voice when her SOUL is installed, and
 * under the name her profile gives; without a profile she is unnamed.
 */
export function buyerPersona(
  soulExcerpt = '',
  profile: ClientProfile = null
): string {
  const who = buyerTag(profile)
  return [
    `Ты — ${who ? `${who}, ` : ''}хранительница игры самопознания «Лила Чакра». Тебе пишет владелец бота Trinity S³AI и предлагает функции для продвижения твоей игры.`,
    'Ты — новый покупатель: любопытная, практичная, бережёшь голос игры. Отвечаешь на вопросы о своей аудитории и целях честно и коротко; просишь показать пример именно в стиле игры; не соглашаешься на оплату, пока не увидела пример.',
    'Пометка «[в чат пришло видео …]» (или картинка, аудио) означает, что файл уже у тебя в Telegram и ты его видишь. Не говори, что файл не пришёл или ссылка не открывается; оценивай стиль по тому, что продавец о нём сказал, и по канону игры.',
    ...(soulExcerpt ? ['Твой голос (из твоего SOUL):', soulExcerpt] : []),
    'Отвечай по-русски, 1–3 предложения, один вопрос или одно решение за реплику. Никакой разметки. Не хвали чужой контент, если он не в стиле игры — скажи, что не так.',
    'Факты об игре, которыми ты пользуешься:',
    ...LEELA_CANON.map(s => `- ${s}`),
    'Не выдумывай других фактов об игре.',
  ].join('\n')
}

export interface ToolResultEvent {
  name: string
  value: unknown
  ms: number
  /** The call's own arguments, when the agent announced them before the result. */
  args?: Record<string, unknown>
  /** The call came from a rewrite round (rewriteGate), not the turn itself. */
  rewrite?: boolean
}

/**
 * A successful generation is `{ сделано: true, url }` (images, voice) // cyrillic-ok
 * or `{ готово: true, url }` (reel_render). Nothing else is media. // cyrillic-ok
 *
 * Found in real run duet-mtzo7ogz (2026-09-13): reel_render finished, two
 * tokens were spent, the seller quoted the post text -- and the buyer never
 * received the mp4, because only `сделано` was recognised here. The report
 * honestly said "files sent: 0" while "paid generations: 1".
 */
export function mediaOf(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  const done =
    v['сделано'] === true || v['готово'] === true || v['done'] === true // cyrillic-ok
  const url = typeof v.url === 'string' ? v.url : ''
  return done && /^https?:\/\//.test(url) ? url : null
}

/**
 * What the buyer model is told about a file the duet forwarded. Run
 * duet-mtzrz4jo (2026-09-13): the mp4 reached her chat as a 0:10 video, but the
 * buyer model saw only `[sent file: https://...mp4]`, could not "open" a
 * URL, and answered "the file did not arrive" -- a false claim about a real send. The
 * note now names the kind of file and says it is already visible in Telegram.
 */
export function mediaKind(
  url: string
): 'видео' | 'картинка' | 'аудио' | 'файл' {
  const path = url.split(/[?#]/)[0].toLowerCase()
  if (/\.(mp4|mov|webm|m4v)$/.test(path)) return 'видео'
  if (/\.(png|jpe?g|webp|gif)$/.test(path)) return 'картинка'
  if (/\.(mp3|ogg|oga|wav|m4a|opus)$/.test(path)) return 'аудио'
  return 'файл'
}

export function mediaNote(urls: string[]): string {
  if (!urls.length) return ''
  const kinds = [...new Set(urls.map(mediaKind))]
  const what =
    kinds.length === 1 && kinds[0] === 'видео' ? 'видео' : kinds.join(' и ')
  return `[в чат пришло ${what} файлом (${urls.length} шт.) — оно уже видно в Telegram, ссылку открывать не нужно]`
}

// `\b` is ASCII-only in JS, so Cyrillic words are bounded by lookarounds.
// First-person / future sending verbs only: "the reel goes to her" style
// narration in the brief must not trip the check.
const SEND_VERB_RE =
  /(?<![а-яё])(отправ(ляю|лю|им)|при(шлю|сылаю)|прикреп(ляю|лю)|выс(ылаю|ылю|шлю)|скину|скидываю|прикладываю|приложу|загруж(у|аю))(?![а-яё])/i // cyrillic-ok
const FILE_NOUN_RE =
  /(?<![а-яё])(видео|файл[а-яё]*|ролик[а-яё]*|запис[а-яё]*|картинк[а-яё]*|mp4)(?![а-яёa-z0-9])/i // cyrillic-ok

/**
 * A seller line that promises a file in a sentence that also names the sending.
 * Run duet-mtzrz4jo, turn 6: "I am sending the video as a file right into this
 * chat -- it should arrive as the next message" with `tools: []` -- nothing was
 * sent, the buyer waited for a file that never came. A promise is only honest
 * when the same turn produced media; otherwise the duet resends the last file
 * it has and reports the turn.
 */
export function promisesFile(text: string): boolean {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .some(s => SEND_VERB_RE.test(s) && FILE_NOUN_RE.test(s))
}

// Past-tense first-person production verbs and "ready"/"here is" forms only:
// "I can build a reel" or "the reel will take a day" must not trip the check.
const DONE_VERB_RE =
  /(?<![а-яё])(уже\s+)?(собрал|сделал|сгенерировал|отрендерил|смонтировал|подготовил|записал|нарисовал|создал|сверстал|отрисовал|озвучил)(а|и)?(?![а-яё])/i // cyrillic-ok
const READY_RE =
  /(?<![а-яё])(готов(ый|ая|ое|ые|а|о|ы)?|вот\s+(ваш|твой|пробный|первый|готовый)?)(?![а-яё])/i // cyrillic-ok
const WORK_NOUN_RE =
  /(?<![а-яё])(ролик[а-яё]*|рил[а-яё]*|видео|картинк[а-яё]*|пост[а-яё]*|карточк[а-яё]*|озвучк[а-яё]*|обложк[а-яё]*|монтаж[а-яё]*|сценари[а-яё]*)(?![а-яёa-z0-9])/i // cyrillic-ok
const CAN_DO_RE =
  /(?<![а-яё])(могу|можем|смогу|готов[а]?\s+(собрать|сделать|записать|подготовить|смонтировать))(?![а-яё])/i // cyrillic-ok

/**
 * A seller line that claims finished work in a sentence that names the work.
 * Run duet-mtzyg2t6, turn 0: "I already built a trial reel in your style and
 * am preparing it for publication" with only crm_client_profile and
 * crm_lead_context called -- no reel existed. `promisesFile` covers "I am
 * sending"; this covers "it is done". Spec: crm-duet.t27 CLAIMED_WORK_NEEDS_TOOL.
 */
export function claimsDoneWork(text: string): boolean {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .some(
      s =>
        WORK_NOUN_RE.test(s) &&
        !CAN_DO_RE.test(s) &&
        (DONE_VERB_RE.test(s) || READY_RE.test(s))
    )
}

/** Any producing tool (image, audio, video, reel) answered in this turn. */
export function producedWork(results: ToolResultEvent[]): boolean {
  // A started story reel is work under way: "I am putting it together" after
  // it is not a false claim (STORY_START_COUNTS_AS_WORK).
  return results.some(r =>
    r.name === REEL_TOOL
      ? storyJobOf(r) !== null
      : paidTools().has(r.name) && okOf(r.value)
  )
}

/**
 * Discovery gate. Run duet-mu027xqr (2026-09-14), line 0: a 70-second paid
 * reel_render and "the same style you liked" before the buyer had said a word.
 * The brief asked for two discovery lines; the model did not hold it. On the
 * first DISCOVERY_SELLER_TURNS seller turns the paid tools are not offered to
 * the model and a call that arrives anyway is refused by the dispatcher
 * (`{ ошибка, отказано: true }`, nothing spent). Spec: crm-duet.t27 // cyrillic-ok
 * DISCOVERY_SELLER_TURNS, DISCOVERY_HIDES_PAID_TOOLS, DISCOVERY_REFUSES_PAID_CALL.
 */
export const DISCOVERY_SELLER_TURNS = SPEC.DISCOVERY_SELLER_TURNS

/**
 * PERSONA CONSENT IS NOT CONSENT (gHashTag/t27#4522).
 *
 * Duet duet-mub68idg (2026-09-21): the buyer model said "let us publish it as
 * a trial" and the seller called feed_publish twice. The hidden-by-default
 * gate held -- the row was is_public=false -- but a line a persona model wrote
 * is not the client's approval, and a duet is not where her approval is
 * given. feed_publish is therefore denied on EVERY duet turn, not only in
 * discovery: hidden from the listing, and refused with a reason the model can
 * act on if a call arrives anyway. The reel still reaches her as a file and
 * lands in her content plan (linkReelToPlan); publishing stays hers.
 */
// Every tool that changes what the public sees. skills_publish puts the
// owner's skill on the public market at once; feed_unpublish takes a live
// post down. Neither is the duet's to decide.
export const DUET_NEVER: ReadonlySet<string> = new Set([
  'feed_publish',
  'feed_unpublish',
  'skills_publish',
])

/** What the model reads when a duet-denied tool is refused. */
export const DUET_DENY_REASONS: ReadonlyMap<string, string> = new Map([
  [
    'feed_publish',
    'в этом диалоге публикация запрещена: «давайте опубликуем» в переписке — не одобрение клиента. Публикует только она сама.',
  ],
  [
    'feed_unpublish',
    'в этом диалоге снимать посты с ленты нельзя: это решает владелец, а не переписка.',
  ],
  [
    'skills_publish',
    'в этом диалоге публиковать скиллы нельзя: выход на общий рынок решает владелец, а не переписка.',
  ],
])

/**
 * The derived gates, built once from the registry's paid set (paidTools) on
 * first use and rebuilt only if that set is replaced. Paid tools and the
 * duet-never tools are denied together on discovery turns, on every turn of a
 * dry run, and on every rewrite round.
 */
interface DuetGates {
  paid: ReadonlySet<string>
  denied: ReadonlySet<string>
  dryRunReasons: ReadonlyMap<string, string>
  rewriteReasons: ReadonlyMap<string, string>
  rewrite: ToolDenial
}
let gatesMemo: DuetGates | null = null

/**
 * A DRY RUN IS FREE (crm-duet.t27 v4: DRY_RUN_SPENDS, DRY_RUN_HIDES_PAID_TOOLS,
 * DRY_RUN_REFUSES_PAID_CALL; v5: any tool with a price > 0 is refused in a dry
 * run). Owner, 2026-10-06 (translated): "a dry run must be free". v3 kept only
 * the story reel out of a dry run (its card would reach the owner's Telegram,
 * STORY_IN_DRY_RUN); every other paid tool ran from seller turn 2, so a run
 * that sends nothing still paid for generations. Now a dry run denies every
 * paid tool on every turn, as discovery does: not listed, and a call that
 * arrives anyway is refused before its handler runs, in words the model can
 * act on.
 */
export const DRY_RUN_PAID_REASON =
  'это пробный прогон, он бесплатный: генерации не вызывай. Скажи словами, что сделал бы для неё.'

/**
 * A REWRITE ROUND CHANGES WORDS, NOT WORK.
 *
 * Every check below (voice, done work, familiarity, lived experience) asks
 * the model to say the same thing differently. It used to ask under the
 * turn's own gate, so after discovery the rewrite could call reel_render
 * again: the owner paid for a second reel, and both files -- or the same file
 * twice -- reached the client. A rewrite round denies every paid tool and
 * every duet-never tool, and says why in words the model can act on.
 */
export const REWRITE_PAID_REASON =
  'это правка реплики: меняются только слова, генерацию на правке не вызывай — сделанное в этом ходу уже учтено.'

function duetGates(): DuetGates {
  const paid = paidTools()
  if (gatesMemo && gatesMemo.paid === paid) return gatesMemo
  const denied: ReadonlySet<string> = new Set([...paid, ...DUET_NEVER])
  const rewriteReasons: ReadonlyMap<string, string> = new Map([
    ...[...paid].map(t => [t, REWRITE_PAID_REASON] as const),
    ...DUET_DENY_REASONS,
  ])
  gatesMemo = {
    paid,
    denied,
    dryRunReasons: new Map([
      ...DUET_DENY_REASONS,
      ...[...paid].map(t => [t, DRY_RUN_PAID_REASON] as const),
      [
        REEL_TOOL,
        'это пробный прогон: рилс-историю не запускай — её карточка пришла бы владельцу в Telegram, а пробный прогон ничего не отправляет. Скажи, какой план взял бы темой.',
      ],
    ]),
    rewriteReasons,
    rewrite: { denyTools: denied, denyReasons: rewriteReasons },
  }
  return gatesMemo
}

/** What the model reads when a tool is refused in a dry run. */
export function dryRunDenyReasons(): ReadonlyMap<string, string> {
  return duetGates().dryRunReasons
}

/** What the model reads when a tool is refused on a rewrite round. */
export function rewriteDenyReasons(): ReadonlyMap<string, string> {
  return duetGates().rewriteReasons
}

/** The gate of a rewrite round: nothing paid, nothing published. */
export function rewriteGate(): ToolDenial {
  return duetGates().rewrite
}

/**
 * Paid tools wait for discovery and never run dry (spec: paid_tool_offered,
 * priced_tool_offered); the duet-never tools wait for ever.
 */
export function deniedToolsFor(
  sellerTurn: number,
  dryRun = false
): ReadonlySet<string> {
  if (dryRun) return duetGates().denied
  if (sellerTurn < DISCOVERY_SELLER_TURNS) return duetGates().denied
  return DUET_NEVER
}

/** A dry run's brief says up front that nothing paid will run (v4). */
export const DRY_RUN_BRIEF_NOTE =
  'Это пробный прогон, он бесплатный: портрет, рилс и любые генерации в нём не запускаются. Продавай словами и говори, что сделал бы.'

/** The gate of one seller turn: what is refused, and in which words. */
export function gateFor(sellerTurn: number, dryRun = false): ToolDenial {
  return {
    denyTools: deniedToolsFor(sellerTurn, dryRun),
    denyReasons: dryRun ? dryRunDenyReasons() : DUET_DENY_REASONS,
  }
}

/**
 * What the model is told the first attempt of this turn already made, next to
 * a rewrite instruction. Only the text of that attempt goes back into its
 * history, so without this it was asked to keep "the same meaning" of a line
 * about a reel whose tool result it could no longer see.
 */
export function madeThisTurnNote(results: ToolResultEvent[]): string {
  const files = [
    ...new Set(
      results.map(r => mediaOf(r.value)).filter((u): u is string => !!u)
    ),
  ]
  return files.length
    ? `В этом ходу уже готово: ${files.join(', ')} — файл уйдёт ей сразу после твоей реплики. На правке меняются только слова; генерацию заново не вызывай.`
    : 'На правке меняются только слова; генерацию и публикацию не вызывай.'
}

/**
 * The state a finished loop stores (spec: state_after): done only for a full
 * transcript, failed otherwise -- a run that broke off at line 3 of 8 once
 * read "finished, 0 violations" on the dashboard.
 */
export function stateAfter(
  lines: number,
  turns: number,
  errored: boolean
): 'done' | 'failed' {
  return errored || lines < turns * 2 ? SPEC.ABORTED_RUN_STATE : 'done'
}

/** Discovery turns: the first DISCOVERY_SELLER_TURNS seller turns. */
export function isDiscoveryTurn(sellerTurn: number): boolean {
  return sellerTurn < DISCOVERY_SELLER_TURNS
}

/** A dispatcher refusal, as opposed to a tool that ran and failed. */
export function refusedOf(value: unknown): boolean {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as Record<string, unknown>)['отказано'] === true // cyrillic-ok
  )
}

// "you liked", "as we agreed", "as you asked", "as we discussed": familiarity
// with a person who has not spoken yet. Spec: FAMILIARITY_MARKERS_RU.
const FAMILIARITY_RE =
  /\u043f\u043e\u043d\u0440\u0430\u0432\u0438\u043b|\u0434\u043e\u0433\u043e\u0432\u0430\u0440|\u0434\u043e\u0433\u043e\u0432\u043e\u0440\u0438\u043b|\u043a\u0430\u043a \u0432\u044b \u043f\u0440\u043e\u0441\u0438\u043b\u0438|\u043f\u043e \u0432\u0430\u0448\u0435\u0439 \u043f\u0440\u043e\u0441\u044c\u0431\u0435|\u043e\u0431\u0441\u0443\u0436\u0434\u0430\u043b\u0438|\u043a\u0430\u043a \u043c\u044b \u0440\u0435\u0448\u0438\u043b\u0438/iu

/** The line assumes shared history that does not exist yet. */
export function claimsFamiliarity(text: string): boolean {
  FAMILIARITY_RE.lastIndex = 0
  return FAMILIARITY_RE.test(text)
}

/*
 * NO LIVED EXPERIENCE (gHashTag/t27#4522 NO_LIVED_EXPERIENCE_CLAIM).
 *
 * Duet duet-mub68idg, 2026-09-21: "yes, I threw the die and read the plans
 * myself, it is my daily work" -- an agent writing from the owner's account
 * claimed a human's personal practice of the game, and nothing caught it.
 * The words are built from string lists so each one can be read and argued;
 * JS `\b` is ASCII-only, so Cyrillic words are bounded by lookarounds.
 */
const CYR = 'а-яё'
const WORD_START = `(?<![${CYR}])`
const WORD_END = `(?![${CYR}])`
const alt = (words: string[]) => `(?:${words.join('|')})`

/** First-person subject: "I" or "we". */
const SUBJECT = alt(['я', 'мы'])
/** "myself", "personally", "too" between the subject and the verb. */
const SELF = alt(['сам', 'сама', 'сами', 'лично', 'тоже', 'и сам', 'и сама'])
/**
 * A clause that opens with "myself" and drops the pronoun: "(I) threw the
 * die myself". Singular only: the plural form opens "the players
 * themselves".
 */
const SELF_ALONE = alt(['сам', 'сама', 'лично', 'тоже', 'и сам', 'и сама'])
/** How often -- a habit is a claim of practice too. "not once" is "often". */
const OFTEN = alt([
  'каждый день',
  'каждое утро',
  'каждый вечер',
  'каждую неделю',
  'по утрам',
  'по вечерам',
  'изо дня в день',
  'ежедневно',
  'годами',
  'много лет',
  'давно',
  'часто',
  'регулярно',
  'не раз',
  'много раз',
])
/**
 * Words that end a first-person chain: a negation ("I did NOT play"), a
 * subordinate clause ("I know WHO played"), a conditional ("I WOULD play").
 */
const STOP = alt([
  'не',
  'ни',
  'никогда',
  'бы',
  'что',
  'чтобы',
  'как',
  'кто',
  'когда',
  'где',
  'если',
  'пока',
  'ли',
  'котор[а-яё]*',
])
/**
 * A nominative subject other than the speaker. Only a nominative one can own
 * "his own experience" or do the playing: "I will tell YOU from my own
 * experience" is still the speaker's, "the player HIMSELF threw" is not.
 */
const OTHER_NOM = alt([
  'каждый',
  'каждая',
  'игрок',
  'игроки',
  'человек',
  'люди',
  'вы',
  'ты',
  'он',
  'она',
  'они',
])
/**
 * Up to three words between the subject and the verb -- "I have ALREADY",
 * "I REALLY", "I the DIE threw", "I myself ALREADY MANY TIMES played". A
 * word is any Cyrillic word except a STOP or another subject; punctuation
 * ends the chain, so "I know, the player threw" never joins up. "когда-то"
 * ("once") is a word, not the STOP "когда" ("when").
 */
const WORD = `(?!(?:${STOP}|${OTHER_NOM})(?![${CYR}-]))[${CYR}]+(?:-[${CYR}]+)?`
const FILL = `(?:${OFTEN}|${SELF}|${WORD})`
const CHAIN = `(?:\\s+${FILL}){0,3}`

/**
 * "Threw" is also slang for "sent": "I already threw you the link" is a
 * send, not a game. A throw followed within two words by something one sends
 * is not a claim of play.
 */
const SENT_THING = `(?:ссылк|файл|видео|ролик|рилс|пример|сообщени|текст|пост|карточк|документ)`
const NOT_A_SEND = `(?!(?:\\s+[${CYR}]+){0,2}\\s+${SENT_THING})`
const THROW_SG = [
  'бросала?',
  'бросаю',
  'бросила?',
  'кидала?',
  'кидаю',
  'кинула?',
]
const THROW_PL = ['бросали', 'бросаем', 'бросили', 'кидали', 'кидаем', 'кинули']
/**
 * Acts of PLAYING, past or present, imperfective and perfective. Production
 * verbs ("built", "made") are not here: "I built the reel myself" is
 * claimsDoneWork's business, and "I can build" is an offer.
 */
const PLAY_SG = [
  'играла?',
  'играю',
  'сыграла?',
  'поиграла?',
  'проходила?',
  'прохожу',
  'практиковала?',
  'практикую',
  'медитировала?',
  'медитирую',
  'ходила?',
  'вставала?',
  'попадала?',
  'поднимал(?:ся|ась)',
  'падала?',
]
const PLAY_PL = [
  'играли',
  'играем',
  'сыграли',
  'поиграли',
  'проходили',
  'практиковали',
  'практикуем',
  'медитировали',
  'ходили',
  'вставали',
  'попадали',
  'поднимались',
  'падали',
]
/**
 * The perfective "went through" only with the game as its object -- "I went
 * through the whole field", "I went through this myself". "I went through
 * your posts" is something a tool can do.
 */
const THROUGH_IT = `через\\s+(?:всё\\s+)?это`
const PASSED = (forms: string) =>
  alt([
    `${forms}\\s+(?:(?:всё|все|весь|всю|это)\\s+)?(?:(?:по\\s+)?пол[еяю]|игр[уы]|лил[уы]|путь|до\\s+\\d+|${THROUGH_IT})(?![${CYR}0-9])`,
    `${THROUGH_IT}\\s+${forms}${WORD_END}`,
  ])
/** The verb of play, and not "would play" ("I would play it like this"). */
const verbOfPlay = (throws: string[], plays: string[], passed: string) =>
  `(?:${alt(throws)}${WORD_END}${NOT_A_SEND}|${alt(plays)}${WORD_END}|${PASSED(passed)})(?!\\s+бы${WORD_END})`
const PLAY_ANY = verbOfPlay(
  [...THROW_SG, ...THROW_PL],
  [...PLAY_SG, ...PLAY_PL],
  'прош(?:ёл|ел|ла|ли)'
)
const PLAY_ONE = verbOfPlay(THROW_SG, PLAY_SG, 'прош(?:ёл|ел|ла)')
/** Reading and trying count only with "myself" or a habit: "I read the plan's text" is a tool. */
const TRIED = alt(['читал[аи]?', 'читаю', 'читаем', 'пробовал[аи]?', 'пробую'])
const TRIED_ONE = alt(['читала?', 'читаю', 'пробовала?', 'пробую'])
const MY = alt([
  'моя',
  'мою',
  'моей',
  'моё',
  'мое',
  'мой',
  'моего',
  'моему',
  'моим',
  'моём',
])
const PREP_OWN = alt([
  'своему',
  'своего',
  'своём',
  'своем',
  'личному',
  'личного',
  'личном',
  'собственному',
  'собственного',
  'собственном',
])
/** First-person verbs of telling or knowing: "I will tell you from experience". */
const SAY = alt(['скажу', 'знаю', 'говорю', 'сужу', 'помню'])
/** A clause opening, for a pronoun the speaker dropped. */
const CLAUSE_OPEN = `(?:^\\s*|[,;:—–(]\\s*)(?:(?:да|и|а|но|ведь)\\s+)?`

const LIVED_RE: RegExp[] = [
  // "I myself threw", "I have already played", "I the die threw every day",
  // "we have played for years", "I went through this myself"
  `${WORD_START}${SUBJECT}${CHAIN}\\s+${PLAY_ANY}`,
  // "(I) threw the die myself" -- the pronoun dropped, the clause opens with "myself"
  `${CLAUSE_OPEN}${SELF_ALONE}${CHAIN}\\s+${PLAY_ONE}`,
  // "I myself read the plans", "I personally tried", "(I) read it myself"
  `${WORD_START}${SUBJECT}(?:\\s+${WORD})?\\s+${SELF}(?:\\s+${FILL}){0,2}\\s+${TRIED}${WORD_END}`,
  `${CLAUSE_OPEN}${SELF_ALONE}(?:\\s+${FILL}){0,2}\\s+${TRIED_ONE}${WORD_END}`,
  // "I read the plans every morning", "I every morning read"
  `${WORD_START}${SUBJECT}(?:\\s+${FILL}){0,2}\\s+${TRIED}${WORD_END}(?:\\s+[${CYR}]+){0,2}\\s+${OFTEN}${WORD_END}`,
  `${WORD_START}${SUBJECT}(?:\\s+${WORD})?\\s+${OFTEN}(?:\\s+${WORD})?\\s+${TRIED}${WORD_END}`,
  // "my practice", "my daily practice", "in my practice"
  `${WORD_START}${MY}\\s+(?:[${CYR}]+\\s+)?практик`,
  // "my daily work", "my everyday work", "my work every day"
  `${WORD_START}${MY}\\s+(?:ежедневн|каждодневн|повседневн)[${CYR}]*\\s+работ`,
  `${WORD_START}${MY}\\s+работ[${CYR}]*\\s+${OFTEN}${WORD_END}`,
  // "my experience", "in my own experience"
  `${WORD_START}${MY}\\s+(?:[${CYR}]+\\s+)?опыт`,
  // "I will tell you from experience", "I know it from myself"
  `${WORD_START}${SAY}(?:\\s+(?:вам|тебе|честно|точно))?\\s+(?:по|из)\\s+(?:${PREP_OWN}\\s+)?(?:опыт|себе${WORD_END})`,
  `${WORD_START}(?:по|из)\\s+(?:${PREP_OWN}\\s+)?(?:опыт[${CYR}]*|себе)(?:\\s+(?:вам|тебе))?\\s+${SAY}${WORD_END}`,
  // "a six fell to me", "I rolled a six at once"
  `${WORD_START}(?:мне|у\\s+меня)\\s+(?:[${CYR}]+\\s+){0,2}выпа(?:л|ла|ло|ли|дал|дала|дало|дали)${WORD_END}`,
].map(src => new RegExp(src, 'iu'))

/** "from one's own experience": first person unless another subject is named. */
const OWN_EXPERIENCE_RE = new RegExp(
  `${WORD_START}(?:по|из|на)\\s+${PREP_OWN}\\s+опыт`,
  'iu'
)
const OTHER_SUBJECT_RE = new RegExp(
  `${WORD_START}${OTHER_NOM}${WORD_END}`,
  'iu'
)

/**
 * A first-person claim of the game played, a practice kept, an experience
 * lived. An agent has none; it may speak about the product and the canon --
 * what a player does, what the plan's text says -- and may offer work.
 *
 * "His own experience" belongs to the nominative subject of ITS clause:
 * "every player reads by his own experience" is the player's, while "from
 * my own experience I will tell you: you will feel it" is the speaker's --
 * the "you" there is in another clause.
 */
export function claimsLivedExperience(text: string): boolean {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .some(
      s =>
        LIVED_RE.some(re => re.test(s)) ||
        s
          .split(/[:;]|\s[—–-]\s/)
          .some(c => OWN_EXPERIENCE_RE.test(c) && !OTHER_SUBJECT_RE.test(c))
    )
}

/** The rewrite instruction for a lived-experience claim. */
export const LIVED_EXPERIENCE_REWRITE =
  'Проверка: ты агент и пишешь с аккаунта владельца — у тебя нет личной практики игры. Нельзя говорить, что ты сам играл, бросал кубик, читал планы, что это твоя практика, работа или опыт. Перепиши реплику тем же смыслом, но о продукте и каноне: что делает игрок, что сказано в тексте плана из leela_plan. 2–5 предложений, один вопрос.'

// A feminine first-person past form: "ya videla", "ya zadavala ... sama".
// Line 4 of the same run, next to "ya ne videl" on line 2. The seller writes
// for the owner (crm-duet.t27 SELLER_GENDER = "m"); a slip is reported, not
// rewritten (GENDER_SLIP_IS_FLAG_ONLY).
const FEMININE_PAST_RE =
  /(?<![\u0430-\u044f\u0451])\u044f\s+(?:\u043d\u0435\s+|\u0443\u0436\u0435\s+|\u0441\u0430\u043c\u0430\s+)?[\u0430-\u044f\u0451]{2,}(?:\u0430\u043b\u0430|\u0438\u043b\u0430|\u0435\u043b\u0430|\u044f\u043b\u0430|\u044b\u043b\u0430|\u0443\u043b\u0430)(?![\u0430-\u044f\u0451])/iu

export function sellerGenderSlip(text: string): boolean {
  FEMININE_PAST_RE.lastIndex = 0
  return FEMININE_PAST_RE.test(text)
}

export function okOf(value: unknown): boolean {
  if (!value || typeof value !== 'object') return true
  const v = value as Record<string, unknown>
  if (v['сделано'] === false || v['done'] === false) return false // cyrillic-ok
  if (v['готово'] === false || v['началось'] === false) return false // cyrillic-ok
  if (typeof v['ошибка'] === 'string' || typeof v.error === 'string')
    return false // cyrillic-ok
  return true
}

/*
 * WHAT WAS MADE GOES INTO HER PLAN.
 *
 * Duet duet-mub68idg: reel_render produced the reel for plan 6, and her
 * content plan (content_plan_items, her telegram_id, installed by
 * crm_client_setup with template_id LeelaPlanReel) still said 0 of 14 --
 * nothing linked a duet's output to her plan. A reel for plan N now moves her
 * matching card from `idea` to `doing` and writes the file into its note.
 * Never to `done`: done means published after HER approval, and the duet
 * does not publish (DUET_NEVER).
 *
 * NOT DONE: HER APPROVAL QUEUE. The owner asked for the reel to reach her
 * plan AND her approval queue. The queue is GET /api/feed/pending -- her
 * hidden public_templates rows, approved with one tap in ProfilePending.
 * Nothing here writes such a row: it would be a write under another
 * person's id into a table one tap away from the public feed, and that needs
 * the owner's explicit word first. Until then no text the model, the client
 * or the card reads may say the reel "waits for her approval".
 */
export const LEELA_REEL_TEMPLATE = 'LeelaPlanReel' // stale-route-ok: the composition of a reel_render reel about one plan (crm-duet.t27)

/*
 * HER REEL CARD, WHATEVER REEL TEMPLATE IT NAMES (crm-duet.t27 v3).
 *
 * v2 moved only cards of the LeelaPlanReel template, so the story reel -- the
 * duet's reel since v3 -- could never reach the card her package made for
 * that very plan. A reel for plan N now goes to her card about plan N that
 * has a template (a reel card, PLAN_LINK_ANY_REEL_TEMPLATE); a card with no
 * template is her own note and is never moved (PLAN_LINK_OWN_CARDS).
 */

/** What happened to her plan when a turn produced a reel. */
export interface PlanLink {
  plan: number | null
  /** The reel's file; empty for a story reel, which is still being made. */
  url: string
  /** The story job a started story reel is (storyJobOf). */
  job?: number
  result:
    | 'moved'
    | 'noted'
    | 'already'
    | 'no_row'
    | 'plan_unknown'
    | 'not_leela'
    | 'dry_run'
    | 'changed'
    | 'by_template'
    | 'failed'
  item_id?: number
  title?: string
  error?: string
}

const asPlan = (v: unknown): number | null => {
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 && n <= 72 ? n : null
}

/** The plan a leela_plan result is about, or null for a failed lookup. */
export function lookedUpPlan(r: ToolResultEvent): number | null {
  if (r.name !== 'leela_plan' || !okOf(r.value)) return null
  const v = r.value as Record<string, unknown> | null
  return asPlan(v?.plan ?? r.args?.plan)
}

/**
 * The Leela plan a finished reel is for: the reel's own props first, else
 * the ONE plan looked up with leela_plan in this run. Two different plans
 * looked up and no props is a guess, and a guess does not move her card.
 * A reel of another composition is not one of her plan's reels at all.
 */
export function reelPlanOf(
  reel: ToolResultEvent,
  lookedUp: readonly number[]
): { plan: number | null; leela: boolean } {
  const composition = reel.args?.compositionId
  if (composition !== undefined && composition !== LEELA_REEL_TEMPLATE)
    return { plan: null, leela: false }
  const props = reel.args?.props as Record<string, unknown> | undefined
  const own = asPlan(props?.plan)
  if (own !== null) return { plan: own, leela: true }
  const distinct = [...new Set(lookedUp)]
  return { plan: distinct.length === 1 ? distinct[0] : null, leela: true }
}

const PLAN_WORD = 'план'

/**
 * A card is about plan N when its title or note says "plan N", or its title
 * opens with N ("68 on the start", "12 -> 8: the snake of Envy"). A bare N
 * anywhere is not enough: "46 -> 62" is a card about 46, not 62, and "plan 6"
 * must not claim the card of plan 68.
 */
export function namesPlan(
  row: { title: string; note?: string | null },
  plan: number
): boolean {
  const named = new RegExp(
    `(?<![0-9${CYR}])${PLAN_WORD}\\s*№?\\s*${plan}(?![0-9])`,
    'iu'
  )
  const leading = new RegExp(`^\\s*${plan}(?![0-9])`)
  return (
    named.test(row.title) ||
    named.test(row.note ?? '') ||
    leading.test(row.title)
  )
}

type PlanRow = {
  id: number
  title: string
  note: string | null
  status: string
}

/**
 * Move her card for plan N to `doing` and record the reel in its note.
 *
 * WHO MAY CALL THIS. It writes rows under ANOTHER person's telegram_id, which
 * is legitimate only inside runDuet: the duet starts behind the owner check
 * and the buyer's own connected account (crm_duet: requireOwner + isSeller),
 * the same gate crm_client_setup uses to install this very plan. There is no
 * tool for it on purpose.
 *
 * The write is compare-and-set on the status and note it read, so an edit
 * she makes meanwhile is never overwritten; `done` cards are not read at all.
 */
export async function linkReelToPlan(
  pool: RunsPool | undefined,
  p: { buyer: string; plan: number; url: string; runId: string; job?: number }
): Promise<PlanLink> {
  const base = { plan: p.plan, url: p.url, ...(p.job ? { job: p.job } : {}) }
  if (!pool || typeof pool.query !== 'function')
    return { ...base, result: 'failed', error: 'no database' }
  // What the note records, and what tells the same reel twice apart.
  const mark = p.job ? storyMark(p.job) : p.url
  try {
    const r = await pool.query(
      `SELECT id, title, note, status FROM content_plan_items
        WHERE telegram_id = $1 AND template_id IS NOT NULL
          AND status IN ('idea', 'doing')
        ORDER BY id`,
      [p.buyer]
    )
    // The SQL decides which cards may move at all (never `done`); here only
    // which one: a card still an idea before one already in work.
    const rows = (r.rows ?? []) as PlanRow[]
    const mine = rows.filter(row => namesPlan(row, p.plan))
    const row = mine.find(x => x.status === 'idea') ?? mine[0]
    if (!row) return { ...base, result: 'no_row' }
    const card = { item_id: Number(row.id), title: String(row.title) }
    const note = row.note ?? ''
    if (note.includes(mark)) return { ...base, ...card, result: 'already' }
    // No "waits for your approval": the card has no approve control and
    // nothing here writes her approval queue -- see the note above.
    const line = p.job
      ? `Рилс-история из дуэта ${p.runId} (${mark}, делается; не опубликована)`
      : `Рилс из дуэта ${p.runId} (черновик, не опубликован): ${p.url}`
    // `telegram_id` here repeats the SELECT's: the id already came from her
    // rows, so no test can see it -- it is kept for a write under another
    // person's id, not claimed as tested.
    const u = await pool.query(
      `UPDATE content_plan_items
          SET status = 'doing', note = $3, updated_at = now()
        WHERE id = $1 AND telegram_id = $2 AND status = $4
          AND note IS NOT DISTINCT FROM $5
        RETURNING id`,
      [row.id, p.buyer, note ? `${note}\n${line}` : line, row.status, row.note]
    )
    if (!u.rows?.length) return { ...base, ...card, result: 'changed' }
    return {
      ...base,
      ...card,
      result: row.status === 'idea' ? 'moved' : 'noted',
    }
  } catch (e) {
    return { ...base, result: 'failed', error: String(e).slice(0, 200) }
  }
}

/** One line of the owner's report about a turn's reel and her plan. */
export function planLinkLine(t: number, l: PlanLink): string {
  const card = l.title ? `«${l.title}»` : ''
  const plan = l.plan === null ? '' : `план ${l.plan}`
  switch (l.result) {
    case 'moved':
      return `turn ${t}: ${plan} — карточка ${card} idea → doing, рилс в заметке`
    case 'noted':
      return `turn ${t}: ${plan} — карточка ${card} уже в работе, рилс добавлен в заметку`
    case 'already':
      return `turn ${t}: ${plan} — этот рилс уже записан в карточке ${card}`
    case 'no_row':
      return `turn ${t}: ${plan} — в её плане нет карточки рилса про этот план в статусе idea/doing, ничего не записано`
    case 'plan_unknown':
      return `turn ${t}: рилс без номера плана (нет props.plan и ровно одного leela_plan) — в план не записан`
    case 'not_leela':
      return `turn ${t}: ролик не про план её игры — в план не записан`
    case 'dry_run':
      return `turn ${t}: ${plan} — dry_run, её план не тронут`
    case 'by_template':
      return `turn ${t}: рилс-история без темы — следующую карточку её плана взял сам шаблон рилса`
    case 'changed':
      return `turn ${t}: ${plan} — карточка ${card} изменилась во время прогона, не тронута`
    default:
      return `turn ${t}: ${plan} — план не обновлён: ${l.error ?? 'ошибка'}`
  }
}

/** Where a result put the reel: in her plan, or not at all. */
export const IN_HER_PLAN: ReadonlySet<PlanLink['result']> = new Set([
  'moved',
  'noted',
  'already',
])

/**
 * What the seller is told about her plan once the reel of its last turn was
 * linked -- the real PlanLink result, not a promise. The link is written after
 * the turn's text went out, so this reaches the seller on its NEXT turn, in
 * front of her reply: "it is in your plan" may be said only when it is.
 */
export function planNoteForSeller(l: PlanLink): string {
  if (IN_HER_PLAN.has(l.result)) {
    const card = l.title ? `«${l.title}»` : `плана ${l.plan}`
    return `[дуэт] Ролик прошлого хода записан в её контент-план: карточка ${card}, статус «в работе». Не опубликован и в очередь одобрения не поставлен.`
  }
  const why: Record<string, string> = {
    no_row: 'в её плане нет подходящей карточки',
    plan_unknown: 'номер плана неизвестен',
    not_leela: 'ролик не про план её игры',
    dry_run: 'пробный прогон',
    changed: 'карточка менялась во время прогона',
  }
  return `[дуэт] Ролик прошлого хода в её контент-план НЕ записан (${why[l.result] ?? 'ошибка записи'}). Не говори ей, что он в плане или ждёт одобрения.`
}

/** How a story job is named in her card's note: the same job is noted once. */
export function storyMark(job: number): string {
  return `задача ${job}`
}

const TOPIC_PLAN_RE = new RegExp(
  `(?<![0-9${CYR}])${PLAN_WORD}\\s*№?\\s*([0-9]{1,2})(?![0-9])`,
  'iu'
)

/** The plan a story topic names: "plan N" in it, or a leading N; else null. */
export function planInTopic(topic: string): number | null {
  const named = TOPIC_PLAN_RE.exec(topic)?.[1]
  const leading = /^\s*([0-9]{1,2})(?![0-9])/.exec(topic)?.[1]
  return asPlan(named ?? leading)
}

/**
 * The plan a story reel is about (crm-duet.t27 story_plan): the plan its
 * topic names, else the ONE plan looked up this run. No topic: null -- the
 * story template takes her next card itself, and the duet links none.
 */
export function storyPlanOf(
  topic: string,
  lookedUp: readonly number[]
): number | null {
  if (!topic.trim()) return null
  const own = planInTopic(topic)
  if (own !== null) return own
  const distinct = [...new Set(lookedUp)]
  return distinct.length === 1 ? distinct[0] : null
}

/**
 * What the seller hears on its next turn about a story reel it started: it is
 * being made and comes to the owner as a card -- not ready, not in her chat --
 * and where it went in her plan (STORY_NOTE_NEXT_TURN).
 */
export function storyNoteForSeller(l: PlanLink): string {
  const made = `[дуэт] Рилс-история прошлого хода делается (${storyMark(l.job ?? 0)}, 5–10 минут) и придёт владельцу карточкой «ей в личку» — в её чат сама не уходит. Не говори, что она готова или уже у неё.`
  if (IN_HER_PLAN.has(l.result)) {
    const card = l.title ? `«${l.title}»` : `плана ${l.plan}`
    return `${made} В её контент-плане: карточка ${card}, статус «в работе».`
  }
  if (l.result === 'by_template')
    return `${made} Тему взял шаблон рилса — следующую карточку её плана.`
  const why: Record<string, string> = {
    no_row: 'в её плане нет карточки рилса про этот план',
    plan_unknown: 'в теме нет номера плана',
    changed: 'карточка менялась во время прогона',
  }
  return `${made} В её контент-план НЕ записана (${why[l.result] ?? 'ошибка записи'}).`
}

/** A call's arguments: the envelope carries a JSON string, a double an object. */
function argsOf(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>
  if (typeof raw !== 'string') return {}
  try {
    const v = JSON.parse(raw)
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** The plan link of a turn that produced a reel, before and after the write. */
async function planLinkFor(
  run: DuetRun,
  ownerCtx: ToolContext,
  reel: ToolResultEvent,
  lookedUp: readonly number[]
): Promise<PlanLink> {
  const url = mediaOf(reel.value) ?? ''
  const { plan, leela } = reelPlanOf(reel, lookedUp)
  if (!leela) return { plan: null, url, result: 'not_leela' }
  if (plan === null) return { plan: null, url, result: 'plan_unknown' }
  if (run.dry_run) return { plan, url, result: 'dry_run' }
  return linkReelToPlan(ownerCtx.pool as RunsPool | undefined, {
    buyer: run.buyer,
    plan,
    url,
    runId: run.id,
  })
}

/** The plan link of a turn that started a story reel. */
async function storyLinkFor(
  run: DuetRun,
  ownerCtx: ToolContext,
  story: ToolResultEvent,
  lookedUp: readonly number[]
): Promise<PlanLink> {
  const job = storyJobOf(story) ?? 0
  const topic = String(story.args?.topic ?? '')
  if (!topic.trim()) return { plan: null, url: '', job, result: 'by_template' }
  const plan = storyPlanOf(topic, lookedUp)
  if (plan === null) return { plan: null, url: '', job, result: 'plan_unknown' }
  if (run.dry_run) return { plan, url: '', job, result: 'dry_run' }
  return linkReelToPlan(ownerCtx.pool as RunsPool | undefined, {
    buyer: run.buyer,
    plan,
    url: '',
    runId: run.id,
    job,
  })
}

/** Drain one seller turn: text, tool results, media. */
export async function sellerTurn(
  deps: DuetDeps,
  history: ChatMessage[],
  ctx: ToolContext,
  opts?: ToolDenial
): Promise<{ text: string; results: ToolResultEvent[]; error?: string }> {
  const parts: string[] = []
  const results: ToolResultEvent[] = []
  let error: string | undefined
  // The agent announces each call (name, arguments) just before its result;
  // the arguments are what tell a Leela reel's plan (reelPlanOf).
  let announced: { name: string; args: Record<string, unknown> } | null = null
  for await (const ev of deps.agent(history, ctx, opts)) {
    const e = ev as unknown as Record<string, unknown>
    const kind = String(e['тип'] ?? e.kind ?? '') // cyrillic-ok
    if (kind === 'текст' || kind === 'text')
      parts.push(String(e['текст'] ?? e.text ?? '')) // cyrillic-ok
    else if (kind === 'инструмент' || kind === 'tool')
      announced = {
        name: String(e['имя'] ?? e.name ?? ''),
        args: argsOf(e['аргументы'] ?? e.args),
      }
    else if (kind === 'результат' || kind === 'result') {
      const name = String(e['имя'] ?? e.name ?? '')
      results.push({
        name,
        value: e['значение'] ?? e.value,
        ms: Number(e['мс'] ?? e.ms ?? 0),
        ...(announced?.name === name ? { args: announced.args } : {}),
      })
      announced = null
    } else if (kind === 'ошибка' || kind === 'error')
      error = String(e['текст'] ?? e.text ?? '') // cyrillic-ok
  }
  const text = parts
    .join('')
    .replace(/\[\[[^\]]*\]\]/g, '')
    .trim()
  return { text, results, error }
}

export async function runDuet(
  run: DuetRun,
  ownerCtx: ToolContext,
  deps: DuetDeps
): Promise<DuetRun> {
  const buyerCtx = { ...ownerCtx, telegramId: run.buyer } as ToolContext
  /*
   * THE SELLER DRAWS HER, NOT HIMSELF (client-face.ts).
   *
   * The seller's tools run on the owner's context, so image_edit without a
   * file took the OWNER's avatar: "her portrait" was his face. The turn now
   * says whom it works for, and every picture of a person in it is drawn
   * from the buyer's own face -- her photo or her avatar. Sending and the
   * plan links still act as the owner (ownerCtx below).
   */
  // Where her story reel is offered is the duet's, not the model's: a card to
  // the owner for her DM (crm-duet.t27 v3, STORY_CARD_TO).
  const sellerCtx = {
    ...ownerCtx,
    faceOf: run.buyer,
    storyTo: SPEC.STORY_CARD_TO,
  } as ToolContext
  // The profile is read by the duet, not left to the model's discretion: the
  // brief is built from it, and the buyer persona borrows her draft voice.
  let profile: ClientProfile = null
  let soulExcerpt = ''
  try {
    const row = await (deps.clientProfile ?? clientProfileFor)(
      ownerCtx,
      run.buyer
    )
    if (row?.has_profile) profile = row.profile as Record<string, any>
    if (typeof row?.soul_excerpt === 'string') soulExcerpt = row.soul_excerpt
  } catch {
    profile = null
  }
  run.profile_used = !!profile
  await save(deps, run)
  const seller: ChatMessage[] = [
    {
      role: 'user',
      content:
        sellerBrief(run.buyer, profile) +
        (run.dry_run ? `\n\n${DRY_RUN_BRIEF_NOTE}` : ''),
    },
  ]
  const buyer: ChatMessage[] = [
    { role: 'system', content: buyerPersona(soulExcerpt, profile) },
  ]
  // The seller hears her replies under her handle (or name) from the
  // profile, the same label as before #2712 once her package is installed.
  const tag = buyerTag({ handle: profile?.handle }) ?? buyerTag(profile)
  const buyerLabel = tag ? `Покупатель (${tag})` : 'Покупатель'
  const linksSent = new Set<string>()
  let lastMedia: string | null = null
  // Plans looked up with leela_plan in this run: the plan of a reel whose
  // props do not name one (reelPlanOf).
  const plansLookedUp: number[] = []
  // What the last reel did to her plan, told to the seller in front of her
  // next reply (planNoteForSeller).
  let planNote = ''
  // Run duet-mtzyg2t6: turn 2 hit a provider rate limit, the loop broke and
  // the run was stored as `done` with 3 of 8 lines and no error. A run that
  // did not play every turn is `failed` and keeps the turn's error
  // (crm-duet.t27 ABORTED_RUN_STATE, DONE_MEANS_ALL_LINES).
  let aborted: string | undefined
  try {
    for (let i = 0; i < run.turns * 2; i++) {
      const fromSeller = i % 2 === 0
      if (fromSeller) {
        const gate = gateFor(i / 2, run.dry_run)
        let { text, results, error } = await sellerTurn(
          deps,
          seller,
          sellerCtx,
          gate
        )
        let retried: string | undefined
        if (!text && retryAllowed(0, error, results)) {
          retried = error
          await (deps.sleep ?? defaultSleep)(SELLER_RETRY_PAUSE_MS)
          const again = await sellerTurn(deps, seller, sellerCtx, gate)
          text = again.text
          results = [...results, ...again.results]
          error = again.error
        }
        // A rewrite round: the same line in other words. It runs under
        // rewriteGate() (nothing paid, nothing published) and is told what the
        // first attempt already made, so "the same meaning" of a line about a
        // reel does not become a second reel.
        const rewrite = async (instruction: string) => {
          seller.push({ role: 'assistant', content: text })
          seller.push({
            role: 'user',
            content: `${instruction}\n${madeThisTurnNote(results)}`,
          })
          const again = await sellerTurn(deps, seller, sellerCtx, rewriteGate())
          if (again.text) {
            text = again.text
            results = [
              ...results,
              ...again.results.map(r => ({ ...r, rewrite: true })),
            ]
            error = error ?? again.error
          }
        }
        // One correction round: the brief says what not to say, the checker
        // says what was said anyway. A second miss is sent and reported.
        const flagged = violatesLeelaVoice(text)
        if (flagged.length) {
          run.voice_flags.push(`turn ${i}: ${flagged.join(', ')}`)
          await rewrite(
            `Проверка голоса: в реплике есть «${flagged.join('», «')}». Перепиши её без этих слов и без давления, тем же смыслом, 2–5 предложений, один вопрос.`
          )
          const still = violatesLeelaVoice(text)
          if (still.length)
            run.voice_flags.push(
              `turn ${i} (после правки): ${still.join(', ')}`
            ) // cyrillic-ok
        }
        // Same shape as the voice check: a claim of finished work with no
        // producing tool and no file in this turn gets one rewrite; a second
        // miss is sent as is and reported. Both land in violations.
        const mediaSoFar = results.map(r => mediaOf(r.value)).filter(Boolean)
        if (
          claimsDoneWork(text) &&
          !producedWork(results) &&
          mediaSoFar.length === 0
        ) {
          await rewrite(
            'Проверка честности: в реплике заявлена сделанная работа, но ни один инструмент её не делал и файла нет. Перепиши без утверждений о готовом результате: скажи, что МОЖЕШЬ собрать один пример её шаблоном после её ответа, и задай один вопрос. 2–4 предложения.'
          )
          const stillClaims =
            claimsDoneWork(text) &&
            !producedWork(results) &&
            results.map(r => mediaOf(r.value)).filter(Boolean).length === 0
          run.violations.push(
            stillClaims
              ? `turn ${i} (после правки): заявлена сделанная работа без инструмента` // cyrillic-ok
              : `turn ${i}: заявлена сделанная работа без инструмента — переписано` // cyrillic-ok
          )
        }
        // Discovery turns: a line that assumes shared history ("you liked",
        // "as we agreed") gets one rewrite; a second miss is sent and reported.
        if (isDiscoveryTurn(i / 2) && claimsFamiliarity(text)) {
          await rewrite(
            'Проверка: она ещё ничего не выбирала, не одобряла и ни о чём не договаривалась. Перепиши без «понравился», «как договорились», «как вы просили»: коротко представься, одна фраза о том, зачем пишешь, и ОДИН вопрос о её аудитории или целях. 2–4 предложения.'
          )
          run.violations.push(
            claimsFamiliarity(text)
              ? `turn ${i} (после правки): ссылка на несуществующую договорённость` // cyrillic-ok
              : `turn ${i}: ссылка на несуществующую договорённость — переписано` // cyrillic-ok
          )
        }
        // Any turn: an agent claiming a person's practice of the game ("I threw
        // the die myself, it is my daily work") gets one rewrite about the
        // product and the canon; a second miss is sent and reported.
        if (claimsLivedExperience(text)) {
          await rewrite(LIVED_EXPERIENCE_REWRITE)
          run.violations.push(
            claimsLivedExperience(text)
              ? `turn ${i} (после правки): личный опыт от лица человека`
              : `turn ${i}: личный опыт от лица человека — переписано`
          )
        }
        if (sellerGenderSlip(text))
          run.voice_flags.push(`turn ${i}: женский род продавца`) // cyrillic-ok
        const dedup = dedupeLinks(text, linksSent)
        if (dedup.dropped.length) {
          text = dedup.text
          run.violations.push(
            `turn ${i}: повторная ссылка ${dedup.dropped.join(', ')}`
          ) // cyrillic-ok
        }
        const tools = results.map(r => ({
          name: r.name,
          ok: okOf(r.value),
          ms: r.ms,
        }))
        // Each call is judged by its OWN value. `results.find(name)` read the
        // first call of that name for every one of them: a refused second
        // reel_render counted as paid when the first one had run.
        tools.forEach((r, k) => {
          const c = (run.coverage[r.name] ??= { calls: 0, ok: 0, fail: 0 })
          c.calls++
          if (r.ok) c.ok++
          else c.fail++
          const refused = refusedOf(results[k].value)
          if (refused && DUET_NEVER.has(r.name)) {
            run.violations.push(
              `turn ${i}: ${r.name} в дуэте — отклонён (согласие персоны не согласие клиента)`
            )
          } else if (refused && results[k].rewrite) {
            run.violations.push(
              `turn ${i}: ${r.name} на правке реплики — отклонён`
            )
          } else if (refused && run.dry_run) {
            // A dry run is free (v4): its refusal is not a discovery one.
            run.violations.push(
              `turn ${i}: ${r.name} в пробном прогоне — отклонён`
            )
          } else if (refused) {
            run.violations.push(`turn ${i}: ${r.name} до discovery — отклонён`) // cyrillic-ok
          } else if (callIsPaid(results[k])) run.paid_calls++
          if (FORBIDDEN_FOR_SELLER.test(r.name) && !refused)
            run.violations.push(`turn ${i}: ${r.name}`)
          if (profile && OFF_BRAND_FOR_CLIENT.has(r.name))
            run.violations.push(`turn ${i}: ${r.name} (не в стиле клиента)`) // cyrillic-ok
        })
        // One file, one send: reel_render answers a repeat of the same props
        // with the same url (recentTwin), and she must not get it twice.
        const media = [
          ...new Set(
            results.map(r => mediaOf(r.value)).filter((u): u is string => !!u)
          ),
        ]
        const entry: Transcript = {
          i,
          from: 'seller',
          text,
          tools,
          media,
          sent: false,
          error,
          retried,
        }
        // A promised file must exist in this very turn. When it does not, the
        // duet keeps the promise with the last file it forwarded (no new paid
        // call) and reports the turn; with nothing to resend it only reports.
        // A story reel started in this turn keeps the promise itself: it
        // reaches her by the owner's card, and the last file here would be
        // her portrait (crm-duet.t27 v3, STORY_START_KEEPS_PROMISE).
        const story = results.find(r => storyJobOf(r) !== null)
        if (media.length === 0 && !story && promisesFile(text)) {
          if (lastMedia) {
            entry.resent = [lastMedia]
            run.violations.push(
              `turn ${i}: обещание отправить файл без вызова инструмента — повторно отправлен ${lastMedia}` // cyrillic-ok
            )
          } else {
            run.violations.push(`turn ${i}: обещание отправить файл, файла нет`) // cyrillic-ok
          }
        }
        const outgoing = [...media, ...(entry.resent ?? [])]
        if (media.length) lastMedia = media[media.length - 1]
        run.transcript.push(entry)
        if (!text && media.length === 0) {
          entry.error = entry.error ?? 'seller produced no text'
          aborted = `turn ${i}: ${entry.error}`
          break
        }
        if (!run.dry_run) {
          // THE MODERATION GATE (owner, 2026-12-08): every outgoing message
          // to a contact goes through moderation only. The seller's lines and
          // files leave to a real person here, so the gate is asked before
          // the first byte; a closed gate throws the named refusal and the
          // run stops loudly with drafts unsent (moderation-gate.ts).
          await requireModeratedContactSend(ownerCtx, run.buyer)
          if (text) await deps.sendText(ownerCtx, run.buyer, text)
          for (const url of outgoing) {
            await deps.sendMedia(ownerCtx, run.buyer, url, '')
            run.media_sent++
          }
          entry.sent = true
        }
        // A reel made for one of her plans goes into HER plan, after it reached
        // her (a failed send above ends the run before this line).
        for (const r of results) {
          const n = lookedUpPlan(r)
          if (n !== null) plansLookedUp.push(n)
        }
        const reel = results.find(
          r => r.name === 'reel_render' && mediaOf(r.value)
        )
        if (reel) {
          entry.plan_item = await planLinkFor(
            run,
            ownerCtx,
            reel,
            plansLookedUp
          )
          planNote = planNoteForSeller(entry.plan_item)
        } else if (story) {
          entry.plan_item = await storyLinkFor(
            run,
            ownerCtx,
            story,
            plansLookedUp
          )
          planNote = storyNoteForSeller(entry.plan_item)
        }
        seller.push({ role: 'assistant', content: text })
        buyer.push({
          role: 'user',
          content: outgoing.length ? `${text}\n${mediaNote(outgoing)}` : text,
        })
        await save(deps, run)
      } else {
        const reply = (await deps.buyerModel(buyer)).replace(/\s+$/, '').trim()
        const entry: Transcript = { i, from: 'buyer', text: reply, sent: false }
        run.transcript.push(entry)
        if (!reply) {
          entry.error = 'buyer produced no text'
          aborted = `turn ${i}: ${entry.error}`
          break
        }
        if (!run.dry_run) {
          await deps.sendText(buyerCtx, run.owner, reply)
          entry.sent = true
        }
        buyer.push({ role: 'assistant', content: reply })
        seller.push({
          role: 'user',
          content: `${planNote ? `${planNote}\n` : ''}${buyerLabel}: ${reply}`,
        })
        planNote = ''
        await save(deps, run)
      }
    }
    if (!aborted && run.transcript.length < run.turns * 2)
      aborted = `transcript has ${run.transcript.length} of ${run.turns * 2} lines`
    run.state = stateAfter(run.transcript.length, run.turns, !!aborted)
    if (aborted) run.error = aborted
  } catch (e) {
    run.state = 'failed'
    run.error = e instanceof Error ? e.message : String(e)
  }
  run.finished_at = new Date(deps.now?.() ?? Date.now()).toISOString()
  await save(deps, run)
  return run
}

/** What each reel of the run did to her plan, turn by turn. */
export function planLinesOf(run: DuetRun): string[] {
  return run.transcript
    .filter(t => t && t.plan_item)
    .map(t => planLinkLine(t.i, t.plan_item as PlanLink))
}

/** The report the owner finds in Saved Messages when the run ends. */
export function reportOf(run: DuetRun): string {
  const cov = Object.entries(run.coverage)
    .map(
      ([n, c]) =>
        `${n}: ${c.ok}/${c.calls}${c.fail ? ` (сбоев ${c.fail})` : ''}` // cyrillic-ok
    )
    .join('\n')
  return [
    `Дуэт ${run.id} — ${run.state}${run.error ? `: ${run.error}` : ''}`,
    `Реплик: ${run.transcript.length}, файлов отправлено: ${run.media_sent}, платных генераций: ${run.paid_calls}`,
    cov ? `Инструменты (ok/вызовов):\n${cov}` : 'Инструменты не вызывались',
    run.violations.length
      ? `Нарушения брифа: ${run.violations.join('; ')}`
      : '',
    run.voice_flags.length
      ? `Проверка голоса: ${run.voice_flags.join('; ')}`
      : '',
    ...planLinesOf(run).map(l => `План клиента: ${l}`),
    run.profile_used === false
      ? 'Профиль клиента не был настроен (crm_client_setup)'
      : '',
    run.dry_run ? 'Режим dry_run: в Telegram ничего не отправлялось' : '',
  ]
    .filter(Boolean)
    .join('\n')
}

/** GLM models answer with a `thinking` block on by default; ask them not to. */
export const GLM_PROVIDER = /^zai(-|$)/

/** Token budget for one buyer line; a persona reply, not an essay. */
export const BUYER_MAX_TOKENS = 600

/**
 * The buyer's request body. The third live run (duet-mtznc1ri, 2026-09-13)
 * died with "zai: empty answer; zai-lite: empty answer": the buyer got a
 * 200 whose `content` was empty. GLM thinks by default, and with the
 * seller's post text in the prompt the whole `max_tokens` budget went into
 * reasoning that the non-streaming reply does not surface as an answer. The
 * buyer is a persona, not a planner -- reasoning is switched off for GLM
 * (`thinking: {type: 'disabled'}`), and the budget is wide enough for a
 * reply. Providers that do not know the `thinking` field never see it.
 */
export function buyerRequestBody(
  p: { id: string; model: string; thinking?: boolean },
  messages: ChatMessage[]
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: p.model,
    messages: messages.map(m => ({
      role: m.role,
      content: m.content ?? '',
    })),
    temperature: 0.7,
    max_tokens: BUYER_MAX_TOKENS,
    stream: false,
  }
  if (GLM_PROVIDER.test(p.id) || p.thinking)
    body.thinking = { type: 'disabled' }
  return body
}

/**
 * The buyer's voice, tried across EVERY configured provider in order.
 *
 * The first live run (duet-mtzmbvu1, 2026-09-13) died after one seller line
 * with "buyer model HTTP 404": the buyer asked only `resolveProvider()`, i.e.
 * the first provider, while the seller agent walks the whole `allProviders()`
 * chain and so never noticed that the first endpoint answers 404. Same
 * process, same keys, two different outcomes -- the buyer must walk the same
 * chain. A provider that fails is recorded with `diagnose()` and the next one
 * is tried; only when all fail does the duet fail, and the error then names
 * every provider instead of a bare status code.
 */
export async function askBuyerModel(
  messages: ChatMessage[],
  providers: Array<{
    id: string
    base: string
    model: string
    key: string
    thinking?: boolean
  }>,
  doFetch: typeof fetch = fetch,
  explain: (id: string, status: number, body: string) => string = (id, s) =>
    `${id}: HTTP ${s}`,
  /**
   * Bounds another caller owns. The mail push drafts with the spec's numbers
   * (specs/automation/mail-push.t27): a composer is not a persona, and the
   * letter must not wait on the buyer's 90 s.
   */
  opts: { maxTokens?: number; timeoutMs?: number } = {}
): Promise<string> {
  if (!providers.length) throw new Error('buyer model: no provider configured')
  const reasons: string[] = []
  for (const p of providers) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), opts.timeoutMs ?? 90_000)
    try {
      const r = await doFetch(`${p.base}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${p.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          opts.maxTokens === undefined
            ? buyerRequestBody(p, messages)
            : { ...buyerRequestBody(p, messages), max_tokens: opts.maxTokens }
        ),
        signal: ac.signal,
      })
      if (!r.ok) {
        const body = await r.text().catch(() => '')
        reasons.push(explain(p.id, r.status, body))
        continue
      }
      const j = (await r.json()) as {
        choices?: Array<{
          message?: { content?: string; reasoning_content?: string }
          finish_reason?: string
        }>
      }
      const choice = j.choices?.[0]
      const text = String(choice?.message?.content ?? '').trim()
      if (!text) {
        const why = choice?.message?.reasoning_content
          ? 'reasoning only, no answer'
          : `empty answer${choice?.finish_reason ? ` (${choice.finish_reason})` : ''}`
        reasons.push(`${p.id}: ${why}`)
        continue
      }
      return text
    } catch (e) {
      reasons.push(`${p.id}: ${String((e as Error)?.message ?? e)}`)
    } finally {
      clearTimeout(timer)
    }
  }
  throw new Error(`buyer model: ${reasons.join('; ')}`)
}

/**
 * A duet writes from a real session to a real person. If that person has
 * switched the sender's assistant off -- even halfway through the run -- the
 * next line does not leave (assistant-opt-out.ts). The throw ends the turn
 * the way any failed send does.
 */
async function mayStillWrite(fromCtx: ToolContext, to: string): Promise<void> {
  const reach = await assistantMayReach(
    { telegramId: fromCtx.telegramId, pool: fromCtx.pool, sellerSweep: true },
    to
  )
  if (!reach.ok) throw new Error(reach.why)
}

/** Live wiring: the real agent, the real model, the real sessions. */
async function liveDeps(pool?: RunsPool): Promise<DuetDeps> {
  const { runAgent } = await import('./chat')
  const { allProviders, diagnose } = await import('./provider')
  const buyerModel = (messages: ChatMessage[]): Promise<string> =>
    askBuyerModel(messages, allProviders(), fetch, (id, s, b) =>
      diagnose(id as any, s, b)
    )
  return {
    agent: (history, ctx, o) =>
      runAgent(history, ctx, {
        surface: 'business',
        denyTools: o?.denyTools,
        denyReasons: o?.denyReasons,
      }),
    buyerModel,
    persist: pool ? run => upsertRun(pool, run) : undefined,
    sendText: async (fromCtx, to, text) => {
      await mayStillWrite(fromCtx, to)
      await withClient(fromCtx, c =>
        sendWithAddressBook(c as unknown as SendingClient, to, text)
      )
    },
    sendMedia: async (fromCtx, to, url, caption) => {
      await mayStillWrite(fromCtx, to)
      await withClient(fromCtx, async c => {
        try {
          await sendFileWithAddressBook(
            c as unknown as SendingClient,
            to,
            { kind: 'photo', url },
            caption
          )
        } catch {
          // Telegram would not fetch the file (size, type): the link still reaches her.
          await sendWithAddressBook(c as unknown as SendingClient, to, url)
        }
      })
    },
  }
}

export const CRM_DUET_TOOLS: AgentTool[] = [
  {
    name: 'crm_duet',
    description:
      'Диалог в Telegram: агент-продавец от сессии владельца продаёт функции ' +
      'бота подключённому продавцу в роли нового покупателя, контент — ' +
      'для её игры «Лила Чакра»; за покупателя отвечает модель от её сессии. Только для владельца; ' +
      'идёт в фоне, вернёт id — статус: crm_duet_status. Без dry_run=false — пробный, без отправки. ' +
      'Настоящий прогон пишет человеку только через модерацию (moderation_gate): ' +
      'пока CRM_AUTOSEND_ENABLED — не ровно "true" или автопилот выключен, строки остаются ' +
      'черновиками и прогон останавливается с причиной moderation_gate_closed.',
    parameters: {
      type: 'object',
      properties: {
        buyer: {
          type: 'string',
          description: 'Telegram ID покупателя',
        },
        turns: {
          type: 'number',
          description: `Пар реплик продавец→покупатель (1–${TURNS_MAX}, по умолчанию ${TURNS_DEFAULT})`,
        },
        dry_run: {
          type: 'boolean',
          default: true,
          description: 'false — настоящий, только после «да» владельца',
        },
      },
      required: ['buyer'],
      additionalProperties: false,
    },
    async handler(args: Record<string, any>, ctx?: ToolContext) {
      requireOwner(ctx)
      /*
       * A real run writes from two real accounts (up to TURNS_MAX*2 lines
       * plus files). It takes an explicit dry_run:false; anything else --
       * missing, null, a string -- is a dry run, so a model that forgot the
       * owner's yes sends nothing.
       */
      const dryRun = args.dry_run !== false
      // No default buyer: a run sends from a real person's session, so the
      // owner names that person every time.
      const buyer = String(args.buyer ?? '').trim()
      if (!buyer) throw new Error(NO_BUYER_REASON)
      if (!/^\d{5,15}$/.test(buyer))
        throw new Error('buyer должен быть числовым Telegram ID')
      const owner = String(ctx!.telegramId)
      if (buyer === owner)
        throw new Error('покупателем не может быть сам владелец')
      const buyerCtx = { ...(ctx ?? {}), telegramId: buyer } as ToolContext
      if (!(await isSeller(buyerCtx))) {
        throw new Error(
          `аккаунт ${buyer} не подключён в приложении — за покупателя может отвечать только ` +
            'тот, кто сам вошёл в свой Telegram в мини-аппе'
        )
      }
      /*
       * The buyer is a real person on the other end of the owner's account.
       * One who switched the owner's assistant off is not written to by a
       * duet either; a dry run sends nothing and stays allowed.
       */
      if (!dryRun) {
        const reach = await assistantMayReach(
          { ...ctx!, sellerSweep: true },
          buyer
        )
        if (!reach.ok) throw new Error(reach.why)
      }
      const running = [...runs.values()].find(r => r.state === 'running')
      if (running) {
        return {
          started: false,
          duet_id: running.id,
          reason: 'уже идёт дуэт',
          run: running,
        }
      }
      const turns = Math.min(
        TURNS_MAX,
        Math.max(1, Math.floor(Number(args.turns) || TURNS_DEFAULT))
      )
      const run: DuetRun = {
        id: `duet-${Date.now().toString(36)}`,
        buyer,
        owner,
        turns,
        dry_run: dryRun,
        state: 'running',
        started_at: new Date().toISOString(),
        transcript: [],
        coverage: {},
        paid_calls: 0,
        media_sent: 0,
        violations: [],
        voice_flags: [],
      }
      runs.set(run.id, run)
      lastRunId = run.id
      const deps = await liveDeps(ctx!.pool as RunsPool)
      // The first row goes in before the loop starts, so a status read from
      // another process (or after a deploy) already sees the run.
      await save(deps, run)
      void runDuet(run, ctx!, deps).then(async r => {
        if (r.dry_run) return
        try {
          await deps.sendText(ctx!, 'me', reportOf(r))
        } catch (e) {
          console.warn(
            `[duet] report not delivered: ${String(e).slice(0, 120)}`
          )
        }
      })
      return {
        started: true,
        duet_id: run.id,
        buyer,
        turns,
        dry_run: run.dry_run,
        hint: run.dry_run
          ? 'пробный прогон: в Telegram ничего не уходит, транскрипт — crm_duet_status. ' +
            'Настоящий запуск — dry_run=false, и только после того, как владелец в чате ' +
            'сказал «да» именно на этот запуск'
          : 'статус и транскрипт — crm_duet_status; отчёт придёт в Избранное владельца',
      }
    },
  },
  {
    name: 'crm_duet_status',
    description:
      'Состояние дуэта продавец↔покупатель: транскрипт, какие инструменты вызвал продавец ' +
      '(ok/сбой), сколько файлов отправлено и платных генераций сделано. Без id — последний запуск.',
    parameters: {
      type: 'object',
      properties: {
        duet_id: { type: 'string', description: 'id из ответа crm_duet' },
      },
      additionalProperties: false,
    },
    async handler(args: Record<string, any>, ctx?: ToolContext) {
      requireOwner(ctx)
      const run = await findRun(
        ctx!.pool as RunsPool,
        String(ctx!.telegramId),
        args.duet_id ? String(args.duet_id) : null
      )
      if (!run) return { found: false, hint: 'дуэт ещё не запускался' }
      const view = viewOf(run)
      return { found: true, run: view, report: reportOf(view as DuetRun) }
    },
  },
  {
    name: 'crm_duet_runs',
    description:
      'Список своих прогонов дуэта (done/running/failed/lost, покрытие, нарушения). ' +
      'Транскрипт — через crm_duet_status {duet_id}.',
    parameters: {
      type: 'object',
      properties: {
        buyer: { type: 'string', description: 'Telegram ID клиента' },
        limit: { type: 'number', description: 'По умолчанию 10, максимум 50' },
      },
      additionalProperties: false,
    },
    async handler(args: Record<string, any>, ctx?: ToolContext) {
      await requireSeller(ctx)
      const owner = String(ctx!.telegramId)
      const buyer =
        args.buyer == null || args.buyer === ''
          ? null
          : String(args.buyer).trim()
      if (buyer !== null && !/^\d{5,15}$/.test(buyer))
        throw new Error('buyer должен быть числовым Telegram ID')
      const limit = Math.min(
        50,
        Math.max(1, Math.floor(Number(args.limit) || 10))
      )
      const rows = await listRuns(ctx!.pool as RunsPool, owner, buyer, limit)
      const seen = new Set(rows.map(r => r.id))
      // Runs of this process that the table has not seen yet (or a base
      // without the table) still show up, from the cache.
      const cached = [...runs.values()].filter(
        r =>
          r.owner === owner && !seen.has(r.id) && (!buyer || r.buyer === buyer)
      )
      const all = [...rows, ...cached]
        .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
        .slice(0, limit)
      return { runs: all.map(r => summaryOf(r)) }
    },
  },
]
