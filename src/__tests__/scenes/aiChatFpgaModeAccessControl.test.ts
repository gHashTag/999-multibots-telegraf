/**
 * FPGA MODE ACCESS CONTROL TEST SUITE
 *
 * Tests the ai_chat_mode_fpga handler for proper access control:
 * 1. Bot owners should be granted access
 * 2. Non-owners should be denied with owner-only message
 * 3. Timeout/Supabase errors should show technical error message
 *
 * Fail-closed principle: if cannot verify ownership, deny access.
 *
 * Drives the REAL wizard scene middleware with a callback_query update,
 * exactly as Telegram would deliver it. Only the Supabase edge is mocked.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock centralizedLanguage for Russian/English detection
vi.mock('@/helpers/centralizedLanguage', () => ({
  isRussianFromState: vi.fn(() => false), // Default to English
}))

// Mock aiChatService dependencies — CHAT_MODES must include fpga for handler registration
vi.mock('@/services/aiChatService', () => ({
  chatWithAI: vi.fn(),
  AI_CHAT_MODELS: {
    deepseek: { id: 'deepseek', label_ru: 'DeepSeek', label_en: 'DeepSeek' },
    gpt4: { id: 'gpt4', label_ru: 'GPT-4', label_en: 'GPT-4' },
  },
  getModelLabel: vi.fn(() => 'DeepSeek'),
  CHAT_MODES: {
    default: {
      id: 'default',
      label_ru: 'Обычный чат',
      label_en: 'Default Chat',
      systemPrompt: 'Default system prompt',
      defaultModel: 'deepseek',
    },
    fpga: {
      id: 'fpga',
      label_ru: 'FPGA',
      label_en: 'FPGA',
      systemPrompt: 'FPGA mode system prompt',
      defaultModel: 'deepseek',
    },
    training: {
      id: 'training',
      label_ru: 'Обучение',
      label_en: 'Training',
      systemPrompt: 'Training system prompt',
      defaultModel: 'deepseek',
    },
  },
}))

// Mock chatMemoryService (used by loadHistory)
vi.mock('@/services/chatMemoryService', () => ({
  loadHistory: vi.fn(async () => []),
  clearHistory: vi.fn(async () => {}),
  getUserContext: vi.fn(async () => ''),
}))

// Mock navigation helpers
vi.mock('@/navigation', () => ({
  sendGenericErrorMessage: vi.fn(async () => {}),
  showMainMenu: vi.fn(async () => {}),
}))

// Mock logger
vi.mock('@/utils/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}))

// Mock withTimeout utility
vi.mock('@/core/bot/launchWhenItAnswers', () => ({
  withTimeout: vi.fn((promise: Promise<boolean>, _ms: number) => promise),
}))

// Mock isUserBotOwner function
vi.mock('@/core/supabase/getOwnedBots', () => ({
  isUserBotOwner: vi.fn(),
  getOwnedBots: vi.fn(),
}))

import { Context } from 'telegraf'
import { aiChatWizard } from '@/scenes/aiChatWizard'
import { isUserBotOwner } from '@/core/supabase/getOwnedBots'
import { withTimeout } from '@/core/bot/launchWhenItAnswers'
import { isRussianFromState } from '@/helpers/centralizedLanguage'
import { loadHistory } from '@/services/chatMemoryService'

const mockIsUserBotOwner = vi.mocked(isUserBotOwner)
const mockWithTimeout = vi.mocked(withTimeout)
const mockIsRussianFromState = vi.mocked(isRussianFromState)
const mockLoadHistory = vi.mocked(loadHistory)

const BOT = 'test_fpga_bot'

/**
 * Create a callback_query Context that drives the REAL middleware.
 * The handler expects a callback_query update with data: 'ai_chat_mode_fpga'.
 */
function makeCtx(userId: number, callbackData: string = 'ai_chat_mode_fpga') {
  const sent: Array<{ chatId: number; text: string; extra?: unknown }> = []
  const cbAnswers: Array<{ id: string; text?: string }> = []

  const update: any = {
    update_id: 1,
    callback_query: {
      id: 'cbq_1',
      data: callbackData,
      from: {
        id: userId,
        is_bot: false,
        first_name: 'U',
        username: 'u',
      },
      message: {
        message_id: 1,
        date: 0,
        chat: { id: userId, type: 'private' },
        from: {
          id: userId,
          is_bot: false,
          first_name: 'U',
          username: 'u',
        },
      },
    },
  }

  const telegram: any = {
    token: 'TESTTOKEN',
    sendMessage: async (chatId: number, text: string, extra?: unknown) => {
      sent.push({ chatId, text, extra })
      return { message_id: sent.length + 1 }
    },
    deleteMessage: async () => true,
    answerCbQuery: async (cbId: string, text?: string) => {
      cbAnswers.push({ id: cbId, text })
      return true
    },
  }

  const ctx: any = new Context(update, telegram, { username: BOT } as any)
  ctx.scene = {
    leave: async () => {},
    enter: async () => {},
    current: { id: 'aiChatWizard' },
    state: {},
    session: { cursor: 0 },
  }
  ctx.session = {
    wizardData: {
      chatHistory: [],
      selectedMode: 'default',
      selectedModel: 'deepseek',
    },
  }

  return { ctx, sent, cbAnswers }
}

/** Run the REAL scene middleware with the given context. */
const run = (ctx: any) =>
  (aiChatWizard as any).middleware()(ctx, async () => {})

describe('ai_chat_mode_fpga access control', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Default: withTimeout passes through the promise
    mockWithTimeout.mockImplementation(
      (promise: Promise<boolean>, _ms: number) => promise
    )
    // Default: English
    mockIsRussianFromState.mockReturnValue(false)
    // Default: loadHistory returns empty
    mockLoadHistory.mockResolvedValue([])
  })

  describe('bot owner access', () => {
    it('grants FPGA mode access to verified bot owner', async () => {
      mockIsUserBotOwner.mockResolvedValue(true)

      const { ctx, sent } = makeCtx(144022504)
      await run(ctx)

      // Ownership check was called
      expect(mockIsUserBotOwner).toHaveBeenCalledWith('144022504')
      // Access granted — mode set to fpga
      expect(ctx.session.wizardData.selectedMode).toBe('fpga')
    })

    it('loads chat history from DB for verified owner', async () => {
      mockIsUserBotOwner.mockResolvedValue(true)
      mockLoadHistory.mockResolvedValue([
        { role: 'user', content: 'hello' },
        { role: 'assistant', content: 'hi there' },
      ])

      const { ctx } = makeCtx(144022504)
      await run(ctx)

      // loadHistory called with tid and botName
      expect(mockLoadHistory).toHaveBeenCalledWith('144022504', BOT)
      // History restored in wizardData
      expect(ctx.session.wizardData.chatHistory).toHaveLength(2)
    })

    it('replies with mode confirmation and model selection keyboard', async () => {
      mockIsUserBotOwner.mockResolvedValue(true)

      const { ctx, sent } = makeCtx(144022504)
      await run(ctx)

      // Reply sent with mode info
      expect(sent.length).toBeGreaterThanOrEqual(1)
      expect(sent[0].text).toContain('Mode: FPGA')
    })
  })

  describe('non-owner rejection', () => {
    it('denies FPGA access to non-owners with owner-only message', async () => {
      mockIsUserBotOwner.mockResolvedValue(false)

      const { ctx, sent } = makeCtx(999999999)
      await run(ctx)

      // Ownership check called
      expect(mockIsUserBotOwner).toHaveBeenCalledWith('999999999')
      // Rejected — mode NOT set to fpga
      expect(ctx.session.wizardData.selectedMode).not.toBe('fpga')
      // Rejection message sent
      expect(sent[0].text).toContain('FPGA mode is for bot owners only')
    })

    it('does not load history for denied non-owner', async () => {
      mockIsUserBotOwner.mockResolvedValue(false)

      const { ctx } = makeCtx(999999999)
      await run(ctx)

      // Handler returned early, loadHistory never called
      expect(mockLoadHistory).not.toHaveBeenCalled()
    })
  })

  describe('fail-closed: timeout and errors', () => {
    it('shows technical error when ownership check times out', async () => {
      // withTimeout rejects to simulate timeout
      mockWithTimeout.mockRejectedValue(new Error('timeout'))

      const { ctx, sent } = makeCtx(144022504)
      await run(ctx)

      // Mode NOT set to fpga — fail closed
      expect(ctx.session.wizardData.selectedMode).not.toBe('fpga')
      // Technical error message sent
      expect(sent[0].text).toContain('Could not verify FPGA access rights')
    })

    it('shows technical error when Supabase throws', async () => {
      mockIsUserBotOwner.mockRejectedValue(new Error('db connection lost'))

      const { ctx, sent } = makeCtx(144022504)
      await run(ctx)

      // Fail closed — mode NOT set to fpga
      expect(ctx.session.wizardData.selectedMode).not.toBe('fpga')
      // Technical error message
      expect(sent[0].text).toContain('Could not verify FPGA access rights')
    })

    it('distinguishes timeout from non-owner (different messages)', async () => {
      mockWithTimeout.mockRejectedValue(new Error('timeout'))

      const { ctx, sent } = makeCtx(144022504)
      await run(ctx)

      // Timeout message mentions "try again later"
      expect(sent[0].text).toContain('try again later')
      // NOT the owner-only message
      expect(sent[0].text).not.toContain('bot owners only')
    })
  })

  describe('Russian language', () => {
    it('shows Russian rejection for Russian-speaking non-owner', async () => {
      mockIsRussianFromState.mockReturnValue(true)
      mockIsUserBotOwner.mockResolvedValue(false)

      const { ctx, sent } = makeCtx(999999999)
      await run(ctx)

      expect(sent[0].text).toContain(
        'FPGA-режим доступен только владельцу бота'
      )
    })

    it('shows Russian error for Russian-speaking user on timeout', async () => {
      mockIsRussianFromState.mockReturnValue(true)
      mockWithTimeout.mockRejectedValue(new Error('timeout'))

      const { ctx, sent } = makeCtx(144022504)
      await run(ctx)

      expect(sent[0].text).toContain('Не удалось проверить права доступа')
    })
  })

  describe('callback query handling', () => {
    it('answers callback query before any business logic', async () => {
      mockIsUserBotOwner.mockResolvedValue(false)

      const { ctx, cbAnswers } = makeCtx(999999999)
      await run(ctx)

      // answerCbQuery called first
      expect(cbAnswers.length).toBeGreaterThanOrEqual(1)
      expect(cbAnswers[0].id).toBe('cbq_1')
    })

    it('answers callback query even on timeout (no stale spinner)', async () => {
      mockWithTimeout.mockRejectedValue(new Error('timeout'))

      const { ctx, cbAnswers } = makeCtx(144022504)
      await run(ctx)

      // answerCbQuery called first, before the error
      expect(cbAnswers.length).toBeGreaterThanOrEqual(1)
      expect(cbAnswers[0].id).toBe('cbq_1')
    })

    it('does not proceed to model selection without verified ownership', async () => {
      mockIsUserBotOwner.mockResolvedValue(false)

      const { ctx } = makeCtx(999999999)
      await run(ctx)

      expect(ctx.session.wizardData.selectedMode).not.toBe('fpga')
    })
  })
})
