import { logger } from '@/utils/logger'
import type { Telegraf } from 'telegraf'
import type { MyContext } from '@/interfaces'
import { спроситьАгента, recordTurns, type ОтветАгента } from './trinityAgent' // cyrillic-ok: pre-existing identifiers
import { wasStoppedByOwner } from './agentStop'
import {
  proposalCard,
  rememberCard,
  cardLeadOf,
  peekCardLead,
} from './telegramProposals'
import {
  SWEEP_HEAD,
  SWEEP_RULES,
  SWEEP_TAIL,
  SWEEP_WORTH,
  SWEEP_WHY,
  SYNTAX,
  parseSweepArgs,
  filterRows,
  itemsFromRows,
  itemsFromChats,
  scopedPrompt,
  faceOfItem,
  itemMarker,
  progressLine,
  presetOf,
  PRESET_CAPS,
  PRESET_NOTES,
  type ScopeItem,
} from './crmSweepScope'
import {
  cardMenuRows,
  hubRows,
  autopilotButton,
  autopilotSentKeyboard,
} from '@/navigation/helpers/crmMenu'
import { takeModeratedAutoSend, autopilotState } from './crmAutopilot'
import { confirmProposal } from './telegramProposals'
import {
  buildPlanText,
  planKeyboard,
  planDue,
  planFingerprint,
  planMarker,
  localDayKey,
  isStale,
  PLAN_MARKER_PREFIX,
} from './crmPlan'
import { ADMIN_IDS_ARRAY } from '@/config'
import { fetchLeadRows, callTool } from './modelSwitch'
import { noteSweepToHive } from './hiveNote'
import { assistantAllowed } from './assistantOptOut'
import { Markup } from 'telegraf'
import { keepingTheMessage } from '@/helpers/telegramUserLink'

/**
 * THE SELLER THAT WORKS WITHOUT BEING ASKED.
 *
 * Every N minutes the bot runs one agent turn for the owner with a fixed
 * brief: refresh the correspondence memory, look at who is waiting or
 * warm, and prepare AT MOST ONE thing -- a reply, an offer, or a delivered
 * service. Whatever it prepares arrives in the owner's private chat as the
 * same card the owner would get by asking, with the same two buttons, from
 * the same bot -- so a press goes through the same confirm path. The agent
 * never sends anything itself; that rule does not change because nobody
 * was watching.
 *
 * Lives in the bot, not the render service, for one reason found the hard
 * way: the render service's bot token is not one of the farm's tokens, so
 * a card pushed from there would come from a bot whose buttons nobody
 * handles.
 */
export type Draft = NonNullable<ОтветАгента['proposal']> // cyrillic-ok: pre-existing identifiers

export interface SweepDeps {
  ask: (
    telegramId: string,
    text: string,
    o?: { faceOf?: string; signal?: AbortSignal }
  ) => Promise<ОтветАгента> // cyrillic-ok: pre-existing identifiers
  ingest: (telegramId: string) => Promise<unknown>
  push: (
    telegramId: string,
    draft: Draft,
    opts?: { because?: string }
  ) => Promise<void>
  record?: (
    telegramId: string,
    turns: Array<{ role: 'user' | 'assistant'; content: string }>
  ) => Promise<unknown>
  /**
   * The crm_leads rows, fetched by the sweep itself (see LOOK FIRST in
   * sweepOnce). Absent: the model is asked to look, as before.
   */
  leads?: (telegramId: string) => Promise<Array<Record<string, unknown>>>
  /**
   * Fetch a few missing profile photos, so the queue's face ordering has
   * something to order by. Optional and best-effort: absent or failing, the
   * sweep runs exactly as it did.
   */
  faces?: (telegramId: string) => Promise<unknown>
  now?: () => number
  /**
   * Is a card already waiting for this owner, and until when.
   *
   * Asked ONLY when this process has no memory of pushing one -- which is
   * exactly the state a deploy leaves behind. Null means "nothing waiting";
   * a thrown error or an unreachable render means the answer is unknown, and
   * unknown must not be read as "nothing", so the caller keeps the old timer
   * instead of drawing over a card it failed to see.
   */
  pendingCard?: (
    telegramId: string
  ) => Promise<{ expiresAt: number } | null | undefined>
  /**
   * CAN A CARD REACH THIS OWNER AT ALL.
   *
   * Production 2026-09-26: a seller who never opened the carrier bot was
   * swept for 107 s, a model turn wrote a card, and Telegram answered
   * "400: chat not found" at the last step -- filed as `failed`, paged as
   * an ERROR, and repeated every half hour. A bot can only write to somebody
   * who pressed /start in it, which is knowable before any of that work.
   * False means no bot the process holds can write to this owner; unknown
   * (a network error) must read as true, so a flapping network does not
   * silence a seller. Absent: the sweep runs as before.
   */
  reach?: (telegramId: string) => Promise<boolean>
}

/**
 * HOW LONG IT TOOK, BECAUSE IT WAS ALREADY BEING MEASURED AND THROWN AWAY.
 *
 * The Inngest step wrapped the call in `Date.now()` and returned `ms` in its
 * outcome -- into a payload nothing reads. The log line that IS read carried
 * did/why/owner and no duration, and the journal carried none either. So the
 * one number that answers "is the 180 s model budget tight" existed, was
 * computed every half hour, and was unavailable to anybody asking.
 *
 * Measured 16.09.2026 the only way left -- the gap between a cron tick and
 * its journal entry -- the median sweep ran 117 s. That estimate covers the
 * whole sweep, not the model turn the budget applies to, which is exactly why
 * guessing a new budget from it would have been the wrong move.
 */
export type SweepOutcome = (
  | { did: 'idle'; why: string }
  | { did: 'held'; why: string }
  | { did: 'card'; why: string; id: string }
  | { did: 'busy'; why: string }
  | { did: 'failed'; why: string }
  /**
   * THE PROVIDER WAS BUSY, SO THE CLIENT WAITS FOR THE NEXT TICK.
   *
   * A rate limit, a quota, a provider that never spoke, or a chain of flash
   * models that only talked (see `deferralOf`). Nothing reached anybody and
   * the next tick asks again, so this is not the seller being broken -- but it
   * is not silent either: it has its own journal kind and its own streak.
   */
  | { did: 'deferred'; why: string }
  /**
   * THE OWNER ENDED IT HIMSELF, and that is not a failure.
   *
   * Without its own state a stop arrives as `failed`, which pages him about
   * something he just did -- and counts against the sweep's failure figure,
   * which exists to show when the seller is broken.
   */
  | { did: 'stopped'; why: string }
) & {
  ms?: number
  /**
   * Which model wrote the turn, as `provider/model` from the render's event
   * stream (the last provider event wins). Absent when no model turn ran --
   * a crm_leads idle, a hold -- or the render did not say.
   */
  model?: string
}

/** The answering model as an outcome field, or nothing when the render did not name one. */
function modelOf(answer: { provider?: string }): { model?: string } {
  return answer.provider ? { model: answer.provider } : {}
}

/** The brief. One proposal at most, nothing sent, memory first. */
export const SWEEP_PROMPT =
  SWEEP_HEAD + SWEEP_RULES + SWEEP_WORTH + SWEEP_WHY + SWEEP_TAIL

/** How long a pushed card keeps the next sweep from evicting it. */
export const HOLD_MS_DEFAULT = 120 * 60_000
/**
 * A card made by a PRESS is held only as long as the render keeps the draft
 * alive (ten minutes): the owner is at the keyboard and a stale hold would
 * answer "held" to somebody who just asked. The timer keeps the long hold.
 */
export const MENU_HOLD_MS = 10 * 60_000

export interface SweepOpts {
  holdMs?: number
  /** The brief; the generic one when absent. */
  prompt?: string
  /** false: skip the memory refresh (a scoped item after the first). */
  ingest?: boolean
  /** The user-turn marker written to the transcript. */
  label?: string
  /**
   * The one person a scoped turn works for (crmSweepScope.ts faceOfItem):
   * the render draws people from THEIR face in it, never the owner's.
   */
  faceOf?: string
  /**
   * THE OWNER'S STOP, CARRIED INTO THE TURN.
   *
   * A sweep started from a button is the one the owner watches, and it is the
   * one he may want to end. The signal goes all the way to `спроситьАгента`,
   * which turns an abort from here into `STOPPED_BY_OWNER` -- final, never
   * replayed (issue #2721).
   */
  signal?: AbortSignal
}
/** The render's ingest tool may walk dozens of dialogs; it is not quick. */
export const INGEST_TIMEOUT_MS = 170_000
/*
 * A SHORT DEADLINE, BECAUSE THIS QUESTION IS NOT THE WORK.
 *
 * Asked once per process, before anything is spent, to learn whether a card
 * is already waiting. If the render cannot answer in fifteen seconds the
 * sweep proceeds on its old timer rather than burning a tick on the question
 * -- the answer is worth a lot, but not a whole half-hour.
 */
const PENDING_CARD_TIMEOUT_MS = 15_000

/*
 * HOW LONG AN UNPRESSED CARD KEEPS ITS PERSON OUT OF THE QUEUE.
 *
 * A day: long enough that the owner is not shown the same face twice between
 * two sleeps, short enough that somebody who genuinely is the best candidate
 * comes back tomorrow rather than being dropped.
 *
 * Deliberately NOT tied to the card's twelve-hour life. A card dying is not
 * the owner saying "ask me again" -- it is the same silence that put the
 * person here, and re-offering the moment it expires is what produced
 * seventeen cards for one person in four days.
 */
const COLD_MS = 24 * 60 * 60_000

/*
 * HOW OFTEN A HOLDING SELLER SAYS IT IS ALIVE.
 *
 * Six hours: four lines a day at most, against a journal that gets dozens of
 * events in a busy hour -- rare enough that it is not noise, frequent enough
 * that a gap of a working day means something is wrong rather than quiet.
 *
 * Deliberately not tied to the hold itself, which grows from two hours to
 * twenty-four: the point is a steady pulse, and a pulse that slows down
 * exactly when the silence gets longest would be the least useful shape.
 */
const HEARTBEAT_MS = 6 * 60 * 60_000

/**
 * Is it time for a holding seller to say out loud that it is alive?
 *
 * A separate function because the alternative is a condition buried in the
 * tick, reachable only by standing up a bot, a queue and a clock -- and a
 * rule nobody can test cheaply is a rule that drifts. `0` means it has never
 * spoken, which must count as due: the first hold after a restart is exactly
 * when somebody is wondering.
 */
export function heartbeatDue(lastAliveAt: number, now: number): boolean {
  if (!lastAliveAt) return true
  return now - lastAliveAt >= HEARTBEAT_MS
}

/*
 * ONE HOLD PER SELLER, NOT ONE FOR EVERYBODY.
 *
 * These were three module-level variables, and ADMIN_IDS names more than one
 * person. `runProactiveTickAll` walks every connected seller inside a single
 * tick, so the FIRST of them to get a card set `lastPushAt` -- and every other
 * seller was answered `held` for the next two hours, about a card they cannot
 * see and cannot press. `running` did the same for `busy`.
 *
 * Production, 2026-09-16 07:02:19, two lines in one second:
 *
 *   [crm-proactive] sweep {"did":"card"}
 *   [crm-proactive] sweep {"did":"held","why":"карточка ещё ждёт нажатия"}
 *
 * That is two sellers in one tick: one served, one refused on the other's
 * card. main has already keyed the FAILURE streak by owner (#2448); this is
 * the same correction for the state that decides whether a sweep runs at all.
 */
interface SweepState {
  running: boolean
  runningSince: number
  lastPushAt: number
  ingestFailStreak: number
  /** Cards pushed to this owner that no press has answered. */
  unpressed: number
  /**
   * When this owner's seller last said out loud that it is alive.
   *
   * A hold writes nothing, which is right for noise and wrong for doubt: a
   * seller holding a card and a seller whose cron died are the same silence.
   * Measured 16.09.2026: four hours and thirteen minutes of nothing, and the
   * only way to judge it was arithmetic over a backoff cap.
   */
  lastAliveAt: number
  /**
   * People whose card was drawn and NOT pressed, with when it was drawn.
   *
   * Measured 16.09.2026: 56 cards over four and a half days went to ten
   * people, and three of them took thirty-seven. Not a targeting defect --
   * the top of the work queue is exactly who gets cards, because those three
   * write every day and stay at the top of every tick. So the owner was shown
   * the same three faces again and again, and pressed none of them.
   *
   * A card that was not pressed is an answer of a kind. It does not mean
   * never -- it means not now, and the next tick is better spent on somebody
   * else. They come back after COLD_MS.
   */
  cold: Map<string, number>
  /**
   * The last card pushed to this owner: its id and the person it was for.
   *
   * Kept HERE rather than looked up through the card-to-lead memo in
   * telegramProposals, which expires on its own schedule -- fifteen minutes
   * on main today. The owner presses when he next picks up the phone, so a
   * clear that depends on that memo would essentially never fire, and the
   * person he DID answer would stay out of the queue for a day.
   */
  lastCard: { id: string; lead: string } | null
  /**
   * When the card this owner is holding stops being pressable, as the render
   * itself reported it. 0 when no card is waiting.
   *
   * Not computed here on purpose: the lifetime belongs to the queue that
   * enforces it, and a second copy of that number on this side of the wire
   * would keep answering after somebody changed the first one.
   */
  cardDiesAt: number
}

// owner-scope: the key IS the owner
const sweepState = new Map<string, SweepState>()

function stateOf(owner: string): SweepState {
  const key = String(owner)
  let st = sweepState.get(key)
  if (!st) {
    st = {
      running: false,
      runningSince: 0,
      lastPushAt: 0,
      ingestFailStreak: 0,
      unpressed: 0,
      lastAliveAt: 0,
      cardDiesAt: 0,
      cold: new Map(),
      lastCard: null,
    }
    sweepState.set(key, st)
  }
  return st
}

/*
 * A CARD NOBODY PRESSES COSTS MONEY, SO ASK LESS OFTEN.
 *
 * Measured in the hive journal on 2026-09-16: forty-one photo drafts in five
 * days carried the line "the picture was made, but not sent" -- two cards in
 * three were images the provider had already billed us for, replaced unseen.
 * Preparing them at the same rate into the same silence is the expensive half
 * of that.
 *
 * So the hold grows once an owner has left three in a row unanswered: two
 * hours, then four, eight, sixteen, capped at a day. A single press resets it
 * -- the backoff is about silence, not about punishment, and an owner who
 * comes back gets the next card at the next tick.
 */
export const UNPRESSED_BEFORE_BACKOFF = 3
export const BACKOFF_CAP_MS = 24 * 60 * 60_000

export function holdFor(unpressed: number, base = HOLD_MS_DEFAULT): number {
  const over = Math.max(
    0,
    Math.trunc(unpressed) - (UNPRESSED_BEFORE_BACKOFF - 1)
  )
  if (over === 0) return base
  return Math.min(base * 2 ** over, BACKOFF_CAP_MS)
}
/*
 * A SWEEP THAT NEVER CAME BACK IS NOT "BUSY" (CRM audit 2026-09-12, P1 #3).
 *
 * The `running` flag was cleared only by `finally`; a history fetch that
 * hangs without a FIN kept it set forever, and every later tick answered
 * `busy` -- logged as info, skipped by the hive note. So anything older than
 * the longest HONEST sweep is a hang: the flag is released with an error in
 * the log and the tick proceeds.
 *
 * THE ARITHMETIC, RECOMPUTED 2026-09-16. This comment used to read "ingest
 * (170 s) plus two model calls (2 x 180 s)" = 530 s, and the ten-minute
 * ceiling was set from it. That sum went stale twice over:
 *
 *   ingest           INGEST_TIMEOUT_MS      170 s  (crm_ingest_chats)
 *   faces            FACES_TIMEOUT_MS        60 s  (crm_client_avatars, 24.09)
 *   crm_leads        TOOL_TIMEOUT_MS        170 s  (modelSwitch, added later)
 *   model turn       TURN_CEILING_MS        420 s  (trinityAgent)
 *   one retry        TURN_CEILING_MS        420 s  (ONE per sweep, shared by
 *                                                  the transport retry, the
 *                                                  no-tools retry and the
 *                                                  abort -- see the budget
 *                                                  below)
 *                                          ------
 *                                          1240 s = 20 min 40 s
 *
 * An honest but slow sweep therefore tripped a ten-minute check, which pages
 * ("sweep stuck, releasing the flag") and then FALLS THROUGH to start a
 * second concurrent sweep -- a false alarm that also doubles the work.
 *
 * IT WENT STALE TWICE MORE, AND THE SECOND TIME WAS NOT MINE ALONE.
 *
 * The faces step (24.09.2026) added sixty seconds to a sum that was already
 * wrong: the model turn is bounded by TURN_CEILING_MS, which is 420 s and
 * has been for some time, while this table still said 180. Nothing in the
 * sweep sets a deadline of its own on the ask -- it catches the abort the
 * agent's own ceiling raises -- so the honest worst case was never 880 s.
 * A number kept by hand goes stale in the direction nobody is watching.
 *
 * Twenty-two minutes clears 1240 s with room for the push, and
 * `theSweepCeilingCoversItsSteps` RECOMPUTES the sum from the constants
 * themselves, so a step added here without a row in this table fails a test
 * instead of re-arming a false alarm months later.
 */
export const STUCK_SWEEP_MS = 22 * 60_000
/*
 * MEMORY THAT STOPPED REFRESHING IS A FAILURE, NOT A WARNING (P1 #4).
 *
 * A revoked MTProto session is a permanent state, not a FLOOD_WAIT: the
 * render throws every time, the bot used to warn every time and sweep on
 * memory frozen at the moment the session died -- for months, silently.
 * The first two failures still sweep on stale memory (a hiccup must not
 * silence a person who waited since yesterday); the third in a row and
 * every one after it is reported as `failed`, which reaches the owner
 * through the alert channel and the hive journal with the reconnect hint.
 */
export const INGEST_FAILURES_BEFORE_FAILED = 3

/**
 * `[[Подпись|tg_send]]` -- the whole answer is one button marker whose id is
 * a tool's name (or a word from the brief). Seen in production 2026-09-08,
 * -09 and -10 with crm_leads, no_one_available, reply, can and tg_send.
 * Returns the name, or null when the answer is anything else.
 */
export function namedToolInsteadOfCalling(text: string): string | null {
  const m = new RegExp('^\\[\\[[^\\]|]*\\|([\\w:-]+)\\]\\]$').exec(text.trim())
  return m ? m[1] : null
}

/** Appended to the brief for the one retry after a no-tools answer. */
export const SWEEP_RETRY_NOTE =
  ' ВНИМАНИЕ: предыдущий ответ отклонён — ты не вызвал ни одного инструмента. ' +
  'Шаг 1 (crm_leads) обязателен ВСЕГДА, даже чтобы ответить «тихо»: без него ' +
  'ответ не засчитывается. Маркеры вида [[Подпись|...]] здесь не работают — ' +
  'не пиши их. Сначала вызови crm_leads, потом ответь одной строкой.'

/** The retry note when the sweep already fetched the candidates itself. */
export const SWEEP_RETRY_NOTE_LOOKED =
  ' ВНИМАНИЕ: предыдущий ответ отклонён — ты не вызвал ни одного инструмента. ' +
  'Кандидаты уже даны выше, crm_leads вызывать не нужно. Возьми первого с next не wait, ' +
  'вызови по нему crm_lead_context и подготовь ровно одно действие. ' +
  'Маркеры вида [[Подпись|...]] здесь не работают — не пиши их.'

/** How many rows the sweep hands to the model; the brief says "limit 5". */
export const LOOK_LIMIT = 5

/** A row that is worth a turn: somebody whose forecast step is not "wait". */
export const isDue = (c: Record<string, unknown>): boolean =>
  typeof c.next === 'string' && c.next !== '' && c.next !== 'wait'

/**
 * The candidates, appended to the brief so step 1 is already done. One line
 * per row, the fields the brief reasons about; nothing else from the row.
 */
export function leadsNote(
  rows: Array<Record<string, unknown>>,
  cold: ReadonlySet<string> = new Set()
): string {
  /*
   * THE ONES ALREADY OFFERED GO LAST, AND THE BRIEF SAYS SO.
   *
   * Step 2 of the brief is "take the FIRST whose next is not wait", so the
   * order of these lines IS the choice. Moving a person the owner did not
   * press to the end of the list is therefore the whole mechanism -- no new
   * instruction to follow, nothing for the model to weigh.
   *
   * They are moved, never dropped. If every candidate has been offered
   * before, the list is the same list in the same order and the sweep works
   * exactly as it did: silence about everybody is not a reason to go quiet.
   */
  /*
   * AND THE SAME MECHANISM FOR THE FACE.
   *
   * The sweep's first action is a PORTRAIT, drawn from the person's own
   * face. A candidate whose face nobody holds turns the entire sweep into
   * "please send me a photo" -- the weakest card there is, and by the rule
   * three lines up a weak card DISPLACES the next one. Meanwhile somebody
   * further down, whose face is right there, gets nothing.
   *
   * So a known face comes first. Nothing new for the model to weigh: the
   * order IS the choice, exactly as with the cold ones.
   *
   * WHAT THIS MUST NOT BECOME. `face` has two values, 'yes' and 'unknown',
   * and 'unknown' means NOBODY HAS LOOKED -- not "no photo". Demoting for it
   * would bury people over a fact never checked, so unknown keeps its place
   * among its equals; only a known face is promoted above it. A queue that
   * has never been looked at is therefore the queue it always was.
   *
   * The cold rule still wins: somebody whose card was ignored stays last,
   * face or no face. Being ignored is about the owner's attention, which is
   * the scarce thing here.
   */
  const hasFace = (c: Record<string, unknown>) => String(c.face ?? '') === 'yes'
  const warm = rows.filter(c => !cold.has(String(c.lead ?? '')))
  const ordered = [
    ...warm.filter(hasFace),
    ...warm.filter(c => !hasFace(c)),
    ...(cold.size === 0
      ? []
      : rows.filter(c => cold.has(String(c.lead ?? '')))),
  ]
  const lines = ordered.slice(0, LOOK_LIMIT).map(c => {
    const who = c.display
      ? `${String(c.display)} (${String(c.lead ?? '')})`
      : String(c.lead ?? '')
    const seen = cold.has(String(c.lead ?? ''))
      ? ' — ему уже готовили карточку, её не нажали'
      : ''
    // Said plainly, so the model does not read a missing face as "no photo".
    const face = hasFace(c) ? ' — лицо есть' : '' // cyrillic-ok: brief copy
    return `- ${who}: next=${String(c.next ?? '')}${face}${seen}`
  })
  return (
    ' ШАГ 1 УЖЕ ВЫПОЛНЕН: crm_leads вернул ' +
    `${rows.length} кандидат(ов), первые ${lines.length}:\n` +
    lines.join('\n') +
    '\nНачинай с шага 2 (crm_lead_context по первому, у кого next не wait).'
  )
}

// The field holding the tool names has a Russian identifier on the existing
// type. Read through a string key: a literal is allowed where an identifier
// is not, and it keeps the callers free of a suppression marker that prettier
// would move off its line.
function toolsOf(answer: ОтветАгента): string[] {
  // cyrillic-ok: pre-existing identifiers
  return (
    (answer as unknown as Record<string, string[] | undefined>)[
      'инструменты'
    ] ?? []
  )
}

/**
 * Consecutive failed sweeps, for the alert channel. The first failure and
 * every sixth after it (three hours at the default cadence) go out as errors;
 * the ones between are warnings, so a stuck model is reported, not
 * broadcast twice an hour. Recovery is logged once, with the count. THAT RULE
 * IS UNCHANGED -- it is the part of this function that works.
 *
 * WHAT THE COUNT MEANT BEFORE, AND WHY IT WAS A LIE (production 2026-09-16).
 *
 * The owner's phone showed
 *
 *   09:00:29 [ERROR] sweep FAILED {"why":"terminated","consecutive":1}
 *   09:01:15 [WARN]  sweep FAILED {"why":"terminated","consecutive":2}
 *
 * and read as "it failed, then failed again". It was not: `runProactiveTickAll`
 * sweeps the sellers of ONE tick in turn (the owner, then @playom), and a
 * single module-level counter shared by all of them turned two people failing
 * once each into one person failing twice. The count is now kept PER SELLER,
 * so it answers the question the owner is actually asking -- how long has THIS
 * account been broken.
 *
 * Two smaller lies went with it:
 *   - `held` and `busy` reset the streak. Nothing was attempted in either:
 *     a card is still waiting, or a run overlapped. Clearing a week-long
 *     outage because a card sat unpressed -- and printing "sweep recovered"
 *     to say so -- is a false all-clear. They no longer touch the streak.
 *   - the counter is process memory, so the first failure after any deploy is
 *     always `consecutive: 1` at ERROR. That cannot be fixed here, so the
 *     alert now says `sinceProcessStart: true` rather than implying history it
 *     does not have.
 */
const failStreaks = new Map<string, number>()
/**
 * Deferrals in a row, per seller. Kept apart from failures: a busy provider
 * is warn, and only every sixth in a row (three hours of half-hour ticks) is
 * an error -- the point where "busy" has become "down".
 */
const deferStreaks = new Map<string, number>()
/** The key used when a caller does not name the seller. */
const NO_OWNER = '-'
export function reportSweepOutcome(
  r: SweepOutcome,
  owner?: string
): 'error' | 'warn' | 'info' {
  const key = owner ? String(owner) : NO_OWNER
  if (r.did === 'deferred') {
    const streak = (deferStreaks.get(key) ?? 0) + 1
    deferStreaks.set(key, streak)
    const level = streak % 6 === 0 ? 'error' : 'warn'
    logger[level]('[crm-proactive] sweep deferred: provider busy', {
      did: r.did,
      why: r.why,
      owner: key,
      ...(r.ms === undefined ? {} : { ms: r.ms }),
      consecutive: streak,
      sinceProcessStart: true,
    })
    return level
  }
  if (r.did === 'failed') {
    const streak = (failStreaks.get(key) ?? 0) + 1
    failStreaks.set(key, streak)
    const level = streak === 1 || streak % 6 === 0 ? 'error' : 'warn'
    logger[level]('[crm-proactive] sweep FAILED', {
      did: r.did,
      why: r.why,
      owner: key,
      ...(r.ms === undefined ? {} : { ms: r.ms }),
      ...(r.model ? { model: r.model } : {}),
      consecutive: streak,
      sinceProcessStart: true,
    })
    return level
  }
  // Nothing was attempted: not a recovery, not a failure, not evidence.
  if (r.did === 'held' || r.did === 'busy') {
    logger.info('[crm-proactive] sweep', {
      did: r.did,
      why: r.why,
      owner: key,
      ...(r.ms === undefined ? {} : { ms: r.ms }),
    })
    return 'info'
  }
  const had = failStreaks.get(key) ?? 0
  if (had) {
    logger.info('[crm-proactive] sweep recovered', {
      owner: key,
      afterFailures: had,
    })
    failStreaks.delete(key)
  }
  deferStreaks.delete(key)
  logger.info('[crm-proactive] sweep', {
    did: r.did,
    why: r.why,
    owner: key,
    ...(r.model ? { model: r.model } : {}),
    ...(r.ms === undefined ? {} : { ms: r.ms }),
  })
  return 'info'
}

/**
 * A press on the card -- either button -- frees the next sweep, and moves a
 * scoped sweep to its next person when the pressed card was the one it
 * waited for (a press on some other, older card frees the hold but does not
 * skip anybody).
 */
export function noteResolved(owner?: string, cardId?: string): void {
  // Whose hold to free is known from the press: a callback always carries the
  // person who pressed. Without one nothing is freed -- clearing every owner's
  // hold on an anonymous press is exactly the shared behaviour this replaces.
  if (owner) {
    const st = stateOf(String(owner))
    st.lastPushAt = 0
    st.unpressed = 0
    // The card is gone from the queue, so nothing is left to evict.
    st.cardDiesAt = 0
    /*
     * A PRESS TAKES THE PERSON OFF THE COLD LIST IMMEDIATELY.
     *
     * The list exists because silence about somebody is an answer. A press is
     * the opposite answer, and it arrives about a specific card -- so the
     * person behind that card becomes eligible again at once, rather than
     * waiting out a day that was meant for people the owner ignored.
     *
     * `peekCardLead` rather than `takeCardLead`: the follow-up after the press
     * consumes that entry itself, and consuming it here would leave the owner
     * without the person's buttons.
     */
    if (cardId) {
      const id = String(cardId)
      const lead =
        st.lastCard && st.lastCard.id === id
          ? st.lastCard.lead
          : peekCardLead(id)
      if (lead) st.cold.delete(String(lead))
      if (st.lastCard && st.lastCard.id === id) st.lastCard = null
    }
  }
  const s = owner ? scopes.get(String(owner)) : undefined
  if (!s || !s.waiting || s.inFlight) return
  if (s.waiting.kind === 'card') {
    if (cardId && cardId !== s.waiting.id) return
    s.cursor += 1
  }
  s.waiting = null
  s.lastActivityAt = Date.now()
  void advanceScope(String(owner))
}

/** For tests. */
export function resetProactiveForTests(): void {
  sweepState.clear()
  failStreaks.clear()
  deferStreaks.clear()
}

/** For tests: pretend THIS owner's sweep has been running since `since`. */
export function markRunningForTests(since: number, owner: string): void {
  const st = stateOf(owner)
  st.running = true
  st.runningSince = since
}

/**
 * A DEAD WIRE IS NOT A BAD ANSWER (production 2026-09-16).
 *
 * The owner's phone received one word, twice in two minutes: `terminated`.
 * Nothing in this repository ever writes that word -- it is undici's message
 * for one specific event, and the catch-all at the bottom of `sweepOnce`
 * copied it into `why` verbatim. Reproduced on node v22.22.0, which is what
 * the deploy runs:
 *
 *   socket dies mid-body      -> TypeError "terminated"
 *                                (cause "other side closed", UND_ERR_SOCKET)
 *   socket dies before headers-> TypeError "fetch failed"
 *   our own AbortController   -> DOMException "This operation was aborted"
 *
 * So `terminated` proves the render answered 200, began the NDJSON agent
 * stream, and then dropped the connection half-way through the body. The
 * sweep did NOT time out at the model (that is the third message) and the
 * model did not refuse. Told apart from "the model produced junk" because the
 * two deserve different words in the owner's alert, and because only this one
 * is worth a second attempt: when the wire dies nothing has been delivered to
 * anybody, so re-asking cannot double-send.
 */
/**
 * OUR OWN TIMEOUT, TOLD APART FROM EVERYTHING ELSE.
 *
 * The third line of the table above: an AbortController we armed ourselves
 * produces a DOMException whose name is `AbortError` and whose message is
 * "This operation was aborted". It is not a provider refusing and not a wire
 * dying -- it is the model taking longer than the budget we set.
 *
 * Measured in the hive journal, 2026-09-16, twice in one afternoon:
 *
 *   15:03:03  sweep-failed  one lead waiting (next=deliver), the sweep died at
 *                           the model turn: This operation was aborted
 *   15:35:15  sweep-failed  another lead waiting (next=reply), the same
 *
 * Each cost a waiting customer the full thirty minutes to the next tick, for a
 * turn that delivered nothing to anybody.
 */
export function isOurOwnAbort(e: unknown): boolean {
  const name = (e as { name?: unknown } | null | undefined)?.name
  if (name === 'AbortError' || name === 'TimeoutError') return true
  const message = e instanceof Error ? e.message : String(e ?? '')
  return /this operation was aborted|the operation was aborted/i.test(message)
}

export function isTransportDeath(e: unknown): boolean {
  const cause = (e as { cause?: { code?: unknown } } | null | undefined)?.cause
  const code = typeof cause?.code === 'string' ? cause.code : ''
  if (code.startsWith('UND_ERR_') || code === 'ECONNRESET' || code === 'EPIPE')
    return true
  const message = e instanceof Error ? e.message : String(e ?? '')
  // trinityAgent re-throws the raw undici failure wrapped in a sentence that
  // names the upstream and the call, so the bare `cause` no longer survives.
  // Match that sentence too, or the wrapper would make the retry unreachable.
  if (message.startsWith('the agent stream broke')) return true
  return (
    message === 'terminated' ||
    message === 'fetch failed' ||
    message === 'socket hang up'
  )
}

/**
 * A PROVIDER THAT WAS BUSY, TOLD APART FROM ONE THAT IS BROKEN
 * (production 2026-10-05, fifteen sweeps filed `failed` in one day).
 *
 * The render names every provider it tried, in its own words (provider.ts
 * `diagnose`, chat.ts `streamModel`): a rate limit, a quota, a timeout, or a
 * flash model that answered in words without calling a tool. Each of those
 * is gone by the next tick, and nothing reached anybody, so the client is
 * deferred to it rather than reported as an outage.
 *
 * Not here, on purpose: an empty key and a refused key. Only the owner can
 * fix those, so they stay `failed` and keep paging him. A chain where a busy
 * provider sat beside an empty key is deferred -- the busy one is the one
 * that answers next time -- and the empty key still shows in the reason.
 *
 * Deferring to the next tick instead of backing off inside the sweep is
 * deliberate: STUCK_SWEEP_MS is the sum of the sweep's own waits.
 */
const BUSY_MARKERS =
  /превышен лимит запросов|\b429\b|ResourceExhausted|rate.?limit|too many requests|\(таймаут\)/i // cyrillic-ok: the render's own reason text
const TALKED_MARKER = 'ответил словами, не вызвав ни одного инструмента' // cyrillic-ok: chat.ts reason text
export function deferralOf(message: string): string | null {
  if (!message) return null
  if (BUSY_MARKERS.test(message)) return 'провайдер занят' // cyrillic-ok: user-facing
  if (message.includes(TALKED_MARKER))
    return 'модель ответила словами, не вызвав инструментов' // cyrillic-ok: user-facing
  return null
}

/**
 * Who the tick already knew was waiting, for the alert. The no-tools branch
 * has said this since 2026-09-13; the catch-all said nothing at all, so a
 * transport death reached the owner without naming the customer it stranded.
 */
function waitingClause(looked: Array<Record<string, unknown>> | null): string {
  const due = looked?.find(isDue)
  return due
    ? `ждёт ${String(due.display ?? due.lead ?? '?')} (next=${String(due.next)}), `
    : ''
}

export async function sweepOnce(
  ownerId: string,
  deps: SweepDeps,
  opts: SweepOpts = {}
): Promise<SweepOutcome> {
  const startedAt = deps.now?.() ?? Date.now()
  // WHOSE sweep. Everything below reads and writes THIS seller's state.
  const st = stateOf(ownerId)
  if (st.running) {
    if (st.runningSince && startedAt - st.runningSince > STUCK_SWEEP_MS) {
      logger.error('[crm-proactive] sweep stuck, releasing the flag', {
        owner: String(ownerId),
        stuckForMs: startedAt - st.runningSince,
      })
    } else {
      return { did: 'busy', why: 'предыдущий обход ещё идёт' }
    }
  }
  st.running = true
  st.runningSince = startedAt
  /*
   * Hoisted out of the `try` ON PURPOSE: the catch-all at the bottom needs
   * them to say who was left waiting and where the sweep died. Before
   * 2026-09-16 both were inside, so the alert was a bare error message.
   */
  let looked: Array<Record<string, unknown>> | null = null
  let stage = 'подготовка'
  let transportRetried = false
  /*
   * ONE RETRY, FOR THE TWO FAILURES THAT DELIVERED NOTHING.
   *
   * A stream that died mid-body delivered nothing: no card was pushed, no
   * message was sent, the owner saw nothing. Re-asking is therefore the one
   * retry in this file that cannot double-send -- and it turns a thirty-minute
   * hole for a waiting customer into a few extra seconds.
   *
   * OUR OWN TIMEOUT JOINS IT, for exactly the same reason and not for a
   * general one. The abort fires inside the model turn, which is upstream of
   * `deps.push`: when it throws, nothing has reached anybody, so a second ask
   * cannot deliver twice. Twice on 2026-09-16 that cost a waiting customer the
   * full half hour. What is NOT retried stays unretried: a provider that
   * refuses, a model that answers junk, anything at or after the card.
   *
   * The budget is ONE PER SWEEP, shared by the main turn, the no-tools retry
   * and now the abort: a second one is not a hiccup, it is an outage, and it
   * must reach the owner as `failed` rather than be retried into silence. The
   * second attempt costs another turn of the same 180 s budget, which the
   * ten-minute ceiling above already accounts for.
   */
  /*
   * The face and the stop travel together, because both belong to THIS turn:
   * whose face a picture is drawn from, and whether the owner has ended it.
   */
  const face =
    opts.faceOf || opts.signal
      ? {
          ...(opts.faceOf ? { faceOf: opts.faceOf } : {}),
          ...(opts.signal ? { signal: opts.signal } : {}),
        }
      : undefined
  const ask = async (text: string): ReturnType<SweepDeps['ask']> => {
    try {
      return face
        ? await deps.ask(ownerId, text, face)
        : await deps.ask(ownerId, text)
    } catch (e) {
      const dead = isTransportDeath(e)
      const aborted = isOurOwnAbort(e)
      if (transportRetried || !(dead || aborted)) throw e
      transportRetried = true
      logger.warn(
        dead
          ? '[crm-proactive] agent stream died mid-body, asking once more'
          : '[crm-proactive] the model turn ran past its budget, asking once more',
        {
          owner: ownerId,
          upstream: BASE,
          stage,
          error: e instanceof Error ? e.message : String(e),
        }
      )
      return face
        ? await deps.ask(ownerId, text, face)
        : await deps.ask(ownerId, text)
    }
  }
  try {
    const now = startedAt
    // A scoped run passes its own short hold; otherwise the wait grows with
    // the silence, because a card nobody presses was drawn at a real cost.
    const holdMs = opts.holdMs ?? holdFor(st.unpressed)
    if (st.lastPushAt && now - st.lastPushAt < holdMs) {
      return { did: 'held', why: 'карточка ещё ждёт нажатия владельца' }
    }
    /*
     * A LIVE CARD IS NOT A TIMER THAT RAN OUT.
     *
     * The queue keeps ONE draft per owner: a new card evicts the one waiting,
     * and the evicted one is not an empty slot -- it carries a picture that
     * was generated and paid for, and it leaves as `replaced` in the journal
     * with the line "картинка сделана, но не отправлена".
     *
     * The hold above is a timer, and a card outlives it: the backoff starts
     * at two hours while a draft is pressable for twelve. So the sweep came
     * back at the fourth hour, drew a second card, and destroyed the first --
     * not once, but every time the timer expired, for as long as the owner
     * did not press. Measured 16.09.2026 in production: four such lines in
     * one day, each one a picture bought and thrown away.
     *
     * Nothing was gained by it either. One card can wait at a time by design,
     * so the owner saw exactly one card before and after -- the difference is
     * only WHICH, and the newer one costs a generation.
     *
     * A scoped run (`opts.holdMs`) is exempt: the owner is present and asked
     * for that specific thing, and answering it is worth the eviction.
     */
    /*
     * MEMORY OF A PUSH DOES NOT SURVIVE A DEPLOY. THE QUEUE DOES.
     *
     * `st` lives in this process. A deploy erases it, and the very first tick
     * afterwards drew a card over one that was still pressable -- production
     * 16.09.2026, twenty minutes after the fix that was supposed to stop
     * exactly that. The guard was right; the thing it consulted was not.
     *
     * So when this process has no memory of a push, it ASKS -- once, because
     * from then on it remembers again. The read goes through the door that
     * already exposes a waiting card to a key holder (crm_summary), so it
     * adds no surface; the route that used to hand out a draft's TEXT was
     * removed on purpose and stays removed.
     *
     * An error is not an answer. If the question cannot be asked, the old
     * timer stands: holding forever on an unreachable render would be its own
     * outage, and drawing over a card because a request failed is the defect
     * this exists to stop.
     */
    if (opts.holdMs === undefined && !st.lastPushAt && deps.pendingCard) {
      try {
        const live = await deps.pendingCard(ownerId)
        const until = Number(live?.expiresAt)
        if (Number.isFinite(until) && until > now) {
          st.cardDiesAt = until
          logger.info('[crm-proactive] a card is already waiting, adopted', {
            owner: ownerId,
            untilIso: new Date(until).toISOString(),
          })
          // Decided HERE rather than left to the check below. Both would
          // behave the same, and that is the problem: a condition nothing can
          // observe cannot be tested, and a mutation run proved it -- taking
          // `until > now` out changed no outcome at all. Returning on the
          // spot makes this comparison the one that decides.
          return {
            did: 'held',
            why: 'карточка уже ждёт нажатия — новая стёрла бы её вместе с оплаченной картинкой',
          }
        }
      } catch (e) {
        logger.warn('[crm-proactive] could not ask whether a card waits', {
          owner: ownerId,
          error: e instanceof Error ? e.message : String(e),
        })
      }
    }
    if (opts.holdMs === undefined && st.cardDiesAt > now) {
      return {
        did: 'held',
        why: 'прошлая карточка ещё жива — новая стёрла бы её вместе с оплаченной картинкой',
      }
    }
    if (deps.reach && !(await deps.reach(ownerId).catch(() => true))) {
      return {
        did: 'held',
        why: 'карточке некуда прийти: владелец не открывал ни общего бота, ни своих — нужен /start в любом из них', // cyrillic-ok: owner-facing reason
      }
    }
    stage = 'обновление памяти'
    try {
      if (opts.ingest !== false) {
        await deps.ingest(ownerId)
        st.ingestFailStreak = 0
      }
    } catch (e) {
      st.ingestFailStreak += 1
      const error = e instanceof Error ? e.message : String(e)
      if (st.ingestFailStreak >= INGEST_FAILURES_BEFORE_FAILED) {
        return {
          did: 'failed',
          why: `память не обновляется ${st.ingestFailStreak} обхода подряд: ${error}. Если сессия Telegram истекла — переподключи её в профиле`,
        }
      }
      // Memory refresh is best-effort: a FLOOD_WAIT on ingest must not
      // silence a person who has been waiting since yesterday.
      logger.warn('[crm-proactive] ingest failed, sweeping on stale memory', {
        error,
        consecutive: st.ingestFailStreak,
      })
    }
    /*
     * AND WHILE THE SESSION IS STILL WARM, LOOK AT A FEW FACES.
     *
     * Yesterday the queue learned to put a known face first, because the
     * sweep's first action is a portrait and a candidate with no face turns
     * the whole sweep into "please send me a photo". What that change did
     * NOT fix, and this does: the face cache had exactly two writers -- the
     * CRM screen's batch and the agent's own crm_client_face. An owner who
     * never opens that screen has `unknown` against every name, so the
     * ordering sorted nothing and the seller went on asking people for
     * photos it could have fetched.
     *
     * A signal that depends on somebody opening a screen is not a signal.
     * The timer fills it instead -- a few people per sweep, never the whole
     * book, and never the model's decision (crm_client_avatars stays
     * DIRECT_CALL_ONLY: a sentence in a client's message must not be able
     * to open the owner's session in a loop).
     *
     * IT IS PLACED AFTER INGEST, NOT BECAUSE THE SESSION IS WARM. The first
     * version of this comment said that, and it was false: withClient hangs
     * up at the end of every tool call, so this batch opens its own cold
     * connection whatever precedes it. What the order actually buys is that
     * the memory this sweep works from is refreshed FIRST -- pictures must
     * never delay somebody's answer. The batch's own cost is bounded on its
     * side instead (crm-avatars.ts: the 200-dialog walk now happens only
     * when somebody in the batch has no username to resolve by).
     *
     * Best-effort, like ingest and for the same reason: a FLOOD_WAIT on
     * pictures must not silence somebody who has been waiting since
     * yesterday. No faces simply means the queue is ordered as it was.
     */
    if (deps.faces && opts.ingest !== false) {
      stage = 'лица' // cyrillic-ok: stage label read by the owner's alert
      try {
        await deps.faces(ownerId)
      } catch (e) {
        logger.warn('[crm-proactive] faces not fetched, order unchanged', {
          error: e instanceof Error ? e.message : String(e),
        })
      }
    }
    /*
     * LOOK FIRST, THEN ASK.
     *
     * Production 2026-09-09 22:14, after the retry above had been shipped:
     * both turns came back as `[[Подпись|crm_leads]]` -- the model wrote the
     * name of the tool instead of calling it, twice, and the sweep was filed
     * as failed with nobody knowing whether anyone was waiting. Step 1 of the
     * brief is a plain MCP call the bot can make itself. So it does: the rows
     * are fetched here, an empty or all-`wait` list is a real idle without a
     * model turn at all, and a non-empty list goes into the brief so the
     * model starts at step 2. Whether somebody is waiting is no longer a
     * question the model can answer wrongly by not asking it.
     *
     * The generic brief only: a scoped item (opts.prompt) chooses its own
     * candidate and does not read crm_leads. A failing fetch falls back to
     * the old path -- the model looks -- and says so in the log.
     */
    stage = 'crm_leads'
    if (deps.leads && !opts.prompt) {
      try {
        looked = await deps.leads(ownerId)
      } catch (e) {
        logger.warn(
          '[crm-proactive] crm_leads failed, the model looks itself',
          {
            error: e instanceof Error ? e.message : String(e),
          }
        )
      }
    }
    if (looked && !looked.some(isDue)) {
      return {
        did: 'idle',
        why: looked.length
          ? `crm_leads: ${looked.length} кандидат(ов), все next=wait`
          : 'crm_leads: кандидатов нет',
      }
    }
    // Only the still-cold ones: an entry older than COLD_MS is forgotten here
    // rather than swept elsewhere, so the map cannot outlive its meaning.
    const stillCold = new Set<string>()
    for (const [lead, at] of st.cold) {
      if (now - at < COLD_MS) stillCold.add(lead)
      else st.cold.delete(lead)
    }
    const brief =
      opts.prompt ??
      (looked ? SWEEP_PROMPT + leadsNote(looked, stillCold) : SWEEP_PROMPT)
    stage = 'ход модели'
    let answer = await ask(brief)
    /*
     * ONE SECOND CHANCE, WITH THE RULE SPELLED OUT.
     *
     * Production 2026-09-09, every thirty minutes from 11:54 to 15:04: the
     * model answered `[[Подпись|no_one_available]]` (or `|reply`) with zero
     * tool calls, and each sweep was filed as failed. The marker is the
     * button syntax the customer-facing prompt teaches; the model took step 4
     * of the brief ("nobody -> say quiet") as permission to skip step 1. A
     * second turn that names the missing call and disowns the marker is
     * cheap; a third would just be the same model in the same mood.
     */
    if (!toolsOf(answer).length && !answer.proposal) {
      stage = 'повторный ход модели'
      answer = await ask(
        brief + (looked ? SWEEP_RETRY_NOTE_LOOKED : SWEEP_RETRY_NOTE)
      )
    }
    // Only a turn that looked is worth remembering: a no-tools answer left
    // in the transcript teaches the next sweep to answer the same way.
    if (toolsOf(answer).length || answer.proposal) {
      void deps.record?.(ownerId, [
        { role: 'user', content: opts.label ?? '[проактивный обход продавца]' },
        { role: 'assistant', content: (answer.текст ?? '').slice(0, 2000) }, // cyrillic-ok: pre-existing identifiers
      ])
    }
    if (answer.proposal) {
      /*
       * A PERSON WHO SWITCHED THE ASSISTANT OFF GETS NO OUTREACH CARD.
       *
       * The render already hides them from crm_leads and refuses to prepare
       * a draft for them (render assistant-opt-out.ts). This is the bot's own
       * reading of the same row at the last door -- the owner's chat -- for a
       * draft made by a turn that started before the client said stop. An
       * unreadable row lets the card through: the render's refusal already
       * failed closed on it, and this check must not silence a whole seller.
       */
      const stopFor = cardLeadOf(answer.proposal as never)
      if (stopFor) {
        const reach = await assistantAllowed(ownerId, stopFor, {
          whenUnknown: 'allow',
        })
        if (!reach.allowed)
          return {
            did: 'idle',
            why: `${stopFor} попросил(а) выключить автоответы — карточку не рисую`,
          }
      }
      stage = 'карточка владельцу'
      /*
       * THE MODEL'S OWN LINE GOES ON THE CARD.
       *
       * The brief already demands one line about who this is for and why --
       * it is what the journal shows and what the alert quotes. It was never
       * shown to the person who has to decide, so the card named a recipient
       * and printed the words, and answered the owner's first question --
       * why this person, now -- nowhere.
       *
       * Carried from here rather than added as a tool parameter: the compact
       * tool kit has under a hundred characters of room before it stops
       * fitting a small model's window, and a `why` parameter costs eighty-
       * five. This line is already written, already paid for, and already
       * about exactly this.
       */
      await deps.push(ownerId, answer.proposal, {
        because: (answer.текст ?? '').trim(), // cyrillic-ok: pre-existing identifiers
      })
      // Whose card this was, so the next tick can offer somebody else. Taken
      // from the draft itself; a draft without a numeric lead marks nobody.
      const drawnFor = cardLeadOf(answer.proposal as never)
      if (drawnFor) {
        st.cold.set(String(drawnFor), now)
        st.lastCard = {
          id: String(answer.proposal.id),
          lead: String(drawnFor),
        }
      }
      st.lastPushAt = now
      // Taken from the card, never guessed: a proposal that arrived without
      // the instant leaves the guard off rather than inventing a deadline.
      st.cardDiesAt = Number(answer.proposal.expiresAt) || 0
      // Counted here, cleared by a press in noteResolved: the number IS the
      // run of cards this owner has left unanswered.
      st.unpressed += 1
      return {
        did: 'card',
        why: (answer.текст ?? '').slice(0, 200), // cyrillic-ok: pre-existing identifiers
        id: String(answer.proposal.id),
        ...modelOf(answer),
      }
    }
    /*
     * A SWEEP THAT CALLED NOTHING DID NOT LOOK.
     *
     * Step 1 of the brief is `crm_leads`. A turn that used no tools cannot
     * know whether anybody is waiting, so filing it as 'idle' states as a
     * decision something nobody checked -- the same shape as an empty search
     * reported as "nothing found".
     *
     * Measured in production on 2026-09-08: the model returned fifteen
     * characters, `[[Подпись|can]]`, with zero tool calls, and the sweep
     * recorded `did: idle, why: [[Подпись|can]]`. Read from the outside that
     * is "the seller looked and decided to wait". Nobody looked.
     *
     * The narrow half matters: a turn that DID call tools and then chose to
     * stay quiet is a real idle, and the brief asks for exactly that. Only the
     * no-tools case is a non-answer.
     */
    const toolNames = toolsOf(answer)
    if (!toolNames.length) {
      // With the rows in hand the failure is different in kind: somebody IS
      // waiting (the list had a due row) and nothing was prepared for them.
      const due = looked?.find(isDue)
      const text =
        (answer as unknown as Record<string, string | undefined>)['текст'] ||
        '(пусто)'
      // The model wrote a tool's name where a marker goes -- it named the
      // call instead of making it. Say that, and say WHICH model did it.
      const named = namedToolInsteadOfCalling(text)
      const who = answer.provider ? ` [модель ${answer.provider}]` : ''
      return {
        did: 'failed',
        why:
          (due
            ? `ждёт ${String(due.display ?? due.lead ?? '?')} (next=${String(due.next)}), `
            : '') +
          (named
            ? `модель написала имя инструмента ${named} вместо вызова${who}: `
            : due
              ? `модель ничего не подготовила и не вызвала инструментов${who}: `
              : `модель ответила, не вызвав ни одного инструмента — она не смотрела${who}: `) +
          text.slice(0, 160),
        ...modelOf(answer),
      }
    }

    return {
      did: 'idle',
      why: (answer.текст ?? 'тихо').slice(0, 200), // cyrillic-ok: pre-existing identifiers
      ...modelOf(answer),
    }
  } catch (e) {
    /*
     * THE ALERT MUST NAME SOMETHING (production 2026-09-16).
     *
     * This used to be `why: e.message`, and on the live deploy that produced a
     * push notification whose entire content was the word `terminated`: no
     * upstream, no stage, no customer. Meanwhile the no-tools branch twenty
     * lines above builds a sentence a human can act on. Same treatment here --
     * who was waiting, which step died, and, for a dropped connection, the
     * address that dropped it, because the fix for that one lives in another
     * service and the owner needs to know which.
     */
    const raw = e instanceof Error ? e.message : String(e)
    /*
     * The owner's own Stop, told apart before anything decides this was a
     * fault: a page about a button he pressed is the noise this project
     * spends most of its effort removing.
     */
    if (wasStoppedByOwner(raw))
      return { did: 'stopped', why: 'остановлено владельцем' } // cyrillic-ok: user-facing
    const dead = isTransportDeath(e)
    // A busy provider defers the client to the next tick (see deferralOf).
    const busy = dead ? null : deferralOf(raw)
    if (busy)
      return {
        did: 'deferred',
        why:
          waitingClause(looked) +
          `отложено до следующего обхода: ${busy} — ${raw}`.slice(0, 600), // cyrillic-ok: user-facing
      }
    return {
      did: 'failed',
      why:
        waitingClause(looked) +
        (dead
          ? `связь с агентом оборвалась на шаге «${stage}» — ${BASE} ответил и закрыл поток на полпути` +
            (transportRetried ? ' (и после повтора тоже)' : '') +
            `: ${raw}`
          : `обход упал на шаге «${stage}»: ${raw}`),
    }
  } finally {
    st.running = false
  }
}

/**
 * WHO IT WENT TO AND WHAT WAS SAID, IN ONE LINE.
 *
 * An automatic send that is not reported is a message the owner did not know
 * he sent. The line names the recipient the same way the card would, carries
 * the sweep's own reason when it has one, and shows the words -- cut, because
 * this is a receipt and not a second copy of the draft.
 */
export function autopilotSentLine(
  draft: Draft,
  opts: { because?: string } = {}
): string {
  const who = String(draft.display ?? '').trim() || draft.target
  const words = String(draft.what ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  const shown = words.length > 300 ? words.slice(0, 300) + '…' : words
  return (
    `🤖 Автопилот отправил — ${who}\n` + // cyrillic-ok: user-facing copy
    (opts.because ? `${opts.because}\n` : '') +
    (shown ? `\n${shown}` : '')
  )
}

/**
 * WHY THIS CARD IS WAITING, WHEN THE OWNER THOUGHT IT WOULD NOT.
 *
 * A card that arrives while AUTO is on is a small betrayal of the switch, and
 * until now it arrived without a word. Three reasons, and each one is a
 * DIFFERENT action for him:
 *
 *   - the window ended      -> turn it on again, if he still wants it;
 *   - today's budget is out -> nothing to do until tomorrow, and knowing that
 *                              is the difference between "broken" and "full";
 *   - this person is not on his list -> one tick, on the row in front of him.
 *
 * One sentence, at the top of the card he is already reading. No status page,
 * no notification of its own: the moment he is looking at the consequence is
 * the moment to say the cause.
 */
export function autopilotClosedLine(until: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return (
    `⏹ Автопилот кончился в ${p(until.getHours())}:${p(until.getMinutes())} — ` + // cyrillic-ok: user-facing copy
    'карточки снова ждут твоего нажатия.\n\n' // cyrillic-ok: user-facing copy
  )
}

export function autopilotCapLine(cap: number): string {
  return (
    `🤖 Автопилот включён, но сегодняшние ${cap} автоотправок уже потрачены — ` + // cyrillic-ok: user-facing copy
    'эта карточка ждёт тебя, а счёт обнулится завтра.\n\n' // cyrillic-ok: user-facing copy
  )
}

export function autopilotNotChosenLine(): string {
  return (
    '🤖 Автопилот включён для выбранных, а этот человек не отмечен — ' + // cyrillic-ok: user-facing copy
    'поставь ему галочку в списке клиентов, если хочешь, чтобы уходило само.\n\n' // cyrillic-ok: user-facing copy
  )
}

/** The one outcome that must not offer a second send. */
export function autopilotUnknownLine(draft: Draft): string {
  const who = String(draft.display ?? '').trim() || draft.target
  return (
    `⚠️ Автопилот: связь прервалась на отправке — ${who}. ` + // cyrillic-ok: user-facing copy
    'Не знаю, ушло сообщение или нет. Посмотри чат, прежде чем писать снова.' // cyrillic-ok: user-facing copy
  )
}

const autopilotSentMarkup = (lead: string | null) => autopilotSentKeyboard(lead)

/** The card, drawn by the bot into the owner's private chat. */
export async function pushCard(
  telegram: {
    sendMessage: (
      chatId: string,
      text: string,
      extra?: unknown
    ) => Promise<unknown>
    sendPhoto: (
      chatId: string,
      photo: string,
      extra?: unknown
    ) => Promise<unknown>
  },
  ownerId: string,
  draft: Draft,
  opts: Parameters<typeof proposalCard>[2] = {}
): Promise<void> {
  /*
   * AUTOPILOT: THE PRESS, GIVEN IN ADVANCE (services/crmAutopilot.ts).
   *
   * This is the ONE place a proactive card reaches the owner, so it is the
   * one place the switch is read. The budget is taken BEFORE the send and is
   * not given back on failure: a send whose outcome is unknown must count,
   * or a flapping network becomes an unbounded number of messages from his
   * account.
   *
   * A failure falls THROUGH to the card. The words were already written and
   * paid for; turning an automatic send that did not happen into silence
   * would lose them, and the owner would learn nothing.
   */
  /*
   * The card's recipient decides whether AUTO may take it: with the scope set
   * to `chosen`, only people the owner picked are written to by themselves.
   */
  /*
   * MODERATION GATE (owner 2026-12-08): every outgoing message to a contact
   * goes through moderation. The one auto-send authorization point now asks
   * the gate first -- spec src/spec/crm-autosend-moderation-gate.t27. The
   * gate is CLOSED by default: unless the environment switch says the exact
   * open word AND the owner's own autopilot answers yes, the call returns
   * false and the flow falls through to the card below -- the card with its
   * two buttons IS the moderation queue. An unknown database answer closes
   * the gate (fail-closed).
   */
  if (await takeModeratedAutoSend(ownerId, cardLeadOf(draft as never) ?? '')) {
    try {
      const r = await confirmProposal(ownerId, draft.id, draft.secret)
      if (r.ok) {
        /*
         * Written down, not just reported. The receipt below is for the owner
         * reading his chat now; this row is what answers "how much did it do
         * without me?" next week (hiveNote.ts noteForAutoSend). Fire and
         * forget, like every other note: a journal that is down must never
         * hold up a send that already happened.
         */
        void import('./hiveNote').then(m =>
          m.noteAutoSendToHive(ownerId, { lead: cardLeadOf(draft as never) })
        )
        /*
         * THE MESSAGE IS ALREADY IN THE CLIENT'S CHAT. Nothing below may turn
         * that into a card. Production, 2026-10-05 16:30 UTC: the receipt's
         * tg://user button was refused (BUTTON_USER_INVALID, a lead the bot
         * has never met), the throw reached the catch below, and the owner got
         * "Отправить?" for a draft already consumed -- pressing it answered
         * "already confirmed or expired" about a message that HAD gone.
         * So the receipt drops the shortcut when Telegram refuses it, and a
         * receipt that still fails is logged, never escalated into a card.
         */
        try {
          await keepingTheMessage(
            extra =>
              telegram.sendMessage(
                ownerId,
                autopilotSentLine(draft, opts),
                extra as never
              ),
            autopilotSentMarkup(cardLeadOf(draft as never)),
            { lead: cardLeadOf(draft as never) }
          )
        } catch (e) {
          logger.warn('[autopilot] sent, but the receipt did not arrive', {
            owner: ownerId,
            error: e instanceof Error ? e.message : String(e),
          })
        }
        return
      }
      logger.warn(
        '[autopilot] the automatic send did not go, showing the card',
        {
          owner: ownerId,
          unknown: Boolean(r.unknown),
          error: r.error ?? null,
        }
      )
      if (r.unknown) {
        /*
         * The one outcome a card must NOT follow: the request left and never
         * came back, so the message may already be in the client's chat. A
         * card here invites a second, duplicate send.
         */
        // Same rule as the receipt above: a refused shortcut must not fall
        // through to a card that invites the duplicate this branch prevents.
        try {
          await keepingTheMessage(
            extra =>
              telegram.sendMessage(
                ownerId,
                autopilotUnknownLine(draft),
                extra as never
              ),
            autopilotSentMarkup(cardLeadOf(draft as never)),
            { lead: cardLeadOf(draft as never) }
          )
        } catch (e) {
          logger.warn('[autopilot] outcome unknown, and the notice failed', {
            owner: ownerId,
            error: e instanceof Error ? e.message : String(e),
          })
        }
        return
      }
    } catch (e) {
      logger.warn('[autopilot] the automatic send threw, showing the card', {
        owner: ownerId,
        error: e instanceof Error ? e.message : String(e),
      })
    }
  }
  /*
   * THE SWITCH SITS ON THE CARD, because the card is where the press that
   * autopilot replaces is made. Read AFTER the take above: an owner whose
   * budget ran out for today sees "🤖 Автопилот" and pressing it starts a
   * fresh window, which is the honest answer to "why did it stop".
   */
  let auto = {
    on: false,
    until: null as Date | null,
    scope: 'all' as 'all' | 'chosen',
    cap: 0,
    left: 0,
  }
  try {
    const st = await autopilotState(ownerId)
    auto = {
      on: st.on,
      until: st.until ?? null,
      scope: st.scope,
      cap: st.left + st.sentToday,
      left: st.left,
    }
  } catch {
    // Unknown means off, and off is what the button already says.
  }
  const withSwitch = {
    ...opts,
    extraRows: [...(opts.extraRows ?? []), [autopilotButton(auto)]],
  }
  /*
   * A WINDOW THAT CLOSED SAYS SO, ON THE FIRST CARD AFTER IT.
   *
   * AUTO expires by itself -- that is the point of it -- and until now it
   * expired in silence: the owner set it for eight hours, went to sleep, and
   * the next morning a card was waiting with nothing to explain why. He reads
   * that as "it stopped working", which is the one impression a switch with an
   * end must never leave.
   *
   * Said here and not on a timer: this is the first moment a person is looking
   * at the consequence, and a line on the card costs no scheduler, no state
   * and no second place to forget.
   */
  const lead = cardLeadOf(draft as never) ?? ''
  const closed = await (async () => {
    if (!auto.on)
      return auto.until && auto.until.getTime() <= Date.now()
        ? autopilotClosedLine(auto.until)
        : ''
    // AUTO is on and this card is here anyway: say which of the two bounds
    // stopped it. The order matters -- a spent budget stops everybody, so it
    // is checked before the list.
    if (auto.left <= 0) return autopilotCapLine(auto.cap)
    if (auto.scope === 'chosen') {
      const { isAutopilotLead } = await import('./crmAutopilot')
      if (!(await isAutopilotLead(ownerId, lead)))
        return autopilotNotChosenLine()
    }
    /*
     * On, in budget, and the person is chosen -- so the send itself failed,
     * and the branch above already said so in the log and fell through to
     * this card. Nothing is added here: a second explanation would guess.
     */
    return ''
  })()
  const card = proposalCard(draft, true, withSwitch)
  // The press will want to know who this was for.
  rememberCard(draft as never)
  if (card.photo) {
    try {
      await telegram.sendPhoto(ownerId, card.photo, {
        caption: closed + card.text,
        reply_markup: card.markup.reply_markup,
      })
      return
    } catch (e) {
      logger.warn('[crm-proactive] photo card failed, sending the link', {
        error: e instanceof Error ? e.message : String(e),
      })
      await telegram.sendMessage(
        ownerId,
        `${closed}${card.text}\n\n${card.photo}`,
        card.markup
      )
      return
    }
  }
  await telegram.sendMessage(ownerId, closed + card.text, card.markup)
}

const BASE = 'https://app.t27.ai'

/**
 * Is a card already waiting for this owner, and until when.
 *
 * Reads `pending_card` off crm_summary -- the door that already shows a key
 * holder that a card is pending. Nothing here reads the draft's words: the
 * route that used to hand those out was removed on purpose, and this asks a
 * narrower question than that route answered.
 *
 * THROWS rather than returning null when it cannot ask. Null means "nothing
 * is waiting", and a failed request is not that; the caller distinguishes the
 * two and keeps its old timer when the answer is unknown.
 */
async function pendingCardViaRender(
  telegramId: string
): Promise<{ expiresAt: number } | null> {
  const key = process.env.RENDER_API_KEY || ''
  if (!key) throw new Error('RENDER_API_KEY не задан')
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), PENDING_CARD_TIMEOUT_MS)
  try {
    const r = await fetch(
      `${BASE}/mcp?telegram_id=${encodeURIComponent(telegramId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': key },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'crm_summary', arguments: { days: 1 } },
        }),
        signal: ac.signal,
      }
    )
    if (!r.ok) throw new Error(`crm_summary HTTP ${r.status}`)
    const body = (await r.json()) as {
      error?: unknown
      result?: {
        structuredContent?: unknown
        content?: Array<{ text?: string }>
      }
    }
    // An error envelope is not an empty answer (form 71): parsed with
    // defaults it becomes "no card waiting", which is the reading that
    // spends money.
    if (body?.error) throw new Error('crm_summary ответил ошибкой')
    const res = body?.result
    if (!res) throw new Error('в ответе crm_summary нет result')
    const shaped = (res.structuredContent ??
      JSON.parse(String(res.content?.[0]?.text ?? '{}'))) as {
      pending_card?: { expires_at?: string } | null
    }
    const raw = shaped?.pending_card?.expires_at
    if (!raw) return null
    const at = Date.parse(String(raw))
    return Number.isFinite(at) ? { expiresAt: at } : null
  } finally {
    clearTimeout(timer)
  }
}

/** The render's ingest tool, called as the owner over the server key. */
async function ingestViaRender(telegramId: string): Promise<unknown> {
  const key = process.env.RENDER_API_KEY || ''
  if (!key) throw new Error('RENDER_API_KEY не задан')
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), INGEST_TIMEOUT_MS)
  try {
    const r = await fetch(
      `${BASE}/mcp?telegram_id=${encodeURIComponent(telegramId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': key },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'crm_ingest_chats',
            arguments: { limit: 30, depth: 50 },
          },
        }),
        signal: ac.signal,
      }
    )
    if (!r.ok) throw new Error(`ingest HTTP ${r.status}`)
    return await r.json()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * A FEW FACES PER SWEEP, THROUGH THE OWNER'S OWN SESSION.
 *
 * Small on purpose. The tool caps a batch at 30 and re-checks a person no
 * more than weekly; eight every half hour is a few hundred a day, which is
 * more than the queue can ever look at, and it leaves the sweep's minutes
 * for the work. Its own deadline, shorter than ingest's: pictures are worth
 * seconds, not three minutes.
 */
export const FACES_PER_SWEEP = 8
export const FACES_TIMEOUT_MS = 60_000

async function facesViaRender(telegramId: string): Promise<unknown> {
  const key = process.env.RENDER_API_KEY || ''
  if (!key) throw new Error('RENDER_API_KEY не задан')
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), FACES_TIMEOUT_MS)
  try {
    const r = await fetch(
      `${BASE}/mcp?telegram_id=${encodeURIComponent(telegramId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': key },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'crm_client_avatars',
            arguments: { limit: FACES_PER_SWEEP },
          },
        }),
        signal: ac.signal,
      }
    )
    if (!r.ok) throw new Error(`faces HTTP ${r.status}`)
    return await r.json()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Wire the sweep to a bot. Returns a stop function. The first run waits two
 * minutes so a redeploy does not fire a turn before the bot is up.
 */
/** A Telegram error that means "this bot cannot write to this person". */
export function cannotReach(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String(e)
  return /chat not found|bot was blocked|user is deactivated|bot can't initiate|Forbidden/i.test(
    m
  )
}

type CardTelegram = Parameters<typeof pushCard>[0] & {
  getChat: (chatId: string) => Promise<unknown>
}

/**
 * WHICH BOT CAN WRITE TO THIS OWNER.
 *
 * The carrier first (CRM_PROACTIVE_BOT), then the owner's own bots in this
 * farm (`avatars.bot_name`): every farm bot registers the same card
 * handlers (registerCommands), so a card from the seller's own bot is
 * pressed exactly like one from the carrier. `getChat` sends nothing and
 * succeeds only where the person has pressed /start.
 *
 * Returns the first bot that can, null when none can, and the carrier when
 * the answer is unknown (a network error is not "cannot").
 */
const reachCache = new Map<string, { t: CardTelegram | null; at: number }>()
const REACH_TTL_MS = 30 * 60_000
const unreachableWarned = new Map<string, number>()

export async function carrierFor(
  carrier: CardTelegram,
  owner: string,
  ownBots: (owner: string) => Promise<CardTelegram[]>,
  now = Date.now()
): Promise<CardTelegram | null> {
  const hit = reachCache.get(owner)
  if (hit && now - hit.at < REACH_TTL_MS) return hit.t
  const candidates = [carrier, ...(await ownBots(owner).catch(() => []))]
  for (const t of candidates) {
    try {
      await t.getChat(owner)
      reachCache.set(owner, { t, at: now })
      return t
    } catch (e) {
      if (!cannotReach(e)) return carrier
    }
  }
  reachCache.set(owner, { t: null, at: now })
  // Said once a day, not every half hour: it is a setup gap, not an outage.
  const warnedAt = unreachableWarned.get(owner)
  if (warnedAt === undefined || now - warnedAt > 24 * 60 * 60_000) {
    unreachableWarned.set(owner, now)
    logger.warn('[crm-proactive] no bot can write to this owner', {
      owner,
      tried: candidates.length,
      fix: 'the owner presses /start in the carrier bot or in one of their own bots',
    })
  }
  return null
}

export function resetReachCacheForTests(): void {
  reachCache.clear()
  unreachableWarned.clear()
}

/** The owner's own bots running in this process, by avatars.bot_name. */
async function ownBotsOf(owner: string): Promise<CardTelegram[]> {
  const [{ supabase }, { getBotByName }] = await Promise.all([
    import('@/core/supabase'),
    import('@/core/bot'),
  ])
  const { data } = await supabase
    .from('avatars')
    .select('bot_name')
    .eq('telegram_id', owner)
  const out: CardTelegram[] = []
  for (const row of (data ?? []) as Array<{ bot_name?: string }>) {
    const b = row.bot_name ? getBotByName(row.bot_name).bot : undefined
    if (b) out.push(b.telegram as never)
  }
  return out
}

/** The real wiring: the agent, the render's ingest, the bot's own chat. */
export function liveDeps(bot: Telegraf<MyContext>): SweepDeps {
  const carrier = bot.telegram as unknown as CardTelegram
  return {
    reach: async owner =>
      (await carrierFor(carrier, owner, ownBotsOf)) !== null,
    // toolsOnly: a model that only talks cannot do step 2 or 3, and its
    // answer would be filed as a failure anyway -- better an honest one.
    ask: (owner, text, o) =>
      спроситьАгента(owner, text, {
        // cyrillic-ok: pre-existing identifiers
        toolsOnly: true,
        faceOf: o?.faceOf,
        ...(o?.signal ? { signal: o.signal } : {}),
      }),
    ingest: ingestViaRender,
    pendingCard: pendingCardViaRender,
    push: async (owner, draft, opts) =>
      pushCard(
        ((await carrierFor(carrier, owner, ownBotsOf)) ?? carrier) as never,
        owner,
        draft,
        {
          ...(opts?.because ? { because: opts.because } : {}),
          // The owner reads the person's history before approving the words,
          // and can send the draft back to be written differently.
          extraRows: ADMIN_IDS_ARRAY.includes(Number(owner))
            ? cardMenuRows(cardLeadOf(draft as never))
            : [],
          rewrite: ADMIN_IDS_ARRAY.includes(Number(owner)),
        }
      ),
    record: recordTurns,
    leads: owner => fetchLeadRows(owner, LOOK_LIMIT),
    faces: facesViaRender,
  }
}

/** One sweep, now, because the owner asked (/sweep). Same guards as the timer. */
export function runSweepNow(
  bot: Telegraf<MyContext>,
  ownerId: string,
  opts: SweepOpts = {}
): Promise<SweepOutcome> {
  return sweepOnce(ownerId, liveDeps(bot), opts)
}

export interface PlanOpts {
  hour: number
  tz: string
}

export interface TickOpts {
  /** The platform owner: always swept, and the identity the sellers list is asked as. */
  ownerId: string
  /**
   * Every seller to sweep, when the environment names them
   * (CRM_PROACTIVE_OWNERS). Absent: asked of the render's `crm_sellers`
   * on each tick, so a person who connects their account today is swept
   * on the next run without a redeploy. Spec: t27 crm-sellers.t27.
   */
  ownerIds?: string[]
  holdMs?: number
  /** The daily plan: at this local hour, in this zone. Absent = no plan. */
  plan?: PlanOpts
}

/** CRM_PROACTIVE_OWNERS as a list: comma or space separated, ids only. */
export function parseOwnerIds(raw: string | undefined): string[] {
  return String(raw ?? '')
    .split(/[\s,;]+/)
    .map(s => s.trim())
    .filter(s => /^\d{5,15}$/.test(s))
}

/**
 * WHO IS SWEPT. The owner first, then every other connected account, each
 * once. Until 2026-09-13 this was one id: @playom had connected on
 * 2026-09-09 and nothing ever swept for them. The list comes from the
 * environment when set, else from the render (asked as the owner, who is
 * the only caller `crm_sellers` admits); when the render is down the
 * owner alone is swept, as before -- a sweep must not stop because a list
 * could not be read.
 */
export async function resolveSellers(
  opts: TickOpts,
  ask: (owner: string) => Promise<string[]> = async owner => {
    const r = await callTool(owner, 'crm_sellers', {}, { timeoutMs: 15_000 })
    const rows = Array.isArray(r?.sellers) ? r.sellers : []
    return rows
      .map((s: { telegram_id?: unknown }) => String(s?.telegram_id ?? ''))
      .filter(Boolean)
  }
): Promise<string[]> {
  const owner = String(opts.ownerId)
  const out = [owner]
  const add = (id: string) => {
    if (id && !out.includes(id)) out.push(id)
  }
  if (opts.ownerIds && opts.ownerIds.length) {
    opts.ownerIds.forEach(add)
    return out
  }
  try {
    ;(await ask(owner)).forEach(add)
  } catch (e) {
    logger.warn('[crm-proactive] sellers list unavailable; owner only', {
      error: e instanceof Error ? e.message : String(e),
    })
  }
  return out
}

export type TickOutcome = SweepOutcome | { did: 'paused'; why: string }

/**
 * ONE TICK FOR EVERY SELLER, in turn. Sequential on purpose: each sweep
 * opens the seller's own Telegram session on the render, and one MTProto
 * connection at a time is the discipline there. A seller whose sweep
 * throws does not stop the next one; the failure is in their row.
 */
export async function runProactiveTickAll(
  bot: Telegraf<MyContext>,
  opts: TickOpts
): Promise<{
  sellers: string[]
  outcomes: Array<{
    owner: string
    outcome: TickOutcome | { did: 'failed'; why: string }
  }>
}> {
  const sellers = await resolveSellers(opts)
  const outcomes: Array<{
    owner: string
    outcome: TickOutcome | { did: 'failed'; why: string }
  }> = []
  for (const owner of sellers) {
    try {
      const outcome = await runProactiveTick(bot, { ...opts, ownerId: owner })
      outcomes.push({ owner, outcome })
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e)
      logger.error('[crm-proactive] tick failed for seller', { owner, why })
      outcomes.push({ owner, outcome: { did: 'failed', why } })
    }
  }
  return { sellers, outcomes }
}

/**
 * ONE TICK OF THE SELLER. The unit both drivers run: the in-process timer
 * (startCrmProactive) and the Inngest cron (functions/crm/crmProactiveSweep).
 * Plan first, then the scoped-queue check, then one sweep, then the hive
 * diary and the alert channel. Returns what happened so the Inngest run
 * trace shows it -- a timer could only log.
 */
export async function runProactiveTick(
  bot: Telegraf<MyContext>,
  opts: TickOpts
): Promise<TickOutcome> {
  const deps = liveDeps(bot)
  const owner = String(opts.ownerId)
  // The plan first, and never deferred: a queue or a card in flight is
  // exactly what the owner wants to see in it.
  if (opts.plan) {
    await maybeSendDailyPlan(bot, owner, opts.plan).catch(e =>
      logger.warn('[crm-plan] failed', {
        error: e instanceof Error ? e.message : String(e),
      })
    )
  }
  const active = scopes.get(owner)
  if (active) {
    const holdMs = opts.holdMs ?? HOLD_MS_DEFAULT
    if (!active.inFlight && Date.now() - active.lastActivityAt > holdMs) {
      /*
       * THE SENTENCE SAYS THE WAIT THAT ACTUALLY HAPPENED.
       *
       * It used to say "two hours" flat, which is the default -- but a sweep
       * started from the menu passes MENU_HOLD_MS, ten minutes. So the owner
       * waited ten minutes and was told he had waited two hours, about his
       * own system, in the message that explains why it stopped.
       *
       * Built from `holdMs`, the number the comparison above just used. There
       * is no second place for it to drift from.
       */
      dropScope(
        owner,
        `карточка не нажата ${waitInWords(holdMs)} — обход остановлен`
      )
    } else {
      logger.info('[crm-proactive] paused: scoped sweep active', {
        label: active.label,
        cursor: active.cursor,
      })
      return { did: 'paused', why: `scoped sweep active: ${active.label}` }
    }
  }
  const startedAt = Date.now()
  /*
   * THE UNATTENDED SWEEP IS STOPPABLE TOO (issue #2721).
   *
   * It runs in the bot's own process, so the owner's Stop can reach it -- and
   * for a while it could not, only because the registry lived inside the
   * button handler's closure. A turn started by a clock is exactly the one a
   * person is most likely to want ended: he did not ask for it, and it is
   * spending on his account while he watches.
   */
  const { beginOwnerRun, endOwnerRun } = await import('./ownerRuns')
  const stopper = beginOwnerRun(owner)
  let r: TickOutcome
  try {
    r = {
      ...(await sweepOnce(owner, deps, {
        holdMs: opts.holdMs,
        signal: stopper.signal,
      })),
    }
  } finally {
    endOwnerRun(owner, stopper)
  }
  // Timed HERE rather than inside the step above: the step's own measurement
  // never left the Inngest payload, and this one reaches the log and the
  // journal, which are the two places anybody actually looks.
  r.ms = Date.now() - startedAt
  /*
   * A HOLD SPEAKS AT MOST ONCE PER HEARTBEAT.
   *
   * Every other outcome goes to the journal as it happens. A hold is the one
   * that repeats every half hour for hours, so writing each would bury the
   * days when something happened -- and NOT writing any is what made a held
   * seller and a dead cron the same silence.
   *
   * The rate limit lives here rather than in hiveNote because the clock it
   * needs is this owner's state; hiveNote decides what a note says, not when.
   */
  let note = true
  if (r.did === 'held') {
    const st = stateOf(owner)
    const now = deps.now?.() ?? Date.now()
    if (!heartbeatDue(st.lastAliveAt, now)) note = false
    else st.lastAliveAt = now
  }
  // The diary entry, too: every run that ran is visible in the hive
  // (hiveNote.ts) -- quiet ones included, which the alert channel never was.
  if (note) void noteSweepToHive(owner, r)
  /*
   * A FAILED SWEEP IS AN ERROR, NOT A DIARY ENTRY.
   *
   * Every outcome was logged at info, and info does not reach the owner's
   * alert channel. So a model producing junk every thirty minutes looked
   * exactly like a quiet afternoon. The other extreme -- the same failure
   * as a fresh alert twice an hour -- is handled in reportSweepOutcome.
   */
  // Named: one tick sweeps several sellers in turn, and an unattributed
  // alert made two sellers failing once each look like one failing twice.
  reportSweepOutcome(r, owner)
  return r
}

/*
 * THE CARRIER REGISTRY -- how the Inngest cron finds the bot.
 *
 * An Inngest function is a module-level constant; the Telegraf instances are
 * built at startup. The entry point registers the carrier and the owner once
 * the bots are up (index.ts), and the cron reads it on every run. Absent
 * carrier = the bots are not up yet = the run reports 'paused', not an error.
 */
let carrier: { bot: Telegraf<MyContext>; opts: TickOpts } | null = null

export function setCrmCarrier(bot: Telegraf<MyContext>, opts: TickOpts): void {
  carrier = { bot, opts }
  logger.info('[crm-proactive] carrier registered', {
    owner: opts.ownerId,
    bot: bot.botInfo?.username ?? null,
    plan: opts.plan ?? null,
  })
}

export function crmCarrier(): {
  bot: Telegraf<MyContext>
  opts: TickOpts
} | null {
  return carrier
}

export function resetCarrierForTests(): void {
  carrier = null
}

/** Which clock drives the seller: `inngest` (cron function, default) or `timer` (setInterval in-process). */
export type SweepDriver = 'inngest' | 'timer'

export function sweepDriver(env: NodeJS.ProcessEnv = process.env): SweepDriver {
  const v = String(env.CRM_SWEEP_DRIVER ?? 'inngest')
    .trim()
    .toLowerCase()
  return v === 'timer' ? 'timer' : 'inngest'
}

export function startCrmProactive(
  bot: Telegraf<MyContext>,
  opts: TickOpts & { everyMs: number; firstDelayMs?: number }
): () => void {
  const run = () =>
    runProactiveTickAll(bot, opts).catch(e =>
      logger.error('[crm-proactive] tick failed', {
        error: e instanceof Error ? e.message : String(e),
      })
    )
  const first = setTimeout(run, opts.firstDelayMs ?? 120_000)
  const timer = setInterval(run, opts.everyMs)
  logger.info('[crm-proactive] started', {
    owner: opts.ownerId,
    everyMinutes: Math.round(opts.everyMs / 60_000),
    bot: bot.botInfo?.username ?? null,
  })
  return () => {
    clearTimeout(first)
    clearInterval(timer)
  }
}

/*
 * THE SELLER, POINTED AT SOMEBODY -- THE QUEUE.
 *
 * Only one draft can wait for the owner at a time, so a group is worked as a
 * queue: one person, one card, the owner's button, the next person. Idle and
 * failed items move on by themselves; three failures in a row stop the walk;
 * a card that nobody presses for two hours stops it too (the timer checks).
 * State is process memory: a redeploy mid-queue forgets it, and the owner
 * re-issues /sweep -- better than a queue nobody can see.
 */
interface Scope {
  owner: string
  label: string
  items: ScopeItem[]
  cursor: number
  inFlight: boolean
  waiting:
    | null
    | { kind: 'card'; id: string; since: number }
    | { kind: 'foreign' }
  failedInARow: number
  busyAttempts: number
  tally: { card: number; idle: number; failed: number }
  lastActivityAt: number
  deps: SweepDeps
  say: (text: string) => Promise<unknown>
}
const scopes = new Map<string, Scope>()
const BUSY_RETRY_MS = 30_000
// A timer sweep may honestly last as long as STUCK_SWEEP_MS (see the
// arithmetic there: 880 s, after the crm_leads fetch and the one transport
// retry were added). Ten retries of 30 s dropped a scoped sweep that merely
// waited its turn (CRM audit 2026-09-12, P2 #10); thirty covers the ceiling.
const BUSY_RETRY_MAX = 30
const FAILED_IN_A_ROW_MAX = 3

export function activeScope(
  owner: string
): { label: string; cursor: number; total: number } | null {
  const s = scopes.get(String(owner))
  return s ? { label: s.label, cursor: s.cursor, total: s.items.length } : null
}

/** One line for the owner: where the scoped sweep stands, or null. */
export function scopeLine(owner: string): string | null {
  const s = scopes.get(String(owner))
  if (!s) return null
  const at = `${Math.min(s.cursor + 1, s.items.length)} из ${s.items.length}`
  const who = s.items[s.cursor]
  const name = who ? (who.display ? `${who.display}` : who.chat) : ''
  if (s.inFlight) return `Обход «${s.label}»: ${at} · думает по ${name}`
  if (s.waiting?.kind === 'card')
    return `Обход «${s.label}»: ${at} · жду кнопку по ${name} ${Math.round((Date.now() - s.waiting.since) / 60_000)} мин.`
  if (s.waiting?.kind === 'foreign')
    return `Обход «${s.label}»: ${at} · жду прошлую карточку`
  if (s.busyAttempts)
    return `Обход «${s.label}»: ${at} · жду, пока освободится (попытка ${s.busyAttempts} из ${BUSY_RETRY_MAX})`
  return `Обход «${s.label}»: ${at}`
}

export function stopScope(owner: string): string {
  const s = scopes.get(String(owner))
  if (!s) return 'Обхода нет.'
  scopes.delete(String(owner))
  return `Обход «${s.label}» остановлен на ${Math.min(s.cursor + 1, s.items.length)} из ${s.items.length}.`
}

/**
 * A wait, in the words a person uses for it.
 *
 * Minutes below an hour, hours above -- and never "0 hours", which is what
 * plain division gives for anything under sixty minutes and reads as a bug
 * report rather than a duration.
 */
export function waitInWords(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.round(minutes / 60)
  return `${hours} ч`
}

function dropScope(owner: string, why: string): void {
  const s = scopes.get(owner)
  if (!s) return
  scopes.delete(owner)
  void s.say(`Обход «${s.label}»: ${why}`).catch(() => undefined)
}

export function resetScopesForTests(): void {
  scopes.clear()
}

/** Start a scope for this owner; a previous one is replaced and said so. */
export async function startScope(
  owner: string,
  label: string,
  items: ScopeItem[],
  deps: SweepDeps,
  say: (text: string) => Promise<unknown>
): Promise<string> {
  const key = String(owner)
  const old = scopes.get(key)
  if (old) {
    scopes.delete(key)
    await say(
      `Прошлый обход «${old.label}» (${Math.min(old.cursor + 1, old.items.length)} из ${old.items.length}) остановлен.`
    ).catch(() => undefined)
  }
  if (!items.length) return 'Никого не выбрано.'
  const s: Scope = {
    owner: key,
    label,
    items,
    cursor: 0,
    inFlight: false,
    waiting: null,
    failedInARow: 0,
    busyAttempts: 0,
    tally: { card: 0, idle: 0, failed: 0 },
    lastActivityAt: Date.now(),
    deps,
    say,
  }
  scopes.set(key, s)
  void advanceScope(key)
  return (
    `Обход «${label}»: ${items.length} чел. По одному: карточка → твоя кнопка → следующий. ` +
    'Где: /sweep где · остановить: /sweep stop'
  )
}

async function advanceScope(owner: string): Promise<void> {
  const s = scopes.get(owner)
  if (!s || s.inFlight || s.waiting) return
  if (s.cursor >= s.items.length) {
    scopes.delete(owner)
    await s
      .say(
        `Обход «${s.label}» завершён: карточек ${s.tally.card}, тихо ${s.tally.idle}, не вышло ${s.tally.failed}.`
      )
      .catch(() => undefined)
    return
  }
  const item = s.items[s.cursor]
  s.inFlight = true
  s.lastActivityAt = Date.now()
  try {
    await s
      .say(progressLine(s.cursor, s.items.length, item))
      .catch(() => undefined)
    const r = await sweepOnce(owner, s.deps, {
      prompt: scopedPrompt(item),
      ingest: s.cursor === 0,
      label: itemMarker(item),
      holdMs: MENU_HOLD_MS,
      faceOf: faceOfItem(item),
    })
    if (!scopes.has(owner)) return
    s.inFlight = false
    s.lastActivityAt = Date.now()
    void noteSweepToHive(owner, r, { label: itemMarker(item) })
    switch (r.did) {
      case 'card':
        s.tally.card += 1
        s.failedInARow = 0
        s.busyAttempts = 0
        s.waiting = { kind: 'card', id: r.id, since: Date.now() }
        return
      case 'idle':
        s.tally.idle += 1
        s.failedInARow = 0
        s.busyAttempts = 0
        await s.say(`тихо: ${r.why}`).catch(() => undefined)
        s.cursor += 1
        return advanceScope(owner)
      // A deferral inside a scoped run counts like a failure for stopping the
      // run (three busy answers in a row will not clear by themselves within
      // it), but says what it was.
      case 'deferred':
      case 'failed':
        s.tally.failed += 1
        s.failedInARow += 1
        s.busyAttempts = 0
        await s
          .say(r.did === 'deferred' ? r.why : `не вышло: ${r.why}`)
          .catch(() => undefined)
        if (s.failedInARow >= FAILED_IN_A_ROW_MAX) {
          dropScope(
            owner,
            `три раза подряд не вышло — обход остановлен на ${s.cursor + 1} из ${s.items.length}`
          )
          return
        }
        s.cursor += 1
        return advanceScope(owner)
      case 'held':
        s.waiting = { kind: 'foreign' }
        await s
          .say(
            'карточка ещё ждёт нажатия — нажми на ней «Отправить» или «Отмена», и я продолжу'
          )
          .catch(() => undefined)
        return
      case 'busy':
        s.busyAttempts += 1
        if (s.busyAttempts > BUSY_RETRY_MAX) {
          dropScope(
            owner,
            'обход уже идёт слишком долго — остановил; повтори /sweep позже'
          )
          return
        }
        if (s.busyAttempts === 1)
          await s
            .say('Обход уже идёт, подожду и продолжу сам.')
            .catch(() => undefined)
        setTimeout(() => void advanceScope(owner), BUSY_RETRY_MS)
        return
    }
  } catch (e) {
    s.inFlight = false
    dropScope(owner, `ошибка: ${e instanceof Error ? e.message : String(e)}`)
  }
}

/**
 * /sweep with arguments, and the summary's scope buttons: parse, select,
 * start. Returns the line the owner reads. The generic sweep (no arguments)
 * is not handled here -- the command runs it directly.
 */
export async function startScopedSweep(
  bot: Telegraf<MyContext>,
  owner: string,
  args: string[]
): Promise<string> {
  const spec = parseSweepArgs(args)
  if (spec.kind === 'generic') return SYNTAX
  if (spec.kind === 'error') return spec.message
  if (spec.kind === 'status') return scopeLine(owner) ?? 'Обхода нет.'
  if (spec.kind === 'stop') return stopScope(owner)
  const { fetchLeadRows } = await import('./modelSwitch')
  /*
   * A single preset is a SEGMENT: the render selects it over the whole base,
   * so a quiet warm-up or a client to win back is reachable past the
   * hundreds of unanswered at the top; and one press takes the segment's
   * cap, not ten, unless the owner typed limit=.
   */
  const preset = spec.kind === 'filter' ? presetOf(spec.predicates) : null
  const rows = await fetchLeadRows(
    owner,
    50,
    preset ? { segment: preset } : {}
  ).catch(() => [])
  const limit =
    spec.kind === 'filter' && preset && !spec.limitGiven
      ? PRESET_CAPS[preset]
      : spec.kind === 'filter'
        ? spec.limit
        : 50
  const items =
    spec.kind === 'list'
      ? itemsFromChats(spec.chats, rows as never)
      : itemsFromRows(filterRows(rows as never, spec.predicates, limit), {
          ...(preset === 'due' || preset === 'winback'
            ? { nextOverride: 'talk' }
            : {}),
          ...(preset && PRESET_NOTES[preset]
            ? { note: PRESET_NOTES[preset] }
            : {}),
        })
  if (!items.length) return `Никого не подходит под «${spec.label}».`
  const say = (text: string) =>
    bot.telegram.sendMessage(owner, text, Markup.inlineKeyboard(hubRows()))
  const line = await startScope(owner, spec.label, items, liveDeps(bot), say)
  return rows.length >= 50 && spec.kind === 'filter'
    ? line + ' (смотрю верхние 50 по баллу)'
    : line
}

/*
 * THE DAILY PLAN.
 *
 * Built from crm_summary(days=1) by plain code, pushed once per local day
 * from the timer tick inside the window [hour, hour+11), or on /plan at any
 * time. Dedupe: process memory first; after a redeploy the marker written
 * to the shared transcript says whether today's plan already went out.
 */
const planSentOn = new Map<string, { day: string; fingerprint: string }>()

export function resetPlanForTests(): void {
  planSentOn.clear()
}

export async function buildPlan(
  owner: string,
  now = Date.now(),
  tz = 'Europe/Moscow'
): Promise<{
  text: string
  keyboard: ReturnType<typeof planKeyboard>
  fingerprint: string
}> {
  const { fetchSummary, fetchCardFlow } = await import('./crmSummary')
  const s = await fetchSummary(owner, 1)
  // A second call, and a failing one must not take the morning plan with it.
  const cards = await fetchCardFlow(owner).catch(() => null)
  const text = buildPlanText(
    s,
    scopeLine(owner),
    now,
    tz,
    cards ? cards.prepared : null
  )
  const keyboard = planKeyboard(s, {
    scopeActive: Boolean(activeScope(owner)),
    stale: isStale(s, now),
  })
  return { text, keyboard, fingerprint: planFingerprint(s) }
}

async function alreadyPlannedToday(
  owner: string,
  dayKey: string
): Promise<boolean> {
  const mem = planSentOn.get(owner)
  if (mem?.day === dayKey) return true
  try {
    const { fetchHistory } = await import('./trinityAgent')
    const turns = await fetchHistory(owner)
    return turns.some(
      t =>
        t.role === 'user' &&
        String(t.content ?? '').startsWith(planMarker(dayKey))
    )
  } catch {
    return false
  }
}

/** Send the plan now, whatever the clock says (/plan and the plan button). */
export async function sendPlanNow(
  bot: Telegraf<MyContext>,
  owner: string,
  o: { why: 'timer' | 'command'; now?: number; tz?: string } = {
    why: 'command',
  }
): Promise<{ text: string; keyboard: ReturnType<typeof planKeyboard> }> {
  const now = o.now ?? Date.now()
  const tz = o.tz ?? 'Europe/Moscow'
  const plan = await buildPlan(owner, now, tz)
  const dayKey = localDayKey(now, tz)
  await bot.telegram.sendMessage(owner, plan.text, plan.keyboard)
  planSentOn.set(owner, { day: dayKey, fingerprint: plan.fingerprint })
  void recordTurns(owner, [
    { role: 'user', content: `${planMarker(dayKey)} ${o.why}` },
    { role: 'assistant', content: plan.text.slice(0, 2000) },
  ]).catch(() => undefined)
  logger.info('[crm-plan] sent', { owner, why: o.why, day: dayKey })
  return plan
}

export async function maybeSendDailyPlan(
  bot: Telegraf<MyContext>,
  owner: string,
  plan: PlanOpts,
  now = Date.now()
): Promise<'sent' | 'not-due' | 'already'> {
  const dayKey = localDayKey(now, plan.tz)
  const mem = planSentOn.get(owner)
  if (
    !planDue({ now, tz: plan.tz, hour: plan.hour, sentDay: mem?.day ?? null })
  )
    return 'not-due'
  if (await alreadyPlannedToday(owner, dayKey)) {
    planSentOn.set(owner, { day: dayKey, fingerprint: mem?.fingerprint ?? '' })
    return 'already'
  }
  await sendPlanNow(bot, owner, { why: 'timer', now, tz: plan.tz })
  return 'sent'
}

export { PLAN_MARKER_PREFIX }
