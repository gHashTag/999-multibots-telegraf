/*
 * THE WELCOME ROAD, AS A TABLE.
 *
 * Owner, 2026-09-09: "on the profile screen we need a welcome onboarding
 * that, step by step, opens the value of the product and leads to payment;
 * after payment we help enter the Telegram password to set up the digital
 * twin; after that a slide for SOUL.md, because the company is built on it".
 *
 * The steps in the owner's order (value -> club -> Telegram -> SOUL -> voice ->
 * photo -> done). Where the road starts is decided from server facts, not from a flag
 * in localStorage: a member who already paid is not shown the paywall again,
 * a connected person is not asked for the phone again, and somebody with a
 * SOUL is not asked to write one. The facts come from three atoms the page
 * already keeps; this module only turns them into a step.
 *
 * Nothing is skipped and nothing is postponed (owner, 2026-09-09, evening:
 * "every step is mandatory, we do not move on until the step is done"). The
 * only way forward is the step itself; the only way out is Telegram's own
 * back button. Where the road starts is still decided from facts, so a
 * person who already did a step is not asked to do it twice.
 */
export type WelcomeStep =
  | 'value'
  | 'how'
  | 'club'
  | 'connect'
  | 'soul'
  | 'voice'
  | 'photo'
  | 'done'

export const WELCOME_STEPS: readonly WelcomeStep[] = [
  'value',
  'how',
  'club',
  'connect',
  'soul',
  'voice',
  'photo',
  'done',
]

export interface WelcomeFacts {
  /** Club membership active right now (server: /api/club/status). */
  club: boolean
  /** Personal Telegram connected (server: /api/tg/connect/status). */
  connected: boolean
  /** A non-empty SOUL.md exists (agent tool soul_get). */
  soul: boolean
  /**
   * A voice of their own exists (server: /api/clone/status).
   *
   * THE THIRD PIECE OF THE CLONE, AND THE ONE THAT HID THE LONGEST. The bot's
   * voiceAvatarWizard has been making ElevenLabs voices and writing them to the
   * user row all along; nothing outside the bot could ask whether one existed,
   * so this road could not have a step for it. Two finished pieces sat
   * unreachable while the clone was described as unbuilt.
   *
   * Absent (undefined) is NOT false: it means the answer has not arrived, or
   * the server said it could not tell. The road must not send somebody to
   * record a voice on the strength of a question that was never answered.
   */
  voice?: boolean
  /** A photo to draw the face from (/api/clone/status). Absent is not false, as with the voice. */
  photo?: boolean
}

export function welcomeStart(facts: WelcomeFacts): WelcomeStep {
  if (!facts.club) return 'value'
  return welcomeAfterClub(facts)
}

/** The first step still open once the club is: what every finished step moves on to. */
export function welcomeAfterClub(facts: Partial<WelcomeFacts>): WelcomeStep {
  if (!facts.connected) return 'connect'
  if (!facts.soul) return 'soul'
  // Only a definite NO opens this step. `undefined` -- the request is still in
  // flight, or the server answered "cannot tell" -- leaves the road finished
  // rather than asking for work that may already be done.
  if (facts.voice === false) return 'voice'
  if (facts.photo === false) return 'photo'
  return 'done'
}

/**
 * THE CLUB STEP IS OVER THE MOMENT THE CLUB IS OPEN.
 *
 * `welcomeStart` decides where the road BEGINS, once, from the facts we had
 * at that moment. It cannot decide anything afterwards -- and the club step
 * is the one step whose fact changes while the person stands on it.
 *
 * Measured 2026-09-22 for 504608015, an invited guest: the app did not know
 * him yet, so the club card drew the signed-out variant; he pressed Telegram's
 * login widget, the widget reloaded the status, and the server answered
 * `active: true, granted: "guest"` -- he was already a member. The card then
 * re-drew as the PRICE, offered him "join for 10 000 stars", and he pressed
 * it. The till is deliberately open to a pass holder (club-membership.ts), so
 * a subscription invoice for a month he already had was minted in his name
 * (hive_events #864) and Telegram's own sheet failed on it. He read that as
 * "we gave you access and you still cannot get in", and he was right: nothing
 * should have shown him a price at all.
 *
 * `deliberate` is the one exception: the admin badge OPENS this step on
 * purpose, precisely because a free pass otherwise makes the till unreachable
 * (owner, 2026-09-22: "я не могу в vibee_agent пройти оплату"). A step opened
 * on purpose is not skipped out from under the person who opened it.
 */
export function clubStepIsOver(
  status: { active?: boolean } | null | undefined,
  deliberate = false
): boolean {
  if (deliberate) return false
  return status?.active === true
}

/** 1-based position for the "step N of 6" line. */
export function welcomeIndex(step: WelcomeStep): number {
  return WELCOME_STEPS.indexOf(step) + 1
}

export function welcomeNext(step: WelcomeStep): WelcomeStep {
  const i = WELCOME_STEPS.indexOf(step)
  return WELCOME_STEPS[Math.min(i + 1, WELCOME_STEPS.length - 1)]
}

export function welcomePrev(step: WelcomeStep): WelcomeStep {
  const i = WELCOME_STEPS.indexOf(step)
  return WELCOME_STEPS[Math.max(i - 1, 0)]
}

/**
 * Compose a SOUL.md from the four answers of the SOUL slide. Headings mirror
 * SOUL_TEMPLATE in SoulEditor.tsx so the full editor shows the same shape.
 * Empty answers keep the heading with the template hint, so nothing the
 * person did not say is invented for them.
 */
export function composeSoul(answers: {
  who: string
  sell: string
  voice: string
  forbidden: string
}): string {
  const block = (title: string, body: string, hint: string) =>
    `## ${title}\n${body.trim() || hint}\n`
  return [
    '# Мой SOUL', // cyrillic-ok: SOUL.md is written in the owner's language
    '',
    block('Кто я', answers.who, '(пока не заполнено)'), // cyrillic-ok: SOUL.md heading
    block('Чем зарабатываю', answers.sell, '(пока не заполнено)'), // cyrillic-ok: SOUL.md heading
    block('Голос', answers.voice, '(пока не заполнено)'), // cyrillic-ok: SOUL.md heading
    block('Что запрещено', answers.forbidden, '(пока не заполнено)'), // cyrillic-ok: SOUL.md heading
  ].join('\n')
}

/** A SOUL is worth saving when at least one answer says something. */
export function soulHasSubstance(answers: {
  who: string
  sell: string
  voice: string
  forbidden: string
}): boolean {
  return Object.values(answers).some(v => v.trim().length > 0)
}

/*
 * THE FAST ROAD (owner, 2026-09-12: "set up the onboarding so that entering
 * the game is quick"). Two things made the road long for a person who was
 * simply invited: the SOUL slide opened with four empty boxes and a dead
 * button, and the last card sent them to the profile, not to the game.
 *
 * Nothing became optional. The SOUL slide now opens with the first answer
 * already written from the Telegram profile the person arrived with -- their
 * name and handle -- so the button is live at once and the rest can be
 * refined later in the SOUL tab. The last card leads into the hive.
 */
export interface SoulSeedSource {
  first_name?: string
  last_name?: string
  username?: string
}

export function soulSeed(user: SoulSeedSource | null | undefined): {
  who: string
  sell: string
  voice: string
  forbidden: string
} {
  const name = [user?.first_name, user?.last_name]
    .map(x => String(x ?? '').trim())
    .filter(Boolean)
    .join(' ')
  const handle = String(user?.username ?? '').trim()
  const who = [name, handle ? `@${handle}` : '']
    .filter(Boolean)
    .join(' ')
    .trim()
  return { who, sell: '', voice: '', forbidden: '' }
}

/** Where the last card of the road sends a person: the game. */
export const WELCOME_EXIT_ROUTE = '/game'
