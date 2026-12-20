/**
 * Автотест обработчика /start с фейковым апдейтом.
 *
 * Покрывает: бот отвечает на /start и не падает, даже если
 * клавиатура не уходит (ошибка 400 "not enough rights" перехватывается).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))

vi.mock('@/helpers/centralizedLanguage', () => ({
  isRussianFromState: vi.fn(() => true),
}))

const replyMock = vi.fn()

vi.mock('@/services/trackEvent', () => ({
  track: vi.fn(async () => undefined),
}))

vi.mock('@/navigation/helpers/startGreeting', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/navigation/helpers/startGreeting')>()
  return {
    ...actual,
    shouldShowRubles: vi.fn(() => false),
  }
})

import { showStartGreeting } from '@/navigation/helpers/startGreeting'
import { track } from '@/services/trackEvent'
import { logger } from '@/utils/logger'

function makeCtx(overrides: Record<string, unknown> = {}): any {
  return {
    from: { id: 144022504, first_name: 'Dmitrii', is_bot: false },
    chat: { id: 144022504, type: 'private' },
    reply: replyMock,
    ...overrides,
  }
}

beforeEach(() => {
  replyMock.mockReset()
  vi.mocked(track).mockReset()
  vi.mocked(logger.warn).mockReset()
  vi.mocked(logger.error).mockReset()
})

describe('showStartGreeting', () => {
  it('отвечает на /start приветствием и не падает', async () => {
    replyMock.mockResolvedValue({ message_id: 1 })
    const ctx = makeCtx()

    await showStartGreeting(ctx)

    expect(replyMock).toHaveBeenCalledTimes(2)
    expect(String(replyMock.mock.calls[0][0])).toContain('Привет')
    expect(track).toHaveBeenCalledWith(ctx as any, 'menu_shown')
  })

  it('если вторая reply (кнопки) падает с 400 — не ломает поток, лог один раз', async () => {
    const err400 = Object.assign(
      new Error(
        '400: Bad Request: not enough rights to send text messages to the chat'
      ),
      { code: 400 }
    )
    replyMock
      .mockResolvedValueOnce({ message_id: 1 }) // текст ушёл
      .mockRejectedValueOnce(err400) // кнопки — 400
    const ctx = makeCtx()

    await expect(showStartGreeting(ctx)).resolves.toBeUndefined()
    expect(replyMock).toHaveBeenCalledTimes(2)
    expect(logger.warn).toHaveBeenCalledWith(
      '[startGreeting] buttons were not sent',
      expect.objectContaining({ telegramId: 144022504 })
    )
  })

  it('при недоступном трекинге /start всё равно отвечает', async () => {
    vi.mocked(track).mockRejectedValueOnce(new Error('track down'))
    replyMock.mockResolvedValue({ message_id: 1 })
    const ctx = makeCtx()

    await expect(showStartGreeting(ctx)).resolves.toBeUndefined()
    expect(replyMock).toHaveBeenCalledTimes(2)
  })

  it('при полной недоступности Telegram API — ошибка прокидывается наружу', async () => {
    replyMock.mockRejectedValue(new Error('ECONNRESET'))
    const ctx = makeCtx()

    await expect(showStartGreeting(ctx)).rejects.toThrow('ECONNRESET')
  })
})
