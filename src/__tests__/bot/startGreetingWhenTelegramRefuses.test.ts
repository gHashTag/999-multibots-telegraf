import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * /start WHEN TELEGRAM REFUSES THE SECOND MESSAGE.
 *
 * The greeting is two messages on purpose: the first carries
 * `remove_keyboard` (a stale wizard keyboard from 87 places has to be cleared)
 * and the second carries the buttons, because Telegram allows one reply_markup
 * per message. So the greet-and-show pair has two independent chances to fail,
 * and the interesting failure is the second one: the person HAS been greeted,
 * and what they are missing is every door.
 *
 * `showStartGreeting` already chose an answer to that — the greeting stands,
 * the refusal is logged, nothing is thrown. Nothing tested it: the only test
 * of this file (`startGreeting.test.ts`) reads its source and checks the
 * words; no test ever made the send fail. This one does, with the database,
 * Telegram and the tracking beacon replaced.
 */

const logger = vi.hoisted(() => ({
  warn: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/utils/logger', () => ({ logger }))
vi.mock('@/navigation/topics/team', () => ({ moneyHere: async () => true }))
vi.mock('@/core/bot/shouldShowRubles', () => ({ shouldShowRubles: () => true }))
vi.mock('@/services/trackEvent', () => ({ track: () => {} }))

import { showStartGreeting } from '@/navigation/helpers/startGreeting'

type Sent = { text: string; extra?: Record<string, unknown> }

/**
 * A context that answers like Telegram, and fails on the message it is told to.
 * `language` is set in `state`, which is where the language middleware puts it
 * once per request; no database is consulted.
 */
function contextFor(options: {
  language?: 'ru' | 'en'
  chatType?: 'private' | 'group'
  failOnCall?: number
}) {
  const sent: Sent[] = []
  let calls = 0
  const reply = vi.fn(async (text: string, extra?: Record<string, unknown>) => {
    calls += 1
    if (options.failOnCall === calls) {
      throw new Error('400: Bad Request: message is too long')
    }
    sent.push({ text, extra })
    return { message_id: calls }
  })
  const ctx = {
    from: { id: 4242, first_name: 'Тест', language_code: options.language },
    chat: { id: 4242, type: options.chatType ?? 'private' },
    state: options.language ? { userLanguage: options.language } : {},
    session: {},
    reply,
  }
  return { ctx, sent, reply }
}

beforeEach(() => {
  logger.warn.mockClear()
})

describe('the greeting and its doors', () => {
  it("sends the words first and the buttons second, in the person's language", async () => {
    const ru = contextFor({ language: 'ru' })
    await showStartGreeting(ru.ctx as never)
    expect(ru.sent).toHaveLength(2)
    expect(ru.sent[0].text).toContain('Привет') // cyrillic-ok: UI text
    expect(ru.sent[1].text).toContain('С чего начнём') // cyrillic-ok: UI text
    const keyboard = ru.sent[1].extra?.reply_markup as {
      inline_keyboard?: { text?: string }[][]
    }
    expect(keyboard?.inline_keyboard?.length).toBeGreaterThan(1)

    const en = contextFor({ language: 'en' })
    await showStartGreeting(en.ctx as never)
    expect(en.sent[0].text).toContain('Hi')
    expect(en.sent[0].text).not.toMatch(/Привет/) // cyrillic-ok: UI text
  })

  it('clears a stale keyboard with the first message', async () => {
    /*
     * The first message is the reason there are two: a person who left a
     * wizard mid-way carries its keyboard, and a greeting drawn under it reads
     * as part of that wizard.
     */
    const { ctx, sent } = contextFor({ language: 'en' })
    await showStartGreeting(ctx as never)
    expect(sent[0].extra?.parse_mode).toBe('HTML')
    expect(sent[0].extra?.reply_markup).toMatchObject({
      remove_keyboard: true,
    })
  })
})

describe('when the buttons cannot be sent', () => {
  it('keeps the greeting and does not throw', async () => {
    const { ctx, sent } = contextFor({ language: 'ru', failOnCall: 2 })
    await expect(showStartGreeting(ctx as never)).resolves.toBeUndefined()
    expect(sent).toHaveLength(1) // the greeting landed; only the doors were lost
    expect(sent[0].text).toContain('Привет') // cyrillic-ok: UI text
  })

  it('logs the refusal with the person, and nothing that was in the message', async () => {
    const { ctx } = contextFor({ language: 'en', failOnCall: 2 })
    await showStartGreeting(ctx as never)
    expect(logger.warn).toHaveBeenCalledTimes(1)
    const [line, payload] = logger.warn.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ]
    expect(line).toContain('buttons were not sent')
    expect(payload.telegramId).toBe(4242)
    expect(String(payload.error)).toContain('message is too long')
    /*
     * The payload may name the place and the reason. It may not carry the
     * greeting body: a name typed by a person is the only user data in it, and
     * a log is not where it belongs.
     */
    expect(JSON.stringify(payload)).not.toContain('Тест')
    expect(JSON.stringify(payload)).not.toContain('Where do we start')
  })

  it('says nothing about doors it cannot offer outside a private chat', async () => {
    /*
     * web_app buttons are illegal in a group, and a url button would open the
     * host in a browser where the person is not signed in. In a group the only
     * door left is a person, so the buttons row must not pretend otherwise.
     */
    const { ctx, sent } = contextFor({ language: 'en', chatType: 'group' })
    await showStartGreeting(ctx as never)
    const keyboard = sent[1].extra?.reply_markup as {
      inline_keyboard?: { web_app?: unknown }[][]
    }
    const flat = keyboard?.inline_keyboard?.flat() ?? []
    expect(flat.some(button => button.web_app)).toBe(false)
  })
})
