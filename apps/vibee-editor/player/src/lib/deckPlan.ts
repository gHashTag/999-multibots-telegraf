/**
 * THE SLIDES OF A DECK, EXACTLY AS MANY AS WERE ASKED FOR (deck-ask.t27).
 *
 * The agent takes a small number of slides in one question and sometimes
 * writes fewer than asked. Here the question carries the person's whole
 * message, a long deck is written in parts, and what is missing is asked for
 * again, with the headings that are already there.
 */
import {
  BATCH,
  SPARE_ASKS,
} from '../../../packages/vibee-atoms/src/spec/deck-ask.gen'
import {
  readPlan,
  type Job,
  type Plan,
  type Reply,
} from '../vendor/t27-chat/lib/homeAgent'
import {
  deckFromPlan,
  isPaste,
  wantsDeck,
  type Deck,
  type Slide,
  type Source,
} from '../vendor/t27-chat/lib/homeDeck'
import { LANGUAGES, LIMITS } from '../vendor/t27-chat/lib/homeAgent.gen'
import type { Lang } from '../vendor/t27-chat/lib/homeChat.gen'

type Page = Plan['slides'][number]
export type Ask = (job: Job) => Promise<Reply | null>

/** A text with no order in it becomes slides as it stands; an order goes to the agent whole. */
export const isOwnText = (said: string): boolean =>
  isPaste(said) && (!wantsDeck(said) || said.length > LIMITS.TOPIC_MAX)

export interface PlanAsk {
  said: string
  lang: Lang
  /** Slides after the cover. */
  want: number
  /** Slides that are there already. */
  have?: Page[]
  title?: string
  facts: string
  /** A word about the reader, when the site itself knows the subject. */
  reader?: string
}

/** What the agent is told besides the message itself. */
export function briefOf(a: PlanAsk, pages: Page[], now: number): string {
  const rest = a.want - pages.length - now
  const notes = [
    'Follow every wish in the message above: the order, the style, the audience, what to say and what to leave out.',
    'A text in the message is the source: keep its facts, names and numbers.',
    `If the message asks for another language than ${LANGUAGES[a.lang]}, or is written in one, use that language.`,
    `The cover is slide 1 and is made apart; the first slide you write is slide ${pages.length + 2} of ${a.want + 1}. A slide the message names by its number stands at that number.`,
    ...(pages.length
      ? [
          `These slides are written already, do not repeat them: ${pages.map(p => p.h).join('; ')}. Continue after them.`,
        ]
      : []),
    ...(rest > 0
      ? [`This is one part: ${rest} more slides follow, so do not close yet.`]
      : []),
    ...(a.reader ? [a.reader] : []),
  ].join(' ')
  return `${a.said.slice(0, LIMITS.TOPIC_MAX - notes.length - 4)}\n\n(${notes})`
}

/** Null when no answer came at all; fewer pages than asked when the agent stopped halfway. */
export async function planPages(
  a: PlanAsk,
  ask: Ask,
  alive: () => boolean
): Promise<{ title: string; pages: Page[]; by: string } | null> {
  const pages = [...(a.have ?? [])]
  let title = a.title ?? ''
  let by = ''
  let answered = pages.length > 0
  const asks =
    Math.max(1, Math.ceil((a.want - pages.length) / BATCH)) + SPARE_ASKS
  for (let k = 0; k < asks && (!answered || pages.length < a.want); k++) {
    const now = Math.min(BATCH, Math.max(1, a.want - pages.length))
    const r = await ask({
      task: 'plan',
      lang: a.lang,
      topic: briefOf(a, pages, now),
      n: Math.max(2, now), // the reader of plans takes no less than two
      facts: a.facts,
    })
    if (!alive()) return null
    if (!r) break
    const plan = readPlan(r.text)
    if (!plan) continue
    answered = true
    title ||= plan.title
    by = r.model
    const had = new Set(pages.map(p => p.t))
    pages.push(...plan.slides.filter(p => !had.has(p.t)).slice(0, now))
  }
  return answered ? { title, pages: pages.slice(0, a.want), by } : null
}

/** The vendored builder stops at twelve slides; a longer deck is built in parts of the same kind. */
export function wholeDeck(
  topic: string,
  plan: Plan,
  src: Source[],
  lang: Lang,
  keep: Slide[] = []
): Deck {
  const deck = deckFromPlan(
    topic,
    { ...plan, slides: plan.slides.slice(0, BATCH) },
    src,
    lang,
    keep
  )
  for (let i = BATCH; i < plan.slides.length; i += BATCH)
    deck.slides.push(
      ...deckFromPlan(
        topic,
        { ...plan, slides: plan.slides.slice(i, i + BATCH) },
        [],
        lang,
        keep
      ).slides.slice(1)
    )
  return deck
}
