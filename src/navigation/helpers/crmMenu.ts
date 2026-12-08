/**
 * THE MENU UNDER EVERY OWNER MESSAGE.
 *
 * Owner: send a menu with every message, so something can be done with the
 * information right there. A list of leads, a person's brief, a
 * sweep outcome, a notification about a client's DM -- each carries the
 * buttons that act on it, and no owner message is a dead end.
 *
 * The grammar is deliberately small and ASCII-only, so bytes equal chars
 * and Telegram's 64-byte callback limit is never in doubt:
 *
 *   crm:<verb>                       menu | auto | autooff | leads | summary |
 *                                    sweep | model | ingest | plan
 *   crm:<verb>[!]:<numeric id>       lead | prep | later | refuse | refuse! |
 *                                    drop | drop! | undrop | back | mute
 *   crm:scope:<preset>               waiting | hot | talk | stop | status
 *
 * The argument is ALWAYS a numeric telegram id: never a @username (they
 * change and need the owner's session), never a secret, never free text.
 * A label never decides anything -- only the callback does -- so a
 * third-party display name in a button is index-prefixed and cut short.
 * The `!` suffix is the deliberate second press for a costly verb: `refuse!`
 * (a 30-day silence) and `drop!` (the person leaves the CRM and their cached
 * correspondence is deleted).
 *
 * Nothing here sends anything to a client. A `prep` press PREPARES a draft
 * through the agent; the send is still the tgp: card's own button.
 */

import { Markup } from 'telegraf'
import type { InlineKeyboardButton } from 'telegraf/types'
import { resumeButton } from '@/navigation/helpers/clientStopMenu'

export const CRM_PREFIX = 'crm:'
export const LEAD_ID_RE = /^\d{5,15}$/
export const ROOT_VERBS = [
  'menu',
  'auto',
  'autooff',
  'leads',
  'summary',
  'sweep',
  'model',
  'ingest',
  'plan',
  /*
   * THE QUEUE OF DRAFTS WAITING FOR THE OWNER'S PRESS.
   *
   * The moderation gate (spec crm-autosend-moderation-gate) closes every
   * auto-send by default, so prepared cards pile up here until a hand
   * presses. The queue is the gate's visible half: what the owner can
   * approve one press at a time.
   */
  'queue',
  /*
   * The morning post for the room: the owner reads the exact words and
   * presses. Nothing else writes to a room of people.
   */
  'room',
  /*
   * THE TURN THE OWNER IS WATCHING, ENDED BY HIM (issue #2721).
   *
   * A root verb, not a per-lead one: `inOwnerLane` serialises his turns, so
   * there is exactly one of his running and the press needs no id to name
   * it. A per-lead stop would also have to be right about WHICH lead the
   * running turn is for, and being wrong there is a button that stops
   * somebody else's work.
   *
   * CALLED `halt`, AND THAT IS NOT A STYLE CHOICE. `stop` is already a SCOPE
   * (`crm:scope:stop`, the people who asked the assistant to be quiet), and
   * `crmCallback` consults the root verbs FIRST -- so naming this one `stop`
   * silently re-routed that existing button to this handler. Not a dead
   * button: somebody else's button, doing the wrong thing. Caught by two
   * pinned keyboards.
   */
  'halt',
] as const
export const LEAD_VERBS = [
  'lead',
  'drop',
  'drop!',
  'undrop',
  'prep',
  /*
   * THE GIFT, WITHOUT ANSWERING FIRST.
   *
   * Owner, 2026-09-24: "why can't I choose the gift photo straight away --
   * there is a Reply button, and I do not want to reply in text, I want to
   * send the gift and draw them into the bot".
   *
   * The one button on a person's row is the render's FORECAST (`next`), so
   * when it forecast `reply` there was no way to say "not a letter, a
   * portrait". A forecast is a suggestion; this makes the other move
   * reachable in one press, always.
   */
  'gift',
  'later',
  'refuse',
  'refuse!',
  'back',
  'mute',
  'unmute',
] as const
export const SCOPE_VERBS = [
  'waiting',
  'hot',
  'talk',
  'due',
  'ours',
  'winback',
  'stop',
  'status',
] as const

export const CRM_ROOT_RE =
  /^crm:(menu|auto|autooff|leads|summary|sweep|model|ingest|plan|queue|halt|room)$/
export const CRM_LEAD_RE =
  /^crm:(lead|prep|gift|later|refuse!?|drop!?|undrop|back|unmute|mute):(\d{5,15})$/
export const CRM_SCOPE_RE =
  /^crm:scope:(waiting|hot|talk|due|ours|winback|stop|status)$/

export type RootVerb = (typeof ROOT_VERBS)[number]
export type LeadVerb = (typeof LEAD_VERBS)[number]
export type ScopeVerb = (typeof SCOPE_VERBS)[number]

/** Build a callback; throws on anything the dispatcher would not match. */
export function crmCallback(verb: string, id?: string): string {
  let data: string
  if (id !== undefined) {
    if (!(LEAD_VERBS as readonly string[]).includes(verb))
      throw new Error(`crm menu: unknown lead verb ${verb}`)
    if (!LEAD_ID_RE.test(id))
      throw new Error(`crm menu: not a numeric id: ${id}`)
    data = `${CRM_PREFIX}${verb}:${id}`
  } else if ((ROOT_VERBS as readonly string[]).includes(verb)) {
    data = `${CRM_PREFIX}${verb}`
  } else if ((SCOPE_VERBS as readonly string[]).includes(verb)) {
    data = `${CRM_PREFIX}scope:${verb}`
  } else {
    throw new Error(`crm menu: unknown verb ${verb}`)
  }
  if (Buffer.byteLength(data) > 64)
    throw new Error(`crm menu: callback over 64 bytes: ${data}`)
  return data
}

export type ParsedCrm =
  | { kind: 'root'; verb: RootVerb }
  | { kind: 'lead'; verb: LeadVerb; bang: boolean; id: string }
  | { kind: 'scope'; verb: ScopeVerb }

export function parseCrmCallback(data: string): ParsedCrm | null {
  const root = CRM_ROOT_RE.exec(data)
  if (root) return { kind: 'root', verb: root[1] as RootVerb }
  const scope = CRM_SCOPE_RE.exec(data)
  if (scope) return { kind: 'scope', verb: scope[1] as ScopeVerb }
  const lead = CRM_LEAD_RE.exec(data)
  if (lead) {
    return {
      kind: 'lead',
      verb: lead[1] as LeadVerb,
      bang: lead[1].endsWith('!'),
      id: lead[2],
    }
  }
  return null
}

const btn = (text: string, data: string): InlineKeyboardButton =>
  Markup.button.callback(text, data)

/**
 * AT MOST TWO BUTTONS SIDE BY SIDE.
 *
 * Telegram shares a row's width between its buttons, so three Russian labels
 * with an emoji get cut to "✍️ Отве…" on a phone. Two survive. Every CRM
 * keyboard goes through `fit`, which splits any wider row instead of trusting
 * each author to count (spec: t27 specs/automation/crm-lead-magnet.t27,
 * MAX_BUTTONS_PER_ROW).
 */
export const MAX_BUTTONS_PER_ROW = 2

export function fit(
  rows: InlineKeyboardButton[][],
  perRow = MAX_BUTTONS_PER_ROW
): InlineKeyboardButton[][] {
  const out: InlineKeyboardButton[][] = []
  for (const row of rows) {
    if (!row.length) continue
    for (let i = 0; i < row.length; i += perRow)
      out.push(row.slice(i, i + perRow))
  }
  return out
}

const keyboard = (rows: InlineKeyboardButton[][]) =>
  Markup.inlineKeyboard(fit(rows))

/** The three places to go from anywhere: the list, the overview, a sweep. Two rows. */
export function hubRows(): InlineKeyboardButton[][] {
  return fit([
    [
      btn('👥 Кому писать', crmCallback('leads')),
      btn('📊 Сводка', crmCallback('summary')),
      btn('🔄 Обход', crmCallback('sweep')),
    ],
  ])
}

/**
 * THE AUTOPILOT SWITCH, WORDED AS WHAT THE NEXT PRESS DOES.
 *
 * Two labels, never one that has to be read twice: off, the button offers to
 * turn it on; on, it says until when and the press stops it. A switch whose
 * label states its current state ("Автопилот: вкл") is pressed by somebody
 * who wants it on and turns it off.
 */
export function autopilotButton(o: {
  on: boolean
  until?: Date | null
}): InlineKeyboardButton {
  if (!o.on) return btn('🤖 Автопилот', crmCallback('auto'))
  const until = o.until ? hhmm(o.until) : null
  return btn(
    until ? `⏹ Автопилот до ${until}` : '⏹ Выключить автопилот',
    crmCallback('autooff')
  )
}

/** Moscow-agnostic, server clock: the owner reads it next to his own time. */
function hhmm(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}`
}

export function rootMenu(
  auto: { on: boolean; until?: Date | null } = {
    on: false,
  }
) {
  return keyboard([
    ...hubRows(),
    [autopilotButton(auto)],
    [
      btn('🗓 План', crmCallback('plan')),
      btn('🧠 Модель', crmCallback('model')),
    ],
    [btn('📋 Очередь', crmCallback('queue'))],
    [btn('📥 Загрузить переписку', crmCallback('ingest'))],
  ])
}

/** '(7)' when the press takes everybody, '(20 из 306)' when it takes the cap. */
export function takeLabel(n: number, cap?: number): string {
  return cap !== undefined && n > cap ? `(${cap} из ${n})` : `(${n})`
}

/**
 * The gift, offered beside the forecast -- unless the forecast IS the gift,
 * in which case a second identical button would only ask the same question
 * twice.
 */
export function giftButton(lead: string, next?: string | null) {
  return String(next ?? '') === 'deliver'
    ? null
    : btn('🎁 Подарок 9:16', crmCallback('gift', lead))
}

/** The next step as the render forecasts it, worded as a button. */
export const PREP_LABEL: Record<string, string> = {
  reply: '✍️ Ответить',
  talk: '💬 Продолжить',
  deliver: '🎁 Фото 9:16',
  offer: '🧾 Счёт',
}
export function prepLabel(next?: string | null): string {
  return PREP_LABEL[String(next ?? '')] ?? '✍️ Подготовить'
}

/**
 * A person's name on a button: index first, so a name like "Отправить"
 * cannot read as a control; whitespace collapsed; cut to twenty.
 */
export function nameLabel(
  index: number,
  display: string | null | undefined,
  lead: string
): string {
  const raw = String(display ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  const name = (raw || `id ${lead}`).slice(0, 20)
  return `👤 ${index}. ${name}`
}

export interface LeadRow {
  lead: string
  display?: string | null
  next?: string | null
}

/** Under the list: one row per person (up to six), then the hub. */
export function leadsKeyboard(rows: LeadRow[]) {
  const lines: InlineKeyboardButton[][] = []
  rows
    .filter(r => LEAD_ID_RE.test(String(r.lead)))
    .slice(0, 6)
    .forEach((r, i) => {
      const row = [
        btn(nameLabel(i + 1, r.display, r.lead), crmCallback('lead', r.lead)),
      ]
      if (r.next && r.next !== 'wait')
        row.push(btn(prepLabel(r.next), crmCallback('prep', r.lead)))
      lines.push(row)
    })
  lines.push(...hubRows())
  return keyboard(lines)
}

export function emptyLeadsKeyboard() {
  return keyboard([
    [btn('📥 Загрузить переписку', crmCallback('ingest'))],
    ...hubRows(),
  ])
}

/**
 * Under a person's brief.
 *
 * Four things can be done about a human being: write to them, go and write it
 * yourself, put them off, or refuse them. The first two used to be one, and
 * the second one had no button at all here -- the owner had to leave the bot,
 * find the chat by hand, and remember to mute the agent first, which is
 * exactly the step people skip.
 *
 * A REFUSAL IS THE EXCEPTION. Its confirmation shows the two answers to the
 * question it just asked and nothing else: a destructive second press is not
 * the moment to offer five other things to tap.
 */
export function leadMenu(
  lead: string,
  o: {
    next?: string | null
    confirmRefuse?: boolean
    /** The client switched the assistant off: the way back comes first. */
    assistantOff?: boolean
    /** The second press of "delete from the CRM" is being asked for. */
    confirmDrop?: boolean
  } = {}
) {
  /*
   * DELETING IS NOT REFUSING, AND ITS CONFIRMATION SAYS SO.
   *
   * A refusal is a pause: come back in thirty days. A drop says this person
   * is not a client at all -- the cached correspondence goes and the next
   * ingest will not bring them back. Two presses, and the confirmation shows
   * only the two answers to the question it asked.
   */
  if (o.confirmDrop)
    return keyboard([
      [
        btn('🗑 Да, удалить из CRM', crmCallback('drop!', lead)),
        btn('↩️ Нет', crmCallback('back', lead)),
      ],
      [
        btn('👥 Кому писать', crmCallback('leads')),
        btn('🏠 Меню', crmCallback('menu')),
      ],
    ])
  if (o.confirmRefuse)
    return keyboard([
      [btn(`${prepLabel(o.next)}`, crmCallback('prep', lead))],
      [
        btn('🚫 Да, отказ на 30 дней', crmCallback('refuse!', lead)),
        btn('↩️ Нет', crmCallback('back', lead)),
      ],
      [
        btn('👥 Кому писать', crmCallback('leads')),
        btn('🏠 Меню', crmCallback('menu')),
      ],
    ])
  const gift = giftButton(lead, o.next)
  return keyboard([
    ...(o.assistantOff ? [[resumeButton(lead)]] : []),
    [
      btn(`${prepLabel(o.next)}`, crmCallback('prep', lead)),
      ...(gift ? [gift] : []),
    ],
    [
      // The url opens the real conversation; the mute stops the agent
      // answering over the owner's shoulder while they are in it.
      Markup.button.url('💬 Открыть чат', `tg://user?id=${lead}`),
      btn('🤫 Отвечу сам', crmCallback('mute', lead)),
    ],
    [
      btn('⏰ Позже', crmCallback('later', lead)),
      btn('🚫 Отказ', crmCallback('refuse', lead)),
    ],
    [btn('🗑 Удалить из CRM', crmCallback('drop', lead))],
    [
      btn('👥 Кому писать', crmCallback('leads')),
      btn('🏠 Меню', crmCallback('menu')),
    ],
  ])
}

/** After a drop: the one thing left to do about this person is undo it. */
export function afterDropKeyboard(lead: string) {
  const rows: InlineKeyboardButton[][] = []
  if (LEAD_ID_RE.test(String(lead)))
    rows.push([btn('↩️ Вернуть в CRM', crmCallback('undrop', lead))])
  rows.push(...hubRows())
  return keyboard(rows)
}

/**
 * Under the notice that the assistant has gone quiet because the owner
 * answered by hand. The first button is the way back -- without it the
 * silence could only be waited out.
 */
export function takeoverMenu(chatId: string | number) {
  const id = String(chatId)
  if (!LEAD_ID_RE.test(id)) return undefined
  return keyboard([
    [btn('🔔 Вернуть ассистента', crmCallback('unmute', id))],
    [
      Markup.button.url('💬 Открыть чат', `tg://user?id=${id}`),
      btn('👤 Кто это', crmCallback('lead', id)),
    ],
  ])
}

/** Under the owner's notification about a client's DM. */
export function dmLeadMenu(chatId: string | number) {
  const id = String(chatId)
  if (!LEAD_ID_RE.test(id)) return undefined
  return keyboard([
    [
      btn('👤 Кто это', crmCallback('lead', id)),
      btn('🤫 Отвечу сам', crmCallback('mute', id)),
    ],
    [btn('✍️ Подготовить ответ', crmCallback('prep', id))],
    [
      btn('⏰ Позже', crmCallback('later', id)),
      btn('🚫 Отказ', crmCallback('refuse', id)),
    ],
  ])
}

/**
 * Under the owner's "the AI is paused here" notice and after 🤫: give the
 * chat back to the AI before the pause runs out.
 */
export function aiPausedMenu(chatId: string | number) {
  const id = String(chatId)
  if (!LEAD_ID_RE.test(id)) return undefined
  return keyboard([
    [
      btn('🤖 Вернуть ИИ', crmCallback('unmute', id)),
      btn('👤 Кто это', crmCallback('lead', id)),
    ],
    [btn('✍️ Подготовить ответ', crmCallback('prep', id))],
  ])
}

/** The extra row under a proposal card: read the person before approving. */
export function cardMenuRows(
  lead: string | null | undefined
): InlineKeyboardButton[][] {
  const id = String(lead ?? '')
  if (!LEAD_ID_RE.test(id)) return []
  return [[btn('👤 История', crmCallback('lead', id))]]
}

/**
 * A CARD THAT HAS BEEN PRESSED SAYS WHAT HAPPENED, instead of going blank.
 *
 * Issue #2418, and #2783 names it as the piece still missing on main: today a
 * press calls `editMessageReplyMarkup(undefined)` and the whole keyboard
 * disappears -- including the card's own `👤 История` row, which had nothing
 * to do with the press. The verdict arrives as a SEPARATE message, so half an
 * hour later the card itself is a wall of text with no trace of what was
 * decided about it. On a phone, scrolled past, that is a card the owner
 * cannot read the outcome of at all.
 *
 * Bot API 10.3 (24.08.2026) added `disabled` on an inline button, so the
 * outcome can stay ON the card, unpressable. The caller falls back to
 * clearing when the host refuses the field -- our own Bot API server may be
 * older, and losing the clearing too would be worse than losing the words.
 *
 * The history row survives on purpose: reading the person is still useful
 * after the answer went, and it is the row a press should never have taken.
 */
export function settledRows(
  outcome: string,
  lead?: string | null
): Array<Array<Record<string, unknown>>> {
  const said = String(outcome ?? '')
    .trim()
    .slice(0, 40)
  const rows: Array<Array<Record<string, unknown>>> = [
    /*
     * `crm:menu` rather than a word of its own: the button is disabled, so on
     * a current host it cannot be pressed at all -- but an older Bot API
     * ignores the flag, and there a press must land somewhere. A callback
     * nothing catches is the dead button this repository keeps a census for.
     */
    [{ text: said, callback_data: crmCallback('menu'), disabled: true }],
  ]
  for (const row of cardMenuRows(lead))
    rows.push(row as unknown as Array<Record<string, unknown>>)
  return rows
}

export function afterSentKeyboard(lead?: string | null) {
  const id = String(lead ?? '')
  const rows: InlineKeyboardButton[][] = []
  if (LEAD_ID_RE.test(id)) {
    rows.push([
      Markup.button.url('💬 Открыть чат', `tg://user?id=${id}`),
      btn('👤 История', crmCallback('lead', id)),
    ])
  }
  rows.push(...hubRows())
  return keyboard(rows)
}

/**
 * Under the line that says autopilot has sent something.
 *
 * The stop button comes FIRST and is in the very message the owner reads: an
 * automatic send he did not want must be stoppable where he learns about it,
 * not three menus away.
 */
export function autopilotSentKeyboard(lead?: string | null) {
  const id = String(lead ?? '')
  const rows: InlineKeyboardButton[][] = [
    [btn('⏹ Выключить автопилот', crmCallback('autooff'))],
  ]
  if (LEAD_ID_RE.test(id)) {
    rows.push([
      Markup.button.url('💬 Открыть чат', `tg://user?id=${id}`),
      btn('👤 История', crmCallback('lead', id)),
    ])
  }
  rows.push(...hubRows())
  return keyboard(rows)
}

export function afterCancelKeyboard(lead?: string | null) {
  const id = String(lead ?? '')
  const rows: InlineKeyboardButton[][] = []
  if (LEAD_ID_RE.test(id)) {
    rows.push([btn('✍️ Подготовить заново', crmCallback('prep', id))])
    rows.push([
      btn('⏰ Позже', crmCallback('later', id)),
      btn('🚫 Отказ', crmCallback('refuse', id)),
    ])
  }
  rows.push(...hubRows())
  return keyboard(rows)
}

/** After a prepare turn that ended without a card, or beside a card. */
export function afterTurnKeyboard(lead?: string | null) {
  const id = String(lead ?? '')
  const rows: InlineKeyboardButton[][] = []
  if (LEAD_ID_RE.test(id)) {
    rows.push([
      btn('👤 Кто это', crmCallback('lead', id)),
      btn('⏰ Позже', crmCallback('later', id)),
    ])
  }
  rows.push(...hubRows())
  return keyboard(rows)
}

/** Every failure carries a way forward: retry, the model when it did not look, the hub. */
export function failKeyboard(retry?: string | null, modelHint = false) {
  const rows: InlineKeyboardButton[][] = []
  const first: InlineKeyboardButton[] = []
  if (retry && parseCrmCallback(retry)) first.push(btn('🔄 Ещё раз', retry))
  if (modelHint) first.push(btn('🧠 Модель', crmCallback('model')))
  if (first.length) rows.push(first)
  rows.push(...hubRows())
  return keyboard(rows)
}

/** Under the overview: refresh, the list, and a scoped sweep per bucket that has people. */
export function summaryKeyboard(
  s: {
    by_next?: Record<string, number>
    hot?: number
    segments?: Record<string, number>
    caps?: Record<string, number>
  },
  scopeActive: boolean
) {
  const rows: InlineKeyboardButton[][] = [
    [
      btn('🔄 Обновить', crmCallback('summary')),
      btn('🗓 План', crmCallback('plan')),
    ],
    [btn('👥 Кому писать', crmCallback('leads'))],
  ]
  const seg = (k: string, fallback: number) =>
    Number(s.segments?.[k] ?? fallback)
  const cap = (k: string) =>
    s.caps?.[k] !== undefined ? Number(s.caps[k]) : undefined
  const reply = seg('waiting', Number(s.by_next?.reply ?? 0))
  const hot = seg('hot', Number(s.hot ?? 0))
  const talk = seg('talk', Number(s.by_next?.talk ?? 0))
  const due = seg('due', 0)
  const ours = seg('ours', 0)
  const winback = seg('winback', 0)
  const second: InlineKeyboardButton[] = []
  if (reply > 0)
    second.push(
      btn(
        `✉️ Ответить ждущим ${takeLabel(reply, cap('waiting'))}`,
        crmCallback('waiting')
      )
    )
  if (hot > 0)
    second.push(
      btn(`🔥 Горячие ${takeLabel(hot, cap('hot'))}`, crmCallback('hot'))
    )
  if (second.length) rows.push(second)
  const third: InlineKeyboardButton[] = []
  if (talk > 0)
    third.push(
      btn(`💬 Поговорить ${takeLabel(talk, cap('talk'))}`, crmCallback('talk'))
    )
  if (due > 0)
    third.push(btn(`⏰ Пора ${takeLabel(due, cap('due'))}`, crmCallback('due')))
  if (ours > 0)
    third.push(
      btn(`🤝 Мы молчим ${takeLabel(ours, cap('ours'))}`, crmCallback('ours'))
    )
  if (third.length) rows.push(third)
  if (winback > 0)
    rows.push([
      btn(
        `💎 Вернуть ${takeLabel(winback, cap('winback'))}`,
        crmCallback('winback')
      ),
    ])
  if (scopeActive)
    rows.push([
      btn('⏹ Стоп обход', crmCallback('stop')),
      btn('📍 Где обход', crmCallback('status')),
    ])
  rows.push([
    btn('🔄 Обход', crmCallback('sweep')),
    btn('🧠 Модель', crmCallback('model')),
  ])
  return keyboard(rows)
}

/** The render's own rule, mirrored, for a brief that arrives without `next`. */
export function nextOf(o: { waiting?: boolean; signals?: string[] }): string {
  if (o.waiting) return 'reply'
  const s = o.signals ?? []
  const asked = s.includes('price') || s.includes('buy')
  if (s.includes('service') && asked) return 'deliver'
  if (asked) return 'offer'
  return 'talk'
}

/** For tests and ratchets: every callback a markup renders. */
export function allCallbacks(
  markup:
    | { reply_markup?: { inline_keyboard?: InlineKeyboardButton[][] } }
    | undefined
): string[] {
  const rows = markup?.reply_markup?.inline_keyboard ?? []
  return rows
    .flat()
    .map(b => ('callback_data' in b ? String(b.callback_data) : ''))
    .filter(Boolean)
}
