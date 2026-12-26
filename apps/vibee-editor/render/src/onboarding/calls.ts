/**
 * A CALL BACK TO THE ROAD: one short message from the bot the person already
 * uses, with a button that opens the very step they left.
 *
 * It leaves only when an admin presses for it (CALL_BY_PRESS_ONLY). A person
 * who blocked the bot, or never started it, is reported as such and not tried
 * again by this press.
 */
import { telegramApiFor } from '../telegram-api'
import { telegramBotTokens } from './bot-tokens'
import type { Db, RoadStep } from './road'

export const APP = 'https://app.t27.ai'

type Text = Record<RoadStep, string>
const RU: Text = {
  value:
    'Ты открыл T27 и остановился на первом экране. Посмотри, что двойник сделает за тебя: это одна минута.', // cyrillic-ok
  how: 'Осталось посмотреть, как работает двойник, и можно начинать.', // cyrillic-ok
  club: 'Ты остановился на входе в клуб. Открой этот шаг ещё раз: двойник начинает работать сразу после него.', // cyrillic-ok
  connect:
    'Остался вход в Telegram, чтобы двойник мог отвечать за тебя. Код придёт в этот же Telegram.', // cyrillic-ok
  soul: 'Черновик твоего SOUL.md уже заполнен из профиля. Проверь его и сохрани.', // cyrillic-ok
  voice: 'Остался голос: одно голосовое секунд на пятнадцать.', // cyrillic-ok
  photo: 'Остался последний шаг: одно твоё фото, и двойник готов.', // cyrillic-ok
  done: 'Двойник готов. Напиши ему первую задачу.', // cyrillic-ok
}
const EN: Text = {
  value:
    'You opened T27 and stopped at the first screen. See what the twin does for you: it takes a minute.',
  how: 'One more screen about how the twin works, and you can start.',
  club: 'You stopped at the door of the club. Open the step again: the twin starts right after it.',
  connect:
    'One sign-in to Telegram is left, so the twin can answer for you. The code comes to this same Telegram.',
  soul: 'The draft of your SOUL.md is already filled in from your profile. Check it and save.',
  voice: 'Your voice is left: one voice message of about fifteen seconds.',
  photo: 'The last step: one photo of you, and the twin is ready.',
  done: 'The twin is ready. Write it the first task.',
}

export function callFor(step: RoadStep, language: string | null | undefined) {
  const ru = /^(ru|uk|be|kk)/i.test(String(language ?? 'ru'))
  return {
    text: (ru ? RU : EN)[step],
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: ru ? 'Продолжить' : 'Continue', // cyrillic-ok
            web_app: { url: `${APP}/profile?road=${step}` },
          },
        ],
      ],
    },
  }
}

export type Sent = 'sent' | 'no_chat' | 'failed'

/** @returns the bot's username for each token, asked once per process. */
const names = new Map<string, string>()
async function nameOf(token: string, send: typeof fetch): Promise<string> {
  const known = names.get(token)
  if (known !== undefined) return known
  try {
    const r = await send(`${telegramApiFor(token)}/getMe`)
    const d = (await r.json()) as { result?: { username?: string } }
    const name = String(d.result?.username ?? '').toLowerCase()
    names.set(token, name)
    return name
  } catch {
    return ''
  }
}

/**
 * One message from a bot this person knows: their own bot first. `only` keeps
 * the bots of other clients out of it: a stranger's bot in the chat would tell
 * the person whose neighbours they are.
 */
export async function tellPerson(
  db: Db,
  id: string,
  words: (language: string | null | undefined) => object,
  send: typeof fetch = fetch,
  only?: readonly string[]
): Promise<Sent> {
  const { rows } = await db.query(
    'SELECT * FROM users WHERE telegram_id::text = $1 LIMIT 1',
    [id]
  )
  const user = rows[0] ?? {}
  const farm = telegramBotTokens()
  const own = String(user.bot_name ?? '').toLowerCase()
  // Their own bot first: the others have most likely never been started.
  const ranked: string[] = []
  for (const token of farm) {
    const name = own || only ? await nameOf(token, send) : ''
    if (own && name === own) ranked.unshift(token)
    else if (!only || only.includes(name)) ranked.push(token)
  }
  let answer: Sent = 'no_chat'
  for (const token of ranked) {
    try {
      const r = await send(`${telegramApiFor(token)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: Number(id),
          ...words(user.language_code),
        }),
      })
      if (r.ok) return 'sent'
      // 400 "chat not found" and 403 "blocked": this bot cannot, another may.
      if (r.status !== 400 && r.status !== 403) answer = 'failed'
    } catch {
      answer = 'failed'
    }
  }
  return answer
}

export const callPerson = (
  db: Db,
  id: string,
  step: RoadStep,
  send: typeof fetch = fetch
): Promise<Sent> => tellPerson(db, id, lang => callFor(step, lang), send)
