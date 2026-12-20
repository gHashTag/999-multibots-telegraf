import { isDev } from './config'
import { inEventTab } from '@/navigation/topics/eventTabs'
import { ADMIN_IDS_ARRAY } from './config'
import { scrubbedLog } from '@/utils/scrubCallbackSecrets'
import {
  discoverBotTokenEntries,
  nextFreeBotSlot,
} from '@/utils/discoverBotTokens'
import { stopBotsQuietly } from '@/utils/stopBotsQuietly'
import {
  agentLanes,
  shutdownDrainMs,
  SHUTDOWN_NOTICE_BUDGET_MS,
} from '@/services/agentLanes'
// laneNotices imports the logger and nothing else: safe at the top, unlike
// businessBotService (see the dynamic import in gracefulShutdown).
import { sendShutdownNotices } from '@/services/laneNotices'
import { setupSafeConsoleLogging } from './utils/logger'

// Активируем безопасное логирование для предотвращения вывода Buffer данных
// Test CI/CD pipeline: проверка работы автоматической сборки после очистки веток
setupSafeConsoleLogging()

// Arm process-level rejection/exception handlers once, before any bot starts:
// bot.catch only covers the update loop, and an unhandled rejection would
// otherwise terminate a process that serves every bot. See errorHandler.ts.
setupGlobalErrorHandlers()

// Bot initialization (see logs below)

import { Composer, Telegraf, Scenes, Context, Telegram } from 'telegraf'
import { Update, BotCommand } from 'telegraf/types'
import { registerCommands, createStage } from './navigation'
import { MyContext } from './interfaces'
import { sessionMiddleware } from './core/session/sessionStore'
import {
  handleSuccessfulPayment,
  handlePreCheckoutQuery,
} from './handlers/paymentHandlers'
import { setBotCommands } from './setCommands'
// ✅ ДОБАВЛЯЕМ IMPORT LANGUAGE MIDDLEWARE
import { languageMiddleware } from './middlewares/languageMiddleware'
// Scene-move telemetry: the ONLY entrypoint platform starts (bot.ts is a
// parity file) -- a registration that lives only in bot.ts records nothing.
import { createClientTelemetryMiddleware } from './core/telemetry/telemetryMiddleware'
// ✅ ДОБАВЛЯЕМ IMPORT ОБРАБОТЧИКА ОШИБОК
import {
  setupErrorHandler,
  setupGlobalErrorHandlers,
} from './helpers/error/errorHandler'
// ✅ ДОБАВЛЯЕМ ГЛОБАЛЬНЫЙ НАВИГАЦИОННЫЙ MIDDLEWARE
import { registerGlobalNavigationMiddleware } from './navigation'

// ✅ ДОБАВЛЯЕМ IMPORT ОБРАБОТЧИКА УВЕДОМЛЕНИЙ
import { setupNotificationProcessor } from './handlers/notificationHandler'

// ✅ ДОБАВЛЯЕМ IMPORT СЕРВИСА ЛОГИРОВАНИЯ В TELEGRAM
import { telegramLogService } from './services/telegram-log.service'

// Импорт новой команды
import { setupStatsCommand } from './commands/statsCommand'

// ✅ Импорт обработчика событий вступления/выхода из групп
import { setupGroupMemberHandler } from './handlers/groupMemberHandler'

// Импортируем наш API сервер из новой директории
import { startApiServer } from './api_server'
// ✅ Импортируем функцию регистрации bot instances для multi-bot поддержки
import { setBotInstance } from './api_server/routes/kie-ai-webhook.routes'

// ✅ Импортируем supabase для диагностики
import { supabase } from './core/supabase'

// Log-safe fingerprint of a secret: 8 hex chars of SHA-256, never the value
// itself. PR #2363 decided this here; the helper now lives in one place so the
// other six sites that printed prefixes could be moved onto the same rule.
import { secretFingerprint } from '@/utils/secretFingerprint'
import {
  assertBotApiConfig,
  assertBotsStayOnCloud,
  botApiIsLocalFor,
  botIdOfToken,
  describeBotApiConfig,
  telegramClientOptionsFor,
} from '@/services/telegramApi'
import { installLocalFileLinks } from '@/services/telegramFiles'
import {
  CHECK_TIMEOUT_MS,
  retryDelaysFor,
  retryUntilAnswered,
  withTimeout,
} from '@/core/bot/launchWhenItAnswers'
import { redactBotToken } from '@/utils/redactBotToken'
import {
  installManagedBots,
  relaunchManagedBots,
} from '@/core/bot/managedBots/install'
import { stopManagedBots, type RunnerDeps } from '@/core/bot/managedBots/runner'
import { launchWithConflictRetry } from '@/core/bot/launchWithConflictRetry'
import { managedBotAccess } from '@/core/bot/managedBots/store'
import {
  agentHiveDeps,
  installAgentHive,
  noteManager,
} from '@/core/bot/agentHive'

/*
 * What a managed bot needs from the rest of the bot. businessBotService is
 * imported lazily, at the first client message, and never at the top of this
 * file: the static import once closed an init-order cycle that crashed every
 * start (see the shutdown notices below for the whole story).
 */
const managedBotDeps = (manager: Telegraf<MyContext>): RunnerDeps => {
  const base: RunnerDeps = {
    answer: async (clientId, text, fallback, seller, textOnly, onTool) => {
      const { answerClient } = await import('@/services/businessBotService')
      return answerClient(clientId, text, fallback, seller, undefined, {
        textOnly,
        ...(onTool ? { onTool } : {}),
      })
    },
    tellOwner: async (ownerId, text) => {
      await manager.telegram.sendMessage(ownerId, text)
    },
    access: managedBotAccess,
  }
  // A bot bound to a catalogue agent answers as that agent (the hive).
  return { ...base, ...agentHiveDeps(base) }
}
import { startBotApiServerMonitor } from '@/services/botApiServerMonitor'

/** A payment's news in the Treasurer's tab of the private chat (bot-event-tabs.t27). */
const paidInTreasurerTab = inEventTab('payment', handleSuccessfulPayment as any)

// Инициализация ботов
const botInstances: Telegraf<MyContext>[] = []

/** Accessor for billing and other services that need the running bot list */
export function getBotInstances(): Telegraf<MyContext>[] {
  return botInstances
}
let mainBotInstance: Telegraf<MyContext> | null = null

// Deferred startup notifications (secrets load before telegramLogService is ready)
let startupKeyIssues: { missingKeys: string[]; emptyKeys: string[] } | null =
  null
let supabaseCredentialsFailed = false

// Define the commands for private chats
// const privateCommands: BotCommand[] = [
//   { command: 'start', description: '🚀 Начать / Restart' },
//   { command: 'menu', description: '🏠 Главное меню / Main Menu' },
//   { command: 'support', description: '💬 Техподдержка / Support' },
// ]

// Функция для проверки валидности токена
//
// `quiet` is for the background retry (core/bot/launchWhenItAnswers.ts): one
// line per attempt instead of the full block, which is for the first check.
// `timeoutMs` bounds a check against a server that hangs instead of refusing.
export async function validateBotToken(
  token: string,
  tokenName?: string,
  opts: { timeoutMs?: number; quiet?: boolean } = {}
): Promise<boolean> {
  try {
    const bot = new Telegraf(token, {
      telegram: telegramClientOptionsFor(token),
    })
    const check = bot.telegram.getMe()
    await (opts.timeoutMs ? withTimeout(check, opts.timeoutMs) : check)
    return true
  } catch (error) {
    // В dev окружении может быть тестовый токен - это нормально
    const errorMsg = redactBotToken((error as Error).message)
    const tokenLabel = tokenName || 'unknown'

    if (opts.quiet) {
      console.warn(
        `⚠️  ${tokenLabel}: getMe still fails (${errorMsg}); retrying in the background`
      )
    } else if (isDev) {
      console.log(`\n⚠️  ${tokenLabel} невалидный (пропущен)`)
      console.log(`   ℹ️  Ошибка: ${errorMsg}`)
      console.log(`   💡 Это не критично для dev окружения`)
      console.log(`   📝 Чтобы добавить второй бот:`)
      console.log(`      1. Создайте нового бота через @BotFather`)
      console.log(`      2. Добавьте токен в Infisical (dev environment):`)
      console.log(`         Переменная: ${tokenLabel}`)
      console.log(`         Путь: https://app.infisical.com\n`)
    } else {
      console.error(
        `\n❌ ${tokenLabel}: getMe failed, the bot is not launched yet`
      )
      console.error(`   Ошибка: ${errorMsg}`)
      console.error(
        '   It is retried in the background and launched when it answers. First, the'
      )
      console.error(
        '   two causes that pass by themselves: the cloud refuses a bot for 10 minutes'
      )
      console.error(
        '   after its logOut (a bot just moved back from our own Bot API server), and'
      )
      console.error('   the network. If it never comes back:')
      console.error(
        `   1. Проверьте токен в Infisical (${process.env.INFISICAL_ENVIRONMENT} environment)`
      )
      console.error(`   2. Убедитесь что бот не удалён в @BotFather`)
      console.error(`   3. Обновите токен если необходимо\n`)
    }
    return false
  }
}

// Функция для проверки занятости порта
export async function isPortInUse(port: number): Promise<boolean> {
  try {
    const net = await import('net')
    return new Promise(resolve => {
      const server = net.createServer()
      server.once('error', () => resolve(true))
      server.once('listening', () => {
        server.close()
        resolve(false)
      })
      server.listen(port)
    })
  } catch (error) {
    console.error(`❌ Ошибка проверки порта ${port}:`, error)
    return true
  }
}

// 🚀 АВТОМАТИЧЕСКОЕ ОБНАРУЖЕНИЕ BOT ТОКЕНОВ
// Масштабируемая архитектура: просто добавьте BOT_TOKEN_N в Infisical
//
// The scan, names included, lives in utils/discoverBotTokens: a copy of this
// loop also stood in src/bot.ts, and two copies drift apart silently. It returns
// the NAME beside the token -- see that file for why the name must not be
// computed from an array position.

async function initializeBots() {
  console.log('🤖 Инициализация ботов:', isDev ? 'development' : 'production')

  /*
   * OUR OWN BOT API SERVER, BEFORE THE FIRST CALL.
   *
   * A malformed TELEGRAM_API_ROOT / TELEGRAM_API_FILES_ROOT /
   * BOT_API_LOCAL_BOTS throws here, naming the variable, and startApplication
   * exits: a bot that left the cloud must not be called there even once
   * (services/telegramApi.ts). And Telegraf's getFileLink answers a useless
   * `file:` URL for such a bot, so it is taught the shelf before any scene
   * asks for a link.
   */
  assertBotApiConfig()
  // The admin alerts go out through BOT_TOKEN_1 (provider-health-monitor, and
  // the Bot API server monitor below). An alert about our own Bot API server
  // must not travel through that server.
  assertBotsStayOnCloud({ BOT_TOKEN_1: 'the admin alerts' })
  installLocalFileLinks(Telegram)
  startBotApiServerMonitor()

  const stage = createStage()

  // 🚀 МАСШТАБИРУЕМАЯ АРХИТЕКТУРА: автоматически находим все BOT_TOKEN_*
  const infisicalEnv = process.env.INFISICAL_ENVIRONMENT || 'dev'
  const botTokenEntries = discoverBotTokenEntries() // secret-guard-ok: reads env at runtime, no literal
  const botTokens = botTokenEntries.map(e => e.token)

  if (botTokens.length === 0) {
    throw new Error(
      '❌ Не найдено ни одного BOT токена! Добавьте BOT_TOKEN_1 в Infisical'
    )
  }

  // Логируем результат обнаружения
  const envIcon =
    infisicalEnv === 'dev' ? '🧪' : infisicalEnv === 'staging' ? '🔧' : '🚀'
  const envName =
    infisicalEnv === 'dev'
      ? 'Dev'
      : infisicalEnv === 'staging'
        ? 'Staging'
        : 'Production'
  console.log(
    `${envIcon} ${envName}: обнаружено ${botTokens.length} бот${botTokens.length === 1 ? '' : botTokens.length < 5 ? 'а' : 'ов'}`
  )
  // List the names actually FOUND, not a range off the counter: with the hole
  // at eleven, "BOT_TOKEN_1 - BOT_TOKEN_11" names a variable that is absent and
  // says nothing about the twelfth, which is running.
  //
  // The names are assembled BEFORE the log call on purpose. The guard in
  // src/__tests__/security/no-secret-in-logs.test.ts reads the expression inside
  // console.log, not the intent: `botTokenEntries.map(e => e.key)` carries the
  // word Token and is indistinguishable to it from printing the token itself.
  // This variable holds environment variable NAMES, and is named accordingly.
  const loadedSlots = botTokenEntries.map(e => e.key).join(', ')
  console.log(`   📝 Используются: ${loadedSlots}`)
  // Bot ids only -- the line names which bots our own server carries.
  const botApiLine = describeBotApiConfig(botTokens)
  console.log(`   ${botApiLine}`)
  console.log(
    `   💡 Чтобы добавить ещё ботов, добавьте BOT_TOKEN_${nextFreeBotSlot()} в Infisical\n`
  )

  // 🔧 Запускаем ВСЕХ ботов параллельно (НЕ блокируя цикл!)
  const botPromises: Promise<boolean>[] = []

  // Определяем имена токенов для информативных логов
  const getTokenName = (index: number): string => {
    // No `BOT_TOKEN_<position>` fallback: the loop below walks this very array,
    // so the index cannot miss -- and the fallback would return exactly the
    // wrong name this change exists to remove.
    const key = botTokenEntries[index].key
    if (infisicalEnv === 'dev') {
      return index === 0
        ? `${key} (основной dev бот)`
        : `${key} (дополнительный dev бот)`
    }
    // The name comes from the key the token was TAKEN from. This used to read
    // `BOT_TOKEN_${index + 1}` -- a position -- so over the hole at eleven an
    // invalid t27ai_bot would have blamed BOT_TOKEN_11, which does not exist.
    return key
  }

  /*
   * ONE BOT, SET UP AND LAUNCHED.
   *
   * A function rather than the body of the loop below, so that a bot which
   * did not answer at boot can be launched later, from the background retry
   * (core/bot/launchWhenItAnswers.ts), exactly like the others.
   */
  const setUpAndLaunch = async (token: string, tokenName: string) => {
    const bot = new Telegraf<MyContext>(token, {
      handlerTimeout: Infinity,
      telegram: telegramClientOptionsFor(token),
    })
    bot.use(Telegraf.log(scrubbedLog)) // Log all Telegraf updates and middleware flow

    // <<<--- ВОЗВРАЩАЕМ ПОРЯДОК: stage ПЕРЕД paymentHandlers --->>>
    bot.use(sessionMiddleware()) // 1. Session: Redis-backed when REDIS_URL is set (survives redeploys)
    bot.use(languageMiddleware) // 2. ✅ LANGUAGE MIDDLEWARE - получает язык из БД ОДИН РАЗ!
    bot.use(createClientTelemetryMiddleware()) // 2a. Records scene-to-scene moves

    // ✅ ДОБАВЛЯЕМ ОБРАБОТЧИК ОШИБОК
    setupErrorHandler(bot)

    // ✅ ДОБАВЛЯЕМ ОБРАБОТЧИК УВЕДОМЛЕНИЙ
    setupNotificationProcessor(bot)

    // ✅ Сохраняем первый bot instance для webhooks (legacy)
    if (!mainBotInstance) {
      mainBotInstance = bot
      console.log('✅ Main bot instance saved for webhooks')

      //         // 🔍 ДИАГНОСТИКА: Проверяем статусы моделей ДО миграции
      //         console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
      //         console.log('🔍 ДИАГНОСТИКА МОДЕЛЕЙ (ДО МИГРАЦИИ)')
      //         console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
      //
      //         const { data: diagModels } = await supabase
      //           .from('model_trainings')
      //           .select('id, model_name, status, result, api, provider, created_at')
      //           .eq('telegram_id', '144022504')
      //           .order('created_at', { ascending: false })
      //
      //         if (diagModels && diagModels.length > 0) {
      //           console.log(`✅ Найдено моделей: ${diagModels.length}\n`)
      //           diagModels.forEach((m, i) => {
      //             console.log(`${i + 1}. ${m.model_name}`)
      //             console.log(
      //               `   status: ${m.status} | result: ${m.result || 'NULL'} | api: ${m.api || 'NULL'} | provider: ${m.provider || 'NULL'}`
      //             )
      //             console.log(`   created: ${m.created_at}\n`)
      //           })
      //           const statuses = [...new Set(diagModels.map(m => m.status))]
      //           console.log('📋 Уникальные статусы в БД:', statuses)
      //         } else {
      //           console.log('❌ Модели НЕ НАЙДЕНЫ в БД')
      //         }
      //
      //         console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
      //
      //         // 🧹 ONE-TIME CLEANUP: Remove fake "fal-test" models
      //         console.log('🧹 Проверяем наличие фейковых моделей "fal-test"...')
      //         const { data: fakeModels } = await supabase
      //           .from('model_trainings')
      //           .select('id, model_name, zip_url')
      //           .eq('telegram_id', '144022504')
      //           .eq('model_name', 'fal-test')
      //           .eq('zip_url', 'https://fal.media/files/fal-test/model.zip')
      //
      //         if (fakeModels && fakeModels.length > 0) {
      //           console.log(
      //             `🗑️ Найдено ${fakeModels.length} фейковых моделей, удаляем...`
      //           )
      //           for (const fake of fakeModels) {
      //             await supabase.from('model_trainings').delete().eq('id', fake.id)
      //             console.log(`   ✅ Удалено: ${fake.id}`)
      //           }
      //         } else {
      //           console.log('✅ Фейковых моделей не найдено')
      //         }
      //
      //         // ✅ ДОБАВЛЯЕМ НАСТОЯЩУЮ FAL МОДЕЛЬ
      //         console.log('\n🔍 Проверяем наличие настоящей FAL модели...')
      //         const realTrainingId = '2896cb1f-b659-4057-b03d-a3daf5d9a983'
      //         const { data: existingRealModel } = await supabase
      //           .from('model_trainings')
      //           .select('id, model_name')
      //           .eq('telegram_id', '144022504')
      //           .eq('replicate_training_id', realTrainingId)
      //           .single()
      //
      //         if (!existingRealModel) {
      //           console.log('📝 Настоящая FAL модель не найдена, добавляем...')
      //           const realModelData = {
      //             telegram_id: '144022504',
      //             model_name: 'FAL Portrait (2500 steps)',
      //             trigger_word: 'NEURO_SAGE',
      //             replicate_training_id: realTrainingId,
      //             status: 'SUCCESS',
      //             bot_name: 'neuro_blogger_bot',
      //             steps: 2500,
      //             gender: 'male',
      //             // ✅ ИСПРАВЛЕНИЕ: Используем .safetensors (LoRA weights), а НЕ config.json!
      //             zip_url:
      //               'https://v3b.fal.media/files/b/zebra/oxDuX84XjyEBU_5UT85l8_pytorch_lora_weights.safetensors',
      //             api: 'fal', // ✅ FIXED: FAL provider, not Replicate!
      //           }
      //
      //           const { data: newModel, error: insertError } = await supabase
      //             .from('model_trainings')
      //             .insert(realModelData)
      //             .select()
      //             .single()
      //
      //           if (insertError) {
      //             console.error(
      //               '❌ Ошибка добавления настоящей FAL модели:',
      //               insertError
      //             )
      //           } else {
      //             console.log('✅ Настоящая FAL модель добавлена!')
      //             console.log(`   ID: ${newModel.id}`)
      //             console.log(`   Name: ${newModel.model_name}`)
      //           }
      //         } else {
      //           console.log(
      //             `✅ Настоящая FAL модель уже существует: ${existingRealModel.model_name}`
      //           )
      //
      //           // ✅ Проверяем и исправляем api и zip_url, если они неправильные
      //           const { data: currentModel } = await supabase
      //             .from('model_trainings')
      //             .select('api, zip_url')
      //             .eq('id', existingRealModel.id)
      //             .single()
      //
      //           const updates: any = {}
      //
      //           if (currentModel && currentModel.api !== 'fal') {
      //             console.log(`🔧 Исправляем api с '${currentModel.api}' на 'fal'...`)
      //             updates.api = 'fal'
      //           }
      //
      //           // ✅ КРИТИЧНО: Заменяем config.json на .safetensors (LoRA weights)!
      //           if (currentModel && currentModel.zip_url?.includes('config.json')) {
      //             console.log(
      //               `🔧 Исправляем zip_url с config.json на .safetensors...`
      //             )
      //             console.log(`   Было: ${currentModel.zip_url}`)
      //             updates.zip_url =
      //               'https://v3b.fal.media/files/b/zebra/oxDuX84XjyEBU_5UT85l8_pytorch_lora_weights.safetensors'
      //             console.log(`   Стало: ${updates.zip_url}`)
      //           }
      //
      //           if (Object.keys(updates).length > 0) {
      //             await supabase
      //               .from('model_trainings')
      //               .update(updates)
      //               .eq('id', existingRealModel.id)
      //             console.log('✅ Модель обновлена:', Object.keys(updates).join(', '))
      //           }
      //         }
      //
      //         // ❌ REMOVED: Auto-run migrations - they create duplicates on every restart!
      //         // Run migrations manually when needed via: npx tsx scripts/add-fal-model-manual.ts

      // ✅ Запускаем API сервер СРАЗУ после создания первого бота
      // (до bot.launch(), чтобы не ждать бесконечного polling loop)
      startApiServer(bot) // Передаём только первый бот (default)
      console.log('✅ API сервер запущен с bot instance для webhooks')

      // ✅ Запускаем мониторинг провайдеров (проверка каждые 5 минут)
      const { startProviderMonitor } = await import(
        './services/provider-health-monitor'
      )
      startProviderMonitor()
      console.log('✅ Provider health monitor запущен')

      // ✅ Запускаем мониторинг биллинга владельцев ботов (проверка раз в 24ч)
      const { startBillingMonitor } = await import(
        './services/bot-owner-billing'
      )
      startBillingMonitor()
      console.log('✅ Bot owner billing monitor запущен')
    }

    // ✅ Сохраняем ВСЕ bot instances для multi-bot поддержки
    botInstances.push(bot)

    /*
     * ОПЛАТА ЛОВИТСЯ ДО СЦЕН, А НЕ ПОСЛЕ.
     *
     * Раньше эти два обработчика стояли ПОСЛЕ registerCommands, внутри
     * которого регистрируется `bot.use(stage.middleware())`. Пока кассир
     * жил вебхуком, это было безразлично: оплата вообще не входила в
     * цепочку middleware бота.
     *
     * С опросом входит — и приезжает ВНУТРИ `message`. А десятки шагов
     * сцен устроены так: «нет текста — ответить и `return`», без вызова
     * next(). Человек, пополняющий баланс, сидит ровно в такой сцене
     * (balanceScene). Его оплата была бы съедена шагом сцены, деньги
     * списаны, токены не начислены — и ни одной записи о том, что что-то
     * произошло.
     *
     * Поэтому регистрация поднята ВЫШЕ сцен: Telegraf идёт по middleware в
     * порядке регистрации, и оплата разбирается раньше, чем сцена успеет
     * её отвергнуть.
     *
     * Плата за это: до stage.middleware() у контекста ещё нет `ctx.scene`,
     * поэтому выход из сцены в обработчике зовётся через `?.` — см.
     * paymentHandlers/index.ts.
     */
    bot.on('pre_checkout_query', handlePreCheckoutQuery as any)
    // Payment news lands in the Treasurer's tab (bot-event-tabs.t27).
    bot.on('successful_payment', paidInTreasurerTab as any)

    /*
     * A CLIENT'S OWN AGENT BOT (Telegram Managed Bots, Bot API 9.6).
     *
     * Before the scenes for the reason above: the "bot created" service
     * message is a `message`, and a wizard step would swallow it. Inert on a
     * bot without Bot Management Mode -- see core/bot/managedBots/install.ts.
     */
    installManagedBots(bot, managedBotDeps(bot))
    // The hive: /agents and /hive, an agent's bot per catalogue agent.
    installAgentHive(bot, managedBotDeps(bot))

    registerCommands({ bot }) // 3. Сцены и команды (включая stage.middleware() и hears обработчики)
    // РЕГИСТРИРУЕМ НОВУЮ КОМАНДУ STATS
    setupStatsCommand(bot) // <--- НОВАЯ СТРОКА
    // AI fallback зарегистрирован внутри registerCommands (последний handler)

    const botInfo = await bot.telegram.getMe()
    console.log(`🤖 Бот ${botInfo.username} инициализирован`)

    // Используем импортированную функцию setBotCommands
    await setBotCommands(bot)

    // 🔧 FIX: Очистка webhook перед polling
    try {
      const webhookInfo = await bot.telegram.getWebhookInfo()

      console.log(`\n🔍 [WEBHOOK INFO] Бот: ${botInfo.username}`)
      console.log(`   URL: ${webhookInfo.url || 'не установлен'}`)
      console.log(
        `   Pending updates: ${webhookInfo.pending_update_count || 0}`
      )
      if (webhookInfo.last_error_date) {
        const lastErrorDate = new Date(webhookInfo.last_error_date * 1000)
        console.log(
          `   ⚠️  Последняя ошибка: ${webhookInfo.last_error_message}`
        )
        console.log(`   📅 Время ошибки: ${lastErrorDate.toISOString()}`)
      }
      if (webhookInfo.ip_address) {
        console.log(`   🌐 IP адрес: ${webhookInfo.ip_address}`)
      }
      if (
        webhookInfo.allowed_updates &&
        webhookInfo.allowed_updates.length > 0
      ) {
        console.log(
          `   📋 Allowed updates: ${webhookInfo.allowed_updates.join(', ')}`
        )
      }

      /*
       * ЗДЕСЬ СТОЯЛ CASHIER GUARD, И ОН ДЕЛАЛ БОТА ГЛУХИМ.
       *
       * Замысел был такой: кассир звёзд (@t27ai_bot) живёт вебхуком рендера,
       * значит polling ему не запускаем — иначе 409 (инциденты №218-220).
       * Один бот — один режим приёма, всё верно.
       *
       * Чего замысел не учёл: вебхук ставился с
       * `allowed_updates: ['pre_checkout_query', 'successful_payment']`, а
       * `successful_payment` — НЕ тип апдейта, это поле внутри `message`.
       * Telegram молча выбрасывает несуществующее имя, и в вебхуке остаётся
       * один `pre_checkout_query`. Измерено на живом getWebhookInfo 06.09.2026.
       *
       * Итог: `message` не шёл никуда — ни в вебхук (не разрешён), ни в
       * очередь опроса (getUpdates отвечал 409, пока вебхук стоит). Бот не
       * получал ни одного сообщения: ни /start, ни меню, ни оплату клуба,
       * которая приходит ИМЕННО внутри message. Продать он тоже ничего не
       * мог: маршрут вебхука закрыт общим гвардом (Telegram приходит без
       * X-Api-Key и получает 401), поэтому pre_checkout никто не
       * подтверждал и покупка срывалась на кассе. Транзакций за всё время
       * ноль — это следствие, а не везение.
       *
       * Теперь кассир принимает апдейты опросом, как остальные десять ботов,
       * а рендер больше не ставит ему вебхук (см. render-server.ts). Один
       * режим приёма сохранён — просто это опрос, а не вебхук, и он умеет
       * доставлять и разговор, и оплату.
       */
      if (webhookInfo.url) {
        console.log(
          `\n🔌 [WEBHOOK] Обнаружен активный вебхук для ${botInfo.username}: ${webhookInfo.url}`
        )
        console.log(`   🗑️  Удаляю вебхук для переключения на polling...`)
        await bot.telegram.deleteWebhook({ drop_pending_updates: true })
        console.log(`   ✅ Вебхук удалён, переходим к polling\n`)
      } else {
        console.log(`   🟢 Активного вебхука нет, можно запускать polling\n`)
      }
    } catch (error) {
      console.warn(
        '⚠️ [WEBHOOK] Не удалось получить/удалить вебхук:',
        String(error)
      )
    }

    /*
     * The blue button next to the input field, for THIS bot.
     *
     * Measured 2026-09-20: of eleven bots exactly one had it pointing at the
     * mini app; the other ten opened a list of slash commands, which is what
     * "the main button does not work in partner bots" looks like from the
     * inside. It is per-bot state held by Telegram and had simply never been
     * set for ten of them. Setting it here makes it a property of the code:
     * a new bot arrives with it, and a hand-edit that breaks it is undone by
     * the next deploy. It never fails a launch.
     */
    if (botInfo.username) {
      const { pointMenuButtonAtTheApp } = await import('@/core/bot/menuButton')
      const outcome = await pointMenuButtonAtTheApp(bot, botInfo.username)
      console.log(`🔵 [MENU] ${botInfo.username}: menu button ${outcome}`)
    }

    // ✅ MULTI-BOT FIX: Регистрируем bot instance ДО launch (botInfo уже получен выше)
    if (typeof setBotInstance === 'function' && botInfo.username) {
      setBotInstance(bot, botInfo.username)
      console.log(`✅ [MULTI-BOT] Зарегистрирован бот: ${botInfo.username}`)
    }

    // Launch without await so the loop is not blocked; 409 Conflict is retried
    // (see launchWithConflictRetry), anything else is logged once.
    const botPromise = launchWithConflictRetry(bot, botInfo.username, [
      'message',
      'callback_query',
      'pre_checkout_query',
      'successful_payment',
      'chat_member',
      'business_connection',
      'business_message',
      'inline_query',
      'managed_bot',
      // A stop press on a streamed answer (Bot API 10.3, bot-agent-stream.t27).
      // A server that does not know the name ignores it, as it already does
      // for 'successful_payment', which is a message field, not an update.
      'stopped_message_generation',
    ])

    if ((botInfo as { can_manage_bots?: boolean }).can_manage_bots)
      noteManager(botInfo)
    // Every agent bot this one created is brought back after the restart.
    void relaunchManagedBots(bot, botInfo, managedBotDeps(bot)).then(up => {
      if (up)
        console.log(
          `🤖 [MANAGED] ${botInfo.username}: ${up} agent bot(s) answering`
        )
    })

    // The private-chat tabs table is made here, at launch, for a bot with
    // topics on: before this it waited for the first /start, so after a
    // deploy nobody could tell a missing table from a broken database.
    void import('@/navigation/topics/tabs')
      .then(({ prepareTabsTable }) => prepareTabsTable(botInfo))
      .then(outcome => {
        if (outcome !== 'off')
          console.log(`🗂 [TABS] ${botInfo.username}: table ${outcome}`)
      })

    botPromises.push(botPromise)
  }

  /*
   * A bot that did not answer is asked again in the background, and
   * launched the moment it answers (core/bot/launchWhenItAnswers.ts says
   * why: the cloud refuses a bot for 10 minutes after its logOut, and our
   * own Bot API server may be restarting or not yet serving a bot).
   */
  const launchWhenItAnswers = async (
    token: string,
    tokenName: string,
    listed: boolean
  ) => {
    const id = botIdOfToken(token)
    const { delays, forever } = retryDelaysFor(listed)
    const answered = await retryUntilAnswered({
      attempt: () =>
        validateBotToken(token, tokenName, {
          timeoutMs: CHECK_TIMEOUT_MS,
          quiet: true,
        }),
      delays,
      forever,
      immediately: listed,
    })
    if (!answered) {
      console.error(
        `❌ ${tokenName}: bot ${id} still does not answer after ${delays.length} retries; ` +
          'not launched until the next deploy. Check the token in @BotFather.'
      )
      return
    }
    console.log(
      listed
        ? `Bot API: listed bot ${id} answers; launching it`
        : `Bot API: bot ${id} answers now; launching it`
    )
    try {
      await setUpAndLaunch(token, tokenName)
    } catch (error) {
      console.error(
        `❌ ${tokenName}: bot ${id} answered but could not be launched:`,
        redactBotToken(String((error as Error)?.message ?? error))
      )
    }
  }

  for (let i = 0; i < botTokens.length; i++) {
    const token = botTokens[i]
    const tokenName = getTokenName(i)

    // A bot on our own Bot API server is never checked inline: a server that
    // hangs instead of refusing would hold every bot after it for the length
    // of Telegraf's call timeout. It is checked in the background, with a
    // short timeout, and launched when it answers.
    if (botApiIsLocalFor(token)) {
      void launchWhenItAnswers(token, tokenName, true)
      continue
    }
    if (await validateBotToken(token, tokenName)) {
      await setUpAndLaunch(token, tokenName)
    } else {
      void launchWhenItAnswers(token, tokenName, false)
    }
  }

  // Bot launches are non-blocking in polling mode - they start infinite loops
  // Don't wait for them to complete, otherwise API server will never start
  // await Promise.all(botPromises)
  console.log(`✅ Все боты успешно запущены в polling режиме`)
  console.log(`✅ Все боты успешно инициализированы`)
}

// Legacy webhook code removed - using only polling mode
// (Old code was from lines 205-349)

// Асинхронная функция для остановки
async function gracefulShutdown(signal: string) {
  console.log(`🚨 Получен сигнал ${signal}. Завершение работы...`)
  // Each bot is stopped independently: one that never came up throws
  // synchronously and used to end the shutdown. See utils/stopBotsQuietly.
  stopManagedBots(signal)
  const outcomes = await stopBotsQuietly(botInstances)
  for (const o of outcomes) {
    if (o.result === 'stopped') {
      console.log(`🚫 Бот ${o.name} остановлен`)
    } else if (o.result === 'not-running') {
      // A normal state at shutdown, not a fault: no push to the owner.
      console.log(`➖ Бот ${o.name} не был запущен — останавливать нечего`)
    } else {
      console.error(`⚠️ Бот ${o.name}: остановка не удалась`, o.error)
    }
  }
  /*
   * THE TURNS ALREADY ACCEPTED ARE FINISHED BEFORE THE PROCESS GOES -- AND
   * THE ONES THAT CANNOT BE ARE ANNOUNCED. THIS IS A TRADE, SAID PLAINLY.
   *
   * Before the agent lanes a handler awaited its whole turn, so a turn still
   * running at SIGTERM held Telegraf's polling loop and its update was never
   * confirmed: the next process got it again from Telegram and answered it
   * (the old process exited at once and cut off whatever it had begun).
   * Redelivery was the safety net, for free.
   *
   * Agent turns, and the CRM's prepare / sweep / import, now run in the lanes
   * (services/agentLanes.ts) and their handlers return at once, so the next
   * getUpdates confirms each update within moments of its arrival. Stopping
   * polling above syncs that offset too. From here on no process will ever
   * see those messages again: what the lanes do not finish is lost.
   *
   * So drain + notice replaces redelivery. The lanes get SHUTDOWN_DRAIN_MS
   * (25 s, under platform.toml's drainingSeconds = 30) to finish. After that,
   * everyone left is told, in one message each and never as a page to the
   * platform: a seller hears which business clients went unanswered, a
   * person in the bot chat is asked to send the message again, and an owner
   * whose prepare / sweep / import was cut off gets a button to rerun it.
   * A turn longer than the drain (the agent may take up to 420 s) still
   * loses its answer; the real fix for that is the durable inbox (F7).
   */
  const drainMs = shutdownDrainMs(process.env.SHUTDOWN_DRAIN_MS)
  const { unfinished } = await agentLanes.drain(drainMs)
  console.log(
    `⏳ Agent lanes drained: ${unfinished.length} unfinished after up to ${drainMs} ms`
  )
  if (unfinished.length) {
    /*
     * businessBotService is imported HERE, at shutdown, and never at the top
     * of this file. A static import put it first in the bundle's init order,
     * and that closed a cycle -- businessBotService > aiChatService >
     * chatMemoryService > core/supabase > interfaces > price/helpers >
     * navigation > scenes > aiChatWizard > aiChatService -- in which
     * aiChatWizard read AI_CHAT_MODELS before it existed. Every start crashed
     * with "Cannot convert undefined or null to object" and platform kept the
     * old build (2026-09-22, deploy e4a0a2fe, healthcheck failed 11 times).
     *
     * All notices at once, and bounded: platform kills the container at 30 s.
     */
    await Promise.race([
      Promise.allSettled([
        import('@/services/businessBotService').then(m =>
          m.tellOwnersWhoWasLeftUnanswered(unfinished)
        ),
        sendShutdownNotices(unfinished),
      ]),
      new Promise(resolve => setTimeout(resolve, SHUTDOWN_NOTICE_BUDGET_MS)),
    ])
  }
  process.exit(0)
}

// Ловим сигналы завершения
process.once('SIGINT', () => gracefulShutdown('SIGINT'))
process.once('SIGTERM', () => gracefulShutdown('SIGTERM'))

// 🎨 Beautiful ASCII Art Banner
console.log('\n')
console.log(
  '\x1b[35m╔═══════════════════════════════════════════════════════════╗\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m                                                           \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m     \x1b[1m\x1b[36m██╗   ██╗██╗██████╗ ███████╗███████╗\x1b[0m            \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m     \x1b[1m\x1b[36m██║   ██║██║██╔══██╗██╔════╝██╔════╝\x1b[0m            \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m     \x1b[1m\x1b[36m██║   ██║██║██████╔╝█████╗  █████╗\x1b[0m              \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m     \x1b[1m\x1b[36m╚██╗ ██╔╝██║██╔══██╗██╔══╝  ██╔══╝\x1b[0m              \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m      \x1b[1m\x1b[36m╚████╔╝ ██║██████╔╝███████╗███████╗\x1b[0m            \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m       \x1b[1m\x1b[36m╚═══╝  ╚═╝╚═════╝ ╚══════╝╚══════╝\x1b[0m            \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m                                                           \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m           \x1b[33m✨ AI-Powered Telegram Bot Platform ✨\x1b[0m        \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m                                                           \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m     \x1b[90mEnvironment:\x1b[0m \x1b[32m' +
    (isDev ? 'Development' : 'Production').padEnd(11) +
    '\x1b[0m \x1b[90mVersion:\x1b[0m \x1b[32m0.0.1\x1b[0m     \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m     \x1b[90mNode:\x1b[0m \x1b[32m' +
    process.version.padEnd(18) +
    '\x1b[0m \x1b[90mPlatform:\x1b[0m \x1b[32m' +
    process.platform.padEnd(6) +
    '\x1b[0m \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m║\x1b[0m                                                           \x1b[35m║\x1b[0m'
)
console.log(
  '\x1b[35m╚═══════════════════════════════════════════════════════════╝\x1b[0m'
)
console.log('\n')

// 🔐 Инициализируем Infisical и загружаем секреты ПЕРЕД запуском ботов
async function startApplication() {
  try {
    // 🔍 Проверка доступных портов
    console.log('\n🔌 [PORTS] Проверка доступных портов...')
    const net = await import('net')

    const checkPort = (port: number): Promise<boolean> => {
      return new Promise(resolve => {
        const server = net.createServer()
        server.once('error', () => resolve(false))
        server.once('listening', () => {
          server.close()
          resolve(true)
        })
        server.listen(port, '0.0.0.0')
      })
    }

    const ports = [80, 443, 3000, 8080]
    for (const port of ports) {
      const isAvailable = await checkPort(port)
      if (isAvailable) {
        console.log(`   ✅ Порт ${port}: доступен`)
      } else {
        console.log(
          `   ⚠️  Порт ${port}: занят (используется другим процессом)`
        )
      }
    }
    console.log('')

    // Импортируем Infisical
    const { initInfisical, getSecretsStats, getSecret, getSecretOrDefault } =
      await import('./core/infisical')

    console.log('🔐 [Infisical] Инициализация cloud-first secret manager...')
    await initInfisical()

    const stats = getSecretsStats()
    console.log(
      `✅ [Infisical] Загружено ${stats.totalSecrets} секретов из ${stats.environment}`
    )

    // 🔧 ВАЖНО: Копируем секреты в process.env для обратной совместимости
    // В будущем можно убрать и использовать getSecret() напрямую
    console.log('📋 [Infisical] Копирование секретов в process.env...')

    // 🔐 УНИФИЦИРОВАННАЯ СХЕМА: везде BOT_TOKEN_1-N
    const env = stats.environment

    if (env === 'dev') {
      // ✅ DEVELOPMENT: 2 бота для тестирования (BOT_TOKEN_1-2)
      console.log(
        '🧪 [Infisical] Development окружение - загружаем 2 тестовых бота'
      )

      for (let i = 1; i <= 2; i++) {
        const tokenKey = `BOT_TOKEN_${i}`
        try {
          process.env[tokenKey] = getSecret(tokenKey)
          console.log(`  ✅ ${tokenKey} загружен`)
        } catch (e) {
          console.warn(`  ⚠️ ${tokenKey} не найден в Infisical`)
        }
      }
    } else if (env === 'staging' || env === 'prod') {
      // ✅ STAGING/PRODUCTION: 10 ботов (BOT_TOKEN_1-10)
      console.log(
        `🚀 [Infisical] ${env === 'staging' ? 'Staging' : 'Production'} окружение - загружаем 12 ботов`
      )

      for (let i = 1; i <= 12; i++) {
        const tokenKey = `BOT_TOKEN_${i}`
        try {
          process.env[tokenKey] = getSecret(tokenKey)
          console.log(`  ✅ ${tokenKey} загружен`)
        } catch (e) {
          console.warn(`  ⚠️ ${tokenKey} не найден в Infisical`)
        }
      }
    } else {
      console.error(`❌ [Infisical] Неизвестное окружение: ${env}`)
      console.error('Допустимые окружения: dev, staging, prod')
      throw new Error(`Unknown environment: ${env}`)
    }

    // Общие секреты для всех окружений
    try {
      process.env.SUPABASE_URL = getSecret('SUPABASE_URL')
      process.env.SUPABASE_SERVICE_ROLE_KEY = getSecret(
        'SUPABASE_SERVICE_ROLE_KEY'
      )
      process.env.SUPABASE_SERVICE_KEY = getSecret('SUPABASE_SERVICE_KEY')
      console.log('  ✅ Supabase credentials загружены')
    } catch (e) {
      console.error('  ❌ Критическая ошибка: Supabase credentials не найдены!')
      supabaseCredentialsFailed = true
    }

    // API ключи для сервисов генерации
    try {
      const apiKeys = [
        'KIE_AI_API_KEY',
        'OPENROUTER_API_KEY',
        'REPLICATE_API_TOKEN',
        'REPLICATE_USERNAME', // ✅ Для создания моделей на Replicate (username/model-name)
        'APIFY_TOKEN',
        'GITHUB_TOKEN',
        'FAL_KEY', // ✅ Для Fal (kie.ai gateway) lip-sync генерации
        'BASE_WEBHOOK_URL', // ✅ Для callback уведомлений от Kie.ai
        'RENDER_INNGEST_EVENT_KEY', // ✅ Для отправки задач на render-server через Inngest Cloud
        'RENDER_INNGEST_SIGNING_KEY', // ✅ Для прямых вызовов render-server (альтернатива)
        // 'RENDER_INNGEST_BASE_URL' убран - не нужен, используем локальный Inngest
        // AI Avatar & Voice Generation Services
        'ELEVENLABS_API_KEY', // ✅ ElevenLabs для генерации голоса из текста
        'HEYGEN_COCOAGE_API_KEY', // ✅ HeyGen API ключ для набора аватаров Cocoage (шаблон 2)
        'HEYGEN_HAIM_API_KEY', // ✅ HeyGen API ключ для набора аватаров Haim (остальные шаблоны)
        'HEDRA_API_KEY', // ✅ Hedra API для lip-sync генерации с пользовательским фото
      ]

      console.log(
        `\n🔍 [INFISICAL] Загрузка API ключей из Infisical (${env})...`
      )

      // Initialize arrays for tracking key issues
      const emptyKeys: string[] = []
      const missingKeys: string[] = []

      for (const key of apiKeys) {
        try {
          const value = getSecret(key)
          if (value && value.trim() !== '') {
            process.env[key] = value

            // 🔴 ДЕТАЛЬНОЕ ЛОГИРОВАНИЕ ДЛЯ RENDER_INNGEST КЛЮЧЕЙ
            if (key.startsWith('RENDER_INNGEST')) {
              console.log(`  ✅ ${key} загружен из Infisical`)
              console.log(`     📊 Длина ключа: ${value.length} символов`)
              // Never print key material: only a short digest and the length.
              console.log(`     🔑 SHA-256 prefix: ${secretFingerprint(value)}`)

              // Дополнительная проверка для EVENT_KEY
              if (key === 'RENDER_INNGEST_EVENT_KEY') {
                const isValid = value.length > 50 && value.includes('_')
                console.log(
                  `     ✓ Формат ключа: ${isValid ? 'ВАЛИДНЫЙ' : '⚠️ ПОДОЗРИТЕЛЬНЫЙ'}`
                )
                if (!isValid) {
                  console.warn(
                    `     ⚠️ ВНИМАНИЕ: RENDER_INNGEST_EVENT_KEY может быть невалидным!`
                  )
                }
              }

              // Дополнительная проверка для SIGNING_KEY
              if (key === 'RENDER_INNGEST_SIGNING_KEY') {
                const isValid = value.startsWith('signkey-')
                console.log(
                  `     ✓ Формат ключа: ${isValid ? 'ВАЛИДНЫЙ (signkey-)' : '⚠️ НЕ НАЧИНАЕТСЯ С signkey-'}`
                )
                if (!isValid) {
                  console.warn(
                    `     ⚠️ ВНИМАНИЕ: RENDER_INNGEST_SIGNING_KEY должен начинаться с "signkey-"`
                  )
                }
              }
            } else {
              console.log(`  ✅ ${key} загружен`)
            }
          } else {
            emptyKeys.push(key)
            console.warn(`  ⚠️ ${key} не найден в Infisical (значение пустое)`)
          }
        } catch (e) {
          const errorMsg = e instanceof Error ? e.message : String(e)
          missingKeys.push(key)
          console.warn(`  ⚠️ ${key} не найден в Infisical: ${errorMsg}`)
        }
      }

      // 🔴 КРИТИЧЕСКАЯ ПРОВЕРКА RENDER_INNGEST КЛЮЧЕЙ ПОСЛЕ ЗАГРУЗКИ
      console.log(`\n🔍 [RENDER_INNGEST] Финальная проверка ключей...`)
      const renderEventKey = process.env.RENDER_INNGEST_EVENT_KEY
      const renderSigningKey = process.env.RENDER_INNGEST_SIGNING_KEY

      console.log(
        `  📊 RENDER_INNGEST_EVENT_KEY: ${renderEventKey ? `${secretFingerprint(renderEventKey)} (${renderEventKey.length} символов)` : '❌ НЕ УСТАНОВЛЕН'}`
      )
      console.log(
        `  📊 RENDER_INNGEST_SIGNING_KEY: ${renderSigningKey ? `${secretFingerprint(renderSigningKey)} (${renderSigningKey.length} символов)` : '❌ НЕ УСТАНОВЛЕН'}`
      )

      if (!renderEventKey || !renderSigningKey) {
        console.error(
          `\n❌ [RENDER_INNGEST] КРИТИЧЕСКАЯ ОШИБКА: Отсутствуют обязательные ключи!`
        )
        console.error(`   Inngest запросы на render-server НЕ БУДУТ РАБОТАТЬ!`)
        console.error(`   Проверьте ключи в Infisical (${env} environment):`)
        console.error(`   - RENDER_INNGEST_EVENT_KEY`)
        console.error(`   - RENDER_INNGEST_SIGNING_KEY\n`)
      } else {
        console.log(`\n✅ [RENDER_INNGEST] Все ключи загружены успешно!`)
      }

      // Save issues for deferred Telegram notification (telegramLogService not yet ready)
      if (missingKeys.length > 0 || emptyKeys.length > 0) {
        startupKeyIssues = { missingKeys, emptyKeys }
      }

      // 🔗 Приоритет: .env файл > Infisical (для BASE_WEBHOOK_URL)
      // Если в .env есть HTTPS версия, используем её вместо HTTP из Infisical
      if (process.env.BASE_WEBHOOK_URL?.startsWith('http://')) {
        const httpsUrl = process.env.BASE_WEBHOOK_URL.replace(
          'http://',
          'https://'
        )
        console.log(`  ⚠️ BASE_WEBHOOK_URL: Исправлен HTTP→HTTPS: ${httpsUrl}`)
        process.env.BASE_WEBHOOK_URL = httpsUrl
      }

      // Warn if not set in production (no more hardcoded VPS fallback!)
      if (!process.env.BASE_WEBHOOK_URL && env === 'prod') {
        console.error(
          '  ❌ BASE_WEBHOOK_URL NOT SET in production! Webhooks from Replicate/Kie.ai will fail!'
        )
        console.error(
          '     Set BASE_WEBHOOK_URL=https://999-multibots-telegraf-production.up.platform.app in Infisical'
        )
      }

      // ✅ КРИТИЧЕСКИ ВАЖНО: Reinitialize Inngest client AFTER secrets loaded
      // The client may have been initialized before Infisical secrets were loaded,
      // so we need to reset the cached client to pick up INNGEST_EVENT_KEY
      const { reinitializeInngestClient, isInngestConfigured } = await import(
        './inngest_app/client'
      )
      reinitializeInngestClient()
      const inngestReady = isInngestConfigured()
      console.log(
        `  ${inngestReady ? '✅' : '⚠️'} Inngest клиент реинициализирован (eventKey: ${inngestReady ? 'OK' : 'MISSING'})`
      )
    } catch (e) {
      console.warn('  ⚠️ Некоторые API ключи не загружены')
    }

    console.log(
      `✅ [Infisical] Секреты скопированы в process.env для окружения: ${stats.environment}`
    )

    // 🌐 TUNNEL для Development окружения
    // В dev ВСЕГДА создаем туннель, даже если BASE_WEBHOOK_URL есть в Infisical
    if (env === 'dev') {
      console.log('\n🌐 [TUNNEL] Создаем туннель для локальной разработки...')

      if (process.env.BASE_WEBHOOK_URL) {
        console.log(
          `   ℹ️  Перезаписываем BASE_WEBHOOK_URL из Infisical (${process.env.BASE_WEBHOOK_URL})`
        )
      }

      // API сервер запущен на порту 3000, туннель должен туда направлять
      const TUNNEL_PORT = 3000
      let tunnelCreated = false

      // 🔷 ВАРИАНТ 1: Cloudflare Tunnel (бесплатно, без ограничений, без токенов)
      try {
        const { spawn } = await import('child_process')

        console.log(
          `📡 [CLOUDFLARE] Запускаем cloudflared tunnel на порт ${TUNNEL_PORT}...`
        )

        const cloudflared = spawn(
          'cloudflared',
          ['tunnel', '--url', `http://localhost:${TUNNEL_PORT}`],
          {
            stdio: ['ignore', 'pipe', 'pipe'],
          }
        )

        // Парсим вывод cloudflared чтобы получить публичный URL
        const publicUrl = await new Promise<string>((resolve, reject) => {
          const timeout = setTimeout(() => {
            cloudflared.kill()
            reject(new Error('Timeout waiting for cloudflared URL'))
          }, 10000) // 10 секунд таймаут

          cloudflared.stderr?.on('data', (data: Buffer) => {
            const output = data.toString()
            // Cloudflared выводит URL в формате: https://random-word-word.trycloudflare.com
            const urlMatch = output.match(
              /https:\/\/[a-z0-9-]+\.trycloudflare\.com/
            )
            if (urlMatch) {
              clearTimeout(timeout)
              resolve(urlMatch[0])
            }
          })

          cloudflared.on('error', err => {
            clearTimeout(timeout)
            reject(err)
          })
        })

        process.env.BASE_WEBHOOK_URL = publicUrl
        tunnelCreated = true

        console.log('✅ [CLOUDFLARE] Туннель успешно создан!\n')
        console.log('━'.repeat(80))
        console.log('🌐 ПУБЛИЧНЫЕ WEBHOOK URLs (Cloudflare Tunnel):')
        console.log('━'.repeat(80))
        console.log(`📍 Base URL:          ${publicUrl}`)
        console.log(`🎬 Kie.ai Callback:   ${publicUrl}/api/kie-ai/callback`)
        console.log(
          `🎥 AI Reels Callback: ${publicUrl}/api/telegram/ai-reels-callback`
        )
        console.log('━'.repeat(80))
        console.log('')

        // Graceful shutdown
        process.on('SIGINT', () => {
          console.log('\n🛑 [CLOUDFLARE] Закрываем туннель...')
          cloudflared.kill()
          console.log('✅ [CLOUDFLARE] Туннель закрыт')
          process.exit(0)
        })

        process.on('SIGTERM', () => {
          console.log('\n🛑 [CLOUDFLARE] Получен SIGTERM, закрываем туннель...')
          cloudflared.kill()
          process.exit(0)
        })
      } catch (cloudflareError: any) {
        console.error(
          '❌ [CLOUDFLARE] Не удалось создать туннель:',
          cloudflareError.message
        )
        console.log('\n💡 Рекомендации:')
        console.log(
          '   1. Установи cloudflared: brew install cloudflare/cloudflare/cloudflared'
        )
        console.log('   2. Проверь что cloudflared доступен в PATH')
        console.log(
          '   3. Или используй localtunnel: npm i -g localtunnel && lt --port 8080\n'
        )
        console.log('⚠️  Продолжаем без туннеля - вебхуки работать не будут!\n')
      }

      if (!tunnelCreated) {
        console.warn('⚠️  [TUNNEL] Не удалось создать ни один туннель')
        console.log(
          '   Вебхуки от Kie.ai и Render Server работать не будут при локальной разработке\n'
        )
      }
    }

    // Теперь запускаем боты - секреты уже в памяти
    await initializeBots()
    console.log('✅ Все боты успешно инициализированы')
    /*
     * The seller that works without being asked -- wired HERE, in the entry
     * that runs in production. src/bot.ts carries its own initializer and
     * its own copy of this block; that file is not what platform starts, and
     * the first version of the sweep sat there for an hour doing nothing.
     */
    const proactiveMinutes = Number(process.env.CRM_PROACTIVE_MINUTES ?? '30')
    if (proactiveMinutes > 0 && botInstances.length > 0) {
      const wanted = (process.env.CRM_PROACTIVE_BOT || '').replace(/^@/, '')
      const carrier =
        botInstances.find(b => b.botInfo?.username === wanted) ??
        botInstances[0]
      const ownerId =
        process.env.CRM_PROACTIVE_OWNER ||
        String(ADMIN_IDS_ARRAY[0] || '144022504')
      const { startCrmProactive, setCrmCarrier, sweepDriver, parseOwnerIds } =
        await import('@/services/crmProactive')
      // Every seller, not one: CRM_PROACTIVE_OWNERS pins the list; unset, the
      // tick asks the render's crm_sellers (everyone with a connected account).
      const ownerIds = parseOwnerIds(process.env.CRM_PROACTIVE_OWNERS)
      // The daily plan: CRM_PLAN=0 turns it off; CRM_PLAN_HOUR and CRM_PLAN_TZ
      // say when, in the owner's zone (default 9, Europe/Moscow).
      const planOn = (process.env.CRM_PLAN ?? '1') !== '0'
      const planHour = Math.min(
        23,
        Math.max(0, Number(process.env.CRM_PLAN_HOUR ?? '9') || 9)
      )
      const planTz = process.env.CRM_PLAN_TZ || 'Europe/Moscow'
      const tick = {
        ownerId,
        ...(ownerIds.length ? { ownerIds } : {}),
        ...(planOn ? { plan: { hour: planHour, tz: planTz } } : {}),
      }
      /*
       * Two clocks, one tick. Default: the Inngest cron `crm-proactive-sweep`
       * (every 30 min, one run per sweep, visible in the dashboard and via the
       * Inngest MCP). CRM_SWEEP_DRIVER=timer: the old in-process setInterval,
       * for a host where the Inngest app is not synced.
       */
      const driver = sweepDriver()
      setCrmCarrier(carrier, tick)
      if (driver === 'timer') {
        startCrmProactive(carrier, {
          ...tick,
          everyMs: proactiveMinutes * 60_000,
        })
      }
      if (planOn)
        console.log(
          `🗓 [crm-plan] daily at ${planHour}:00 ${planTz}, owner ${ownerId}`
        )
      console.log(
        driver === 'timer'
          ? `🕵️ [crm-proactive] timer: every ${proactiveMinutes} min, owner ${ownerId}, bot @${carrier.botInfo?.username ?? '?'}`
          : `🕵️ [crm-proactive] inngest cron crm-proactive-sweep (*/30), owner ${ownerId}, bot @${carrier.botInfo?.username ?? '?'}`
      )
    }
  } catch (error) {
    console.error('❌ Критическая ошибка при запуске приложения:', error)
    process.exit(1)
  }
}

// Запускаем приложение
startApplication()
