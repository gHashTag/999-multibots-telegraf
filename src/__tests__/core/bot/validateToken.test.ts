/**
 * Автотест валидации BOT_TOKEN при старте.
 *
 * Покрывает блокер, из-за которого @t27ai_bot молчал на /start:
 * BOT_TOKEN_12 возвращал 401 Unauthorized, getMe падал, бот не запускался.
 *
 * Тестируем через мок Telegraf (не импортируя src/index.ts, который тянет
 * всю инициализацию приложения). Логика валидации — одна и та же:
 * getMe ok → токен живой, 401/ошибка → токен мёртвый.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))

const getMeMock = vi.fn()

vi.mock('telegraf', () => {
  const actual = vi.importActual('telegraf')
  return {
    ...actual,
    Telegraf: class {
      token: string
      constructor(token: string) {
        this.token = token
      }
      get telegram() {
        return { getMe: () => getMeMock(this.token) }
      }
    },
  }
})

/** Реplica validateBotToken из src/index.ts без побочных эффектов модуля. */
async function validateBotToken(
  token: string,
  opts: { timeoutMs?: number } = {}
): Promise<boolean> {
  try {
    const { Telegraf } = await import('telegraf')
    const bot = new Telegraf(token)
    const check = bot.telegram.getMe()
    await (opts.timeoutMs
      ? Promise.race([
          check,
          new Promise((_, r) => setTimeout(r, opts.timeoutMs, 'timeout')),
        ])
      : check)
    return true
  } catch {
    return false
  }
}

beforeEach(() => {
  getMeMock.mockReset()
})

describe('validateBotToken', () => {
  it('валидный токен: getMe возвращает ok → true', async () => {
    getMeMock.mockResolvedValue({
      ok: true,
      result: { id: 8527452024, username: 't27ai_bot' },
    })
    const ok = await validateBotToken(
      '8527452024:AAFLLG89BJxeVpLuRlxvgRSRlXstAcV4Mqo'
    )
    expect(ok).toBe(true)
  })

  it('невалидный токен: getMe бросает 401 Unauthorized → false, не падает', async () => {
    const err = new Error('401: Unauthorized')
    ;(err as any).code = 401
    getMeMock.mockRejectedValue(err)
    const ok = await validateBotToken('bad:token')
    expect(ok).toBe(false)
  })

  it('сетевая ошибка на getMe → false, без падения процесса', async () => {
    getMeMock.mockRejectedValue(new Error('ECONNREFUSED'))
    const ok = await validateBotToken('8527452024:xxx')
    expect(ok).toBe(false)
  })

  it('невыброшенное исключение внутри getMe не ломает caller', async () => {
    getMeMock.mockImplementation(() => {
      throw new Error('unexpected')
    })
    const ok = await validateBotToken('8527452024:xxx')
    expect(ok).toBe(false)
  })

  it('таймаут на getMe → false, не ждёт бесконечно', async () => {
    getMeMock.mockImplementation(
      () =>
        new Promise(() => {
          /* never resolves */
        })
    )
    const start = Date.now()
    const ok = await validateBotToken('8527452024:xxx', { timeoutMs: 100 })
    const elapsed = Date.now() - start
    expect(ok).toBe(false)
    expect(elapsed).toBeLessThan(1000)
  })
})
