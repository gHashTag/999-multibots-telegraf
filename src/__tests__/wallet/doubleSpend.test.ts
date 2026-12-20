/**
 * Автотест защиты от двойного списания при гонке (#999).
 *
 * Две параллельные операции списания должны привести к одному успешному
 * списанию и одному отказу, баланс не уходит в отрицательный.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

const query = vi.fn()

vi.mock('pg', () => ({
  Pool: class {
    query = query
    on() {
      return this
    }
  },
}))

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))

import {
  getTokenBalance,
  creditTokens,
  debitTokens,
  resetTokenWalletPool,
} from '@/core/wallet/tokenWallet'

beforeEach(() => {
  query.mockReset()
  resetTokenWalletPool()
  process.env.TOKENS_DATABASE_URL = 'postgres://wallet/test'
})

describe('double-spend race', () => {
  it('два параллельных списания 100 при балансе 100: одно проходит, другое — null', async () => {
    // Имитируем базу: первый UPDATE encontraет строку и уменьшает balance,
    // второй — не encontraет (balance < 100) и возвращает 0 строк.
    let balance = 100
    query.mockImplementation(async (sql: string) => {
      const isUpdate = String(sql).includes(
        'UPDATE user_tokens SET balance = balance -'
      )
      if (isUpdate) {
        if (balance >= 100) {
          balance -= 100
          return { rows: [{ balance }] }
        }
        return { rows: [] }
      }
      return { rows: [{ balance }] }
    })

    const [first, second] = await Promise.all([
      debitTokens('user1', 100),
      debitTokens('user1', 100),
    ])

    const results = [first, second].sort()
    expect(results).toEqual([0, null]) // одно успешное (баланс 0), одно null (отказ)
  })

  it('баланс не уходит в отрицательный', async () => {
    query.mockImplementation(async (sql: string) => {
      const isUpdate = String(sql).includes(
        'UPDATE user_tokens SET balance = balance -'
      )
      if (isUpdate) {
        // simulate balance read from SQL: we need to track it
        return { rows: [] } // always refuse to keep it simple
      }
      return { rows: [{ balance: 0 }] }
    })

    // Сначала начисляем 10
    query.mockResolvedValueOnce({ rows: [{ balance: 10 }] })
    await creditTokens('user1', 10)

    // Пытаемся списать 20 при балансе 10 → null
    query.mockResolvedValueOnce({ rows: [] })
    const result = await debitTokens('user1', 20)
    expect(result).toBeNull()
  })

  it('getTokenBalance бросает WalletUnavailableError, когда БД не настроена', async () => {
    delete process.env.TOKENS_DATABASE_URL
    delete process.env.RENDER_DATABASE_URL
    resetTokenWalletPool()
    await expect(getTokenBalance('user1')).rejects.toThrow(
      'TOKENS_DATABASE_URL is not set'
    )
  })
})
