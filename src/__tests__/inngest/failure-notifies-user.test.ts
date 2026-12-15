/**
 * A FAILED PAID JOB MUST REACH THE USER, NOT ONLY THE ADMIN.
 *
 * Measured 2026-12-15: createInngestFailureHandler alerted ADMIN_CHAT_ID and
 * stopped. The render wizards charge stars up front and promise a completion
 * notice, so when render-riddle-run exhausted its retries the paying user
 * got silence -- admin knew, the person who paid did not.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'

const sentToUser: string[] = []
vi.mock('@/core/bot', () => ({
  getBotByName: () => ({
    bot: {
      telegram: {
        sendMessage: async (chatId: string | number, text: string) => {
          sentToUser.push(`${chatId}:${text}`)
        },
      },
    },
    error: null,
  }),
}))
const sentToAdmin: string[] = []
const refunds: Array<{ telegramId: string; amount: number }> = []
vi.mock('@/core/supabase/updateUserBalance', () => ({
  updateUserBalance: async (telegramId: string, amount: number) => {
    refunds.push({ telegramId, amount })
    return true
  },
}))
vi.mock('@/interfaces/payments.interface', () => ({
  PaymentType: { MONEY_INCOME: 'MONEY_INCOME', MONEY_OUTCOME: 'MONEY_OUTCOME' },
}))
vi.stubGlobal('fetch', (async (_url: string, init?: RequestInit) => {
  const body = JSON.parse((init?.body as string) ?? '{}') as { text?: string }
  sentToAdmin.push(body.text ?? '')
  return new Response('{}', { status: 200 })
}) as never)
process.env.BOT_TOKEN_1 = 'test-token'
process.env.ADMIN_CHAT_ID = ''

import { createInngestFailureHandler } from '@/inngest_app/client'

const handler = createInngestFailureHandler('render-riddle-run')

beforeEach(() => {
  sentToUser.length = 0
  sentToAdmin.length = 0
  process.env.ADMIN_CHAT_ID = '12345'
})
afterEach(() => {
  delete process.env.ADMIN_CHAT_ID
})

describe('the Inngest failure handler', () => {
  it('tells the paying user their render job died, with the job id prefix as the address', async () => {
    await handler({
      error: new Error('heygen 500 after 3 retries'),
      event: {
        name: 'render/riddle.run',
        data: {
          job_id: 'telegram-8190001592-1765400000000',
          bot_name: 'MetaMuse_Manifest_bot',
        },
      },
      runId: 'run-1',
    })
    expect(sentToUser[0]).toContain('8190001592')
    // The admin alert still fires alongside.
    expect(sentToAdmin.length).toBe(1)
  })

  it('sends nothing extra to a user when the event carries no render job id', async () => {
    await handler({
      error: new Error('not a render job'),
      event: { name: 'other/event', data: { job_id: 'manual-thing' } },
      runId: 'run-2',
    })
    expect(sentToUser).toEqual([])
    expect(sentToAdmin.length).toBe(1)
  })

  it('does not promise an automatic refund it does not perform', async () => {
    await handler({
      error: new Error('boom'),
      event: {
        name: 'render/riddle.run',
        data: { job_id: 'telegram-42-1' },
      },
      runId: 'run-3',
    })
    expect(sentToUser[0].includes('вернётся автоматически')).toBe(false)
    expect(sentToUser[0].includes('поддержк')).toBe(true)
  })

  it('refunds the charged stars when the payload carried the price', async () => {
    const refundsBefore = refunds.length
    await handler({
      error: new Error('hedra 500 after retries'),
      event: {
        name: 'render/riddle.run',
        data: {
          job_id: 'telegram-42-1',
          cost_stars: 118.4,
          bot_name: 'some_bot',
        },
      },
      runId: 'run-4',
    })
    // Rounded to whole stars -- a ledger entry of 118.4 tokens is noise.
    expect(refunds.slice(refundsBefore)).toEqual([
      { telegramId: '42', amount: 118 },
    ])
    expect(sentToUser[0]).toContain('118⭐ возвращены')
  })

  it('does not refund when the price did not travel with the job', async () => {
    const refundsBefore = refunds.length
    await handler({
      error: new Error('boom'),
      event: {
        name: 'render/riddle.run',
        data: { job_id: 'telegram-42-1', cost_stars: 'nan' },
      },
      runId: 'run-5',
    })
    expect(refunds.length).toBe(refundsBefore)
    expect(sentToUser[0].includes('поддержк')).toBe(true)
  })
})
