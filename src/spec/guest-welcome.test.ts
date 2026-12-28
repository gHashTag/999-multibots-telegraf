/**
 * Spec guest-welcome.t27 against the bot: every spec test title stands here
 * word for word, and the button of the business chat is asked for real.
 */
import { describe, expect, it, vi } from 'vitest'
import * as SPEC from './guest-welcome.gen'
import { mayGreet, mayOfferLink } from './guest-welcome.logic'
import { replyButton } from '@/services/businessBotService'

vi.mock('@/services/aiChatService', () => ({
  chatWithAI: vi.fn(),
  AI_CHAT_MODELS: {},
}))
vi.mock('@/services/modelSwitch', () => ({
  ingestChats: vi.fn(),
  mirrorDm: vi.fn(),
}))

const BOT = 'some_bot'
const APP = `https://t.me/${BOT}?startapp=feed`
const never = () => null
const ago = (h: number) => () => h

describe('guest-welcome: the entrance is the same at every bot', () => {
  it('words of the answer alone bring no link', () => {
    expect(mayOfferLink(false, false, true, 0)).toBe(false)
    expect(mayOfferLink(false, false, false, 1000)).toBe(false)
    // The two answers that carried the button for nothing.
    for (const said of [
      'Пришлите текст, я посмотрю и отвечу.', // cyrillic-ok
      'Красивое фото! Где это снято?', // cyrillic-ok
    ])
      expect(replyButton(BOT, said, 'Привет, как дела?', never)).toBeNull() // cyrillic-ok
  })

  it('a guest who wants it gets it, even twice', () => {
    expect(mayOfferLink(true, false, true, 0)).toBe(true)
    expect(mayOfferLink(true, true, false, 0)).toBe(true)
    expect(mayOfferLink(true, true, false, 1)).toBe(true)
    const want = 'Хочу нейрофото' // cyrillic-ok
    expect(replyButton(BOT, 'Да', want, never)?.url).toContain(`t.me/${BOT}`) // cyrillic-ok
    expect(replyButton(BOT, `see ${APP}`, want, ago(0))?.url).toBe(APP)
  })

  it('a talk about the thing is not a button under every answer', () => {
    expect(mayOfferLink(true, false, false, 0)).toBe(false)
    expect(mayOfferLink(true, false, false, SPEC.NAMED_QUIET_H)).toBe(true)
    const want = 'Хочу нейрофото' // cyrillic-ok
    expect(replyButton(BOT, 'Да', want, ago(0))).toBeNull() // cyrillic-ok
    // A message with no word to search by names no service at all.
    for (const short of ['ok', 'да', '👍', '']) // cyrillic-ok
      expect(replyButton(BOT, 'Да', short, never)).toBeNull() // cyrillic-ok
  })

  it('a screen the answer names is offered once, then it is quiet', () => {
    expect(mayOfferLink(false, true, true, 0)).toBe(true)
    expect(mayOfferLink(false, true, false, 0)).toBe(false)
    expect(mayOfferLink(false, true, false, SPEC.SAME_LINK_QUIET_H - 1)).toBe(
      false
    )
    expect(mayOfferLink(false, true, false, SPEC.SAME_LINK_QUIET_H)).toBe(true)
    expect(replyButton(BOT, `see ${APP}`, 'ok', never)?.url).toBe(APP)
    expect(replyButton(BOT, `see ${APP}`, 'ok', ago(1))).toBeNull()
  })

  it('a guest is greeted once', () => {
    expect(mayGreet(false)).toBe(true)
    expect(mayGreet(true)).toBe(false)
  })

  it('every law says who holds it, and the debts are counted', () => {
    expect(SPEC.LAWS).toHaveLength(SPEC.LAW_COUNT)
    expect(SPEC.HELD_BY).toHaveLength(SPEC.LAW_COUNT)
    expect(SPEC.NOT_BOUND_YET).toBe(3)
  })
})
