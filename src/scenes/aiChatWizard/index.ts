/**
 * AI Chat Wizard Scene
 *
 * Lets users chat with AI models directly in Telegram.
 * Supports model selection, persistent memory, and Hermes-style features.
 */

import { standardButtons } from '@/navigation/helpers/actionButtons'
import { rememberBotInfo, rewriteAppUrls } from '@/navigation/helpers/appLinks'
import { Scenes, Markup } from 'telegraf'
import { MyContext } from '@/interfaces'
import { ModeEnum } from '@/interfaces/modes'
import { isRussianFromState } from '@/helpers/centralizedLanguage'
import {
  chatWithAI,
  ChatMessage,
  CHAT_MODES,
  AI_CHAT_MODELS,
  getModelLabel,
} from '@/services/aiChatService'
import {
  loadHistory,
  clearHistory,
  getUserContext,
} from '@/services/chatMemoryService'
import { sendGenericErrorMessage } from '@/navigation'
import { logger } from '@/utils/logger'
import { isUserBotOwner } from '@/core/supabase/getOwnedBots'
import { fetchClubStatus } from '@/services/clubMembership'
import { withTimeout } from '@/core/bot/launchWhenItAnswers'

/** Resolve bot_name for memory scoping. */
function botName(ctx: MyContext): string {
  return ctx.botInfo?.username ?? 'default'
}

// Step 1: Welcome + mode selection
const welcomeStep = async (ctx: MyContext) => {
  const isRu = isRussianFromState(ctx)

  ctx.session.wizardData = {
    chatHistory: [] as ChatMessage[],
    selectedMode: 'default',
    selectedModel: 'deepseek',
  }

  const keyboard = Markup.inlineKeyboard([
    ...Object.entries(CHAT_MODES).map(([key, mode]) => [
      Markup.button.callback(
        isRu ? mode.label_ru : mode.label_en,
        `ai_chat_mode_${key}`
      ),
    ]),
    [
      Markup.button.callback(
        isRu ? '🧹 Очистить историю' : '🧹 Clear history',
        'ai_chat_clear'
      ),
      Markup.button.callback(
        isRu ? '🧠 Моя память' : '🧠 My memory',
        'ai_chat_memory'
      ),
    ],
    [
      Markup.button.callback(
        isRu ? '🏠 Главное меню' : '🏠 Main menu',
        'go_main_menu'
      ),
    ],
  ])

  await ctx.reply(
    isRu
      ? '🤖 AI Ассистент (powered by Hermes)\nЯ помню наши предыдущие разговоры и учусь на ваших запросах.\n\nВыберите режим общения:'
      : '🤖 AI Assistant (powered by Hermes)\nI remember our previous conversations and learn from your requests.\n\nSelect a chat mode:',
    keyboard
  )

  return ctx.wizard.next()
}

// Step 2: Model selection after mode is chosen
const modelStep = async (ctx: MyContext) => {
  const isRu = isRussianFromState(ctx)

  const keyboard = Markup.inlineKeyboard([
    ...Object.entries(AI_CHAT_MODELS).map(([key, model]) => [
      Markup.button.callback(
        isRu ? model.label_ru : model.label_en,
        `ai_chat_model_${key}`
      ),
    ]),
    [
      Markup.button.callback(
        isRu ? '🔄 Выбрать другой режим' : '🔄 Choose different mode',
        'ai_chat_restart'
      ),
    ],
  ])

  await ctx.reply(
    (isRu
      ? `Выберите модель для режима "${CHAT_MODES[ctx.session.wizardData?.selectedMode ?? 'default'].label_ru}"`
      : `Select a model for "${CHAT_MODES[ctx.session.wizardData?.selectedMode ?? 'default'].label_en}"`) +
      ':\n\n' +
      '🧠 **GPT-4.1 Mini** - General purpose model\n' +
      '🤖 **DeepSeek** - Coding assistant model\n' +
      '📝 **Claude Sonnet** - Creative writing model',
    keyboard
  )

  return ctx.wizard.next()
}

// Step 3: Conversation loop - receive text, send to AI, reply
const conversationStep = async (ctx: MyContext) => {
  const isRu = isRussianFromState(ctx)

  if (!ctx.message || !('text' in ctx.message)) {
    await ctx.reply(
      isRu ? 'Отправьте текстовое сообщение.' : 'Please send a text message.'
    )
    return
  }

  const userText = ctx.message.text.trim()

  // Check for main menu request
  if (userText === (isRu ? '🏠 Главное меню' : '🏠 Main menu')) {
    await ctx.scene.leave()
    const { showMainMenu } = await import('@/navigation')
    await showMainMenu(ctx)
    return
  }

  if (userText.length === 0) {
    await ctx.reply(
      isRu ? 'Сообщение не может быть пустым.' : 'Message cannot be empty.'
    )
    return
  }

  const wizardData = ctx.session.wizardData || {}
  const history: ChatMessage[] = wizardData.chatHistory || []
  const mode = CHAT_MODES[wizardData.selectedMode ?? 'default']
  const modelId: string = wizardData.selectedModel
    ? AI_CHAT_MODELS[wizardData.selectedModel].id
    : AI_CHAT_MODELS.deepseek.id
  const tid = String(ctx.from?.id ?? '')

  // In-flight guard: conversationStep calls the paid chatWithAI (a Replicate
  // prediction, ~30s) once per message with no serialization, so a user
  // sending several messages in quick succession fired several concurrent
  // paid predictions on the platform token. Reject the re-entry while a reply
  // is still being generated; set synchronously so there is no await between
  // the check and the set (same shape as the voice-avatar guard).
  if (ctx.session.aiChatInProgress) {
    await ctx.reply(
      isRu
        ? '⏳ Уже обрабатываю ваше сообщение, подождите немного...'
        : '⏳ Already processing your message, please wait a moment...'
    )
    return
  }
  ctx.session.aiChatInProgress = true

  // Add user message to session history
  history.push({ role: 'user', content: userText })

  const thinkingMsg = await ctx.reply(isRu ? '🤔 Думаю...' : '🤔 Thinking...')

  try {
    // Resolve {{model}} placeholder in system prompt
    const systemPromptContent = mode.systemPrompt.replace(
      /\{\{model\}\}/g,
      modelId
    )
    const systemPrompt: ChatMessage = {
      role: 'system',
      content: systemPromptContent,
    }

    // chatWithAI now loads DB history and saves messages automatically
    const response = await chatWithAI([systemPrompt, ...history], modelId, {
      telegramId: tid,
      botName: botName(ctx),
    })

    /*
     * A RAW APP URL IS A DEAD LINK, ON THIS PATH TOO.
     *
     * Every other answer the bot sends goes out through `buttonsForAnswer`,
     * which rewrites app.t27.ai into this bot's t.me link -- outside Telegram
     * the app has no signed launch data and does not open. The menu's 'AI
     * Chat' does not use `buttonsForAnswer` (it has no act: markers to parse),
     * so this was the one model answer that still carried the bare host
     * (review of #2870). It is done once, before the text is stored or sent,
     * so no branch below can forget it -- and the session history then holds
     * what the person actually read.
     */
    rememberBotInfo(ctx.botInfo)
    const answer = rewriteAppUrls(response, ctx.botInfo?.username)

    // Add assistant response to session history
    history.push({ role: 'assistant', content: answer })
    ctx.session.wizardData = { ...wizardData, chatHistory: history }

    // Delete "thinking" message and send response with mode and model tags
    await ctx.telegram
      .deleteMessage(ctx.chat!.id, thinkingMsg.message_id)
      .catch(() => {})
    const modeTag = `[${isRu ? mode.label_ru : mode.label_en}]`
    const modelTag = `[${isRu ? getModelLabel(modelId) : getModelLabel(modelId)}]`
    const fullReply = `${answer}\n\n_${modeTag} / ${modelTag}_`
    // Buttons under every model answer: the person taps, not types.
    const kb = standardButtons(isRu, { app: ctx.chat?.type === 'private' })
    await ctx
      .reply(fullReply, {
        parse_mode: 'Markdown',
        reply_markup: kb.reply_markup,
      })
      .catch(async () => {
        await ctx.reply(`${answer}\n\n${modeTag} / ${modelTag}`, kb)
      })
  } catch (error) {
    await ctx.telegram
      .deleteMessage(ctx.chat!.id, thinkingMsg.message_id)
      .catch(() => {})
    logger.error('AI Chat error', {
      error: error instanceof Error ? error.message : String(error),
      telegramId: ctx.from?.id,
    })
    await sendGenericErrorMessage(ctx, isRu)
  } finally {
    ctx.session.aiChatInProgress = false
  }
}

// Create the wizard scene
export const aiChatWizard = new Scenes.WizardScene<MyContext>(
  ModeEnum.AiChat,
  welcomeStep,
  modelStep,
  conversationStep
)

// Mode selection action handlers
Object.entries(CHAT_MODES).forEach(([key, mode]) => {
  aiChatWizard.action(`ai_chat_mode_${key}`, async ctx => {
    await ctx.answerCbQuery()

    const isRu = isRussianFromState(ctx)
    const tid = String(ctx.from?.id ?? '')

    // FPGA mode requires club membership or bot ownership — server-side guard,
    // cannot be bypassed by forging callback data. Fail closed.
    // Each check is bounded by a 5 s timeout so a hung Supabase or render
    // cannot stall the wizard indefinitely.
    if (mode.id === 'fpga') {
      let allowed = false
      try {
        allowed = await withTimeout(isUserBotOwner(tid), 5_000).catch(
          () => false
        )
      } catch {
        allowed = false
      }
      if (!allowed) {
        let clubActive = false
        try {
          const status = await withTimeout(fetchClubStatus(tid), 5_000).catch(
            () => null
          )
          clubActive = !!status?.active
        } catch {
          clubActive = false
        }
        allowed = clubActive
      }
      if (!allowed) {
        await ctx.reply(
          isRu
            ? '🔒 **FPGA-режим доступен только участникам Клуба**\n\n' +
                'FPGA-режим даёт доступ к инструментам тернарного квантования моделей для Artix-7.\n\n' +
                'Для доступа нужно:\n' +
                '• Членство в Клубе (10 000 звёзд за 30 дней)\n' +
                '• Или владение хотя бы одним ботом на платформе\n\n' +
                'Подробнее о Клубе: /club'
            : '🔒 **FPGA mode is for Club members only**\n\n' +
                'FPGA mode gives access to ternary quantization tools for Artix-7.\n\n' +
                'Access requires:\n' +
                '• Club membership (10,000 stars for 30 days)\n' +
                '• Or owning at least one bot on the platform\n\n' +
                'Learn about the Club: /club'
        )
        return
      }
    }

    const wizardData = ctx.session.wizardData || {}
    wizardData.selectedMode = mode.id

    // Load previous conversation from DB instead of starting empty
    const dbHistory = await loadHistory(tid, botName(ctx))
    wizardData.chatHistory = dbHistory.map(h => ({
      role: h.role,
      content: h.content,
    }))

    ctx.session.wizardData = wizardData

    const memNote =
      dbHistory.length > 0
        ? isRu
          ? `\n\nЗагружено ${dbHistory.length} сообщений из памяти.`
          : `\n\nLoaded ${dbHistory.length} messages from memory.`
        : ''

    await ctx.reply(
      (isRu ? `Режим: ${mode.label_ru}` : `Mode: ${mode.label_en}`) +
        memNote +
        (isRu ? '\n\nТеперь выберите модель:' : '\n\nNow select a model:'),
      Markup.keyboard([[isRu ? '🏠 Главное меню' : '🏠 Main menu']]).resize()
    )
  })
})

// Model selection action handlers
Object.entries(AI_CHAT_MODELS).forEach(([key, model]) => {
  aiChatWizard.action(`ai_chat_model_${key}`, async ctx => {
    await ctx.answerCbQuery()

    const isRu = isRussianFromState(ctx)
    const wizardData = ctx.session.wizardData || {}
    wizardData.selectedModel = key
    ctx.session.wizardData = wizardData

    const mode = CHAT_MODES[wizardData.selectedMode ?? 'default']

    // Load previous conversation from DB instead of starting empty
    const tid = String(ctx.from?.id ?? '')
    const dbHistory = await loadHistory(tid, botName(ctx))
    wizardData.chatHistory = dbHistory.map(h => ({
      role: h.role,
      content: h.content,
    }))
    ctx.session.wizardData = wizardData

    const memNote =
      dbHistory.length > 0
        ? isRu
          ? `\n\nЗагружено ${dbHistory.length} сообщений из памяти.`
          : `\n\nLoaded ${dbHistory.length} messages from memory.`
        : ''

    await ctx.reply(
      (isRu
        ? `Режим: ${mode.label_ru}, модель: ${model.label_ru}`
        : `Mode: ${mode.label_en}, model: ${model.label_en}`) +
        memNote +
        (isRu
          ? '\n\nОтправьте сообщение для начала диалога.'
          : '\n\nSend a message to start chatting.'),
      Markup.keyboard([[isRu ? '🏠 Главное меню' : '🏠 Main menu']]).resize()
    )
  })
})

// Restart mode selection
aiChatWizard.action('ai_chat_restart', async ctx => {
  await ctx.answerCbQuery()
  return ctx.wizard.selectStep(0)
})

// Clear history action
aiChatWizard.action('ai_chat_clear', async ctx => {
  await ctx.answerCbQuery()
  const isRu = isRussianFromState(ctx)
  const tid = String(ctx.from?.id ?? '')

  await clearHistory(tid, botName(ctx))

  const wizardData = ctx.session.wizardData || {}
  wizardData.chatHistory = []
  ctx.session.wizardData = wizardData

  await ctx.reply(
    isRu ? '🧹 История разговоров очищена.' : '🧹 Conversation history cleared.'
  )
})

// Show memory action
aiChatWizard.action('ai_chat_memory', async ctx => {
  await ctx.answerCbQuery()
  const isRu = isRussianFromState(ctx)
  const tid = String(ctx.from?.id ?? '')

  const context = await getUserContext(tid, botName(ctx))
  if (!context) {
    await ctx.reply(
      isRu
        ? '🧠 У меня пока нет воспоминаний о вас.'
        : "🧠 I don't have any memories about you yet."
    )
    return
  }

  await ctx.reply(
    (isRu ? '🧠 Что я помню о вас:\n\n' : '🧠 What I remember about you:\n\n') +
      context
  )
})

// Handle /menu command inside the scene
aiChatWizard.command('menu', async ctx => {
  const { CancelButtonService } = await import('@/navigation')
  await CancelButtonService.executeMainMenu(ctx)
})

export default aiChatWizard
