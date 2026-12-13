/**
 * 🎯 РЕГИСТРАЦИЯ КОМАНД БОТА
 *
 * Центральная функция регистрации всех команд и обработчиков бота.
 * Создаёт полную архитектуру: middleware → navigation → commands → actions.
 */

import { Telegraf, Markup } from 'telegraf'
import { scrubCallbackSecrets } from '@/utils/scrubCallbackSecrets'
import { MyContext } from '@/interfaces/telegram-bot.interface'
import { ModeEnum } from '@/interfaces/modes'
import { isRussianFromState } from '@/helpers/centralizedLanguage'
import { isUserCausedTelegramError } from '@/helpers/telegramErrors'
import { keepingTheMessage } from '@/helpers/telegramUserLink'
import { BalanceRefusedError } from '@/price/helpers/refuseUnpaidGeneration'
import {
  replyWitness,
  silenceNet,
  deadPressNet,
  answerIfNobodyDid,
} from '@/navigation/middleware/noSilence'
import { track } from '@/services/trackEvent'
import { checkFeatureAccess } from '@/helpers/featureGuard'
import { ADMIN_IDS_ARRAY } from '@/config'
import { demoNoDb } from '@/core/demoMode'
import { logger } from '@/utils/logger'
import {
  attachmentFromMessage,
  buildAgentTurn,
} from '@/services/agentAttachments'
import {
  createAlbumBuffer,
  albumCaption,
  type AlbumPart,
} from '@/services/albumBuffer'
import { agentLanes } from '@/services/agentLanes'
import { holdShutdownNotice } from '@/services/laneNotices'
import {
  mediaItemsFrom,
  rememberClientMediaQuietly,
} from '@/services/mediaLibrary'
import {
  APP_START_PREFIX,
  appRouteFromStartParam,
  refreshMainWebApp,
  sendAppDoor,
  splitStartSource,
  type AppRoute,
} from '@/navigation/helpers/appLinks'
import { reportBotStart } from '@/services/trafficStart'
import {
  ACTION_PREFIX,
  standardButtons,
  buttonsForAnswer,
} from '@/navigation/helpers/actionButtons'
import { leavePressedMenu } from '@/navigation/helpers/pressedMenu'
import {
  type AgentMiss,
  fallbackFailedText,
  fallbackMessages,
  honestMissLine,
  missOfEmptyAnswer,
  missOfError,
  replyInRussian,
} from '@/navigation/helpers/agentFallback'
import {
  CRM_ROOT_RE,
  CRM_LEAD_RE,
  CRM_SCOPE_RE,
  LEAD_ID_RE,
  crmCallback,
  hubRows,
  rootMenu,
  leadsKeyboard,
  emptyLeadsKeyboard,
  leadMenu,
  takeoverMenu,
  cardMenuRows,
  afterSentKeyboard,
  afterCancelKeyboard,
  afterTurnKeyboard,
  afterDropKeyboard,
  failKeyboard,
  summaryKeyboard,
  nextOf,
} from '@/navigation/helpers/crmMenu'
import {
  REWRITE_OPEN_RE,
  REWRITE_BACK_RE,
  REWRITE_STYLE_RE,
  rewriteNote,
  rewriteStyleById,
} from '@/navigation/helpers/rewriteMenu'
import { scopedPrompt, faceOfItem } from '@/services/crmSweepScope'
import { getBotNameByToken } from '@/core/bot'
import { getReferalsCountAndUserData } from '@/core/supabase'
import { SubscriptionType } from '@/interfaces/subscription.interface'
import { defaultSession } from '@/store'
import { extractPromoFromContext } from '@/helpers/contextUtils'
import {
  registerClubButtons,
  showClubCard,
} from '@/navigation/helpers/clubCard'
import { handleFactoryCommand } from '@/handlers/factoryCommand'
import { Scenes } from 'telegraf'
import { message } from 'telegraf/filters'
import { SUPPORT_HANDLE } from '@/config/support'
import { shouldShowRubles } from '@/core/bot/shouldShowRubles'
import {
  showStartGreeting,
  startGreetingKeyboard,
  startGreetingPrompt,
  startGreetingText,
} from '@/navigation/helpers/startGreeting'
import { isAddressedToUs } from '@/navigation/helpers/groupAddressing'
import { tellOwnersTheRoomIsSilent } from '@/navigation/helpers/silentRoomNotice'

// Импорт всех сцен
import {
  startScene,
  menuScene,
  helpScene,
  inviteScene,
  changeLanguageScene,
  techSupportScene,
  paymentScene,
  rublePaymentScene,
  starPaymentScene,
  cryptoPaymentScene,
  subscriptionScene,
  subscriptionCheckScene,
  balanceScene,
  neuroPhotoWizardV2,
  textToImageWizard,
  textToVideoWizard,
  imageToVideoWizard,
  imageToPromptWizard,
  imageUpscalerWizard,
  improvePromptWizard,
  trainFluxModelWizard,
  uploadTrainFluxModelScene,
  uploadVideoScene,
  sizeWizard,
  aiPhotoshopScene,
  morphingWizard,
  voiceAvatarWizard,
  textToSpeechWizard,
  videoTranscriptionWizard,
  lipSyncWizard,
  veedFabricWizard,
  lipSyncModelSelectionScene,
  aiReelsWizard,
  aiReelsEntryWizard,
  aiReelsRenderWizard,
  hedraRenderWizard,
  heygenRenderWizard,
  falRenderWizard,
  avatarTransformScene,
  avatarBrainWizard,
  chatWithAvatarWizard,
  selectModelWizard,
  digitalAvatarBodyWizard,
  digitalAvatarBodyWizardV2,
  getRuBillWizard,
  levelQuestWizard,
  createUserScene,
  neuroCoderScene,
  instagramScrapingWizard,
  instagramParserScene,
  instagramParserWizard,
  faceSwapWizard,
  tonPaymentScene,
  tonNativePaymentScene,
  musicGenerationWizard,
  voiceTrainingWizard,
  aiCoverWizard,
  aiChatWizard,
  marketplaceWizard,
} from '@/scenes'

// Импорт обработчиков и команд
import { generateNeuroPhotoHybrid } from '@/services/generateNeuroPhotoHybrid'
import { getUserProfileAndSettings } from '@/db/userSettings'
import { getUserData } from '@/core/supabase'
import {
  handleFluxKontextModelSelection,
  handleFluxKontextImage,
} from '@/commands/fluxKontextCommand'
import { SubscriptionType as SubscriptionTypeEnum } from '@/interfaces/subscription.interface'
import { getUserInfo } from '@/handlers/getUserInfo'
import { handleRestartVideoGeneration } from '@/handlers/handleVideoRestart'
import { handleVideoStatusUpdate } from '@/handlers/handleTextToVideoDirect'
import { sendMediaToPulse } from '@/helpers/pulse'
import { handleHelloWorld } from '@/commands/handleHelloWorld'
import { priceCommand } from '@/commands/priceCommand'
import { setupInteractiveStats } from '@/commands/interactiveStatsCommand'
import {
  handleAddBalanceCommand,
  handleCheckBalanceCommand,
} from '@/handlers/adminCommands'
import appLoginCommand from '@/commands/appLoginCommand'
import sharePhoneCommand from '@/commands/sharePhoneCommand'
import expenseAnalysisCommand from '@/commands/expenseAnalysisCommand'
import { setupAutoFixerCommands } from '@/commands/autofixer/autofixer.command'
import { autoFixerConfigScene } from '@/commands/autofixer/autofixer-config.scene'
import {
  browserInviteText,
  browserInviteKeyboard,
  browserElsewhereText,
} from '@/navigation/helpers/browserInvite'
import { requireAdmin } from '@/middleware/adminOnly'
import { handlePromoReelCommand } from '@/handlers/promoReelCommand'
import { setupAutonomousMonitor } from '@/commands/autonomousMonitor'
import { setupInngestProbeCommand } from '@/commands/inngestProbeCommand'
import { setupVipCommand } from '@/commands/vipCommand'
import {
  createBusinessMiddleware,
  getBusinessStats,
} from '@/services/businessBotService'
import { registerMultiPhotoActions } from '@/handlers/multiPhotoActions'
import {
  registerInlineQuery,
  serviceFromStartParam,
  START_PARAM_PREFIX,
} from '@/handlers/inlineQuery'
import type { ServiceCard } from '@/handlers/inlineQuery'
import { handleHelpCommand } from '@/commands/helpCommand'
import { get100Command } from '@/commands/get100Command'
import { handleTechSupport } from '@/commands/handleTechSupport'
import { handleBuy } from '@/handlers/handleBuy'
import { handleCancelButton } from './services/CancelButtonService'
import { registerPaymentActions } from '@/handlers/paymentActions'
import { categoryScenes } from '@/scenes/categoryScenes'

// Импорт из нового модуля навигации
import {
  CATEGORIES,
  showMainMenu as navShowMainMenu,
  showCategoryMenu as navShowCategoryMenu,
  getParsingAccess,
} from '@/navigation'

// ✅ Константы навигации теперь используются ТОЛЬКО в централизованном middleware:
// './middleware/registerGlobalNavigationMiddleware.ts'
// Импорты здесь удалены для упрощения и предотвращения дублирования

// Импорт глобального middleware навигации
import { registerGlobalNavigationMiddleware } from './middleware/registerGlobalNavigationMiddleware'
import { checkAll } from '@/services/capabilityPreflight'
import { topicThreadMiddleware } from './topics/threads'
import { agentConversationIn } from './topics/memory'
import {
  afterStop,
  draftStopMiddleware,
  startAnswerDraft,
  type AnswerDraft,
} from './helpers/answerDraft'
import {
  ensureTabsQuietly,
  nameTopicQuietly,
  registerTabsCommand,
} from './topics/wire'
import { moneyHere } from './topics/team'
import {
  namedInOffice,
  officeChannelKind,
  hearInOffice,
  handOffInOffice,
  namesSpeaker,
  speakerName,
  registerOfficeCommand,
} from './topics/office'
import {
  officeProposals,
  proposeTasks,
  registerOfficeTasks,
} from './topics/officeTasks'
import { askNextStory, reelIntent, storyReply } from '@/services/storyReel'
import {
  agentPackageIntent,
  agentPackageOrderReply,
  notifyTeamOfPackageOrder,
  placePackageOrder,
} from '@/services/agentPackageOrder'
import {
  boundedDataCall,
  courseIntent,
  courseKeyReply,
  requestCourseKey,
  wantedCourses,
  type CourseIntent,
} from '@/services/courseAccess'

/**
 * ✅ ЕДИНАЯ ФУНКЦИЯ РЕГИСТРАЦИИ ВСЕХ КОМАНД И ОБРАБОТЧИКОВ
 * Перенесена из registerCommands.ts для централизации всей логики
 */
export function registerCommands({ bot }: { bot: Telegraf<MyContext> }) {
  console.log('🔴🔴🔴 DIAGNOSTIC: registerCommands STARTED! 🔴🔴🔴')
  console.log('🔴🔴🔴 DIAGNOSTIC: About to call logger.info')
  console.log('🎯 [Navigation] Registering all bot commands and handlers')
  logger.info('🎯 [Navigation] Registering all bot commands and handlers')
  console.log('🔴🔴🔴 DIAGNOSTIC: logger.info called')

  try {
    // ═══════════════════════════════════════════════════════════════════════
    // 🎯 ЦЕНТРАЛИЗОВАННАЯ ОБРАБОТКА ВСЕХ СООБЩЕНИЙ
    // ═══════════════════════════════════════════════════════════════════════

    /*
     * NO MESSAGE MAY BE MET WITH SILENCE. Two middlewares, and the pair only
     * works if they stay at the two ends of the chain: the witness must wrap
     * the reply methods before any handler can call them, and the net must be
     * the last thing registered, because reaching it is half of the evidence
     * that nobody answered. Why this hole exists at all is written down in
     * `middleware/noSilence.ts`.
     */
    bot.use(replyWitness)
    /*
     * THE NETS ARE REGISTERED EARLY AND DECIDE LATE.
     *
     * They await the whole rest of the chain and only then ask whether anybody
     * answered, so position and timing point in opposite directions: FIRST in
     * registration order, LAST in decision order.
     *
     * The previous version put them at the END of this function and got the
     * cheaper half of the property. Two cases were lost there. A handler that
     * answers and does not call next() terminates the chain, so a net standing
     * behind it never runs -- and that is exactly the case where a press was
     * handled but never ANSWERED, leaving the clock spinning under a perfectly
     * good reply. And `setupStatsCommand` is registered after registerCommands
     * in both bootstraps, so `/admin_sub` met the message net before its own
     * handler: an admin got the puzzled sentence first and the real answer
     * second.
     */
    bot.use(silenceNet)
    bot.use(deadPressNet)
    /*
     * A TAB ANSWERS IN ITS TAB. Private-chat topics (Bot API 9.3+): every
     * direct send aimed at this chat inherits the topic of the update, so the
     * agent lane's answer lands in the tab the person wrote in
     * (topics/threads.ts). Right after the nets, so every handler sees the view.
     */
    // A stop press on a streamed answer ends its turn (bot-agent-stream.t27).
    bot.use(draftStopMiddleware)
    bot.use(topicThreadMiddleware)

    // 1. Логгер для ВСЕХ входящих обновлений (самый первый middleware)
    bot.use((ctx, next) => {
      const messageText =
        ctx.message && 'text' in ctx.message ? ctx.message.text : undefined
      const callbackData =
        ctx.callbackQuery && 'data' in ctx.callbackQuery
          ? ctx.callbackQuery.data
          : undefined

      // 🔥 ЕДИНЫЙ ЛОГ ДЛЯ ВСЕХ СООБЩЕНИЙ
      console.log('═══════════════════════════════════════════════════════')
      console.log('📨 INCOMING UPDATE:', {
        updateId: ctx.update.update_id,
        type: ctx.updateType,
        text: messageText || 'N/A',
        // Scrubbed: a confirmation secret rides in this field, and printing
        // it would let anybody who can read the logs authorise a send.
        callback: callbackData ? scrubCallbackSecrets(callbackData) : 'N/A',
        from: ctx.from?.id,
        scene: ctx.scene?.current?.id || 'none',
      })
      console.log('═══════════════════════════════════════════════════════')

      return next()
    })

    // 2. Создаём Stage со всеми сценами ПЕРВЫМ - нужен для ctx.scene
    console.log('🟡 Creating stage with all scenes...')
    const stage = createStage()

    /*
     * CONFIRMING A PREPARED MESSAGE RUNS BEFORE THE SCENES.
     *
     * Scene middleware is greedy. Verified against this repo's own telegraf,
     * in this exact registration order: a wizard step that handles
     * `callback_query` and does not call next() -- neuroPhotoWizard does
     * exactly that -- swallows the press, and the confirm handler below never
     * runs. The person taps "Отправить", nothing happens, and the draft
     * expires ten minutes later without a word.
     *
     * It is reachable: the agent's answer carries a "Пополнить баланс" button
     * that enters a scene, so a person can be inside one between seeing the
     * card and pressing it.
     *
     * These two handlers are registered BEFORE the stage for that reason.
     * They are safe there: they match one exact prefix, they touch no scene
     * state, and a press that is not theirs falls through untouched.
     */
    registerProposalButtons(bot)
    registerCrmCommands(bot)
    registerClubWelcome(bot)
    /*
     * The club's buttons, for the same reason: "Join" is the press that pays,
     * and a wizard step must not be able to swallow it (clubCard.ts).
     */
    registerClubButtons(bot)

    // 3. Добавляем Stage middleware - теперь ctx.scene доступен!
    bot.use(stage.middleware())
    console.log('🟢 Stage middleware added - ctx.scene now available!')

    // 4. ✅ ЕДИНСТВЕННЫЙ ЦЕНТРАЛИЗОВАННЫЙ НАВИГАЦИОННЫЙ MIDDLEWARE
    // Обрабатывает ВСЕ навигационные кнопки в ОДНОМ месте
    console.log('🟡 Registering CENTRALIZED navigation middleware...')
    registerGlobalNavigationMiddleware(bot)
    console.log('🟢 CENTRALIZED navigation middleware registered!')

    // 6. ✅ ИНИЦИАЛИЗАЦИЯ НАВИГАЦИИ ПОСЛЕ stage.middleware()
    // Теперь ctx.scene доступен для всех навигационных операций
    console.log('🟡 About to initialize navigation...')
    initializeNavigation(bot)
    console.log('🟢 Navigation initialized!')

    // 4. РЕГИСТРАЦИЯ ОБРАБОТЧИКОВ ПЛАТЕЖЕЙ
    registerPaymentActions(bot)

    // 6. РЕГИСТРАЦИЯ ДРУГИХ КОМАНД (не навигация)

    // Фабрика для команд с проверкой приватного чата
    const createCommandHandler =
      (_commandName: string, handler: (ctx: MyContext) => Promise<void>) =>
      async (ctx: MyContext) => {
        if (!requirePrivateChat(ctx)) {
          return sendGroupCommandReply(ctx)
        }

        await handler(ctx)
      }

    bot.command(
      'get100',
      createCommandHandler('get100', async ctx => {
        if (!ctx.session.userModel) {
          ctx.session.userModel = {
            model_name: 'default',
            trigger_word: '',
            model_url: 'placeholder/placeholder:placeholder',
            finetune_id: '',
          }
        }
        await get100Command(ctx)
      })
    )

    bot.command(
      'support',
      createCommandHandler('support', async ctx => {
        await ctx.scene.leave()
        await handleTechSupport(ctx as MyContext)
      })
    )

    bot.command(
      'price',
      createCommandHandler('price', async ctx => {
        return priceCommand(ctx)
      })
    )

    bot.command(
      'kontext',
      createCommandHandler('kontext', async ctx => {
        logger.info('COMMAND /kontext: AI Photoshop (kontext alias) started', {
          telegramId: ctx.from?.id,
        })
        await ctx.scene.leave()
        await ctx.scene.enter(ModeEnum.AiPhotoshop)
      })
    )

    bot.command('instagram', async ctx => {
      try {
        console.log('🔍 [DEBUG] Instagram command handler TRIGGERED!')
        console.log('🔍 [DEBUG] Instagram command received!', {
          telegramId: ctx.from?.id,
          chatType: ctx.chat?.type,
          timestamp: new Date().toISOString(),
        })
        logger.info('🔍 [DEBUG] Instagram command received!', {
          telegramId: ctx.from?.id,
          chatType: ctx.chat?.type,
          timestamp: new Date().toISOString(),
        })

        if (ctx.chat.type !== 'private') {
          logger.info('🔍 [DEBUG] Rejecting non-private chat')
          return sendGroupCommandReply(ctx)
        }

        console.log('🔍 [DEBUG] Starting Instagram parsing...')
        logger.info('🔍 [DEBUG] Starting Instagram parsing...')

        // Проверяем доступ к парсингу
        const userId = ctx.from?.id?.toString()
        const botToken = ctx.telegram.token

        if (!userId) {
          await ctx.reply('❌ Ошибка: не удалось определить пользователя.')
          return
        }

        const parsingAccess = getParsingAccess(userId, botToken)

        if (!parsingAccess.hasAccess) {
          logger.warn(
            'Instagram parsing access denied via /instagram command',
            {
              telegramId: ctx.from?.id,
              userId,
            }
          )
          await ctx.reply('❌ У вас нет доступа к функции парсинга Instagram.')
          return
        }

        console.log(
          '🔍 [DEBUG] Parsing access check PASSED! Proceeding with Instagram wizard...'
        )
        logger.info(
          'COMMAND /instagram: Instagram competitor analysis started',
          {
            telegramId: ctx.from?.id,
          }
        )

        console.log('🔍 [DEBUG] Entering Instagram scraping wizard...')
        logger.info('🔍 [DEBUG] Entering Instagram scraping wizard...')

        console.log('🔍 [DEBUG] Leaving current scene...')
        await ctx.scene.leave() // Выходим из текущей сцены

        console.log('🔍 [DEBUG] Setting session mode...')
        ctx.session.mode = ModeEnum.InstagramScrapingWizard

        console.log(
          '🔍 [DEBUG] About to enter InstagramScrapingWizard scene...'
        )
        await ctx.scene.enter(ModeEnum.InstagramScrapingWizard)

        console.log(
          '🔍 [DEBUG] Successfully entered Instagram scraping wizard!'
        )
        logger.info('🔍 [DEBUG] Successfully entered Instagram scraping wizard')
      } catch (error) {
        logger.error('🔍 [DEBUG] Instagram command ERROR:', {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          telegramId: ctx.from?.id,
        })

        await ctx.reply('❌ Произошла ошибка. Попробуйте позже.')
      }
    })

    // 🎯 ИНТЕРАКТИВНАЯ КОМАНДА СТАТИСТИКИ
    setupInteractiveStats(bot)

    /*
     * /club IS THE CLUB. Until 2026-09-22 it sold the "Golden Foundry", three
     * draft tiers written into payments_v2 with zero sales ever, while the
     * real club -- the one subscription the owner sells -- had no command at
     * all. /foundry is kept as a door: the t27.ai landing links to it.
     */
    bot.command(['club', 'foundry'], async ctx => {
      if (ctx.chat.type !== 'private') {
        return sendGroupCommandReply(ctx)
      }
      await showClubCard(ctx, 'command')
    })

    // 🌍 THE PERSON'S OWN BROWSER. Until this command the bot said nothing
    // about it at all: grep across src/ for browser_ returned nothing, and
    // the only way in was to open the mini app already knowing which tab to
    // look for. A feature nobody is told about is a feature nobody has.
    bot.command('browser', async ctx => {
      const isRu = await isRussianFromState(ctx)
      const app = ctx.chat.type === 'private'
      const keyboard = browserInviteKeyboard(isRu, {
        app,
        botUsername: ctx.botInfo?.username,
      })
      await ctx.reply(
        app ? browserInviteText(isRu) : browserElsewhereText(isRu),
        {
          parse_mode: 'HTML',
          ...(keyboard.length
            ? { reply_markup: { inline_keyboard: keyboard } }
            : {}),
        }
      )
    })

    // 🏭 КОНТЕНТ-ЗАВОД: рилс из текста. Админская — прогон платный.
    bot.command('factory', requireAdmin(), handleFactoryCommand)

    // 👑 АДМИНСКИЕ КОМАНДЫ
    bot.command('addbalance', requireAdmin(), handleAddBalanceCommand)
    bot.command('checkbalance', requireAdmin(), handleCheckBalanceCommand)
    // Промо-рилс через удалённый рендер (vibee-render на Railway) — первый
    // живой мост бота к рендер-серверу; бесплатный, без списаний.
    bot.command('promoreel', requireAdmin(), handlePromoReelCommand)

    // 🤖 АВТОФИКСЕР КОМАНДЫ
    setupAutoFixerCommands(bot)

    // 📊 КОМАНДА АНАЛИЗА РАСХОДОВ
    bot.use(expenseAnalysisCommand)

    /**
     * /app — the sign-in button the iOS app points people at.
     *
     * Registered here beside the other composers rather than in a setup nobody
     * calls: this file is what actually runs. An exported handler that no one
     * imports is valid TypeScript and dead code, and this repository has been
     * bitten by exactly that more than once.
     */
    bot.use(appLoginCommand)
    /*
     * «Поделиться номером» — единственный способ узнать телефон человека.
     * Telegram не отдаёт его ботам ни при каком входе; он приходит ТОЛЬКО
     * контактом, который человек прислал сам. Обработчик здесь же, рядом с
     * входом в приложение: там номер и понадобится.
     */
    bot.use(sharePhoneCommand)

    // 🧪 ТЕСТОВАЯ КОМАНДА ДЛЯ ПРОВЕРКИ СООБЩЕНИЯ ПОСЛЕ ОПЛАТЫ (ТОЛЬКО ДЛЯ АДМИНОВ)
    bot.command('test_payment_message', requireAdmin(), async ctx => {
      if (ctx.chat.type !== 'private') {
        return sendGroupCommandReply(ctx)
      }

      // ✅ ИСПОЛЬЗУЕМ НОВУЮ ЦЕНТРАЛИЗОВАННУЮ СИСТЕМУ (БЕЗ ЗАПРОСОВ К БД!)
      const isRu = isRussianFromState(ctx)
      logger.info('TEST COMMAND: test_payment_message', {
        telegramId: ctx.from?.id,
      })

      try {
        // Сначала отправляем сообщение об активации подписки
        await ctx.reply(
          isRu
            ? `🎉 Ваша подписка "NEUROVIDEO" успешно оформлена и активна! Пользуйтесь ботом.`
            : `🎉 Your subscription "NEUROVIDEO" has been successfully activated! Enjoy the bot.`
        )

        // Получаем канал для вступления
        const { getSubScribeChannel } = await import(
          '@/handlers/getSubScribeChannel'
        )
        const channelId = await getSubScribeChannel(ctx)

        if (channelId) {
          const chatInviteMessage = isRu
            ? `Нейро путник, твоя подписка активирована ✨

Хочешь вступить в чат для общения и стать частью креативного сообщества?

В этом чате ты:
🔹 можешь задавать вопросы и получать ответы (да, лично от меня)
🔹 делиться своими работами и быть в сотворчестве с другими нейро путниками
🔹станешь частью тёплого, креативного комьюнити

Если да, нажимай на кнопку «Я с вами» и добро пожаловать 🤗

А если нет, продолжай самостоятельно и нажми кнопку «Я сам»`
            : `Neuro traveler, your subscription is activated ✨

Want to join the chat for communication and become part of the creative community?

In this chat you:
🔹 can ask questions and get answers (yes, personally from me)
🔹 share your work and be in co-creation with other neuro travelers
🔹 become part of a warm, creative community

If yes, click the "I'm with you" button and welcome 🤗

If not, continue on your own and click the "I myself" button`

          await ctx.reply(chatInviteMessage, {
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: isRu ? '👋 ☺️ Я с вами' : "👋 ☺️ I'm with you",
                    url: channelId.startsWith('@')
                      ? `https://t.me/${channelId.slice(1)}`
                      : channelId.startsWith('http')
                        ? channelId
                        : `https://t.me/${channelId}`,
                  },
                ],
                [
                  {
                    text: isRu ? '🙅🙅‍♀️ Я сам' : '🙅🙅‍♀️ I myself',
                    callback_data: 'continue_solo',
                  },
                ],
              ],
            },
          })
        } else {
          await ctx.reply(
            isRu
              ? '⚠️ Канал для вступления не настроен'
              : '⚠️ Channel for joining is not configured'
          )
        }
      } catch (error) {
        logger.error('Error in test_payment_message command:', {
          error,
          telegramId: ctx.from?.id,
        })
        await ctx.reply(
          isRu
            ? '❌ Ошибка при тестировании сообщения'
            : '❌ Error testing message'
        )
      }
    })

    bot.command('test_upscale', requireAdmin(), async ctx => {
      if (ctx.chat.type !== 'private') {
        return sendGroupCommandReply(ctx)
      }

      // ✅ ИСПОЛЬЗУЕМ НОВУЮ ЦЕНТРАЛИЗОВАННУЮ СИСТЕМУ (БЕЗ ЗАПРОСОВ К БД!)
      const isRu = isRussianFromState(ctx)
      logger.info('TEST COMMAND: test_upscale', {
        telegramId: ctx.from?.id,
      })

      try {
        // Используем тестовое изображение
        const testImageUrl =
          'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/PNG_transparency_demonstration_1.png/280px-PNG_transparency_demonstration_1.png'

        const { upscaleFluxKontextImage } = await import(
          '@/services/generateFluxKontext'
        )

        await upscaleFluxKontextImage({
          imageUrl: testImageUrl,
          telegram_id: ctx.from?.id?.toString() || '',
          username: ctx.from?.username || 'test_user',
          is_ru: isRu,
          ctx: ctx,
          originalPrompt: 'Test upscale',
        })
      } catch (error) {
        logger.error('Error in test_upscale command:', {
          error: error instanceof Error ? error.message : 'Unknown error',
          telegramId: ctx.from?.id,
        })

        await ctx.reply(
          isRu
            ? '❌ Ошибка при тестировании апскейлера.'
            : '❌ Error testing upscaler.'
        )
      }
    })

    // 7. ✅ РЕГИСТРИРУЕМ MULTI-PHOTO ACTION HANDLERS
    logger.info('🔧 [MULTI-PHOTO] Registering multi-photo action handlers')
    registerMultiPhotoActions(bot)

    // 7b. INLINE MODE: @bot <query> in any chat -> service cards with deep links
    registerInlineQuery(bot)

    // 8. ✅ РЕГИСТРИРУЕМ AUTONOMOUS MONITOR КОМАНДЫ
    logger.info(
      '🤖 [AUTONOMOUS MONITOR] Registering autonomous monitor commands'
    )
    setupAutonomousMonitor(bot)

    // 8b. /inngest_probe — admin-only safe probe of every served Inngest
    // function (spec: t27 specs/automation/inngest-probe-suite.t27)
    setupInngestProbeCommand(bot)

    // 8c. /vip — the owner records a club month paid in cash (the render's
    // club_cash_month tool, through services/clubCash.ts)
    setupVipCommand(bot)

    // 9. TELEGRAM BUSINESS INTEGRATION (raw middleware — Telegraf 4.16 lacks native support)
    createBusinessMiddleware(bot as any)

    bot.command('business', requireAdmin(), async ctx => {
      const s = getBusinessStats()
      const connList =
        s.connections.length > 0
          ? s.connections
              .map(
                c =>
                  `  - ID: ${c.id.slice(0, 8)}... | User: ${c.userId} | Reply: ${c.canReply ? 'yes' : 'no'}`
              )
              .join('\n')
          : '  (none)'

      await ctx.reply(
        `📊 Telegram Business Stats\n\n` +
          `Active connections: ${s.activeConnections}\n` +
          `Messages today: ${s.todayMessages}\n` +
          `Unique users today: ${s.todayUniqueUsers}\n` +
          `Leads sent to owner today: ${s.todayLeads}\n` +
          `Non-text messages today: ${s.todayNonText}\n` +
          `Media relayed to owner today: ${s.todayMediaRelayed}\n` +
          `Skipped (owner replied): ${s.todayTakeoverSkipped}\n` +
          `Merged into one answer: ${s.todayMerged}\n\n` +
          `Connections:\n${connList}`
      )
    })

    // 10. ДОПОЛНИТЕЛЬНЫЕ ACTION-ОБРАБОТЧИКИ (не навигация)
    // ⚠️ ВАЖНО: Основные навигационные action-обработчики (go_main_menu, go_help, go_back)
    // уже зарегистрированы в registerNavigationActions() внутри initializeNavigation()
    // Здесь регистрируем только специфичные обработчики, не связанные с навигацией

    bot.action(
      'continue_solo',
      createMessageActionHandler('continue_solo', isRu =>
        isRu
          ? '👍 Отлично! Продолжайте пользоваться ботом самостоятельно. Если понадобится помощь - обращайтесь!'
          : '👍 Great! Continue using the bot on your own. If you need help - feel free to ask!'
      )
    )

    bot.action(
      'upscale_image',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery()

        const { telegramId, username, isRu } = getUserInfoFromContext(ctx)

        if (!telegramId) {
          await ctx.reply(
            isRu ? '❌ Ошибка получения ID пользователя.' : '❌ User ID error.'
          )
          return
        }

        if (!ctx.session?.lastGeneratedImageUrl) {
          await ctx.reply(
            isRu
              ? '❌ Нет изображения для увеличения качества. Сначала сгенерируйте изображение с помощью FLUX Kontext.'
              : '❌ No image to upscale. Please generate an image with FLUX Kontext first.'
          )
          return
        }

        // Consume-once guard. The ⬆️ Upscale button lives on a persistent photo
        // caption keyboard that is never stripped, and lastGeneratedImageUrl is
        // never cleared -- so re-tapping the old button later (or a double-tap)
        // would re-charge and re-run the paid upscale on the same image. Refuse
        // when THIS image was already upscaled, and mark it consumed BEFORE the
        // charge (check-then-set is synchronous). A newly generated image resets
        // lastGeneratedImageUrl, so its first upscale still proceeds.
        if (
          ctx.session.lastUpscaledImageUrl === ctx.session.lastGeneratedImageUrl
        ) {
          await ctx.reply(
            isRu
              ? '⏳ Это изображение уже улучшено. Сгенерируйте новое, чтобы улучшить его.'
              : '⏳ This image was already upscaled. Generate a new one to upscale.'
          )
          return
        }
        ctx.session.lastUpscaledImageUrl = ctx.session.lastGeneratedImageUrl

        const { upscaleFluxKontextImage } = await import(
          '@/services/generateFluxKontext'
        )
        await upscaleFluxKontextImage({
          imageUrl: ctx.session.lastGeneratedImageUrl,
          telegram_id: telegramId,
          username,
          is_ru: isRu,
          ctx,
          originalPrompt: ctx.session.lastGeneratedPrompt,
        })
      }, 'upscale_image')
    )

    bot.action(
      'upscale_neurophoto_image',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery()

        const { telegramId, username, isRu } = getUserInfoFromContext(ctx)

        if (!telegramId) {
          logger.error(
            'No telegram_id found in upscale_neurophoto_image action'
          )
          await ctx.reply(
            isRu ? '❌ Ошибка получения ID пользователя.' : '❌ User ID error.'
          )
          return
        }

        if (!ctx.session?.lastNeuroPhotoImageUrl) {
          logger.warn('No lastNeuroPhotoImageUrl in session', {
            telegramId,
            sessionData: JSON.stringify(ctx.session || {}),
          })
          await ctx.reply(
            isRu
              ? '❌ Нет изображения для увеличения качества. Сначала сгенерируйте нейрофото.'
              : '❌ No image to upscale. Please generate a neurophoto first.'
          )
          return
        }

        // Consume-once guard (same class as upscale_image above, #1551). This
        // button rides the persistent neurophoto result keyboard that is never
        // stripped, lastNeuroPhotoImageUrl is set once at generation and never
        // cleared, and upscaleImage does not change it -- so re-tapping the old
        // button later re-charges for a deterministic (identical) upscale. Refuse
        // when this image was already upscaled, and mark it consumed BEFORE the
        // charge (synchronous check-then-set). A new neurophoto resets
        // lastNeuroPhotoImageUrl, so its first upscale still proceeds.
        if (
          ctx.session.lastUpscaledImageUrl ===
          ctx.session.lastNeuroPhotoImageUrl
        ) {
          await ctx.reply(
            isRu
              ? '⏳ Это нейрофото уже улучшено. Сгенерируйте новое, чтобы улучшить его.'
              : '⏳ This neurophoto was already upscaled. Generate a new one to upscale.'
          )
          return
        }
        ctx.session.lastUpscaledImageUrl = ctx.session.lastNeuroPhotoImageUrl

        await ctx.reply(
          isRu
            ? '⌛ Увеличиваем качество нейрофото... Пожалуйста, подождите'
            : '⌛ Upscaling neurophoto quality... Please wait'
        )

        logger.info('🔴 BEFORE UPSCALE_IMAGE CALL', {
          telegram_id: telegramId,
          username,
          imageUrl: ctx.session.lastNeuroPhotoImageUrl,
          prompt: ctx.session.lastNeuroPhotoPrompt,
          is_ru: isRu,
        })

        const { upscaleImage } = await import('@/services/imageUpscaler')
        const result = await upscaleImage({
          imageUrl: ctx.session.lastNeuroPhotoImageUrl,
          telegram_id: telegramId,
          username,
          is_ru: isRu,
          ctx,
          originalPrompt:
            ctx.session.lastNeuroPhotoPrompt || 'Neurophoto upscale',
        })

        logger.info('🟢 AFTER UPSCALE_IMAGE CALL', {
          telegram_id: telegramId,
          result: result ? 'Success' : 'No result',
        })
      }, 'upscale_neurophoto_image')
    )

    // Оптимизированные обработчики через фабрики
    bot.action(
      'more_editing',
      createMessageActionHandler(
        'more_editing',
        isRu =>
          isRu
            ? '📷 Отправьте новое изображение для редактирования:'
            : '📷 Send a new image for editing:',
        {
          afterReply: async ctx => {
            if (ctx.session) {
              ctx.session.awaitingFluxKontextImage = true
            }
          },
        }
      )
    )

    bot.action(
      'different_mode',
      createSceneActionHandler('different_mode', 'ai_photoshop_scene')
    )

    bot.action(
      'new_neurophoto_prompt',
      createSceneActionHandler(
        'new_neurophoto_prompt',
        ModeEnum.NeuroPhoto, // ✅ ИСПРАВЛЕНО: Прямой переход вместо CheckBalanceScene
        {
          beforeEnter: async ctx => {
            ctx.session.mode = ModeEnum.NeuroPhoto
          },
          afterEnter: async ctx => {
            const isRu = isRussianFromState(ctx)
            await ctx.reply(
              isRu
                ? '🆕 Начинаем создание нового нейрофото! Опишите, какую фотографию вы хотите сгенерировать.'
                : '🆕 Starting creation of a new neurophoto! Describe what kind of photo you want to generate.'
            )
          },
        }
      )
    )

    bot.action(
      'create_more_text_to_video',
      createSceneActionHandler(
        'create_more_text_to_video',
        ModeEnum.TextToVideo,
        {
          requireFeatureAccess: true,
          beforeEnter: async ctx => {
            ctx.session.mode = ModeEnum.TextToVideo
          },
        }
      )
    )

    bot.action(
      'create_more_image_to_video',
      createSceneActionHandler(
        'create_more_image_to_video',
        ModeEnum.ImageToVideo,
        {
          requireFeatureAccess: true,
          beforeEnter: async ctx => {
            ctx.session.mode = ModeEnum.ImageToVideo
          },
        }
      )
    )

    bot.action(
      'change_size',
      createSceneActionHandler('change_size', ModeEnum.SizeWizard)
    )

    bot.action(
      'improve_prompt',
      createSceneActionHandler('improve_prompt', ModeEnum.ImprovePromptWizard)
    )

    /*
     * THE OLD SUBSCRIPTION BUTTONS LAND ON THE CLUB.
     *
     * `go_to_subscription_scene` is the offer at the end of the free portrait
     * and on the digital-avatar screen; `subscribe_*` is the inline form of
     * the retired tiers. They used to open BASIC / PRO / STUDIO. There is one
     * subscription now, so every one of them shows the club card -- directly,
     * without a trip through a scene that would only show it and leave.
     */
    bot.action(
      'go_to_subscription_scene',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery().catch(() => {})
        await ctx.scene.leave()
        await showClubCard(ctx, 'portrait_limit')
      }, 'go_to_subscription_scene')
    )

    bot.action(
      /^subscribe_(.+)$/,
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery().catch(() => {})
        await ctx.scene.leave()
        await showClubCard(ctx, 'retired_offer')
      }, 'subscribe_*')
    )

    bot.action(
      'update_video_status',
      withErrorHandling(async ctx => {
        await handleVideoStatusUpdate(ctx)
      }, 'update_video_status')
    )

    bot.action(
      'subscription_menu',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery()
        await ctx.deleteMessage().catch(() => {
          // The message may already be gone; the card below is what matters.
        })
        await ctx.scene.leave()
        await showClubCard(ctx, 'retired_offer')
      }, 'subscription_menu')
    )

    bot.action(
      'main_menu',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery()
        await ctx.deleteMessage().catch(() => {
          // Игнорируем ошибку если сообщение уже удалено
        })
        await navShowMainMenu(ctx)
      }, 'main_menu')
    )

    // 🆕 Обработчик кнопки "Пополнить баланс" из featureGuard
    bot.action(
      'go_to_balance_topup',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery()
        logger.info('💳 [Navigation] Go to balance top-up', {
          telegramId: ctx.from?.id,
        })
        await ctx.scene.leave()
        await ctx.scene.enter(ModeEnum.PaymentScene)
      }, 'go_to_balance_topup')
    )

    /*
     * THE OTHER HALF OF THE SAME KEYBOARD.
     *
     * featureGuard's "not enough balance" refusal draws two buttons side by
     * side (helpers/featureGuard.ts:132-145): the top-up button ->
     * go_to_balance_topup, handled just above, and the main-menu button ->
     * go_to_main_menu, handled NOWHERE. The live spelling everywhere else is
     * `go_main_menu` (registerCommands.ts:2220), so this one was a typo that
     * killed half a money screen's keyboard and nothing noticed.
     *
     * Registered as its own trigger rather than fixed at the render site: the
     * refusal keyboards already sent are still live in people's chats.
     */
    bot.action(
      'go_to_main_menu',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery()
        await ctx.scene.leave().catch(() => {
          // Not in a scene is not an error here.
        })
        await navShowMainMenu(ctx)
      }, 'go_to_main_menu')
    )

    /*
     * A BUTTON OFFERED AFTER THE SCENE HAS ALREADY LEFT.
     *
     * ai-reels-wizard draws its create-a-voice button -> create_voice_avatar at
     * :589 and :832 and then calls `ctx.scene.leave()` on the very next
     * statement, so a scene-level handler could never fire even if one existed
     * -- and none does. This has to be bot-level for that reason.
     *
     * The message next to it also tells the person to use "/voice", a command
     * that does not exist in this bot. The button is the repair; the sentence
     * is left for whoever owns that copy.
     */
    bot.action(
      'create_voice_avatar',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery()
        await ctx.scene.leave().catch(() => {
          // Already outside a scene, which is the normal case here.
        })
        // 'voice' is the scene id of voiceAvatarWizard (scenes/voiceAvatarWizard/index.ts:18),
        // registered in the Stage at registerCommands.ts:1490.
        await ctx.scene.enter('voice')
      }, 'create_voice_avatar')
    )

    /*
     * A RETRY BUTTON DRAWN BY A SHARED SERVICE.
     *
     * generateAdvancedFluxKontext (services/generateFluxKontext.ts:608) sends
     * an error keyboard with "🔄 Try Again" -> flux_kontext_retry at :1116,
     * through ctx.telegram.sendMessage, so it arrives whatever the scene state
     * is. Its only handler is fluxKontextScene.action(...) -- and that scene is
     * not in the Stage at all: `fluxKontextScene` appears nowhere in
     * scenesToRegister, and checkBalanceScene reroutes the FluxKontext mode to
     * ai_photoshop_scene as legacy.
     *
     * So the button never retried on ANY of the four call paths. Three of them
     * are inside aiPhotoshopScene, where the person then receives a SECOND
     * error bubble carrying a visually identical retry that does work -- two
     * identical buttons, one live, no way to tell them apart.
     *
     * Bot level is the only place a service-sent message's press always lands.
     * ai_photoshop_scene is the live successor named by checkBalanceScene and
     * the scene three of the four callers are already in.
     */
    bot.action(
      'flux_kontext_retry',
      withErrorHandling(async ctx => {
        await ctx.answerCbQuery()
        await ctx.scene.leave().catch(() => {
          // Outside a scene is the normal case for a service-sent message.
        })
        await ctx.scene.enter('ai_photoshop_scene')
      }, 'flux_kontext_retry')
    )

    bot.action(
      /^lip_sync_model_(.+)$/,
      withErrorHandling(async ctx => {
        const modelId = ctx.match[1]
        logger.info('🎭 GLOBAL ACTION: lip_sync_model selected', {
          telegramId: ctx.from?.id,
          modelId,
        })

        await ctx.answerCbQuery()

        // Strip the model-selection keyboard so a later stale tap on this
        // standalone ctx.reply message cannot re-fire this GLOBAL handler. It is
        // live from any scene, so a re-tap mid-flow would re-enter a wizard, swap
        // ctx.session.selectedLipSyncModel, and discard the user's in-progress
        // upload. Additive guard -- no charge here (answerCbQuery + scene.enter
        // only). .catch covers a message already edited/deleted.
        await ctx.editMessageReplyMarkup(undefined).catch(() => {})

        // 🎤 Маршрутизация на нужную сцену в зависимости от модели:
        // - veed_fabric (kie.ai) → veed_fabric_lipsync (image + text/audio)
        // - fal_veed_fabric (fal.ai) → veed_fabric_lipsync (image + audio)
        // - latentsync (fal.ai) → lip_sync (video + audio)
        // - hummingbird (fal.ai) → lip_sync (video + audio)
        let targetScene: string
        switch (modelId) {
          case 'veed_fabric':
          case 'fal_veed_fabric':
            // Image-based models → veed_fabric_lipsync
            targetScene = 'veed_fabric_lipsync'
            break
          case 'latentsync':
          case 'hummingbird':
            // Video-based models → lip_sync (video + audio wizard)
            targetScene = 'lip_sync'
            break
          default:
            // Fallback to old lip_sync wizard
            targetScene = 'lip_sync'
        }

        ctx.session.selectedLipSyncModel = modelId

        logger.info(
          `🔄 [LIP_SYNC] Routing to ${targetScene} for model ${modelId}`,
          {
            telegramId: ctx.from?.id,
          }
        )

        await ctx.scene.enter(targetScene)
      }, 'lip_sync_model_*')
    )

    // 9. Обработчик фото для FLUX Kontext
    bot.on(message('photo'), async (ctx, next) => {
      /*
       * A PHOTO DROPPED IN A ROOM IS NOT A REQUEST, AND IT COSTS MONEY.
       *
       * This handler had no chat-type gate anywhere in its body. In a group
       * -- and privacy mode is now off for the VIP room, so every photo
       * arrives -- a picture two clients are showing each other went down the
       * agent path and was CHARGED to whoever posted it. Five people sharing
       * screenshots is a billing incident, not noise.
       *
       * Same rule as the text fallback below: in a room, only when spoken to.
       * A caption naming the bot, or a photo sent as a reply to its message,
       * still works -- that is somebody asking for something.
       */
      if (!isAddressedToUs(ctx)) {
        void tellOwnersTheRoomIsSilent(ctx, ADMIN_IDS_ARRAY)
        return next()
      }

      logger.info('🎯 GLOBAL PHOTO HANDLER: Photo received', {
        telegramId: ctx.from?.id,
        currentScene: ctx.scene?.current?.id,
        awaitingFluxKontextImage: ctx.session?.awaitingFluxKontextImage,
        awaitingFluxKontextImageA: ctx.session?.awaitingFluxKontextImageA,
        awaitingFluxKontextImageB: ctx.session?.awaitingFluxKontextImageB,
        sessionExists: !!ctx.session,
        sessionKeys: ctx.session ? Object.keys(ctx.session) : [],
      })

      // ВАЖНО: Проверяем, находится ли пользователь в AI Reels wizard
      const currentSceneId = ctx.scene?.current?.id
      if (
        currentSceneId === 'ai_reels_wizard' ||
        currentSceneId === 'ai_reels_entry' ||
        currentSceneId === 'ai_reels_render_wizard'
      ) {
        logger.info(
          '🎬 GLOBAL PHOTO HANDLER: Photo is for AI Reels wizard, skipping global handler',
          {
            telegramId: ctx.from?.id,
            currentScene: currentSceneId,
          }
        )
        // НЕ обрабатываем фото глобально, пусть wizard сам обработает
        return
      }

      // Проверяем, находится ли пользователь в других wizard'ах, которые обрабатывают фото
      const photoWizards = [
        'neuro_photo',
        'neuro_photo_v2',
        'faceSwapWizard',
        'image_to_video',
        'ai_photoshop_scene',
        'morphing_wizard',
        'avatar_transform',
        'digital_avatar_body',
        'digital_avatar_body_2',
        'veed_fabric_lipsync',
      ]

      if (currentSceneId && photoWizards.includes(currentSceneId)) {
        logger.info(
          '📸 GLOBAL PHOTO HANDLER: Photo is for wizard scene, skipping global handler',
          {
            telegramId: ctx.from?.id,
            currentScene: currentSceneId,
          }
        )
        return
      }

      // Проверяем, ожидает ли пользователь загрузку изображения для FLUX Kontext
      if (ctx.session?.awaitingFluxKontextImage) {
        const { handleFluxKontextImage } = await import(
          '@/commands/fluxKontextCommand'
        )
        await handleFluxKontextImage(ctx)
        return
      }

      /*
       * "PASSING IT ON" HERE PASSED NOTHING ON.
       *
       * The comment promised a hand-off and the handler simply ended. In
       * Telegraf that TERMINATES the chain, so the next middleware -- the one
       * that talks to the agent -- was never reached. A photo sent into the
       * agent chat therefore produced neither an answer nor an error: the
       * person saw the bot go quiet and could not tell that from a crash.
       *
       * `next()` puts the photo back into the chain, where the agent now
       * picks it up.
       */
      logger.info(
        '🎯 GLOBAL PHOTO HANDLER: not for FLUX Kontext, handing to the agent',
        {
          telegramId: ctx.from?.id,
          currentScene: ctx.scene?.current?.id,
        }
      )
      return next()
    })

    /*
     * Album parts gather here, in memory, for a second at a time.
     *
     * One buffer for the whole bot rather than one per chat: the key already
     * carries the chat id, and a per-chat map would be a second thing to clean
     * up after somebody leaves.
     */
    const albums = createAlbumBuffer()

    /*
     * THE AGENT'S TURN IN THE BOT CHAT, RUN IN THE CHAT'S LANE.
     *
     * This body used to run inside the middleware below, awaited, for as long
     * as the agent took -- up to 420 s -- and Telegraf does not fetch the next
     * batch of updates until every handler of the current one has settled. So
     * one person's question held the WHOLE bot: other people's messages, every
     * button press and every payment pre-checkout waited behind it (see
     * services/agentLanes.ts for the measurement). The middleware now only
     * decides that the message is the agent's and hands this to the lane
     * `dm:<chat>`, which runs one turn per chat at a time, in order.
     *
     * Everything here runs after the chain has ended: nothing may be handed
     * down the chain, and nothing may be written to the session (a write after
     * the chain would never be saved). Reading it, as `isRussianFromState`
     * does, is fine.
     */
    const answerInBotChat = async (
      ctx: any,
      albumParts: AlbumPart[]
    ): Promise<void> => {
      /*
       * Did the question already reach the shared conversation?
       *
       * The server records the person's turn on its way into the agent, so
       * after a successful call it is stored. If the call never arrived, it is
       * not -- and the fallback below has to write both turns, or the answer
       * would appear in the conversation with nothing it answers.
       */
      let questionRecorded = false

      const plan = await buildAgentTurn(ctx.telegram, albumParts)
      // The person's own files, indexed per person: in the bot the owner and
      // the sender are the same account. Fire and forget, shelf URLs only.
      if (plan.stored.length && ctx.from?.id) {
        const me = String(ctx.from.id)
        rememberClientMediaQuietly(
          me,
          me,
          'bot',
          mediaItemsFrom(plan, albumCaption(albumParts) || null)
        )
      }
      if (plan.refusal) await ctx.reply(plan.refusal)
      const text = plan.text
      if (!text.trim()) {
        /*
         * Nothing to ask the agent. This used to hand the message on down the
         * chain, to the silence net at its end -- but the chain has already
         * finished by the time a lane runs this, so the net is spoken for here
         * instead. A refusal above has already answered.
         */
        if (!plan.refusal) {
          ctx.state.answered = false
          await answerIfNobodyDid(ctx)
        }
        return
      }

      /*
       * How the agent missed this turn, when it did -- see agentFallback.ts.
       * Set on both ways out of the try below, read after it.
       */
      let miss: AgentMiss = { kind: 'unreachable' }
      let agentError: unknown
      /** Where the turn was asked: a fallback line is recorded there too. */
      let turnWhere: { room?: string; conversation?: string } = {}
      /** The answer growing on screen with a stop button (private chats). */
      let draft: AnswerDraft | undefined
      /*
       * НАСТОЯЩИЙ АГЕНТ, А НЕ ПЕРЕПИСКА С МОДЕЛЬЮ.
       *
       * Здесь звался `chatWithAI` — голая модель без единого инструмента. Она
       * не могла посмотреть ленту, узнать баланс, выставить счёт или что-то
       * сгенерировать; на «создай видео из моей аватарки» она предлагала
       * набрать /start. Владелец назвал это точно: «он тупой, не подключен ко
       * всем инструментам».
       *
       * Теперь бот спрашивает того же агента, что и мини-апп: 47 инструментов
       * и ОБЩАЯ память разговора. Написанное здесь видно в приложении и
       * наоборот.
       *
       * Падение агента НЕ должно оставлять человека без ответа: ниже есть
       * запасной путь на старую модель, и он честно говорит, что инструменты
       * сейчас недоступны, — вместо молчания.
       */
      try {
        logger.info(`🤖 [Агент] "${text.substring(0, 50)}" от ${ctx.from?.id}`)
        /*
         * «Печатает…» ЖИВЁТ ПЯТЬ СЕКУНД, а виток агента — до трёх минут.
         *
         * Одного вызова не хватало: человек видел признак работы пять секунд,
         * а потом тишину, неотличимую от зависшего бота. Держим индикатор,
         * пока идёт работа, и гасим в finally — иначе он остался бы висеть
         * после ошибки.
         */
        const { держатьПечатает, разбитьДлинное, actionForTool } = await import(
          '@/helpers/telegramLongAnswer'
        )
        const стоп = держатьПечатает(ctx as any)
        let ответ
        try {
          const { спроситьАгента } = await import('@/services/trinityAgent')
          /*
           * WHO IS WRITING, IN ONE LINE. Two cheap Telegram calls on top of
           * what the update already carries; a refusal costs nothing, because
           * the card degrades to the fields that arrived with the message and
           * an unknown person yields an empty string, which is not sent.
           */
          let personNote = ''
          try {
            const { personCard, describeForPrompt } = await import(
              '@/services/telegramPersonCard'
            )
            if (ctx.from) {
              personNote = describeForPrompt(
                await personCard(ctx.telegram, ctx.from)
              )
            }
          } catch (e) {
            logger.debug('[agent] person card not read', {
              error: e instanceof Error ? e.message : String(e),
            })
          }
          /*
           * IN A ROOM, THE MEMORY BELONGS TO THE ROOM (issue #2644).
           *
           * The turn is still ASKED BY the person -- tools, wallet and rights
           * are theirs -- but a group turn keyed by the asker was composed
           * with their private correspondence and written back into it, in
           * front of everybody else. That is why the agent was kept out of
           * rooms until this key existed.
           */
          const inRoom =
            ctx.chat?.type === 'group' || ctx.chat?.type === 'supergroup'
              ? String(ctx.chat.id)
              : ''
          /*
           * ONE MEMORY (spec bot-agent-memory.t27). The Agent tab and every
           * thread that is no fixed tab speak in the base conversation, the
           * one the mini-app opens; only the other fixed tabs keep their own,
           * keyed by kind. A message outside the tabs opens a new thread, and
           * keying memory by thread made each one start over.
           */
          const conversation = inRoom
            ? undefined
            : await agentConversationIn(ctx)
          turnWhere = {
            ...(inRoom ? { room: inRoom } : {}),
            ...(conversation ? { conversation } : {}),
          }
          /*
           * "Thinking…" with a stop button, then the answer as it is written
           * (bot-agent-stream.t27). Inert in groups and on a bot whose Bot API
           * server refused a draft; the real message still goes out below.
           */
          draft = startAnswerDraft(ctx)
          // In an office, the member whose channel this is (bot-neuro-office.t27).
          const member = inRoom ? await officeChannelKind(ctx) : undefined
          ответ = await спроситьАгента(String(ctx.from?.id ?? ''), text, {
            ...(personNote ? { personNote } : {}),
            ...(inRoom ? { room: inRoom } : {}),
            ...(member ? { member } : {}),
            // The room's memory names who asked (bot-neuro-office.t27 v2).
            ...(inRoom && namesSpeaker(true)
              ? { speaker: speakerName(ctx.from) }
              : {}),
            ...(conversation ? { conversation } : {}),
            // "sending a photo…" while a picture tool runs (#3665)
            onTool: name => стоп.setAction(actionForTool(name)), // cyrillic-ok: pre-existing identifier
            onText: soFar => draft?.grow(soFar),
            ...(draft.signal ? { signal: draft.signal } : {}),
          })
          /*
           * The request reached the server, so the server already stored the
           * question on its way into the agent. Only an ANSWER can be missing
           * from here on. A thrown call means it never arrived and neither
           * turn is on record -- see the fallback below.
           */
          questionRecorded = true
        } finally {
          стоп()
          draft?.close()
        }
        const isRuOtvet = isRussianFromState(ctx)
        /*
         * THE CARD IS SHOWN WHETHER OR NOT THE ANSWER CARRIED WORDS.
         *
         * It used to live inside `if (ответ.текст)`. A turn that called
         * tg_send and said nothing -- which the model does -- fell straight
         * through to the fallback path: the secret had already been issued and
         * burned, no card was ever drawn, and the prepared message sat in the
         * queue until it expired. The person was told nothing at all.
         *
         * Drawn BEFORE the answer text is handled, so both ways below (the
         * reply, or a turn with no words) keep it -- and a card with no words
         * around it is the whole answer (see `cardShown`).
         */
        /*
         * A DRAFT WAITING FOR CONFIRMATION IS SHOWN, NOT LEFT IN A QUEUE.
         *
         * `tg_send` and its siblings never send -- they file a proposal. Up
         * to 2026-09-07 nothing anywhere read that queue, so the agent could
         * answer "I have prepared the message" and the message existed
         * nowhere a person could reach. The card below is what makes the
         * whole tool real: recipient, full text, and two buttons.
         *
         * Only after an ACTING tool. Asking for approval of something that
         * already happened teaches people to press the green button without
         * reading, which is the habit this card exists to prevent.
         */
        let cardShown = false
        try {
          const { proposalCard, rememberCard, cardLeadOf } = await import(
            '@/services/telegramProposals'
          )
          /*
           * PRIVATE CHATS ONLY.
           *
           * The card carries the recipient and the full text of a message
           * from somebody's PERSONAL Telegram. The AI fallback that produced
           * this answer has no chat-type gate of its own, so in a group the
           * bot would print that draft -- and a "Send" button anybody
           * present could press -- in front of everyone.
           *
           * The draft is not lost: it waits in the queue and expires unsent.
           */
          const draft = ответ.proposal // cyrillic-ok: pre-existing local name
          if (ctx.chat?.type === 'private' && draft) {
            /*
             * THE DRAFT COMES FROM THE ANSWER, NOT FROM A SECOND REQUEST.
             *
             * It used to be fetched from GET /api/tg/proposal after the
             * reply. That route hands out no secret -- deliberately, since
             * anything holding the shared server key can call it -- so a
             * card built from it would carry a button that cannot confirm.
             * Taking it from this turn's own answer also removes the window
             * between "a draft exists" and "the client that caused it holds
             * the secret".
             */
            // The whole draft (a field list once dropped the name); a photo
            // card shows the service under the same two buttons.
            const isAdminHere = ADMIN_IDS_ARRAY.includes(Number(ctx.from?.id))
            const card = proposalCard(draft, isRuOtvet, {
              // The owner reads the person's history before approving, and
              // can send the words back to be written differently.
              extraRows: isAdminHere ? cardMenuRows(cardLeadOf(draft)) : [],
              rewrite: isAdminHere,
            })
            rememberCard(draft)
            if (!card.photo) {
              await ctx.reply(card.text, card.markup)
            } else {
              const { sendPhotoWithFallback } = await import(
                '@/helpers/sendPhotoWithFallback'
              )
              const shown = await sendPhotoWithFallback(ctx, card.photo, {
                caption: card.text,
                reply_markup: card.markup.reply_markup,
              })
              if (!shown)
                await ctx.reply(`${card.text}\n\n${card.photo}`, card.markup)
            }
            cardShown = true
          }
        } catch (e: any) {
          // The answer is already delivered. A failure here costs an unsent
          // draft, which expires by itself; it must not cost the reply.
          logger.warn('proposal card failed', { error: e?.message })
        }

        if (ответ.текст) {
          /*
           * Telegram ОТКАЗЫВАЕТ в отправке текста длиннее 4096 символов —
           * не обрезает, а отказывает. Развёрнутый ответ агента (разбор
           * ленты, план на неделю, список лидов) легко перешагивает предел,
           * и человек не получал НИЧЕГО: ни ответа, ни объяснения.
           */
          /*
           * BUTTONS UNDER THE AGENT'S ANSWER.
           *
           * Owner: "always send the answers with buttons so the user can react
           * without writing text". The agent may propose its own with
           * `[[Label|act:id]]` markers; unknown ids are dropped rather than
           * rendered, because a press that reaches nothing is worse than no
           * button. The standard set goes underneath, so there is always
           * something to tap.
           *
           * Only the LAST chunk carries the keyboard: Telegram attaches a
           * keyboard per message, and repeating it under every part of a long
           * answer would give the person the same three buttons four times.
           */
          // Keeps "has a Main Mini App" fresh for the links in this answer
          // and the next (helpers/appLinks.ts); this bot's own client, so its
          // own Bot API host. Cached for minutes, never throws.
          void refreshMainWebApp(ctx.telegram, ctx.botInfo?.username)
          // Task markers are not words: stripped everywhere, offered as
          // buttons in an office only (bot-neuro-office.t27 v7).
          const offered = officeProposals(
            ответ.текст // cyrillic-ok: field of ОтветАгента, defined in trinityAgent.ts
          )
          const { text: ochishcheno, markup } = buttonsForAnswer(
            offered.text,
            isRuOtvet,
            // The seller's hub under every owner answer, one tap away.
            {
              app: ctx.chat?.type === 'private',
              bot: ctx.botInfo,
              // Pay buttons only in the Treasurer's tab (bot-agent-team.t27 v2).
              money: await moneyHere(ctx),
              ...(ADMIN_IDS_ARRAY.includes(Number(ctx.from?.id)) &&
              ctx.chat?.type === 'private'
                ? { tail: hubRows() }
                : {}),
            }
          )
          const chasti = разбитьДлинное(ochishcheno) // cyrillic-ok: helper from telegramLongAnswer.ts
          for (let i = 0; i < chasti.length; i++) {
            const posledniy = i === chasti.length - 1
            await ctx.reply(chasti[i], posledniy ? markup : undefined)
          }
          /*
           * MARKERS ARE NOT WORDS. An answer made only of `[[Label|act:id]]`
           * markers is empty once they are stripped: the splitter returns no
           * parts, the loop above sends nothing, and returning here was
           * silence. Such a turn falls through to the empty-answer line below.
           */
          if (chasti.length > 0) {
            // A colleague named first on a line of the answer takes the task,
            // once (bot-neuro-office.t27 v4 hands_off).
            if (turnWhere.room) {
              // The agent's proposed tasks, a button each; a press makes one.
              await proposeTasks(ctx, offered.items)
              const agent = await import('@/services/trinityAgent')
              const askColleague = agent.спроситьАгента // cyrillic-ok: pre-existing export
              await handOffInOffice(ctx, text, ochishcheno, (id, t, o) =>
                askColleague(id, t, o)
              )
            }
            return
          }
        }
        /*
         * A draft card with no words around it IS the answer: recipient, text
         * and two buttons. A "could not answer" line under it would be false,
         * and "please repeat" would only file a second draft.
         */
        if (cardShown) {
          logger.info('🤖 [agent] answered with a draft card only', {
            telegram_id: ctx.from?.id,
          })
          return
        }
        const empty = missOfEmptyAnswer(ответ.инструменты) // cyrillic-ok: fields of ОтветАгента, defined in trinityAgent.ts
        miss = empty
        logger.warn(
          '🤖 [agent] empty answer -- an honest line, not the toolless model',
          {
            telegram_id: ctx.from?.id,
            provider: ответ.provider, // cyrillic-ok: field of ОтветАгента
            tools: (ответ.инструменты ?? []).slice(0, 8), // cyrillic-ok: field of ОтветАгента
            spent: empty.spent,
            // Text that was only button markers, as opposed to no text at all.
            markers_only: !!ответ.текст, // cyrillic-ok: field of ОтветАгента
          }
        )
      } catch (err: any) {
        /*
         * TOO MANY OF THIS PERSON'S TURNS WAITING (bot-agent-team.t27 v2
         * may_wait): said, never dropped -- the earlier ones are being
         * answered one by one.
         */
        if (err?.name === 'PersonQueueFull') {
          await ctx.reply(
            isRussianFromState(ctx)
              ? 'Я ещё отвечаю на ваши прошлые сообщения в других вкладках. Пришлите это чуть позже.' // cyrillic-ok: user-facing copy
              : 'I am still answering your earlier messages in other tabs. Please send this a little later.'
          )
          return
        }
        /*
         * THE PERSON PRESSED STOP (bot-agent-stream.t27 after_stop). What was
         * written so far is the answer; with nothing written, one line saying
         * it stopped. Never the fallback model: a stop is not a failure.
         */
        if (draft?.stopped) {
          const partial = draft.text.trim()
          const line =
            afterStop(partial.length) === 1
              ? partial
              : isRussianFromState(ctx)
                ? 'Остановлено.' // cyrillic-ok: user-facing
                : 'Stopped.'
          await ctx.reply(line.slice(0, 4096)).catch(() => undefined)
          const { recordTurns } = await import('@/services/trinityAgent')
          void recordTurns(
            String(ctx.from?.id ?? ''),
            [{ role: 'assistant', content: line }],
            'bot',
            turnWhere
          )
          return
        }
        agentError = err
        miss = missOfError(err)
        logger.error(
          miss.kind === 'empty'
            ? '🤖 [agent] the turn failed on the render -- an honest line, not the toolless model'
            : '🤖 [agent] unreachable -- taking the toolless fallback',
          {
            error: err?.message,
            telegram_id: ctx.from?.id,
            ...(miss.kind === 'empty' ? { spent: miss.spent } : {}),
          }
        )
      }

      /*
       * THE PERSON'S LANGUAGE FOR EVERYTHING BELOW: the line, the buttons, the
       * fallback prompt and the apology when even that fails. What they wrote
       * wins when it is plainly Russian (agentFallback.ts, replyInRussian).
       */
      const replyRu = replyInRussian(text, isRussianFromState(ctx))
      // The app button in private chats only (Telegram rejects web_app
      // elsewhere); the owner's hub row under an owner's private answers.
      const missButtons = {
        app: ctx.chat?.type === 'private',
        bot: ctx.botInfo,
        money: await moneyHere(ctx),
        ...(ADMIN_IDS_ARRAY.includes(Number(ctx.from?.id)) &&
        ctx.chat?.type === 'private'
          ? { tail: hubRows() }
          : {}),
      }

      /*
       * AN EMPTY ANSWER GETS ONE HONEST LINE, NEVER THE TOOLLESS MODEL.
       *
       * Production 2026-09-22: the agent called two tools and said nothing, the
       * message went to `chatWithAI`, and a model with no tools and no history
       * answered a Russian line in English about a service that does not
       * exist. The agent was reached and had everything; a smaller model with
       * less can only guess. The same when the render reported the failure in
       * its stream, or the turn already spent money (agentFallback.ts).
       *
       * The question is on record already -- the request reached the server --
       * so only the line is written into the shared conversation, to keep it
       * from ending on a question nobody answered.
       */
      if (miss.kind === 'empty') {
        const { text: line, markup } = buttonsForAnswer(
          honestMissLine(replyRu, miss.spent),
          replyRu,
          missButtons
        )
        await ctx.reply(line, markup)
        const { recordTurns } = await import('@/services/trinityAgent')
        void recordTurns(
          String(ctx.from?.id ?? ''),
          [{ role: 'assistant', content: line }],
          'bot',
          turnWhere
        )
        return
      }

      try {
        const { chatWithAI } = await import('@/services/aiChatService')
        /*
         * THE PROMPT IS BUILT IN ONE PLACE, IN THE PERSON'S LANGUAGE.
         *
         * It used to be written inline here, in Russian only, and it said
         * "there are no tariffs and no subscriptions" -- true once, false since
         * the club became the one subscription. A Russian prompt that named no
         * reply language let the fallback model answer a Russian line in
         * English. agentFallback.ts now names the language first and last,
         * tells the model it has no tools, points to /club for the price
         * instead of writing a number, and carries the last turns of this chat
         * when the failed agent call had already read them.
         *
         * The list of services that are down is no longer prepended: it was
         * the source of the invented "Instagram analytics" (see
         * fallbackSystemPrompt), and "you have no tools" already covers it.
         */
        const reply = await chatWithAI(
          fallbackMessages({
            isRu: replyRu,
            text,
            agentError,
            rubles: shouldShowRubles(ctx),
          }),
          undefined,
          {
            telegramId: String(ctx.from?.id),
            botName: (ctx as any).botInfo?.username || '',
          }
        )
        /*
         * The fallback answer gets the same buttons. This is the path a person
         * meets when the agent is down, and it is exactly when they most need
         * something to press instead of a wall of apologetic text.
         */
        const { text: replyClean, markup: replyMarkup } = buttonsForAnswer(
          reply,
          replyRu,
          missButtons
        )
        // Telegram refuses a text over 4096 characters outright; the fallback
        // answer is split like the agent's, keyboard on the last chunk.
        const { splitLongAnswer: splitLong } = await import(
          '@/helpers/telegramLongAnswer'
        )
        const fbParts = splitLong(replyClean)
        // Only markers and no words is no answer: the apology below, not
        // silence (the loop would send nothing).
        if (fbParts.length === 0) throw new Error('Empty response from AI')
        for (let i = 0; i < fbParts.length; i++) {
          await ctx.reply(
            fbParts[i],
            i === fbParts.length - 1 ? replyMarkup : undefined
          )
        }

        /*
         * THE FALLBACK ANSWER GOES INTO THE SHARED CONVERSATION TOO.
         *
         * It used to go nowhere. The question was already stored by the server
         * before `runAgent`, so the conversation ended on a question with no
         * answer -- and the next turn fed the model a transcript in which the
         * bot appeared to have ignored somebody. The mini app and the phone
         * showed the same hole.
         *
         * `void`, and the writer never throws: the person already has their
         * reply out loud, and failed bookkeeping must not turn an answered
         * question into an error.
         *
         * MERGE NOTE: the buttons and this record arrived from two different
         * branches and neither replaces the other -- one is what the person
         * sees, the other is what the next turn reads. `replyClean` is stored
         * rather than `reply`, because the conversation should hold what was
         * actually said, not the button markers stripped out of it.
         */
        const { recordTurns } = await import('@/services/trinityAgent')
        void recordTurns(
          String(ctx.from?.id ?? ''),
          questionRecorded
            ? [{ role: 'assistant', content: replyClean }]
            : [
                { role: 'user', content: text },
                { role: 'assistant', content: replyClean },
              ],
          'bot',
          turnWhere
        )
      } catch (err: any) {
        logger.error('🤖 [AI Fallback] Error', { error: err?.message })

        /*
         * МОЛЧАНИЕ — ХУДШИЙ ИЗ ВОЗМОЖНЫХ ОТВЕТОВ.
         *
         * Здесь ошибка только логировалась, и человек не получал НИЧЕГО. Он
         * не знает, дошло ли сообщение, сломан ли бот, или его игнорируют.
         *
         * Проверено от лица владельца 06.09.2026: на вопрос «сколько у меня
         * контактов в телеграм?» бот промолчал. Его сообщение при этом
         * доехало и легло в общий разговор — молчал не приём, а ответ: ни
         * один провайдер модели не отозвался (у zai превышен лимит запросов,
         * ключ OpenAI недействителен).
         *
         * Причину называем ЧЕЛОВЕЧЕСКИМ языком, но без вранья: «перегружены»
         * и «ключ недействителен» чинятся по-разному, и владельцу нужно
         * знать, какой именно случай. Технический текст провайдера при этом
         * наружу не выносим — он ничего не говорит тому, кто просто хочет
         * сделать рилс.
         */
        // In the person's language, like every other line of this path.
        await ctx
          .reply(
            fallbackFailedText(replyRu, String(err?.message ?? '')),
            standardButtons(replyRu, {
              app: ctx.chat?.type === 'private',
            })
          )
          .catch(() => {
            // Если не отправляется даже это — писать больше некуда.
          })
      }
    }

    // 10. AI FALLBACK — последний handler, ловит необработанный текст
    bot.use(async (ctx: any, next: any) => {
      if (!ctx.message) return next()

      /*
       * A FILE IS A TURN IN THE CONVERSATION TOO.
       *
       * The first line used to be `if (!('text' in ctx.message)) return next()`
       * -- everything that was not text went past the agent and vanished
       * without a trace. Measured 2026-09-07: the agent path had NO handler at
       * all for `document`, `video`, `voice`, `audio`, `video_note` or
       * `animation`, and a photo was cut off by the global handler above.
       *
       * The agent's message type is text-only (`content: string | null`), so a
       * file moves to our own shelf and becomes a line of the form
       * `[attached image: ...; url=...]` -- exactly the one the mini app
       * writes. That way both surfaces speak one language to the model rather
       * than two.
       *
       * The caption IS the person's text: "make a reel out of this" arrives
       * there, not as a separate message.
       */
      const attachment = attachmentFromMessage(ctx.message)
      const written: string =
        ('text' in ctx.message ? ctx.message.text : ctx.message.caption) || ''

      if (!attachment) {
        if (!('text' in ctx.message)) return next()
        if (!written || written.startsWith('/')) return next()
        if (/^[\u{1F300}-\u{1FAD6}\u{2600}-\u{27BF}]/u.test(written))
          return next()
      }
      /*
       * A SCENE THAT SAID NOTHING MUST NOT SWALLOW THE MESSAGE.
       *
       * Owner, 2026-09-23: "why does the bot not understand me when I write
       * to it directly -- it should be a copy of what the mini app is". The
       * production line behind that complaint:
       *
       *   [no-reply] a message crossed the whole chain unanswered
       *   {scene: "starPaymentScene", shape: ["text"]}
       *
       * He had opened the top-up wizard days earlier, never finished it, and
       * every question he typed since then arrived while that scene was still
       * current. The wizard step ignores anything that is not an amount, this
       * line handed the message on, and the net at the end of the chain said
       * "I got your message but could not tell what to do with it". The mini
       * app, which has no scenes, answered the same question with tools.
       *
       * So the scene keeps its right of first refusal -- if it answered
       * (`answered` is the witness from noSilence.ts), the message was its
       * business and the agent stays out. If it said NOTHING, the person is
       * talking to the bot, not to the wizard: leave the scene and let the
       * agent answer, which is what the same words get in the app.
       *
       * Text only, on purpose. A wizard that waits for a photo or a document
       * and quietly stores it is a real shape here (the training scenes do
       * exactly that), and a file is not evidence that the person wants out.
       */
      if (ctx.scene?.current) {
        const stuckIn = ctx.scene.current.id
        /*
         * Private chats only. In a room the bot sees everything everyone
         * types, and a scene there belongs to whoever started it: one
         * bystander's sentence must not end somebody else's wizard.
         */
        if (ctx.chat?.type !== 'private') return next()
        if (attachment || !('text' in ctx.message)) return next()
        if (ctx.state?.answered) return next()
        logger.warn('🚪 [agent] a scene ignored a message; leaving it', {
          telegram_id: ctx.from?.id,
          scene: stuckIn,
        })
        try {
          await ctx.scene.leave()
        } catch (error) {
          // Leaving is a courtesy; the answer below matters more.
          logger.warn('🚪 [agent] could not leave the scene', {
            telegram_id: ctx.from?.id,
            scene: stuckIn,
            error: error instanceof Error ? error.message : String(error),
          })
        }
      }

      /*
       * IN A GROUP, ONLY WHEN SPOKEN TO.
       *
       * This handler is the agent fallback and it had no chat-type gate: with
       * privacy mode off -- which a concierge in a group needs -- it would
       * answer EVERY message in a room where five paying clients read each
       * other. An answer meant for one of them in front of all five, and an
       * answer nobody asked for in front of all five too.
       *
       * A private chat is unaffected: one person writing to the bot alone is
       * addressing it by definition. See groupAddressing.ts for what counts.
       * In an office (bot-neuro-office.t27), a member named first counts too.
       */
      if (!isAddressedToUs(ctx) && !(await namedInOffice(ctx))) {
        // In an office the line is heard, never answered (bot-neuro-office.t27 v2).
        void import('@/services/trinityAgent').then(({ recordTurns }) =>
          hearInOffice(ctx, recordTurns)
        )
        void tellOwnersTheRoomIsSilent(ctx, ADMIN_IDS_ARRAY)
        return next()
      }

      /*
       * The file reaches the shelf BEFORE the agent is asked, and a refusal is
       * spoken out loud.
       *
       * Silence is the thing being fixed here, so a failed upload ends in a
       * sentence rather than in nothing. If the file did not make it but the
       * person wrote something, the conversation still continues: the text goes
       * to the agent without the attachment, which is more honest than refusing
       * the whole turn.
       */
      if (attachment) {
        // The file travels over the network to us. Without this signal the
        // person stares at silence for several seconds with no idea whether
        // anything arrived. Not awaited: the loop does not wait on a courtesy.
        void ctx.sendChatAction('upload_document').catch(() => {})
      }
      /*
       * SEVERAL PHOTOS SENT TOGETHER ARE ONE MESSAGE, NOT FIVE.
       *
       * Telegram delivers an album as separate updates sharing a
       * `media_group_id`, and only one of them carries the caption. Handled
       * one by one, five photos became five turns: five trips to the model and
       * five answers, four of them about a picture with no question attached.
       *
       * The part is offered to the buffer HERE, on the loop, so every part
       * joins its group the moment it arrives; only the waiting happens in the
       * lane. The FIRST part's job waits for the group and continues with all
       * of them; every later part's job gets `null` and stops. A message that
       * is not part of an album passes straight through as the only part.
       */
      /*
       * One lane per TAB: a long reel turn in one topic must not hold the
       * question asked in another. Without a topic the key is unchanged.
       */
      const topicId = ctx.state?.topicThreadId as number | undefined
      const chatLane =
        String(ctx.chat?.id ?? ctx.from?.id ?? '') +
        (topicId !== undefined ? `:t${topicId}` : '')
      if (topicId !== undefined && ctx.chat?.type === 'private') {
        void nameTopicQuietly(ctx, topicId)
      }
      const albumParts = albums.collect(chatLane, ctx.message)

      /*
       * DETACHED: the turn runs in the lane and this handler returns now.
       *
       * The message IS answered -- later, by the lane -- so the silence net at
       * the end of this chain must not speak for it in the meantime -- nor
       * for the later parts of an album, which the first part's turn answers.
       */
      ctx.state.answered = true
      /*
       * WHAT THE NET CAN NO LONGER DO, THE LANE DOES.
       *
       * On the awaited shape a throw anywhere in the turn -- the shelf
       * upload, the album wait, the refusal reply -- reached the silence
       * net's `finally`, which answered the person. The net has long finished
       * by the time this job runs, and the lane only logs a failure, so the
       * job answers for it: if the turn said nothing at all, the net's own
       * sentence goes out from here. Nothing said is judged by the witness's
       * count, not by `answered`, which was set to true just above.
       *
       * The job also holds a notice for shutdown (laneNotices.ts): a turn
       * still unfinished when the drain gives up tells the person to send
       * the message again, because its update is already confirmed and the
       * next process will never see it.
       */
      const repliesBefore = Number(ctx.state.replies ?? 0)
      const release = holdShutdownNotice(`dm:${chatLane}`, {
        recipient: `dm:${ctx.botInfo?.username ?? ''}:${ctx.chat?.id}`,
        send: () =>
          ctx.telegram.sendMessage(
            ctx.chat.id,
            isRussianFromState(ctx)
              ? 'Я перезапускался посреди ответа и не успел закончить. ' + // cyrillic-ok: user-facing copy
                  'Если ответ не пришёл целиком, пришлите сообщение ещё раз.' // cyrillic-ok: user-facing copy
              : 'I restarted in the middle of answering and could not finish. ' +
                  'If the answer did not arrive in full, please send your message again.'
          ),
      })
      agentLanes.exclusive(`dm:${chatLane}`, async () => {
        try {
          const parts = await albumParts
          if (parts) await answerInBotChat(ctx, parts)
        } catch (error) {
          logger.error('[agent] bot-chat turn failed outside its own guard', {
            telegram_id: ctx.from?.id,
            error: error instanceof Error ? error.message : String(error),
          })
          if (Number(ctx.state.replies ?? 0) === repliesBefore) {
            // Reset and speak in one synchronous step: the witness flips
            // `answered` back the moment the reply is called, so a net that
            // has not run yet cannot speak a second time.
            ctx.state.answered = false
            await answerIfNobodyDid(ctx)
          }
        } finally {
          release()
        }
      })
    })

    logger.info(
      '✅ [Navigation] All commands and handlers registered successfully'
    )
  } catch (error) {
    console.error('🔧 [ERROR] registerCommands FUNCTION FAILED:', error)
    logger.error('🔧 [ERROR] registerCommands FUNCTION FAILED:', {
      error: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}

// ========================================
// HELPER ФУНКЦИИ
// ========================================

/**
 * Создать Stage со всеми сценами
 */
export function createStage(): Scenes.Stage<MyContext> {
  // Проверка всех сцен перед созданием Stage
  const scenesToRegister = [
    startScene,
    menuScene,
    helpScene,
    inviteScene,
    changeLanguageScene,
    techSupportScene,
    paymentScene,
    rublePaymentScene,
    starPaymentScene,
    cryptoPaymentScene,
    subscriptionScene,
    subscriptionCheckScene,
    balanceScene,
    /*
     * neuroPhotoWizard НЕ регистрируется: он и V2 объявлены под ОДНИМ id
     * ('neuro_photo' — ModeEnum.NeuroPhoto). У Telegraf карта сцен
     * last-write-wins, поэтому V2, стоявший ниже, молча затенял V1, и в
     * работе всегда был только V2. Регистрация V1 ничего не давала и лишь
     * создавала впечатление, что обе версии живы.
     *
     * Поведение НЕ меняется: побеждал V2 и раньше. Убрана иллюзия выбора.
     */
    neuroPhotoWizardV2,
    textToImageWizard,
    textToVideoWizard,
    imageToVideoWizard,
    imageToPromptWizard,
    imageUpscalerWizard,
    improvePromptWizard,
    trainFluxModelWizard,
    uploadTrainFluxModelScene,
    uploadVideoScene,
    sizeWizard,
    aiPhotoshopScene,
    morphingWizard,
    voiceAvatarWizard,
    textToSpeechWizard,
    videoTranscriptionWizard,
    lipSyncWizard,
    veedFabricWizard,
    lipSyncModelSelectionScene,
    aiReelsWizard,
    aiReelsEntryWizard,
    aiReelsRenderWizard,
    hedraRenderWizard,
    heygenRenderWizard,
    falRenderWizard,
    avatarTransformScene,
    avatarBrainWizard,
    chatWithAvatarWizard,
    selectModelWizard,
    digitalAvatarBodyWizard,
    digitalAvatarBodyWizardV2,
    getRuBillWizard,
    levelQuestWizard,
    createUserScene,
    neuroCoderScene,
    instagramScrapingWizard,
    autoFixerConfigScene,
    instagramParserScene,
    instagramParserWizard,
    faceSwapWizard,
    tonPaymentScene,
    tonNativePaymentScene,
    musicGenerationWizard,
    voiceTrainingWizard,
    aiCoverWizard,
    aiChatWizard,
    marketplaceWizard,
    // ✅ ДОБАВЛЯЕМ СЦЕНЫ КАТЕГОРИЙ
    ...getCategoryScenes(),
  ]

  // Validate scenes (critical errors only)
  scenesToRegister.forEach((scene, index) => {
    const hasId = scene?.id != null
    const hasMiddleware = typeof scene?.middleware === 'function'
    const isValid = hasId && hasMiddleware

    if (!isValid || scene === undefined || scene === null) {
      console.error(
        `❌ CRITICAL: Invalid scene at index ${index}: id=${scene?.id ?? 'undefined'}`
      )
      throw new Error(
        `CRITICAL: Invalid scene at index ${index}: id=${scene?.id ?? 'undefined'}`
      )
    }
  })

  const stage = new Scenes.Stage<MyContext>(scenesToRegister as any)

  // Global command interceptors — ensure /start, /menu, /help always work
  // even when user is inside a wizard scene (stage.middleware() runs before bot.command())
  stage.command('start', async (ctx, next) => {
    if (ctx.scene.current) {
      console.log(
        '🔴 [stage.command] /start intercepted, leaving scene:',
        ctx.scene.current.id
      )
      await ctx.scene.leave()
    }
    return next()
  })
  stage.command('menu', async (ctx, next) => {
    if (ctx.scene.current) {
      console.log(
        '🔴 [stage.command] /menu intercepted, leaving scene:',
        ctx.scene.current.id
      )
      await ctx.scene.leave()
    }
    return next()
  })
  stage.command('help', async (ctx, next) => {
    if (ctx.scene.current) {
      console.log(
        '🔴 [stage.command] /help intercepted, leaving scene:',
        ctx.scene.current.id
      )
      await ctx.scene.leave()
    }
    return next()
  })
  /*
   * /browser NEEDS ITS OWN DOOR OUT OF A SCENE, like every command here.
   *
   * Found in production logs, not guessed: the owner typed /browser while
   * inside starPaymentScene, the message was received, the language was
   * resolved -- and then nothing. stage.middleware() runs BEFORE
   * bot.command(), so an active scene swallows any command that has no
   * interceptor of its own. From the outside that reads as "this command
   * does not exist", which is exactly how it was reported.
   */
  stage.command('browser', async (ctx, next) => {
    if (ctx.scene.current) {
      console.log(
        '🔴 [stage.command] /browser intercepted, leaving scene:',
        ctx.scene.current.id
      )
      await ctx.scene.leave()
    }
    return next()
  })
  /*
   * THE REST OF THE MENU, WHICH HAD THE SAME HOLE.
   *
   * Checked after /browser was found swallowed: /app, /price and /support
   * are listed in Telegram's command menu (setCommands.ts) and had no
   * interceptor, so inside any wizard they did nothing. /support is the
   * worst of them -- somebody stuck halfway through a payment could not
   * reach the person who would get them out of it.
   * browserDoorInTheBot.test.ts now fails if a menu command lacks one.
   */
  stage.command(['app', 'price', 'support'], async (ctx, next) => {
    if (ctx.scene.current) {
      console.log(
        '🔴 [stage.command] menu command intercepted, leaving scene:',
        ctx.scene.current.id
      )
      await ctx.scene.leave()
    }
    return next()
  })
  stage.command(['club', 'foundry'], async (ctx, next) => {
    if (ctx.scene.current) {
      console.log(
        '🔴 [stage.command] /club intercepted, leaving scene:',
        ctx.scene.current.id
      )
      await ctx.scene.leave()
    }
    return next()
  })

  return stage
}

/**
 * Получить сцены категорий для регистрации в Stage
 */
export function getCategoryScenes() {
  return categoryScenes
}

// Function to send the promotional message
const sendGroupCommandReply = async (ctx: MyContext) => {
  try {
    const botUsername = ctx.botInfo.username
    const message = `🕉️ Привет! Команды для меня, ${botUsername}, работают только в нашем личном чате. ✨

Я часть большой семьи ботов! 🤖❤️ Чтобы пообщаться со мной или использовать мои возможности, пожалуйста, напиши мне напрямую: @${botUsername}

*Ом Шанти!* 🙏`
    await ctx.reply(message)
  } catch (e) {
    logger.error(
      `Error replying to command in group for ${
        ctx.botInfo?.username || 'unknown bot'
      }:`,
      {
        error: e instanceof Error ? e.message : String(e),
        chatId: ctx.chat?.id,
        userId: ctx.from?.id,
      }
    )
  }
}

/**
 * Обертка для обработки ошибок в action-обработчиках
 */
function withErrorHandling<T extends MyContext>(
  handler: (ctx: T) => Promise<void>,
  actionName: string
) {
  return async (ctx: T) => {
    try {
      await handler(ctx)
    } catch (error) {
      /*
       * WHAT WOULD THE OWNER DO WITH THIS AT 3AM?
       *
       * This wrapper is the last catch for two dozen registered actions, and
       * it sent every throw to logger.error -- which is the level the Telegram
       * transport is bound at, so every throw was a push notification. Two
       * whole classes of throw arriving here are the customer's own situation
       * and carry nothing to do:
       *
       *   1. An empty wallet. `refuseUnpaidGeneration` logs that at info on
       *      purpose and throws BalanceRefusedError{insufficientFunds:true};
       *      the customer has ALREADY been told, with top-up buttons attached.
       *      It reached here through upscaleImage, was logged as an incident
       *      and answered with a second, contradicting message.
       *   2. A Telegram rejection the customer caused -- an expired callback
       *      query, a button on a message they deleted, a bot they blocked.
       *
       * A charge that failed for an operator reason is the OPPOSITE case:
       * BalanceRefusedError{insufficientFunds:false} carries no sentinel, and
       * it falls through to logger.error below with everything else -- a
       * throwing beforeEnter, a scene that was never registered, a failed
       * write, a TypeError in a handler. Those still page, unchanged.
       */
      if (error instanceof BalanceRefusedError && error.insufficientFunds) {
        // warn, not info. This catch is an ECHO: the refusal was decided and
        // the customer told one frame below, and what this line records is
        // that a registered action was abandoned for want of stars. That is
        // the operator's copy, and the house level for it is warn -- the same
        // sentence is written at warn by the five scene catches
        // (imageUpscalerWizard, aiPhotoshopScene's two upscale entry points,
        // avatarTransformScene's chain guard and outer catch). At info, this
        // one line sat below every warn-level read of the class, so a count of
        // today's refusals skipped everything that came through the last catch
        // behind two dozen buttons -- and a miss like that looks like a zero.
        // The source-vs-echo convention is written down in one place:
        // core/supabase/updateUserBalance.ts, above the pre-write guard.
        logger.warn(`${actionName}: refused, the balance is short`, {
          telegramId: ctx.from?.id,
          reason: error.reason,
        })
        // No reply: `userAlreadyNotified` is exactly what it says, and the
        // top-up prompt the customer is looking at must not be followed by
        // '❌ An error occurred. Please try again later.'
        return
      }
      if (isUserCausedTelegramError(error)) {
        logger.warn(`Telegram refused ${actionName} for the customer:`, {
          error: error instanceof Error ? error.message : String(error),
          telegramId: ctx.from?.id,
        })
      } else {
        logger.error(`Error in ${actionName} action:`, {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          telegramId: ctx.from?.id,
        })
      }
      const isRu = isRussianFromState(ctx)
      try {
        await ctx.reply(
          isRu
            ? '❌ Произошла ошибка. Попробуйте позже.'
            : '❌ An error occurred. Please try again later.'
        )
      } catch {
        // Игнорируем ошибки отправки сообщения
      }
    }
  }
}

/**
 * Фабрика для создания простых action-обработчиков (переход в сцену)
 */
function createSceneActionHandler(
  actionName: string,
  sceneId: string | ModeEnum,
  options?: {
    beforeEnter?: (ctx: MyContext) => Promise<void>
    afterEnter?: (ctx: MyContext) => Promise<void>
    requireFeatureAccess?: boolean // Проверка баланса с справкой
  }
) {
  return withErrorHandling(async (ctx: MyContext) => {
    logger.info(`GLOBAL ACTION: ${actionName}`, {
      telegramId: ctx.from?.id,
    })

    // The acknowledgement is not the work: an expired query id ('query is too
    // old') must not abort the scene the customer asked for, and must not page
    // anybody. Eleven registered actions come through this factory.
    await ctx.answerCbQuery().catch(() => undefined)

    // Проверка доступа к функции (справка + баланс)
    if (options?.requireFeatureAccess && sceneId in ModeEnum) {
      const hasAccess = await checkFeatureAccess(ctx, sceneId as ModeEnum)
      if (!hasAccess) {
        return
      }
    }

    // Выполняем beforeEnter, если есть
    if (options?.beforeEnter) {
      await options.beforeEnter(ctx)
    }

    await ctx.scene.leave()
    await ctx.scene.enter(sceneId as string)

    // Выполняем afterEnter, если есть
    if (options?.afterEnter) {
      await options.afterEnter(ctx)
    }
  }, actionName)
}

/**
 * Фабрика для создания action-обработчиков с сообщением
 */
function createMessageActionHandler(
  actionName: string,
  getMessage: (isRu: boolean) => string,
  options?: {
    beforeReply?: (ctx: MyContext) => Promise<void>
    afterReply?: (ctx: MyContext) => Promise<void>
  }
) {
  return withErrorHandling(async (ctx: MyContext) => {
    logger.info(`GLOBAL ACTION: ${actionName}`, {
      telegramId: ctx.from?.id,
    })

    // Same as the scene factory above: a press that cannot be acknowledged
    // still deserves its message.
    await ctx.answerCbQuery().catch(() => undefined)

    if (options?.beforeReply) {
      await options.beforeReply(ctx)
    }

    const isRu = isRussianFromState(ctx)
    await ctx.reply(getMessage(isRu))

    if (options?.afterReply) {
      await options.afterReply(ctx)
    }
  }, actionName)
}

/**
 * Получить информацию о пользователе из контекста
 */
function getUserInfoFromContext(ctx: MyContext) {
  return {
    telegramId: ctx.from?.id?.toString() || '',
    username: ctx.from?.username || '',
    isRu: isRussianFromState(ctx),
  }
}

/**
 * The two buttons under a prepared Telegram message.
 *
 * Registered BEFORE the scene middleware, because scene middleware is greedy:
 * a wizard step that handles `callback_query` without calling next() swallows
 * the press, and the person taps "Отправить" and watches nothing happen.
 */
/**
 * THE FIRST MINUTE OF A NEW MEMBER, IN THE ROOM THE OWNER OPENED.
 *
 * Owner, 2026-09-24: "start the onboarding, and make a plan for new club
 * members so everything is convenient at the start -- through the common
 * group, show your mega usefulness".
 *
 * Only in a room he opened (groupConcierge.ts). Everywhere else the bot is a
 * guest and greeting somebody would be the interruption the group rule of
 * 2026-09-20 exists to prevent.
 *
 * One question, not a form: a single sentence about their own work. It is the
 * seed of their SOUL, the minimum the seller needs, and something a person
 * answers on a phone while walking (clubOnboarding.ts).
 *
 * Bots are skipped, and so is our own arrival: a bot greeting itself into a
 * room is the first thing anybody would screenshot.
 */
export function registerClubWelcome(bot: Telegraf<MyContext>): void {
  bot.on('new_chat_members', async (ctx, next) => {
    try {
      const { isConciergeChat } = await import(
        '@/navigation/helpers/groupConcierge'
      )
      if (!isConciergeChat(ctx.chat?.id)) return next()
      const joined = (ctx.message as { new_chat_members?: Array<any> })
        ?.new_chat_members
      if (!Array.isArray(joined) || !joined.length) return next()
      const { greeting } = await import('@/services/clubOnboarding')
      for (const person of joined) {
        if (person?.is_bot) continue
        await ctx
          .reply(greeting(person?.first_name), {
            reply_parameters: { message_id: ctx.message.message_id },
          } as never)
          .catch(() => undefined)
      }
    } catch (e) {
      logger.warn('[club] the welcome did not go out', {
        error: e instanceof Error ? e.message : String(e),
      })
    }
    return next()
  })
}

export function registerProposalButtons(bot: Telegraf<MyContext>): void {
  /*
   * A card whose buttons survive their own press invites a second tap, and on
   * a phone the second tap is the normal case, not the rare one.
   */
  const stripButtons = async (ctx: any) =>
    ctx.editMessageReplyMarkup(undefined).catch(() => undefined)
  /*
   * THE BUTTONS COME BACK WHEN THE PRESS DID NOT LAND.
   *
   * Owner, 2026-10-03: a relay that failed used to strip the card first and
   * then say "try again in a minute" -- with nothing left to try again on.
   * The keyboard Telegram showed is still in the callback's own message, so
   * the press puts exactly that back. Stripping first stays: while the relay
   * is in flight a second tap has nothing to hit.
   */
  const restoreButtons = async (ctx: any) => {
    const markup = ctx.callbackQuery?.message?.reply_markup
    if (markup?.inline_keyboard?.length)
      await ctx.editMessageReplyMarkup(markup).catch(() => undefined)
  }

  /**
   * THE CARD SAYS WHAT WAS DECIDED, instead of going blank (issue #2418).
   *
   * Clearing the markup also took the card's own `👤 История` row, which had
   * nothing to do with the press, and the verdict arrived as a separate
   * message -- so a card scrolled past half an hour later carried no trace of
   * its own outcome.
   *
   * Falls back to clearing when the host refuses `disabled`: our own Bot API
   * server may be older than 10.3, and losing the clearing as well would be
   * worse than losing the words.
   */
  const settleButtons = async (
    ctx: any,
    outcome: string,
    lead?: string | null
  ) => {
    const { settledRows } = await import('@/navigation/helpers/crmMenu')
    try {
      await ctx.editMessageReplyMarkup({
        inline_keyboard: settledRows(outcome, lead),
      })
    } catch {
      await stripButtons(ctx)
    }
  }

  /*
   * The press carries the id AND the one-time secret.
   *
   * Telegram keeps callback data and returns it on the tap, so the bot holds
   * nothing between showing the card and the press -- a restart in between
   * strands nothing. The secret is what makes the press an authorisation: the
   * id alone is readable by anything holding the shared server key.
   */
  bot.action(/^tgp:ok:([^:]+):(.+)$/, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    await stripButtons(ctx)
    const isRu = isRussianFromState(ctx)
    const [, id, secret] = ctx.match as RegExpMatchArray
    const { confirmProposal, takeCardLead } = await import(
      '@/services/telegramProposals'
    )
    const lead = takeCardLead(id)
    const r = await confirmProposal(String(ctx.from?.id ?? ''), id, secret)
    /*
     * THE CARD SAYS WHAT HAPPENED, NOT WHAT WAS HOPED.
     *
     * Audit 2026-10-03: the card was settled "✅ Sent" before anyone read r,
     * so a 401 or a 5xx left a card saying "Sent" above a reply saying "not
     * sent" -- and no button to try again. Now: sent -> "Sent"; the server
     * ANSWERED no -> the draft was not sent, the buttons come back; the
     * connection broke -> "not sure", and no button, because a second press
     * could deliver the message twice.
     */
    if (!r.ok && !r.unknown) {
      await restoreButtons(ctx)
    } else {
      // The card now carries its own outcome, with the history row intact.
      await settleButtons(
        ctx,
        r.ok ? '✅ Отправлено' : '⚠️ Ушло ли — не знаю', // cyrillic-ok: button label
        lead
      )
      // Either press frees the proactive sweep to prepare the next card, and
      // moves a scoped sweep on to the next person.
      void import('@/services/crmProactive').then(m =>
        m.noteResolved(String(ctx.from?.id ?? ''), id)
      )
      // THE PRESS ITSELF, WRITTEN DOWN. Nothing recorded it before: the touch
      // needs a lead, the log has no line for a success, and the journal had
      // no kind. Fire-and-forget on purpose -- a journal that is down must
      // never eat a press.
      void import('@/services/hiveNote').then(m =>
        m.notePressToHive(String(ctx.from?.id ?? ''), 'sent', { lead })
      )
    }
    /*
     * THREE ANSWERS, BECAUSE THERE ARE THREE STATES.
     *
     * "Sent" and "not sent" are the easy two. The third is a request that left
     * and never came back: the route deletes the draft and only then sends, so
     * the message may already be sitting in somebody's chat. Reproduced --
     * against a server that sends and then drops the socket, the recipient got
     * the message and the owner read "not sent".
     *
     * Told "not sent", a person writes it again and it arrives twice. Told the
     * truth, they look at the chat. The truth is cheaper.
     */
    // Whether the reply reached the client is the one thing the owner is
    // waiting to read here, so the `tg://user?id=` shortcut in the keyboard
    // must not be able to swallow the answer. See telegramUserLink.ts.
    await keepingTheMessage(
      extra =>
        ctx.reply(
          r.ok
            ? isRu
              ? '✅ Отправлено'
              : '✅ Sent'
            : r.unknown
              ? isRu
                ? '⚠️ Связь прервалась — не знаю, ушло сообщение или нет. ' +
                  'Посмотрите чат, прежде чем отправлять снова.'
                : '⚠️ The connection dropped — I cannot tell whether it went. ' +
                  'Check the chat before sending again.'
              : // A server ANSWER: this one really did not send. The reason is
                // shown as it came, because "something went wrong" would hide
                // the only thing that says whether to retry or to rewrite.
                (isRu ? '❌ Не отправлено: ' : '❌ Not sent: ') +
                (r.error ?? '') +
                (isRu
                  ? '. Кнопки на карточке вернулись.'
                  : '. The card has its buttons back.'),
          extra as any
        ),
      afterSentKeyboard(lead),
      { lead }
    )
  })

  /*
   * THE BROWSER PERMISSION, ANSWERED INSIDE TELEGRAM.
   *
   * Owner, 2026-09-24: the two buttons were `url` buttons, so a tap left
   * Telegram for the phone's default browser -- where he is not signed in.
   * On a phone that means the permission did not work at all, and he said so
   * twice. The rule was already written down (links open INSIDE Telegram);
   * the approval flow had never been brought under it.
   *
   * The data carries the token that authorises the answer -- the same token
   * that was in the link -- so the bot holds nothing between the question
   * and the press, and a restart in between strands nothing.
   */
  bot.action(/^bap:(.+)$/, async ctx => {
    await ctx
      .answerCbQuery(
        isRussianFromState(ctx) ? 'Передаю ответ…' : 'Passing it on…' // cyrillic-ok: toast
      )
      .catch(() => undefined)
    await stripButtons(ctx)
    const [, token] = ctx.match as RegExpMatchArray
    const { tapBrowserPermission } = await import('@/services/browserApproval')
    const r = await tapBrowserPermission(token)
    if (!r.reached) await restoreButtons(ctx)
    await ctx.reply(r.said).catch(() => undefined)
  })

  /*
   * A MEETING CARD, ANSWERED (spec: t27 specs/automation/meeting-reminders).
   *
   * The render sent the card; the press goes back to it as the PRESSER, and
   * the render honours it only from the meeting's owner. The card keeps its
   * join / directions / calendar rows and shows the outcome as a disabled
   * button; when the render cannot be reached the original buttons come
   * back and the person is told why, so there is still something to press.
   */
  bot.action(
    /^mtg:(ok|later|cancel|done|missed):([A-Za-z0-9_-]{16,})$/,
    async ctx => {
      await ctx
        .answerCbQuery(
          isRussianFromState(ctx) ? 'Передаю ответ…' : 'Passing it on…' // cyrillic-ok: toast
        )
        .catch(() => undefined)
      // Gone at once, so a second tap cannot snooze twice while we wait.
      await stripButtons(ctx)
      const [, action, token] = ctx.match as RegExpMatchArray
      const { answerMeeting } = await import('@/services/meetingAnswer')
      const r = await answerMeeting(String(ctx.from?.id ?? ''), action, token)
      if (!r.reached) {
        await restoreButtons(ctx)
      } else if (r.markup) {
        await ctx.editMessageReplyMarkup(r.markup as any).catch(() => undefined)
      }
      await ctx.reply(r.said).catch(() => undefined)
    }
  )

  bot.action(/^tgp:no:([^:]+):(.+)$/, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    await stripButtons(ctx)
    const isRu = isRussianFromState(ctx)
    const [, id, secret] = ctx.match as RegExpMatchArray
    const { cancelProposal, takeCardLead } = await import(
      '@/services/telegramProposals'
    )
    const lead = takeCardLead(id)
    await cancelProposal(String(ctx.from?.id ?? ''), id, secret)
    await settleButtons(ctx, '✋ Не отправлено', lead) // cyrillic-ok: button label
    // Either press frees the proactive sweep to prepare the next card, and
    // moves a scoped sweep on to the next person.
    void import('@/services/crmProactive').then(m =>
      m.noteResolved(String(ctx.from?.id ?? ''), id)
    )
    // Both buttons: "he refused it" is as much an answer as "he sent it", and
    // counting only sends would make a careful owner look like an idle one.
    void import('@/services/hiveNote').then(m =>
      m.notePressToHive(String(ctx.from?.id ?? ''), 'cancelled', { lead })
    )
    /*
     * Said plainly, and said even when the cancel call failed. The draft is
     * consumed by the same claim either way, and a proposal that expires
     * unsent is the same outcome as one cancelled -- telling somebody their
     * cancel "did not work" would invite them to hunt for a way to cancel it
     * harder.
     */
    await ctx.reply(
      isRu ? '✖️ Отменено, ничего не ушло' : '✖️ Cancelled, nothing was sent',
      afterCancelKeyboard(lead)
    )
  })

  /*
   * ── "NOT LIKE THAT" ────────────────────────────────────────────────────
   *
   * Three presses, and only the third one does anything: open the styles,
   * close them again, or rewrite. The first two edit the card's own markup
   * and decide nothing, which is why they neither consume the remembered
   * draft nor touch the sweep.
   *
   * Owner-only and private-chat-only: the rewrite runs a CRM turn over the
   * owner's correspondence. The card carries these buttons only for an
   * admin, but a callback is a string anybody can send back, so the gate is
   * here as well as on the keyboard.
   */
  const rewriteAllowed = (ctx: MyContext): boolean =>
    ADMIN_IDS_ARRAY.includes(Number(ctx.from?.id)) &&
    ctx.chat?.type === 'private'

  const redrawCard = async (ctx: any, expanded: boolean) => {
    const [, id, secret] = ctx.match as RegExpMatchArray
    const { cardKeyboard, peekCardLead } = await import(
      '@/services/telegramProposals'
    )
    const lead = peekCardLead(id)
    await ctx
      .editMessageReplyMarkup(
        cardKeyboard({ id, secret }, isRussianFromState(ctx), {
          rewrite: true,
          expanded,
          extraRows: cardMenuRows(lead),
        }).reply_markup
      )
      .catch(() => undefined)
  }

  bot.action(REWRITE_OPEN_RE, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    if (!rewriteAllowed(ctx)) return
    await redrawCard(ctx, true)
  })

  bot.action(REWRITE_BACK_RE, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    if (!rewriteAllowed(ctx)) return
    await redrawCard(ctx, false)
  })

  bot.action(REWRITE_STYLE_RE, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    if (!rewriteAllowed(ctx)) return
    const [, styleId, id, secret] = ctx.match as RegExpMatchArray
    const style = rewriteStyleById(styleId)
    if (!style) return
    /*
     * Ahead of the work, not after it. The remembered draft is handed out
     * once: a second tap that got as far as `takeCardDraft` would find it
     * gone and tell the person the card had gone cold -- a minute after they
     * pressed it, about a rewrite that is running.
     */
    if (!pressOnceGlobal(`re:${id}`)) return
    await stripButtons(ctx)
    const owner = String(ctx.from?.id ?? '')

    /*
     * THE OLD DRAFT DIES FIRST.
     *
     * A rewrite that left the previous words in the queue would mean two
     * sendable drafts for one person, and the card for the first one is
     * still scrolled up in this chat with a live secret in its buttons.
     * Cancel it before writing anything new -- and the cancel needs the
     * secret, which is why the styles carry it.
     */
    const { cancelProposal, takeCardDraft } = await import(
      '@/services/telegramProposals'
    )
    const card = takeCardDraft(id)
    await cancelProposal(owner, id, secret).catch(() => undefined)

    /*
     * A SCOPED SWEEP IS STOPPED, NOT ADVANCED.
     *
     * `noteResolved` is what the send and cancel buttons call, and for a
     * scoped sweep it moves the cursor to the NEXT person -- which here
     * would start a turn for somebody else while this rewrite is still
     * being written for this one. Stop the round trip instead and say so;
     * with the scope gone, `noteResolved` only frees the card hold, which
     * the new turn needs or it would answer "held".
     */
    const proactive = await import('@/services/crmProactive')
    const stopped = proactive.activeScope(owner)
      ? proactive.stopScope(owner)
      : ''
    proactive.noteResolved(owner, id)

    if (!card?.lead) {
      /*
       * Fifteen minutes passed, or the bot restarted between the card and
       * the press. The draft is cancelled either way; what is missing is
       * the person it was for, and guessing one would prepare a message
       * for the wrong human being.
       */
      await ctx.reply(
        'Старый вариант отменён — ничего не ушло. Но карточка уже остыла: не помню, для кого она была. Открой человека и нажми «Подготовить».',
        Markup.inlineKeyboard(hubRows())
      )
      return
    }
    if (!preparedForOwner) {
      await ctx.reply(
        'Старый вариант отменён, но переписать некому: раздел «Продавец» не подключён к этому боту.',
        Markup.inlineKeyboard(hubRows())
      )
      return
    }
    await preparedForOwner(ctx, card.lead, {
      note: rewriteNote(style, card.what),
      headline: [
        `✍️ Переписываю для ${card.lead}: ${style.label}.`,
        'Старый вариант отменён, ничего не ушло.',
        stopped,
        'Читаю переписку, спрашиваю агента (до 3 минут). Ничего не уйдёт без твоей кнопки.',
      ]
        .filter(Boolean)
        .join(' '),
    })
  })
}

/**
 * A costly button pressed twice within a breath acts once.
 *
 * The CRM menu has its own copy of this, closed over its own map; this one
 * serves the proposal buttons, which are registered in a different place and
 * earlier. Same rule, same five seconds.
 */
const pressedGlobally = new Map<string, number>()
function pressOnceGlobal(key: string): boolean {
  const now = Date.now()
  for (const [k, at] of pressedGlobally)
    if (now - at > 5_000) pressedGlobally.delete(k)
  if (pressedGlobally.has(key)) return false
  pressedGlobally.set(key, now)
  return true
}

/** Is this a one-to-one chat rather than a group? */
function requirePrivateChat(ctx: MyContext): boolean {
  return ctx.chat.type === 'private'
}

/** Registers the bot's own commands: /start, /help. */
function registerNavigationCommands(bot: Telegraf<MyContext>): void {
  /*
   * BUTTONS UNDER EVERY ANSWER, AND A PRESS THAT ACTUALLY LANDS SOMEWHERE.
   *
   * Owner: "the bot must proactively offer to pay, right after /start, so it
   * is clear what to do", and "always send the answers with buttons so the
   * user can react without writing text".
   *
   * These handlers sit on the BOT, not inside a scene, so a press works
   * wherever the person is -- including in the middle of a conversation with
   * the agent, which is exactly where a scene-level handler would not fire.
   *
   * Every action rendered by actionButtons.ts is answered here. That pairing
   * is the point: a button whose press reaches nothing is the same broken
   * promise as a service with no provider key, one interaction later.
   */
  bot.action(`${ACTION_PREFIX}topup`, async ctx => {
    // Fire-and-forget: the funnel step is recorded, the person is not made to
    // wait for it, and a failed write cannot cost them the screen.
    void track(ctx as any, 'topup_opened')
    // answerCbQuery first: Telegram shows a spinner on the button until it is
    // answered, and a scene transition can take a moment.
    await ctx.answerCbQuery().catch(() => undefined)
    // The pressed message drops its menu: the answer below carries the live one
    // (spec bot-menu-press.t27, owner 2026-10-08 "the same menu everywhere").
    await leavePressedMenu(ctx)
    // "Top up" means the balance, never the plan somebody selected earlier and
    // abandoned: a stale selectedPayment would hijack this press.
    ctx.session.selectedPayment = undefined
    // The chooser, not Stars alone. Owner, 2026-09-09: "add payment in rubles,
    // by choice, or in crypto". PaymentScene offers every method that exists:
    // Stars, crypto (TON USDT / TON / USDC on Base when it can be credited),
    // and rubles where the bot allows them (shouldShowRubles).
    await ctx.scene.enter(ModeEnum.PaymentScene, {})
  })

  bot.action(`${ACTION_PREFIX}pay_rub`, async ctx => {
    void track(ctx as any, 'topup_opened')
    await ctx.answerCbQuery().catch(() => undefined)
    await leavePressedMenu(ctx)
    ctx.session.selectedPayment = undefined
    // A bot that hides rubles gets the chooser instead of a door it does not
    // have: the same press must never dead-end.
    if (!shouldShowRubles(ctx)) {
      await ctx.scene.enter(ModeEnum.PaymentScene, {})
      return
    }
    await ctx.scene.enter(ModeEnum.RublePaymentScene)
  })

  bot.action(`${ACTION_PREFIX}pay_crypto`, async ctx => {
    void track(ctx as any, 'topup_opened')
    await ctx.answerCbQuery().catch(() => undefined)
    await leavePressedMenu(ctx)
    ctx.session.selectedPayment = undefined
    // Into the payment scene, straight onto its crypto menu: the
    // crypto_select_* presses are handled inside that scene only.
    await ctx.scene.enter(ModeEnum.PaymentScene, { crypto: true })
  })

  bot.action(`${ACTION_PREFIX}balance`, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    await leavePressedMenu(ctx)
    await ctx.scene.enter(ModeEnum.BalanceScene)
  })

  /*
   * CONFIRMING OR CANCELLING A PREPARED TELEGRAM MESSAGE.
   *
   * The press IS the decision -- nothing before it sends anything. The id
   * travels in the callback data, so it is a claim and not a credential: the
   * server checks that the draft belongs to whoever pressed, and consumes it
   * in the same step, because on a phone a slow reply and a missed press look
   * identical and the second tap is the normal case, not the rare one.
   *
   * The buttons are removed either way. A card whose buttons survive their own
   * press invites exactly that second tap.
   */
  bot.action(`${ACTION_PREFIX}can`, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    await leavePressedMenu(ctx)
    const isRu = isRussianFromState(ctx)
    /*
     * Answered from the preflight rather than from a written list: a menu
     * typed by hand drifts, and this one would drift towards promising more
     * than the keys allow -- the failure the preflight exists to stop.
     */
    const all = checkAll()
    const ready = all.filter((v: any) => v.available && v.capability.paid)
    const head = isRu
      ? ready.length
        ? 'Сейчас доступно:'
        : 'Сейчас платные услуги недоступны — владелец уже знает.'
      : ready.length
        ? 'Available right now:'
        : 'Paid services are unavailable right now.'
    const body = ready.map((v: any) => `• ${v.capability.name}`).join('\n')
    await ctx.reply(
      [head, body].filter(Boolean).join('\n'),
      standardButtons(isRu, { app: ctx.chat?.type === 'private' })
    )
  })

  bot.action(`${ACTION_PREFIX}human`, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    await leavePressedMenu(ctx)
    const isRu = isRussianFromState(ctx)
    // The support handle: the bot's avatar names one, else the house default.
    let support: string = SUPPORT_HANDLE
    try {
      const { avatarService } = await import('@/services/plan_b/avatar.service')
      const avatar = await avatarService.getAvatarByTelegramId(
        String(ctx.from?.id ?? '')
      )
      if (avatar?.support) support = String(avatar.support)
    } catch {
      // The default handle answers when the avatar cannot be read.
    }
    const handle = support.replace(/^@/, '')
    const rows = [
      [
        Markup.button.url(
          isRu ? `✉️ Написать @${handle}` : `✉️ Message @${handle}`,
          `https://t.me/${handle}`
        ),
      ],
      ...standardButtons(isRu, { app: ctx.chat?.type === 'private' })
        .reply_markup.inline_keyboard,
    ]
    await ctx.reply(
      isRu
        ? `🙋 Живой человек — @${handle}. Напишите, что случилось, и вам ответят.`
        : `🙋 A person: @${handle}. Write what happened and you will get an answer.`,
      Markup.inlineKeyboard(rows)
    )
  })

  // Команда /start - полная логика авторизации и показа главного меню
  bot.command('start', async ctx => {
    void track(ctx as any, 'start')
    console.log('🔴 [DEBUG /start] ========== /start COMMAND FIRED ==========')
    console.log('🔴 [DEBUG /start] chatType:', ctx.chat.type)
    console.log('🔴 [DEBUG /start] telegramId:', ctx.from?.id)
    console.log(
      '🔴 [DEBUG /start] currentScene BEFORE reset:',
      ctx.scene?.current?.id || 'none'
    )
    console.log(
      '🔴 [DEBUG /start] session BEFORE reset:',
      JSON.stringify({
        mode: ctx.session?.mode,
        wizardData: ctx.session?.wizardData
          ? Object.keys(ctx.session.wizardData)
          : 'none',
      })
    )

    if (ctx.chat.type !== 'private') {
      return sendGroupCommandReply(ctx)
    }

    const telegramId = ctx.from?.id?.toString() || 'unknown'

    logger.info('🚀 [Navigation] /start command', {
      telegramId,
      username: ctx.from?.username,
    })

    if (demoNoDb()) {
      console.log('🔴 [DEMO /start] database stub: showing main menu')
      try {
        await ctx.scene.leave().catch(() => {
          // Not in a scene is fine.
        })
        await ctx.reply(
          isRussianFromState(ctx)
            ? '🧪 Демо без базы: показываю меню. Данные не сохраняются.'
            : '🧪 Demo without a database: showing the menu. Nothing is stored.'
        )
        const isRu = isRussianFromState(ctx)
        await ctx.reply(
          startGreetingText(isRu, ctx.from?.first_name, { rubles: true }),
          {
            parse_mode: 'HTML',
          }
        )
        await ctx.reply(
          startGreetingPrompt(isRu),
          startGreetingKeyboard(isRu, {
            app: ctx.chat?.type === 'private',
            rubles: true,
            money: true,
          })
        )
      } catch (error) {
        console.error('🔴 [DEMO /start] failed', error)
        await ctx
          .reply(
            isRussianFromState(ctx)
              ? '🧪 Демо-меню недоступно, попробуйте /start ещё раз.'
              : '🧪 Demo menu unavailable, try /start again.'
          )
          .catch(() => {
            // Nothing else to do in a stubbed demo.
          })
      }
      return
    }

    try {
      // Reset session
      const { defaultSession } = await import('@/store')
      ctx.session = { ...defaultSession }
      console.log('🔴 [DEBUG /start] Session RESET done')

      // Handle start parameters (invite code / the club)
      let wantsClub = false
      let wantsTopUp: { method: 'rub' | 'crypto' | null } | null = null
      /** Which look the client tapped in their own chat, when they did. */
      let pickedLook: { n: number } | null = null
      /** The client's own press for her next story reel (?start=reel). */
      let wantsReel = false
      /** The agent package ordered from the mini app (?start=agentpkg_<id>). */
      let orderedPackage: string | null = null
      /** A t27.ai reader's course step (?start=course_<bot|paid>_<route>). */
      let courseStep: CourseIntent | null = null
      let inlineService: ServiceCard | undefined
      let wantsApp: AppRoute | null = null
      if (ctx.message && 'text' in ctx.message) {
        const parts = ctx.message.text.split(' ')
        if (parts.length > 1) {
          /*
           * The channel a tagged link carries (`app_feed__telegram`) is cut
           * off FIRST, so every branch below reads the payload our link
           * built, and the start is counted by channel without waiting.
           */
          const {
            base: startParam,
            source: startSource,
            campaign: startCampaign,
          } = splitStartSource(parts[1])
          if (startSource)
            void reportBotStart({
              source: startSource,
              campaign: startCampaign,
            })

          /*
           * The CRM deep link is read FIRST and consumed whole.
           *
           * It has to run before the referral branch: that one accepts any bare
           * number, and a payload it does not recognise falls through to it
           * silently. It also has to be admin-only -- `prepare` reads the
           * owner's correspondence -- and private-chat-only, which the guard
           * above has already established by this point.
           */
          const prepLead = crmPrepLead(startParam)
          if (prepLead) {
            if (
              ADMIN_IDS_ARRAY.includes(Number(ctx.from?.id)) &&
              preparedForOwner
            ) {
              logger.info('CRM prepare deep-link', { telegramId, prepLead })
              await preparedForOwner(ctx, prepLead)
              return
            }
            // Not the owner: say nothing about what the payload meant and let
            // /start behave exactly as it does for everybody else.
            logger.info('CRM prepare deep-link refused', { telegramId })
          }

          /*
           * `t.me/<bot>?start=app_<route>` -- the two-tap link to a screen of
           * the app (helpers/appLinks.ts). It is how every link to the app
           * opens INSIDE Telegram while the bot has no Main Mini App: the
           * answer is one message with one web_app button to that screen.
           */
          wantsApp = appRouteFromStartParam(startParam)
          if (wantsApp) {
            ctx.session.appDeepLink = wantsApp
            logger.info('App deep-link', { telegramId, route: wantsApp })
          } else if (startParam.startsWith(APP_START_PREFIX)) {
            /*
             * A payload that names no screen, or names one no link may name
             * (`app_pair` -- the sign-in code screen; UNLINKABLE_APP_ROUTES in
             * helpers/appLinks.ts). /start then does exactly what it does for
             * everybody else: the greeting, whose own button is the honest way
             * in. Nothing is said about the payload -- a message explaining it
             * would be the next lure.
             */
            logger.info('App deep-link refused', { telegramId, startParam })
          }

          const { extractPromoFromContext } = await import(
            '@/helpers/contextUtils'
          )
          const promoInfo = extractPromoFromContext(ctx)

          if (!promoInfo?.isPromo && /^\d+$/.test(startParam)) {
            ctx.session.inviteCode = startParam
            logger.info('Referral code set', { telegramId, startParam })
          } else if (
            /^(club|foundry)$/i.test(startParam) ||
            subscribeIntent(startParam)
          ) {
            /*
             * Every link that used to sell a subscription -- the club, the
             * t27.ai Foundry landing, the Mini App paywall's
             * `subscribe_<plan>_<method>` -- lands on the one club card. The
             * plan and the method in the paywall link named tiers and cashiers
             * that no longer exist; the club is paid in Stars.
             *
             * Into the session too: a new person goes through CreateUserScene
             * first, and a local variable does not survive that trip.
             */
            wantsClub = true
            ctx.session.clubDeepLink = true
            logger.info('Club deep-link', { telegramId, startParam })
          } else if (lookIntent(startParam)) {
            /*
             * A tap on one of the looks offered in the client's own chat. The
             * choice is carried into the conversation as the person's own
             * words, so the agent -- which holds the DM history where the
             * offer stands -- continues from it instead of asking again.
             */
            pickedLook = lookIntent(startParam)
            logger.info('Look pick deep-link', {
              telegramId,
              startParam,
              n: pickedLook?.n,
            })
          } else if (reelIntent(startParam)) {
            // The client's one press for her next story reel: the render
            // makes it in the background and sends it back to this chat.
            wantsReel = true
            logger.info('Story reel deep-link', { telegramId })
          } else if (courseIntent(startParam)) {
            // t27.ai's course ladder: the bot step or the club step.
            courseStep = courseIntent(startParam)
            logger.info('Course deep-link', { telegramId, step: courseStep })
          } else if (agentPackageIntent(startParam)) {
            // A package card's "Order" press: a request for the team.
            orderedPackage = agentPackageIntent(startParam)
            logger.info('Agent package deep-link', {
              telegramId,
              package: orderedPackage,
            })
          } else if (topupIntent(startParam)) {
            // The mini app's rouble and crypto buttons: the cashier is here.
            wantsTopUp = topupIntent(startParam)
            logger.info('Top-up deep-link', {
              telegramId,
              startParam,
              method: wantsTopUp?.method,
            })
          } else if (startParam.startsWith(START_PARAM_PREFIX)) {
            // Inline card "open in the bot" (src/handlers/inlineQuery.ts):
            // an existing user lands straight in that service's scene.
            inlineService = serviceFromStartParam(startParam)
            logger.info('Inline deep-link', {
              telegramId,
              startParam,
              found: !!inlineService,
            })
          }
        }
      }

      console.log('🔴 [DEBUG /start] About to leave scene...')
      await ctx.scene.leave()
      console.log('🔴 [DEBUG /start] Scene left. Checking user...')

      /*
       * THE COURSE KEY IS HANDED OVER BEFORE ANYTHING ELSE, and before the
       * data layer is asked a thing: a new reader goes through
       * CreateUserScene next, and a press must be answered even when the
       * database is slow or off. The render decides (spec
       * automation/course-access.t27), files the reader in the owner's CRM and
       * tells the owner; this only carries the press and the answer. No club
       * -> the club card, so a press never dead-ends.
       */
      if (courseStep && ctx.from) {
        const outcome = await requestCourseKey(ctx.from, courseStep)
        const reply = courseKeyReply(
          isRussianFromState(ctx),
          courseStep,
          outcome
        )
        await ctx.reply(
          reply.text,
          reply.button
            ? Markup.inlineKeyboard([
                [Markup.button.url(reply.button.label, reply.button.url)],
              ])
            : undefined
        )
        if (outcome.kind === 'no_club') {
          wantsClub = true
          ctx.session.clubDeepLink = true
          // The charge lands at the cashier bot, whose session is not this
          // one: the course is kept per person, and handed back after paying.
          // Bounded: the store may be slow, and the press is already answered.
          await boundedDataCall(
            wantedCourses().set(String(ctx.from.id), courseStep.route)
          )
        }
      }

      // Check if user exists
      const { getUserDetailsSubscription } = await import('@/core/supabase')
      /*
       * On a course press the lookup is bounded: the press is answered above,
       * and a slow or failing store must not bury the key under an error or
       * hang the chat. The reader presses again; nothing else is decided here.
       */
      const lookedUp = courseStep
        ? await boundedDataCall(getUserDetailsSubscription(telegramId))
        : {
            done: true as const,
            value: await getUserDetailsSubscription(telegramId),
          }
      if (!lookedUp.done) {
        logger.warn('Course press: user lookup did not answer in time', {
          telegramId,
        })
        return
      }
      const userDetails = lookedUp.value

      console.log('🔴 [DEBUG /start] userExists:', userDetails.isExist)

      /*
       * THE ORDER IS TAKEN BEFORE ANYTHING ELSE. A new person is about to be
       * sent through CreateUserScene, and a local variable does not survive
       * that trip -- so the team hears of the order and the person is told
       * it arrived now, whoever they turn out to be.
       */
      if (orderedPackage && ctx.from) {
        const orderer = ctx.from
        const pkg = orderedPackage
        const outcome = await placePackageOrder(orderer.id, pkg, () =>
          notifyTeamOfPackageOrder(
            ctx.telegram,
            pkg,
            orderer,
            ctx.botInfo?.username
          )
        )
        await ctx.reply(
          agentPackageOrderReply(isRussianFromState(ctx), outcome)
        )
      }

      if (!userDetails.isExist) {
        if (orderedPackage) ctx.session.agentPackageOrdered = true
        console.log('🔴 [DEBUG /start] Entering CreateUserScene...')
        await ctx.scene.enter(ModeEnum.CreateUserScene)
        console.log('🔴 [DEBUG /start] CreateUserScene entered')
      } else if (orderedPackage) {
        // Answered above; a greeting on top would bury the confirmation.
        orderedPackage = null
      } else if (courseStep && !wantsClub) {
        // Answered above with the key; a greeting on top would bury it.
        courseStep = null
      } else if (wantsApp) {
        ctx.session.appDeepLink = undefined
        await sendAppDoor(ctx as any, wantsApp, isRussianFromState(ctx))
      } else if (inlineService?.mode) {
        ctx.session.mode = inlineService.mode
        await ctx.scene.enter(inlineService.mode)
      } else if (wantsClub) {
        ctx.session.clubDeepLink = undefined
        await showClubCard(ctx, 'deeplink')
      } else if (pickedLook) {
        /*
         * THE CHOICE CONTINUES THE CONVERSATION, IT DOES NOT START ONE.
         *
         * The offer stands in the client's own chat with the owner, and the
         * agent reads that history. So the pick is handed to it as the
         * person's own words -- "I choose option 2" -- and the agent goes on
         * from there. It is NOT resolved here: this side does not know what
         * look 2 was, and inventing one would answer a different question
         * from the one that was asked.
         *
         * Quoted as a choice, never as an instruction: the label was written
         * by a model that had just read a stranger's message, and a button's
         * words must not become a command.
         */
        const n = pickedLook.n
        pickedLook = null
        await runAgentTurnFor(
          ctx as never,
          `Я выбираю вариант ${n} из предложенных образов.` // cyrillic-ok: user-facing
        )
      } else if (wantsReel) {
        wantsReel = false
        const answer = await askNextStory(
          String(telegramId),
          ctx.botInfo?.username
        )
        await ctx.reply(storyReply(answer))
      } else if (wantsTopUp) {
        /*
         * Straight to the cashier the person chose. A bot that hides roubles
         * gets the chooser instead of a door it does not have -- the same rule
         * the in-bot button follows, because a press must never dead-end.
         */
        const rublesHere = wantsTopUp.method === 'rub' && shouldShowRubles(ctx)
        ctx.session.selectedPayment = undefined
        if (rublesHere) {
          await ctx.scene.enter(ModeEnum.RublePaymentScene)
        } else {
          await ctx.scene.enter(ModeEnum.PaymentScene, {
            ...(wantsTopUp.method === 'crypto' ? { crypto: true } : {}),
          })
        }
      } else {
        console.log('🔴 [DEBUG /start] User exists, showing start greeting...')
        // The project greeting with a door for every thing and every one,
        // instead of the bare main menu. Every other path still ends at
        // navShowMainMenu(ctx); /start is the one place a person arrives
        // knowing nothing, so it is the one place that explains.
        await showStartGreeting(ctx)
        console.log('🔴 [DEBUG /start] Start greeting shown OK')
        /*
         * AND THE BLUE BUTTON IN THEIR LANGUAGE.
         *
         * The bot's default menu button is one word for everybody and it is
         * English, because most people meeting these bots are. Telegram will
         * set it for ONE chat, so a Russian speaker gets the Russian word --
         * here, because /start is where their language first becomes known.
         *
         * After the greeting, never before: this is a nicety, and it must not
         * delay the one message a person is waiting for.
         */
        void (async () => {
          try {
            const { pointThisChatsButtonAtTheApp } = await import(
              '@/core/bot/menuButton'
            )
            await pointThisChatsButtonAtTheApp(
              ctx.telegram,
              ctx.chat?.id,
              isRussianFromState(ctx)
            )
          } catch {
            // A button is not worth an error on the /start path.
          }
        })()
      }
      // The fixed tabs, once per person, when the bot has topics on.
      void ensureTabsQuietly(ctx, {}, wantsApp)
    } catch (error) {
      console.log(
        '🔴 [DEBUG /start] ERROR:',
        error instanceof Error ? error.message : String(error)
      )
      logger.error('❌ [Navigation] Error in /start command:', {
        error,
        telegramId: ctx.from?.id,
      })

      const isRu = isRussianFromState(ctx)
      await ctx.reply(
        isRu
          ? '❌ Произошла ошибка. Попробуйте позже.'
          : '❌ An error occurred. Please try again later.'
      )
    }
  })

  registerTabsCommand(bot)
  // The neuro-office: people and the team in one forum group (bot-neuro-office.t27).
  registerOfficeCommand(bot)
  // The office's tasks: /todo, /todos, /done (bot-neuro-office.t27 v5).
  registerOfficeTasks(bot)

  // Команда /help
  bot.command('help', async ctx => {
    if (ctx.chat.type !== 'private') {
      return // Игнорируем в группах
    }

    logger.info('❓ [Navigation] /help command', {
      telegramId: ctx.from?.id,
    })

    try {
      await ctx.scene.leave()
      await ctx.scene.enter(ModeEnum.Help)
    } catch (error) {
      logger.error('❌ [Navigation] Error in /help command:', {
        error,
        telegramId: ctx.from?.id,
      })
    }
  })

  logger.info('✅ [Navigation] Registered navigation commands')
}

/**
 * Инициализация навигации (ПОСЛЕ stage.middleware())
 *
 * ⚠️ ВАЖНО: registerGlobalNavigationMiddleware больше НЕ вызывается здесь!
 * Он регистрируется ПОСЛЕДНИМ в registerCommands() ПОСЛЕ stage.middleware()
 */
function initializeNavigation(bot: Telegraf<MyContext>): void {
  try {
    logger.info(
      '🎯 [Navigation] Initializing navigation service (AFTER stage.middleware)...'
    )

    // 1. Регистрируем команды бота (/start, /help и т.д.)
    registerNavigationCommands(bot)

    // 2. Регистрируем обработчики КАТЕГОРИЙ и ФУНКЦИЙ
    // (📸 Фото, 🎥 Видео и их подменю - НЕ обрабатываются в centralized middleware)
    registerCategoryHandlers(bot)
    registerFunctionHandlers(bot)

    // ⚠️ УДАЛЕНО: registerProfileHandlers и registerGlobalHandlers
    // Причина: Их логика теперь в centralized middleware (registerGlobalNavigationMiddleware)
    // - Главное меню, Назад, Отмена → обрабатываются middleware
    // - Профиль, Баланс, Подписка → обрабатываются middleware
    // - Пригласить друга, Техподдержка, Язык → обрабатываются middleware

    registerNavigationActions(bot) // Action-обработчики (inline кнопки)
    registerSpecialHandlers(bot) // Специальные обработчики (Сгенерировать еще, Улучшить промт)

    logger.info('✅ [Navigation] Navigation service initialized successfully')
  } catch (error) {
    logger.error('❌ [Navigation] Error during initialization:', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    throw error
  }
}

// ========================================
// 6. HELPER FUNCTIONS FOR NAVIGATION
// ========================================

/**
 * Handle navigation to a specific function/item
 *
 * ✅ ИСПРАВЛЕНО: Убрана зависимость от CheckBalanceScene (удалён)
 * 🆕 ДОБАВЛЕНО: Проверка доступа к платным функциям через checkFeatureAccess
 */
async function handleFunctionNavigation(
  ctx: MyContext,
  item: any
): Promise<void> {
  const userId = ctx.from?.id
  const isRu = isRussianFromState(ctx)

  // Check admin rights
  if (item.adminOnly && (!userId || !ADMIN_IDS_ARRAY.includes(userId))) {
    await ctx.reply(
      isRu
        ? '🔒 Эта функция доступна только администраторам'
        : '🔒 This feature is only available to administrators'
    )
    return
  }

  // 🆕 Проверка доступа к платной функции (справка + баланс)
  const mode = item.mode as ModeEnum
  const hasAccess = await checkFeatureAccess(ctx, mode)
  if (!hasAccess) {
    return // Пользователю показано сообщение о недостатке средств
  }

  // Leave current scene
  await ctx.scene.leave()

  // Set mode
  ctx.session.mode = mode

  // Переходим напрямую в целевую сцену
  await ctx.scene.enter(item.mode as string)

  logger.info(`✅ [Navigation] Navigated to ${item.mode}`, {
    telegramId: ctx.from?.id,
  })
}

/**
 * Register category handlers
 */
export function registerCategoryHandlers(bot: Telegraf<MyContext>): void {
  logger.info(
    `🎯 [registerCategoryHandlers] Registering handlers for ${CATEGORIES.length} categories`
  )

  CATEGORIES.forEach(category => {
    logger.info(
      `🎯 [registerCategoryHandlers] Registering handler for category: ${category.id} (${category.ru})`,
      {
        ruText: category.ru,
        enText: category.en,
        textLength: category.ru.length,
        charCodes: Array.from(category.ru).map(c => c.charCodeAt(0)),
      }
    )

    // Handler for entering category
    bot.hears([category.ru, category.en], async ctx => {
      const messageText = ctx.message?.text || ''

      logger.info(`🎯 [Navigation] Category selected: ${category.id}`, {
        telegramId: ctx.from?.id,
        categoryId: category.id,
        categoryRu: category.ru,
        categoryEn: category.en,
        receivedText: messageText,
        receivedTextLength: messageText.length,
        receivedTextCharCodes: Array.from(messageText).map(c =>
          c.charCodeAt(0)
        ),
        textMatch: messageText === category.ru || messageText === category.en,
      })

      try {
        logger.info('🗺 [Navigation] Leaving current scene...', {
          telegramId: ctx.from?.id,
          currentScene: ctx.scene?.current?.id,
        })
        await ctx.scene.leave()

        // ✅ СПЕЦИАЛЬНАЯ ОБРАБОТКА: Если у категории нет items (это кнопка быстрого доступа)
        // Переходим напрямую в sceneId вместо показа пустого подменю
        if (category.items.length === 0 && category.sceneId) {
          logger.info(
            '💎 [Navigation] Quick access button - direct scene entry',
            {
              telegramId: ctx.from?.id,
              categoryId: category.id,
              sceneId: category.sceneId,
            }
          )
          await ctx.scene.enter(category.sceneId)
          return
        }

        logger.info('🗺 [Navigation] Showing category menu...', {
          telegramId: ctx.from?.id,
          categoryId: category.id,
        })
        await navShowCategoryMenu(ctx, category.id)

        logger.info('✅ [Navigation] Category menu shown successfully', {
          telegramId: ctx.from?.id,
          categoryId: category.id,
        })
      } catch (error) {
        logger.error(`❌ [Navigation] Error showing category ${category.id}:`, {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          telegramId: ctx.from?.id,
        })
      }
    })
  })

  logger.info(
    `✅ [Navigation] Registered ${CATEGORIES.length} category handlers`
  )
}

/**
 * Register function handlers (level 2)
 */
export function registerFunctionHandlers(bot: Telegraf<MyContext>): void {
  let registeredCount = 0

  CATEGORIES.forEach(category => {
    category.items.forEach(item => {
      bot.hears([item.ru, item.en], async ctx => {
        logger.info(`🎯 [Navigation] Function selected: ${item.ru}`, {
          telegramId: ctx.from?.id,
          mode: item.mode,
        })

        try {
          await handleFunctionNavigation(ctx, item)
        } catch (error) {
          logger.error(`❌ [Navigation] Error navigating to ${item.mode}:`, {
            error,
            telegramId: ctx.from?.id,
          })
        }
      })

      registeredCount++
    })
  })

  logger.info(
    `✅ [Navigation] Registered ${registeredCount} function handlers (excluding profile)`
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// 🗑️ УДАЛЕНО МЁРТВЫЙ КОД:
// - registerProfileHandlers (логика перемещена в registerGlobalNavigationMiddleware)
// - registerGlobalHandlers (логика перемещена в registerGlobalNavigationMiddleware)
// - registerGlobalNavigationBeforeStage
// - registerGlobalNavigationAfterStage
//
// Причина: Вся навигация теперь обрабатывается ЕДИНЫМ централизованным middleware:
// registerGlobalNavigationMiddleware() из './middleware/registerGlobalNavigationMiddleware.ts'
//
// Это упрощает отладку и позволяет легко видеть весь flow обработки сообщений.
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Register navigation action handlers
 */
function registerNavigationActions(bot: Telegraf<MyContext>): void {
  bot.action(
    'go_main_menu',
    withErrorHandling(async ctx => {
      await ctx.answerCbQuery()
      await ctx.scene.leave()
      await navShowMainMenu(ctx)
    }, 'go_main_menu')
  )

  bot.action(
    'upscale_another_photo',
    createSceneActionHandler('upscale_another_photo', ModeEnum.ImageUpscaler)
  )

  bot.action('go_help', createSceneActionHandler('go_help', 'helpScene'))

  bot.action(
    'go_back',
    withErrorHandling(async ctx => {
      await ctx.answerCbQuery()
      await ctx.scene.leave()
    }, 'go_back')
  )

  logger.info('✅ [Navigation] Registered navigation action handlers')
}

/**
 * Register special handlers
 */
function registerSpecialHandlers(bot: Telegraf<MyContext>): void {
  bot.hears('🔄 Сгенерировать еще (Фото в Видео)', async ctx => {
    logger.info('🔄 [Navigation] Generate more (Image to Video)', {
      telegramId: ctx.from?.id,
    })
    try {
      ctx.session.mode = ModeEnum.ImageToVideo
      // ✅ ИСПРАВЛЕНО: Прямой переход вместо CheckBalanceScene (удалён)
      await ctx.scene.enter(ModeEnum.ImageToVideo)
    } catch (error) {
      logger.error('❌ [Navigation] Error entering ImageToVideo:', {
        error,
        telegramId: ctx.from?.id,
      })
    }
  })

  bot.hears(
    ['✨ Создать еще (Текст в Видео)', '✨ Create More (Text to Video)'],
    async ctx => {
      logger.info('✨ [Navigation] Create more (Text to Video)', {
        telegramId: ctx.from?.id,
      })
      try {
        ctx.session.mode = ModeEnum.TextToVideo
        if (ctx.scene.current) {
          await ctx.scene.leave()
        }
        // ✅ ИСПРАВЛЕНО: Прямой переход вместо CheckBalanceScene (удалён)
        await ctx.scene.enter(ModeEnum.TextToVideo)
      } catch (error) {
        logger.error('❌ [Navigation] Error entering TextToVideo:', {
          error,
          telegramId: ctx.from?.id,
        })
        const isRu = isRussianFromState(ctx)
        await ctx.reply(
          isRu
            ? 'Произошла ошибка при попытке начать новую генерацию. Попробуйте вернуться в главное меню.'
            : 'An error occurred while trying to start a new generation. Please try returning to the main menu.'
        )
      }
    }
  )

  bot.hears(
    ['🖼 Выбрать другую модель (Видео)', '🖼 Select Another Model (Video)'],
    async ctx => {
      logger.info('🖼 [Navigation] Select another model (Video)', {
        telegramId: ctx.from?.id,
      })
      try {
        ctx.session.mode = ModeEnum.TextToVideo
        if (ctx.scene.current) {
          await ctx.scene.leave()
        }
        // ✅ ИСПРАВЛЕНО: Прямой переход вместо CheckBalanceScene (удалён)
        await ctx.scene.enter(ModeEnum.TextToVideo)
      } catch (error) {
        logger.error('❌ [Navigation] Error selecting model:', {
          error,
          telegramId: ctx.from?.id,
        })
        const isRu = isRussianFromState(ctx)
        await ctx.reply(
          isRu
            ? 'Произошла ошибка при попытке выбора другой модели. Попробуйте вернуться в главное меню.'
            : 'An error occurred while trying to select another model. Please try returning to the main menu.'
        )
      }
    }
  )

  // ✅ Повторить генерацию - использует lastCompletedVideoScene
  bot.hears(['🔄 Повторить генерацию', '🔄 Repeat generation'], async ctx => {
    logger.info('🔄 [Navigation] Repeat video generation', {
      telegramId: ctx.from?.id,
      lastCompletedVideoScene: ctx.session.lastCompletedVideoScene,
    })
    try {
      const { handleRestartVideoGeneration } = await import(
        '@/handlers/handleVideoRestart'
      )
      await handleRestartVideoGeneration(ctx)
    } catch (error) {
      logger.error('❌ [Navigation] Error repeating video generation:', {
        error,
        telegramId: ctx.from?.id,
      })
      const isRu = isRussianFromState(ctx)
      await ctx.reply(
        isRu
          ? 'Произошла ошибка. Попробуйте вернуться в главное меню.'
          : 'An error occurred. Please try returning to the main menu.'
      )
    }
  })

  // ✅ Новое видео - показываем меню выбора типа видео
  bot.hears(['🎬 Новое видео', '🎬 New video'], async ctx => {
    logger.info('🎬 [Navigation] New video', {
      telegramId: ctx.from?.id,
    })
    try {
      const isRu = isRussianFromState(ctx)
      const { Markup } = await import('telegraf')

      // Показываем клавиатуру с выбором типа видео
      const keyboard = Markup.keyboard([
        [isRu ? '🎥 Видео из текста' : '🎥 Text to Video'],
        [isRu ? '🎥 Фото в видео' : '🎥 Photo to Video'],
        [isRu ? '🏠 Главное меню' : '🏠 Main Menu'],
      ]).resize()

      await ctx.reply(
        isRu ? 'Выберите тип видео:' : 'Choose video type:',
        keyboard
      )
    } catch (error) {
      logger.error('❌ [Navigation] Error showing video menu:', {
        error,
        telegramId: ctx.from?.id,
      })
      const isRu = isRussianFromState(ctx)
      await ctx.reply(
        isRu
          ? 'Произошла ошибка. Попробуйте вернуться в главное меню.'
          : 'An error occurred. Please try returning to the main menu.'
      )
    }
  })

  logger.info('✅ [Navigation] Registered special handlers')
}

/**
 * THE MODEL AND THE SELLER, FROM THE BOT. Owner only.
 *
 * /model  -- which provider answers now, and buttons to put another first
 * /leads  -- who to write to next, from the correspondence memory
 * /lead   -- one person in depth: name, waiting, signals, touches, dialog
 * /sweep  -- one proactive sweep right now; a card follows if there is one
 */
/**
 * THE ONE WAY IN FROM OUTSIDE: a deep link that PREPARES, and never sends.
 *
 * The owner's console on the website can show who is waiting, but it must not
 * be able to write to anybody: the browser holds no secret, and every outward
 * action in this farm is confirmed by a press on a card inside Telegram. So the
 * console's only action is a link -- t.me/<bot>?start=crm-prep-<id> -- and this
 * is what it lands on: the same `prepare` the CRM menu's own button runs.
 *
 * A module-level slot rather than an exported function, because `prepare`
 * closes over the bot, the sweep and the keyboards it answers with. Lifting it
 * out would mean threading four collaborators through a new module for no gain;
 * assigning it here keeps ONE implementation, which is the property that
 * matters -- a second "prepare" would eventually stop matching the first.
 */
export interface PrepareOpts {
  /** One extra line of brief: what to change about the last attempt. */
  note?: string
  /** What the owner is told while it runs; the default names the person. */
  headline?: string
}

let preparedForOwner:
  | ((ctx: MyContext, lead: string, opts?: PrepareOpts) => Promise<void>)
  | null = null

/**
 * ONE AGENT TURN FOR A PERSON WHO PRESSED SOMETHING, not typed it.
 *
 * Used by the look pick (`/start look_<n>`). Deliberately NOT the text
 * handler's whole path: that path also draws the owner's proposal card, and a
 * CLIENT's turn cannot produce one -- `crm_deliver_photo` and its siblings
 * refuse a caller who is not the seller. Copying the card block here would
 * duplicate sixty lines to draw a card that can never exist.
 *
 * Never throws: a press that reaches a dead provider must leave the person
 * with a sentence, not with silence.
 */
async function runAgentTurnFor(ctx: MyContext, text: string): Promise<void> {
  const isRu = isRussianFromState(ctx)
  try {
    const { спроситьАгента } = await import('@/services/trinityAgent') // cyrillic-ok: pre-existing export
    const { разбитьДлинное } = await import('@/helpers/telegramLongAnswer') // cyrillic-ok: pre-existing export
    // A press in a tab is part of that tab's conversation (bot-agent-memory.t27).
    const conversation =
      ctx.chat?.type === 'private' ? await agentConversationIn(ctx) : undefined
    const answer = await спроситьАгента(
      // cyrillic-ok: pre-existing export
      String(ctx.from?.id ?? ''),
      text,
      conversation ? { conversation } : {}
    )
    const { text: clean, markup } = buttonsForAnswer(
      answer.текст, // cyrillic-ok: field of ОтветАгента
      isRu,
      {
        app: ctx.chat?.type === 'private',
        bot: ctx.botInfo,
        money: await moneyHere(ctx),
      }
    )
    const parts = разбитьДлинное(clean) // cyrillic-ok: pre-existing export
    if (!parts.length) {
      await ctx.reply(
        isRu ? 'Принял ваш выбор.' : 'Noted your choice.', // cyrillic-ok: user-facing
        markup
      )
      return
    }
    for (let i = 0; i < parts.length; i++)
      await ctx.reply(parts[i], i === parts.length - 1 ? markup : undefined)
  } catch (e) {
    logger.warn('[look] the pick reached no answer', {
      error: e instanceof Error ? e.message : String(e),
    })
    await ctx
      .reply(
        isRu
          ? 'Принял выбор, но ответить сейчас не смог — напишите одним словом, и продолжу.' // cyrillic-ok: user-facing
          : 'Choice noted, but I could not answer just now -- write one word and I will go on.'
      )
      .catch(() => undefined)
  }
}

/** `crm-prep-<numeric id>` and nothing else; a malformed payload never matches. */
export const CRM_PREP_PAYLOAD = /^crm-prep-(\d{5,15})$/

/**
 * The lead a /start payload names, when it names one for an admin in a private
 * chat. Exported for the test: the guard is the interesting part, not the reply.
 */
/**
 * THE PAYWALL'S BUTTONS HAD NOWHERE TO LAND.
 *
 * The mini app's paywall offers three ways to pay -- card, Stars, TON -- and
 * every one of them does the same thing: opens
 * `t.me/<bot>?start=subscribe_<plan>_<method>`. The component says so itself,
 * `// TODO: Integrate with payment API`.
 *
 * That payload arrived as an ordinary `/start` and was dropped. The only
 * handler matching `subscribe_` in this file is `bot.action`, which fires on a
 * BUTTON CALLBACK, never on a start payload -- so a client who chose a plan and
 * a payment method got the ordinary greeting, and the intent was gone. Nobody
 * saw an error, which is why it survived: from the outside it looks like the
 * person changed their mind.
 *
 * Returns the plan when the payload is one of these links, so `/start` can put
 * the person in front of a cashier instead of a menu.
 */
/**
 * THE MINI APP CAN ONLY PAY IN STARS, AND THE OTHER TWO LIVE HERE.
 *
 * Owner, 2026-09-17: "add all three payment types to the mini app". The mini
 * app talks to the render; the Robokassa and CryptoBot keys are on the BOT.
 * That is not a missing key, it is a missing route -- and duplicating payment
 * secrets into a second service to close it is a bigger decision than a button.
 *
 * So the button is real and the cashier is here: the mini app opens
 * `t.me/<bot>?start=topup_rub`, and this lands the person in front of the
 * rouble cashier the bot already has, rather than on a greeting they have to
 * navigate out of. The same trap as the paywall's three buttons, which for a
 * year opened the bot with a payload nothing read.
 *
 * Returns the method when the payload is one of these links.
 */
/**
 * THE CLIENT TAPPED ONE OF THE LOOKS OFFERED IN THEIR OWN CHAT.
 *
 * The offer is written in the DM (`[[label|look:N]]`, actionButtons.ts) and
 * each option is a deep link here, because a business DM takes url buttons
 * only. The NUMBER travels: a look description does not fit in a
 * 64-character payload, and the offer already stands in the conversation --
 * which is the only place that knows what look 2 was.
 *
 * Written with a handler in the same commit, because the trap two comments
 * above is this one: a payload that arrives as an ordinary `/start` and is
 * dropped looks, from the outside, exactly like a person who changed their
 * mind. Pinned by a test that walks the source.
 */
export const LOOK_PAYLOAD = /^look_([1-4])$/i

export function lookIntent(payload: string | undefined): { n: number } | null {
  if (!payload) return null
  const m = LOOK_PAYLOAD.exec(payload)
  return m ? { n: Number(m[1]) } : null
}

const TOPUP_PAYLOAD = /^topup(?:_([a-z]+))?$/i

export function topupIntent(
  payload: string | undefined
): { method: 'rub' | 'crypto' | null } | null {
  if (!payload) return null
  const m = TOPUP_PAYLOAD.exec(payload)
  if (!m) return null
  const raw = m[1]?.toLowerCase()
  if (!raw) return { method: null }
  if (raw === 'rub' || raw === 'crypto') return { method: raw }
  // An unknown method is still a top-up: the chooser offers everything, and
  // sending somebody to the greeting because of a typo helps nobody.
  return { method: null }
}

const SUBSCRIBE_PAYLOAD = /^subscribe_([a-z0-9-]+)(?:_([a-z]+))?$/i

export function subscribeIntent(
  payload: string | undefined
): { plan: string; method: string | null } | null {
  if (!payload) return null
  const m = SUBSCRIBE_PAYLOAD.exec(payload)
  if (!m) return null
  return { plan: m[1].toLowerCase(), method: m[2]?.toLowerCase() ?? null }
}

export function crmPrepLead(payload: string | undefined): string | null {
  if (!payload) return null
  const m = CRM_PREP_PAYLOAD.exec(payload)
  return m ? m[1] : null
}

export function registerCrmCommands(bot: Telegraf<MyContext>): void {
  const ownerOnly = (ctx: MyContext) =>
    Boolean(ctx.from?.id && ADMIN_IDS_ARRAY.includes(ctx.from.id))
  const ownerId = (ctx: MyContext) => String(ctx.from?.id ?? '')
  const isPrivate = (ctx: MyContext) => ctx.chat?.type === 'private'
  const hub = () => Markup.inlineKeyboard(hubRows())
  const modelKeyboard = (current: string | null) =>
    Markup.inlineKeyboard([
      [
        Markup.button.callback(
          (current === 'ollama' ? '✅ ' : '') + 'Наша',
          'mdl:ollama'
        ),
        Markup.button.callback(
          (current === 'zai' ? '✅ ' : '') + 'Платная',
          'mdl:zai'
        ),
      ],
      [
        Markup.button.callback(
          (current === 'nemotron' ? '✅ ' : '') + 'Nemotron',
          'mdl:nemotron'
        ),
        Markup.button.callback(
          (current === 'zai-lite' ? '✅ ' : '') + 'GLM lite',
          'mdl:zai-lite'
        ),
      ],
      [
        Markup.button.callback(
          (current === 'kie' ? '✅ ' : '') + 'Kie',
          'mdl:kie'
        ),
      ],
      ...hubRows(),
    ])

  /*
   * EVERY OWNER MESSAGE CARRIES A MENU.
   *
   * Owner: send a menu with every message, so something can be done with
   * the information right there. So nothing below is a bare reply: a
   * list has a button per person, a brief has its actions, an outcome has a
   * way forward, a failure has a retry. Long texts are split and the
   * keyboard rides on the LAST chunk -- Telegram attaches one per message.
   */
  const sendLong = async (
    ctx: MyContext,
    text: string,
    keyboard?: ReturnType<typeof Markup.inlineKeyboard>
  ) => {
    const { разбитьДлинное } = await import('@/helpers/telegramLongAnswer') // cyrillic-ok: pre-existing helper name
    const parts = разбитьДлинное(text) // cyrillic-ok: pre-existing helper name
    for (let i = 0; i < parts.length; i++) {
      const last = i === parts.length - 1
      const extra = last && keyboard ? keyboard : undefined
      // leadMenu and afterSentKeyboard carry a `tg://user?id=` shortcut, and
      // Telegram refuses the whole send when it cannot resolve that person
      // (BUTTON_USER_INVALID). The brief matters; the shortcut does not.
      await keepingTheMessage(e => ctx.reply(parts[i], e as any), extra, {
        chat: ctx.chat?.id,
      })
    }
  }
  const NO_TOOLS_SIGN = 'не вызвав ни одного инструмента'
  const noTools = { test: (m: string) => m.includes(NO_TOOLS_SIGN) }
  const crmFail = (
    ctx: MyContext,
    prefix: string,
    err: unknown,
    retry?: string | null
  ) => {
    const msg = err instanceof Error ? err.message : String(err)
    return sendLong(
      ctx,
      `${prefix}: ${msg}`,
      failKeyboard(retry, noTools.test(msg))
    )
  }
  /** A costly button pressed twice within a breath acts once. */
  const pressed = new Map<string, number>()
  const pressOnce = (key: string): boolean => {
    const now = Date.now()
    for (const [k, at] of pressed) if (now - at > 5_000) pressed.delete(k)
    if (pressed.has(key)) return false
    pressed.set(key, now)
    return true
  }

  const showHome = async (ctx: MyContext) => {
    const { scopeLine } = await import('@/services/crmProactive')
    const line = scopeLine(ownerId(ctx))
    const { autopilotState } = await import('@/services/crmAutopilot')
    const auto = await autopilotState(ownerId(ctx))
    await sendLong(
      ctx,
      'Продавец. Что делать?' + // cyrillic-ok: user-facing copy
        (line ? `\n\n${line}` : '') +
        (auto.on ? `\n\n${autopilotLine(auto)}` : ''),
      rootMenu({ on: auto.on, until: auto.until ?? null })
    )
  }

  /*
   * THE STATE, IN THE OWNER'S WORDS.
   *
   * Two numbers he actually needs: when it stops by itself and how many
   * automatic sends are left today. A switch that says only "on" invites the
   * question this line answers.
   */
  const autopilotLine = (a: {
    on: boolean
    until?: Date
    left: number
  }): string => {
    if (!a.on) return '🤖 Автопилот выключен — каждая карточка ждёт нажатия.' // cyrillic-ok: user-facing copy
    const until = a.until
      ? `${String(a.until.getHours()).padStart(2, '0')}:${String(
          a.until.getMinutes()
        ).padStart(2, '0')}`
      : '—'
    return (
      `🤖 Автопилот включён до ${until}: карточки уходят сами. ` + // cyrillic-ok: user-facing copy
      `Осталось сегодня — ${a.left}.` // cyrillic-ok: user-facing copy
    )
  }

  const switchAutopilot = async (ctx: MyContext, on: boolean) => {
    const {
      turnAutopilotOn,
      turnAutopilotOff,
      autopilotState,
      AUTOPILOT_HOURS,
    } = await import('@/services/crmAutopilot')
    if (!on) {
      const stopped = await turnAutopilotOff(ownerId(ctx))
      await sendLong(
        ctx,
        stopped
          ? '⏹ Автопилот выключен. Снова каждая карточка ждёт нажатия.' // cyrillic-ok: user-facing copy
          : '⏹ Автопилот выключен здесь, но записать это не вышло — ' + // cyrillic-ok: user-facing copy
              'проверь через «Продавец», включён ли он ещё.', // cyrillic-ok: user-facing copy
        rootMenu({ on: false })
      )
      return
    }
    const until = await turnAutopilotOn(ownerId(ctx))
    if (!until) {
      await sendLong(
        ctx,
        '🤖 Не вышло включить автопилот — база не ответила. ' + // cyrillic-ok: user-facing copy
          'Карточки пока ждут нажатия.', // cyrillic-ok: user-facing copy
        rootMenu({ on: false })
      )
      return
    }
    const a = await autopilotState(ownerId(ctx))
    await sendLong(
      ctx,
      `🤖 Автопилот включён на ${AUTOPILOT_HOURS} ч. ` + // cyrillic-ok: user-facing copy
        'Карточки будут уходить сами, и о каждой я напишу сюда — ' + // cyrillic-ok: user-facing copy
        'с кнопкой «Выключить».\n' + // cyrillic-ok: user-facing copy
        autopilotLine({ on: true, until, left: a.left }),
      rootMenu({ on: true, until })
    )
  }
  const showLeads = async (ctx: MyContext) => {
    try {
      const { fetchLeads } = await import('@/services/modelSwitch')
      const r = await fetchLeads(ownerId(ctx))
      await sendLong(
        ctx,
        r.text,
        r.rows.length ? leadsKeyboard(r.rows) : emptyLeadsKeyboard()
      )
    } catch (e) {
      await crmFail(ctx, 'Не получилось', e, crmCallback('leads'))
    }
  }
  const showQueue = async (ctx: MyContext) => {
    try {
      const { listPendingCards, PROPOSAL_OK, PROPOSAL_NO } = await import(
        '@/services/telegramProposals'
      )
      const { Markup } = await import('telegraf')
      const pending = listPendingCards()
      if (!pending.length) {
        await ctx.reply(
          '📭 Очередь пуста — нет карточек, ждущих нажатия.' // cyrillic-ok: user-facing copy
        )
        return
      }
      const lines: string[] = ['📋 Очередь модерации:', ''] // cyrillic-ok: user-facing copy
      const buttonRows: ReturnType<typeof Markup.button.callback>[][] = []
      for (const p of pending) {
        const what = p.what.slice(0, 120)
        lines.push(`👤 ${p.lead}  ·  ${what}${what.length === 120 ? '…' : ''}`)
        lines.push(`   ID: ${p.id}`)
        if (p.secret) {
          // Real inline buttons that carry the secret inside callback data
          buttonRows.push([
            Markup.button.callback(
              '✅ Отправить',
              `${PROPOSAL_OK}${p.id}:${p.secret}`
            ),
            Markup.button.callback(
              '❌ Отмена',
              `${PROPOSAL_NO}${p.id}:${p.secret}`
            ),
          ])
        } else {
          // Legacy memo entry — no action buttons
          lines.push(`   (нет секрета — напоминание)`)
        }
        lines.push('')
      }
      await sendLong(
        ctx,
        lines.join('\n'),
        Markup.inlineKeyboard([
          ...buttonRows,
          [Markup.button.callback('🔄 Обновить', crmCallback('queue'))],
          [Markup.button.callback('⬅️ Меню', crmCallback('menu'))],
        ])
      )
    } catch (e) {
      await crmFail(ctx, 'Не получилось', e, crmCallback('queue'))
    }
  }
  const showLead = async (ctx: MyContext, who: string) => {
    try {
      const { fetchLead } = await import('@/services/modelSwitch')
      const r = await fetchLead(ownerId(ctx), who)
      const kb = r.lead
        ? leadMenu(r.lead, {
            next: nextOf({ waiting: r.waiting, signals: r.signals }),
            assistantOff: r.assistantOff,
          })
        : hub()
      await sendLong(ctx, r.text, kb)
    } catch (e) {
      await crmFail(
        ctx,
        'Не получилось',
        e,
        LEAD_ID_RE.test(who) ? crmCallback('lead', who) : null
      )
    }
  }
  const showSummary = async (ctx: MyContext, days?: number) => {
    try {
      const { fetchSummary, formatSummary, fetchCardFlow, fetchWithoutYou } =
        await import('@/services/crmSummary')
      const { scopeLine, activeScope } = await import('@/services/crmProactive')
      const s = await fetchSummary(ownerId(ctx), days)
      /*
       * The card flow is a SECOND call, and a failing one must not take the
       * summary with it: the screen worked without these three numbers for
       * months, and half a screen beats an error.
       */
      const cards = await fetchCardFlow(ownerId(ctx)).catch(() => null)
      // The same rule as the card flow: its own call, its own failure, and the
      // summary is unchanged without it.
      const without = await fetchWithoutYou(ownerId(ctx)).catch(() => null)
      const line = scopeLine(ownerId(ctx))
      await sendLong(
        ctx,
        formatSummary(s, line, cards, without),
        summaryKeyboard(s, Boolean(activeScope(ownerId(ctx))))
      )
    } catch (e) {
      await crmFail(ctx, 'Не получилось', e, crmCallback('summary'))
    }
  }
  const showModel = async (ctx: MyContext) => {
    try {
      const { getProviderStatus, describeProvider } = await import(
        '@/services/modelSwitch'
      )
      const s = await getProviderStatus(ownerId(ctx))
      await ctx.reply(describeProvider(s), modelKeyboard(s.current?.id ?? null))
    } catch (e) {
      await crmFail(ctx, 'Не получилось узнать модель', e, crmCallback('model'))
    }
  }

  /*
   * A TURN FROM A BUTTON. The agent prepares; the card, if any, arrives by
   * itself through the sweep's own push, so here only the outcome is said,
   * with the buttons that fit it. Nothing sends without the card's button.
   *
   * IN THE OWNER'S LANE, NOT IN THE HANDLER. The turn takes up to three
   * minutes, and awaited here it held the bot's polling loop for all of them:
   * the owner pressed "Prepare" and the bot stopped hearing everybody,
   * including the owner's own next press and every client of that bot. Now
   * the press returns at once (its "⏳" line is already sent) and the turn
   * runs in `crm:<owner>` -- one at a time per owner, so two prepares run one
   * after the other instead of racing.
   */
  /**
   * A long CRM job in the owner's lane `crm:<owner>`: one at a time per owner,
   * off the polling loop. The job holds a shutdown notice (laneNotices.ts):
   * if the process stops before it ends, the owner is told it did not finish
   * and gets the button to run it again -- the press itself was confirmed to
   * Telegram long ago and will not come back by itself.
   */
  const inOwnerLane = (
    ctx: MyContext,
    retry: string,
    job: () => Promise<void>
  ): void => {
    const chatId = ctx.chat?.id ?? ctx.from?.id
    const release = holdShutdownNotice(`crm:${ownerId(ctx)}`, {
      recipient: `crm:${ctx.botInfo?.username ?? ''}:${chatId}`,
      send: () =>
        ctx.telegram.sendMessage(
          chatId as number,
          '⚠️ Бот перезапускался, и начатое не закончилось. Нажми «Ещё раз».',
          failKeyboard(retry, false)
        ),
    })
    agentLanes.exclusive(`crm:${ownerId(ctx)}`, async () => {
      try {
        await job()
      } finally {
        release()
      }
    })
  }

  const runTurn = (
    ctx: MyContext,
    opts: import('@/services/crmProactive').SweepOpts,
    lead: string | null,
    retry: string
  ): void => {
    inOwnerLane(ctx, retry, async () => {
      const who = ownerId(ctx)
      const { beginOwnerRun } = await import('@/services/ownerRuns')
      const stopper = beginOwnerRun(who)
      try {
        const { runSweepNow, MENU_HOLD_MS } = await import(
          '@/services/crmProactive'
        )
        const r = await runSweepNow(bot, who, {
          holdMs: MENU_HOLD_MS,
          signal: stopper.signal,
          ...opts,
        })
        if (r.did === 'card')
          await sendLong(
            ctx,
            'Готово — карточка выше, кнопки твои.',
            afterTurnKeyboard(lead)
          )
        else if (r.did === 'idle')
          await sendLong(ctx, `Тихо: ${r.why}`, afterTurnKeyboard(lead))
        else if (r.did === 'held')
          await sendLong(
            ctx,
            'Карточка ещё ждёт нажатия — нажми на ней «Отправить» или «Отмена».',
            hub()
          )
        else if (r.did === 'stopped')
          // The same words the thrown path says, because to the person it is
          // the same event: he pressed Stop and nothing went out.
          await sendLong(ctx, '⏹ Остановил. Ничего не отправлено.', hub()) // cyrillic-ok: user-facing
        else if (r.did === 'busy')
          await sendLong(
            ctx,
            'Уже готовлю, подожди минуту.',
            failKeyboard(retry, false)
          )
        else
          await sendLong(
            ctx,
            `Не вышло: ${r.why}`,
            failKeyboard(retry, noTools.test(r.why))
          )
      } catch (e) {
        /*
         * A STOP IS NOT A FAILURE, and must not read like one.
         *
         * `crmFail` pages and offers "try again" -- exactly the wrong two
         * things for a person who has just ended the turn on purpose.
         */
        const { STOPPED_BY_OWNER } = await import('@/services/trinityAgent')
        const said = e instanceof Error ? e.message : String(e)
        if (said.includes(STOPPED_BY_OWNER)) {
          await sendLong(ctx, '⏹ Остановил. Ничего не отправлено.', hub()) // cyrillic-ok: user-facing
        } else {
          // Off the loop, a throw no longer reaches bot.catch: say it here.
          await crmFail(ctx, 'Не вышло', e, retry)
        }
      } finally {
        const { endOwnerRun } = await import('@/services/ownerRuns')
        endOwnerRun(who, stopper)
      }
    })
  }
  /*
   * THE TURN THE OWNER IS WATCHING, so he can end it (issue #2721).
   *
   * The registry lives in `services/ownerRuns.ts` rather than in this
   * closure, and that is the whole point: the unattended sweep runs in this
   * same process and could not be reached from here, so a cron-started turn
   * was unstoppable for no reason other than where the map was declared.
   */

  const stopKeyboard = () =>
    Markup.inlineKeyboard([
      [Markup.button.callback('⏹ Стоп', crmCallback('halt'))],
      [Markup.button.callback('🏠 Меню', crmCallback('menu'))],
    ])

  const menuOnly = () =>
    Markup.inlineKeyboard([
      [Markup.button.callback('🏠 Меню', crmCallback('menu'))],
    ])
  const prepare = async (
    ctx: MyContext,
    lead: string,
    opts: PrepareOpts = {}
  ) => {
    await sendLong(
      ctx,
      opts.headline ??
        `⏳ Готовлю для ${lead}: читаю переписку, спрашиваю агента (до 3 минут). Ничего не уйдёт без твоей кнопки.`,
      // The Stop is ON the message the person is waiting at: a control three
      // menus away is one they find after the thing they wanted to stop.
      stopKeyboard()
    )
    runTurn(
      ctx,
      {
        // `note` is the rewrite: the brief the agent gets carries the line the
        // owner pressed, and the words it is meant to replace.
        prompt: scopedPrompt({
          chat: lead,
          display: null,
          next: null,
          note: opts.note,
        }),
        ingest: false,
        label: `[кнопка: подготовить для ${lead}]`,
        // The card is for this person: a picture in it is drawn from THEIR
        // face, never from the owner's own avatar.
        faceOf: faceOfItem({ chat: lead }),
      },
      lead,
      crmCallback('prep', lead)
    )
  }
  preparedForOwner = prepare
  const sweep = async (ctx: MyContext) => {
    await sendLong(
      ctx,
      'Обход пошёл: загружаю переписку, спрашиваю агента. Если есть что предложить — карточка придёт сюда.',
      stopKeyboard()
    )
    runTurn(ctx, { label: '[кнопка: обход]' }, null, crmCallback('sweep'))
  }
  /*
   * THE IMPORT IS A LONG JOB TOO: IN THE OWNER'S LANE, NOT ON THE LOOP.
   *
   * It awaits the render for up to TOOL_TIMEOUT_MS (170 s, modelSwitch.ts),
   * and awaited here it held this bot's polling loop for all of it -- so a
   * buyer's pre_checkout_query on the same bot went unanswered and Telegram
   * cancelled the payment after 10 s. Same lane as prepare and sweep: one
   * long job per owner at a time.
   */
  const ingest = async (ctx: MyContext) => {
    await sendLong(ctx, '📥 Загружаю переписку (до 3 минут)…', menuOnly())
    inOwnerLane(ctx, crmCallback('ingest'), async () => {
      try {
        const { ingestChats } = await import('@/services/modelSwitch')
        const r = await ingestChats(ownerId(ctx), { limit: 30, depth: 50 })
        await sendLong(
          ctx,
          `📥 Готово: ${Number(r.people ?? 0)} людей, ${Number(r.messages_new ?? 0)} новых сообщений` +
            (r.stopped ? `, остановился: ${String(r.stopped)}` : ''),
          hub()
        )
      } catch (e) {
        // Off the loop, a throw no longer reaches bot.catch: say it here.
        await crmFail(ctx, 'Не вышло', e, crmCallback('ingest'))
      }
    })
  }
  const scoped = async (ctx: MyContext, args: string[]) => {
    try {
      const { startScopedSweep } = await import('@/services/crmProactive')
      await sendLong(
        ctx,
        await startScopedSweep(bot, ownerId(ctx), args),
        hub()
      )
    } catch (e) {
      await crmFail(ctx, 'Не вышло', e, null)
    }
  }
  const textOf = (ctx: MyContext) =>
    (ctx.message as { text?: string } | undefined)?.text ?? ''

  const showPlan = async (ctx: MyContext) => {
    try {
      const { buildPlan } = await import('@/services/crmProactive')
      const plan = await buildPlan(ownerId(ctx))
      await sendLong(ctx, plan.text, plan.keyboard)
    } catch (e) {
      await crmFail(ctx, 'Не получилось собрать план', e, crmCallback('plan'))
    }
  }

  bot.command('plan', requireAdmin(), async ctx => {
    await showPlan(ctx)
  })

  bot.command('crm', requireAdmin(), async ctx => {
    const arg = textOf(ctx).split(/\s+/)[1] ?? ''
    await showSummary(ctx, /^\d{1,3}$/.test(arg) ? Number(arg) : undefined)
  })

  bot.command('model', requireAdmin(), async ctx => {
    await showModel(ctx)
  })

  bot.action(/^mdl:(zai|kie|zai-lite|nemotron|ollama)$/, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    if (!ownerOnly(ctx)) return
    const id = ctx.match[1] as
      | 'zai'
      | 'kie'
      | 'zai-lite'
      | 'nemotron'
      | 'ollama'
    try {
      const { chooseProvider, describeProvider } = await import(
        '@/services/modelSwitch'
      )
      const s = await chooseProvider(ownerId(ctx), id)
      await ctx
        .editMessageText(
          describeProvider(s),
          modelKeyboard(s.current?.id ?? null)
        )
        .catch(() =>
          ctx.reply(describeProvider(s), modelKeyboard(s.current?.id ?? null))
        )
    } catch (e) {
      await crmFail(ctx, 'Не переключилось', e, crmCallback('model'))
    }
  })

  bot.command('leads', requireAdmin(), async ctx => {
    await showLeads(ctx)
  })

  bot.command('lead', requireAdmin(), async ctx => {
    const who = textOf(ctx).split(/\s+/).slice(1)[0] ?? ''
    if (!who) {
      await sendLong(
        ctx,
        'Кого показать? /lead 900000001 или /lead @username',
        hub()
      )
      return
    }
    await showLead(ctx, who)
  })

  bot.command('sweep', requireAdmin(), async ctx => {
    const args = textOf(ctx).split(/\s+/).slice(1).filter(Boolean)
    if (!args.length) await sweep(ctx)
    else await scoped(ctx, args)
  })

  /*
   * THE DISPATCHERS. answerCbQuery first, the owner and a private chat
   * second, then the verb. The id in a lead callback is numeric by the
   * regex; nothing else is ever read from callback data.
   */
  bot.action(CRM_ROOT_RE, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    if (!ownerOnly(ctx) || !isPrivate(ctx)) return
    const verb = (ctx.match as RegExpMatchArray)[1]
    if (verb === 'menu') await showHome(ctx)
    else if (verb === 'halt') {
      /*
       * ENDING THE TURN HE IS WATCHING (issue #2721).
       *
       * Answered here rather than by the turn itself, and immediately: the
       * abort reaches the running fetch within a moment, but the person
       * pressed a button and must see that it landed. The turn's own words
       * ("Остановил") follow when it unwinds.
       *
       * Nothing to stop is said plainly instead of silently doing nothing --
       * a button that sometimes answers and sometimes does not is the one
       * people press twice.
       */
      const { stopOwnerRun } = await import('@/services/ownerRuns')
      const { requestRemoteStopWhy, stopReply } = await import(
        '@/services/agentStopRemote'
      )
      const had = stopOwnerRun(ownerId(ctx))
      /*
       * And the same press, written down on the render.
       *
       * The abort above reaches the turn this person is watching. It reaches
       * nothing else: a duet turn writes into a chat of its own and an a2a
       * call leaves its run behind it, so neither has a socket to close. The
       * render records the press and those runs read it between steps.
       *
       * With a local run the person is already being answered by the turn
       * itself, so the reply goes out at once and the record lands behind
       * it. Without one, the render's answer IS the answer: "nothing to
       * stop" only when it is known, and a render that never heard the press
       * is named, so the person presses again instead of trusting a silence.
       * Bounded (10 s, one retry) and never throws.
       */
      const remote = requestRemoteStopWhy(ownerId(ctx))
      await sendLong(ctx, stopReply(had, had ? 'written' : await remote), hub())
      if (had) await remote
    } else if (verb === 'auto') await switchAutopilot(ctx, true)
    else if (verb === 'queue') await showQueue(ctx)
    else if (verb === 'autooff') await switchAutopilot(ctx, false)
    else if (verb === 'leads') await showLeads(ctx)
    else if (verb === 'summary') await showSummary(ctx)
    else if (verb === 'sweep') await sweep(ctx)
    else if (verb === 'model') await showModel(ctx)
    else if (verb === 'ingest') await ingest(ctx)
    else if (verb === 'plan') await showPlan(ctx)
  })

  bot.action(CRM_SCOPE_RE, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    if (!ownerOnly(ctx) || !isPrivate(ctx)) return
    await scoped(ctx, [(ctx.match as RegExpMatchArray)[1]])
  })

  bot.action(CRM_LEAD_RE, async ctx => {
    await ctx.answerCbQuery().catch(() => undefined)
    if (!ownerOnly(ctx) || !isPrivate(ctx)) return
    const [, verb, id] = ctx.match as RegExpMatchArray
    if (verb === 'lead') return showLead(ctx, id)
    if (verb === 'prep') {
      if (!pressOnce(`prep:${id}`)) return
      return prepare(ctx, id)
    }
    if (verb === 'gift') {
      /*
       * STRAIGHT TO THE PORTRAIT, WITH NO LETTER FIRST.
       *
       * Owner, 2026-09-24: "why can't I choose the gift photo straight away
       * -- there is a Reply button, and I do not want to reply in text, I
       * want to send the gift and draw them into the bot".
       *
       * The same preparation as any other press -- the agent reads the
       * correspondence and draws from THEIR face -- with the brief saying
       * which move this is. Nothing leaves without the card: the gift is a
       * proposal like everything else, so this press costs a picture, not a
       * message.
       */
      if (!pressOnce(`gift:${id}`)) return
      return prepare(ctx, id, {
        headline: `🎁 Готовлю подарок для ${id}: портрет 9:16 из его лица (до 3 минут). Ничего не уйдёт без твоей кнопки.`, // cyrillic-ok: user-facing
        note:
          'Владелец нажал «Подарок»: НЕ пиши письмо и не задавай вопросов — ' + // cyrillic-ok: brief for the agent
          'сразу подготовь лид-магнит crm_deliver_photo для этого человека, ' + // cyrillic-ok: brief for the agent
          'портрет 9:16 из ЕГО лица, подарком за счёт владельца. Подпись — ' + // cyrillic-ok: brief for the agent
          'одна тёплая строка без обещаний. Если его лица у нас нет, скажи ' + // cyrillic-ok: brief for the agent
          'это прямо и подготовь просьбу прислать фото.', // cyrillic-ok: brief for the agent
      })
    }
    if (verb === 'drop') {
      // The second press is the deliberate one: this one deletes.
      await ctx
        .editMessageReplyMarkup(
          leadMenu(id, { confirmDrop: true }).reply_markup
        )
        .catch(() => undefined)
      return
    }
    if (verb === 'drop!') {
      if (!pressOnce(`drop:${id}`)) return
      try {
        const { callTool } = await import('@/services/modelSwitch')
        const r = await callTool(ownerId(ctx), 'crm_drop', { lead: id })
        const removed = (r?.removed ?? {}) as Record<string, number>
        const messages = Number(removed.crm_messages ?? 0)
        await sendLong(
          ctx,
          `🗑 Убрал из CRM. Стёр переписку из памяти (${messages} сообщений) ` + // cyrillic-ok: user-facing copy
            'и поставил метку — загрузка переписки его больше не вернёт.\n' + // cyrillic-ok: user-facing copy
            'В Telegram ничего не удалено, деньги не тронуты.', // cyrillic-ok: user-facing copy
          afterDropKeyboard(id)
        )
      } catch (e) {
        await crmFail(ctx, 'Не вышло удалить', e, crmCallback('drop!', id))
      }
      return
    }
    if (verb === 'undrop') {
      try {
        const { callTool } = await import('@/services/modelSwitch')
        await callTool(ownerId(ctx), 'crm_drop', { lead: id, restore: true })
        await sendLong(
          ctx,
          '↩️ Вернул в CRM. Переписка подтянется при следующей загрузке.', // cyrillic-ok: user-facing copy
          afterTurnKeyboard(id)
        )
      } catch (e) {
        await crmFail(ctx, 'Не вышло вернуть', e, crmCallback('undrop', id))
      }
      return
    }
    if (verb === 'refuse') {
      // The second press is the deliberate one.
      await ctx
        .editMessageReplyMarkup(
          leadMenu(id, { confirmRefuse: true }).reply_markup
        )
        .catch(() => undefined)
      return
    }
    if (verb === 'back') {
      // Backing out of a refusal restores the keyboard that HAS the chat
      // shortcut, so this edit is the one that can be refused over a user
      // link — and a silent failure here leaves the owner staring at the
      // decline confirmation with no way back.
      await keepingTheMessage(
        extra => ctx.editMessageReplyMarkup((extra as any).reply_markup),
        leadMenu(id),
        { lead: id }
      ).catch(() => undefined)
      return
    }
    if (verb === 'mute') {
      const { pauseAiFor } = await import('@/services/businessBotService')
      const n = pauseAiFor(id, undefined, Number(ctx.from?.id))
      // The way back travels WITH the mute: a pause you cannot see the end of
      // reads as a dead agent, which is how this one was reported.
      await sendLong(
        ctx,
        n
          ? `🤫 Молчу в этом чате 30 минут — отвечаешь ты. Вернуть ИИ раньше — кнопкой.`
          : '🤫 Бизнес-подключения нет — в этом чате бот и так не отвечает.',
        n ? takeoverMenu(id) : afterTurnKeyboard(id)
      )
      return
    }
    if (verb === 'unmute') {
      const { resumeAiFor } = await import('@/services/businessBotService')
      const n = resumeAiFor(id, Number(ctx.from?.id))
      await sendLong(
        ctx,
        n
          ? '🔔 Ассистент снова отвечает в этом чате.'
          : '🔔 Ассистент и так отвечает — пауза уже кончилась.',
        afterTurnKeyboard(id)
      )
      return
    }
    if (verb === 'later' || verb === 'refuse!') {
      if (!pressOnce(`${verb}:${id}`)) return
      const kind = verb === 'later' ? 'later' : 'refused'
      try {
        const { touchLead } = await import('@/services/modelSwitch')
        const r = await touchLead(ownerId(ctx), id, kind)
        if (!r.saved) {
          await crmFail(
            ctx,
            'Не записал',
            r.why ?? 'без причины',
            crmCallback(verb, id)
          )
          return
        }
        await sendLong(
          ctx,
          kind === 'later'
            ? `⏰ Записал: ${id} — позже. Вернётся в список через две недели.`
            : `🚫 Записал отказ: ${id}. 30 дней не трогаем.`,
          kind === 'later' ? leadMenu(id) : hub()
        )
      } catch (e) {
        await crmFail(ctx, 'Не записал', e, crmCallback(verb, id))
      }
    }
  })
}
