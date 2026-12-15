/**
 * Inngest Client Configuration
 * 🕉️ Единый клиент для всех Inngest функций согласно ТЗ
 */

import { Inngest } from 'inngest'
import { isProbeFailureEvent } from './safeMode'
import { logger } from '@/utils/logger'
import { resolveAdminChatId } from '@/helpers/adminChatId'
import { telegramApiFor } from '@/services/telegramApi'

// Кэшированный экземпляр клиента
let _inngestClient: Inngest | null = null

// ✅ Функция для получения конфигурации (читает process.env в момент вызова)
function getInngestConfig() {
  return {
    name: 'Vibee',
    id: 'telegram-bot-client',
    isDev: process.env.NODE_ENV === 'development',
    // Event key загружается из Infisical (INNGEST_EVENT_KEY)
    eventKey:
      process.env.INNGEST_EVENT_KEY ||
      process.env.RENDER_INNGEST_EVENT_KEY ||
      undefined,
    // Signing key для webhook verification (Inngest v3+)
    signingKey:
      process.env.INNGEST_SIGNING_KEY ||
      process.env.RENDER_INNGEST_SIGNING_KEY ||
      undefined,
  }
}

// ✅ Ленивая инициализация Inngest клиента
function getInngestClient(): Inngest {
  if (!_inngestClient) {
    const config = getInngestConfig()
    _inngestClient = new Inngest(config)

    // Логирование конфигурации (без секретов)
    logger.info('🔥 [INNGEST] Client initialized (lazy)', {
      name: config.name,
      id: config.id,
      isDev: config.isDev,
      hasEventKey: !!config.eventKey,
      hasSigningKey: !!config.signingKey,
      environment: process.env.NODE_ENV,
    })
  }
  return _inngestClient
}

// ✅ Экспорт через getter для ленивой инициализации
export const inngest = new Proxy({} as Inngest, {
  get(_target, prop) {
    return (getInngestClient() as any)[prop]
  },
})

// ✅ Функция для принудительной реинициализации (после загрузки секретов)
export function reinitializeInngestClient(): void {
  _inngestClient = null
  logger.info('🔄 [INNGEST] Client will be reinitialized on next use')
}

// Helper to check if Inngest is configured
export const isInngestConfigured = (): boolean => {
  const hasEventKey = !!process.env.INNGEST_EVENT_KEY
  const hasSigningKey = !!process.env.INNGEST_SIGNING_KEY

  if (!hasEventKey) {
    logger.warn(
      '⚠️ [INNGEST] Missing INNGEST_EVENT_KEY - functions will run in dev mode'
    )
  }
  if (!hasSigningKey) {
    logger.warn(
      '⚠️ [INNGEST] Missing INNGEST_SIGNING_KEY - webhook verification may fail'
    )
  }

  return hasEventKey && hasSigningKey
}

// Export event names for type safety
// Canonical event names (spec-first manifest, 2026-09). Every served function
// also listens to its legacy name — see src/inngest_app/functions.manifest.json
// (`legacy_events`) — so old senders keep working; new code sends canonical.
export const INNGEST_EVENTS = {
  // Content events
  ANALYZE_COMPETITOR_REELS: 'instagram/analyze-reels',
  EXTRACT_TOP_CONTENT: 'instagram/extract-top',
  FIND_COMPETITORS: 'instagram/find-competitors',
  GENERATE_CONTENT_SCRIPTS: 'instagram/generate-scripts',
  GENERATE_DETAILED_SCRIPT: 'content/generate-detailed-script',
  GENERATE_SCENARIO_CLIPS: 'content/generate-scenario-clips',

  // Instagram events
  INSTAGRAM_SCRAPER_V2: 'instagram/scraper-v2',
  INSTAGRAM_SCRAPER_V2_SIMPLE: 'instagram/test-reels',

  // Monitoring events
  CRITICAL_ERROR_MONITOR: 'monitoring/error.report',
  LOG_MONITOR: 'monitoring/logs.trigger',

  // Training events
  MODEL_TRAINING_V2: 'training/model-v2.start',
  MORPH_IMAGES: 'morph/images.generate',

  // Generation events
  NEURO_IMAGE_GENERATION: 'neuro/image.generate',

  // Payment events
  PAYMENT_PROCESSING: 'payment/ai-server.process',

  // Broadcast events
  BROADCAST_MESSAGE: 'broadcast/message.send',

  // Render events
  RENDER: 'render/job.run',
  RENDER_AVATAR_VIDEO: 'render/avatar-video.run',
  RENDER_RIDDLE: 'render/riddle.run',

  // Existing events
  GENERATE_AI_REELS: 'reels/ai.generate',
  GENERATE_ADVANCED_LOOPING: 'reels/loop.generate',
  GENERATE_MODEL_TRAINING: 'training/model.start',

  // Welcome events
  WELCOME_AVATAR_GENERATE: 'welcome/avatar.generate',

  // Voice Training events
  VOICE_TRAINING_START: 'voice/training.start',
  VOICE_TRAINING_COMPLETED: 'voice/training.completed',
} as const

export type InngestEventName =
  (typeof INNGEST_EVENTS)[keyof typeof INNGEST_EVENTS]

// Helper function to send events with safety checks
/**
 * 🔥 CRITICAL: Reusable onFailure handler for ALL Inngest functions
 * Logs errors to application logs (not just Inngest dashboard)
 *
 * Usage in function definition:
 * ```typescript
 * inngest.createFunction(
 *   {
 *     id: 'my-function',
 *     onFailure: createInngestFailureHandler('my-function'),
 *   },
 *   ...
 * )
 * ```
 */
export interface InngestFailureContext {
  error: Error
  event: { data?: Record<string, any>; name?: string }
  runId: string
}

export const createInngestFailureHandler = (functionName: string) => {
  return async ({
    error,
    event,
    runId,
    step: inngestStep,
  }: InngestFailureContext & {
    step?: { run: <T>(id: string, fn: () => Promise<T>) => Promise<T> }
  }) => {
    // A safe-mode probe (/inngest_probe, e2e_test=true) that stopped at its
    // guard failed as designed: one info line, no admin alert. The verdict
    // is reported by the probe suite itself.
    if (isProbeFailureEvent(event)) {
      logger.info(`[INNGEST PROBE] ${functionName} failed at its guard`, {
        functionName,
        runId,
        error: error?.message || String(error),
      })
      return
    }

    // 🔥 CRITICAL: Log to application logs (visible in docker logs)
    logger.error(`❌ [INNGEST FAILURE] ${functionName}`, {
      functionName,
      runId,
      eventName: event?.name,
      error: error?.message || String(error),
      stack: error?.stack,
      eventData: event?.data
        ? JSON.stringify(event.data).slice(0, 500)
        : undefined,
      timestamp: new Date().toISOString(),
    })

    // Log to console as backup
    console.error(`❌ [INNGEST FAILURE] ${functionName}:`, {
      runId,
      error: error?.message,
      eventName: event?.name,
    })

    // Send Telegram notification to admin.
    //
    // Addressed through the resolver, not the raw variable: production sets
    // ADMIN_CHAT_ID to a bare username, which Telegram answers with 400 "chat
    // not found". And `fetch` does not throw on a 400, so the catch below was
    // never the thing that noticed -- `resp.ok` has to be read for a refused
    // send to be distinguishable from a delivered one.
    const adminChatId = resolveAdminChatId()
    const botToken = process.env.BOT_TOKEN_1
    if (adminChatId && botToken) {
      try {
        const text =
          `🚨 *Inngest Failure*\n\n` +
          `*Function:* \`${functionName}\`\n` +
          `*Error:* ${(error?.message || String(error)).slice(0, 300)}\n` +
          `*Run:* \`${runId}\`\n` +
          `*Event:* ${event?.name || 'unknown'}`
        const url = `${telegramApiFor(botToken)}/sendMessage`
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: adminChatId,
            text,
            parse_mode: 'Markdown',
          }),
        })
        if (!resp.ok) {
          // warn, not error: the failure itself was already logged above at
          // error and reached the owner. This line says the SECOND channel is
          // broken, and doubling every Inngest failure into two alerts to say
          // so would be its own storm.
          logger.warn('Inngest failure notice was refused by Telegram', {
            chatId: adminChatId,
            status: resp.status,
            description: await resp.text().catch(() => ''),
          })
        }
      } catch (notifyErr) {
        logger.warn('Failed to send Inngest failure notification to admin', {
          error:
            notifyErr instanceof Error ? notifyErr.message : String(notifyErr),
        })
      }
    }

    // THE PAYING USER MUST NOT BE THE LAST TO KNOW.
    //
    // Measured 2026-12-15: the render family (heygen/hedra/ai-reels) charges
    // stars up front and promises a completion notice in Russian -- but when
    // the Inngest function exhausts its retries, the only message anyone
    // sends is the admin alert above. The user is left holding the charge
    // and a notification that will never come (render-riddle.onFailure,
    // issue on silent failure of paid renders). This is the notification
    // half of the fix; the refund half is a separate, money-path change.
    //
    // The payload carries no telegram_id field; the id lives in the job_id
    // prefix that createRenderAvatarPayload builds
    // (render-server-client.ts: `telegram-${telegramId}-${Date.now()}`).
    // A non-matching job_id means this function is not a user-facing render
    // job — the admin alert above already covered it, so nothing is sent.
    const jobId =
      typeof event?.data?.job_id === 'string' ? event.data.job_id : ''
    const telegramId = /^telegram-(\d+)-/.exec(jobId)?.[1]
    if (telegramId) {
      // Dynamic import: @/core/bot wires the whole scene tree at module load,
      // and this module is imported by every Inngest function -- a static
      // import here would drag the cycle into every one of them.
      try {
        const { getBotByName } = await import('@/core/bot')
        const botName =
          typeof event?.data?.bot_name === 'string' && event.data.bot_name
            ? event.data.bot_name
            : 'neuro_blogger_bot'
        const { bot, error: botError } = getBotByName(botName)

        // THE REFUND, WHEN THE PRICE TRAVELLED WITH THE JOB.
        //
        // cost_stars is attached to the payload by the render wizards at the
        // charge site (createRenderAvatarPayload costStars / ai-reels step 6).
        // Inngest runs a failure handler at most once per function run, so
        // this credit is issued once -- but refuse-to-guess beats a wrong
        // refund: without cost_stars the user gets the support message, and
        // the amount is never inferred.
        const costStars = event?.data?.cost_stars
        const refundable =
          typeof costStars === 'number' && Number.isFinite(costStars)
            ? Math.round(costStars)
            : 0

        let refundText: string
        if (refundable > 0) {
          // The credit MUST sit inside step.run: an Inngest retry of this
          // handler replays the memoized step instead of re-crediting (the
          // same rule voiceTrainingRVC and modelTrainingV2 already live by).
          // Direct passthrough only when no step runtime exists (unit tests).
          const step = inngestStep ?? {
            run: async <T>(_id: string, fn: () => Promise<T>) => fn(),
          }
          const { updateUserBalance } = await import(
            '@/core/supabase/updateUserBalance'
          )
          const { PaymentType } = await import(
            '@/interfaces/payments.interface'
          )
          const refunded = await step.run('refund-render-failure', async () => {
            // Same single-wallet path (user_tokens) the wizards charge through.
            return updateUserBalance(
              telegramId,
              refundable,
              PaymentType.MONEY_INCOME,
              `refund: render job ${jobId} failed after retries`,
              { bot_name: botName } as any
            )
          })
          refundText = refunded
            ? `❌ К сожалению, генерация видео не удалась — сервер рендера не смог завершить заказ.\n\n💵 ${refundable}⭐ возвращены на ваш баланс.\nПопробовать снова можно прямо сейчас — просто отправьте заказ заново.`
            : `❌ К сожалению, генерация видео не удалась — сервер рендера не смог завершить заказ.\n\nВернуть ${refundable}⭐ автоматически не удалось — напишите в поддержку, приложив это сообщение.`
          if (!refunded) {
            logger.error('💸❌ RENDER REFUND FAILED — money NOT returned', {
              telegramId,
              jobId,
              refundable,
            })
          }
        } else {
          // No price known: do not guess. Same voice as the voiceTrainingRVC
          // failure notice.
          refundText = `❌ К сожалению, генерация видео не удалась — сервер рендера не смог завершить заказ.\n\nЗвёзды за этот заказ не потрачены впустую: напишите в поддержку, и мы вернём их вручную.\nПопробовать снова можно прямо сейчас — просто отправьте заказ заново.`
        }

        if (bot) {
          await bot.telegram.sendMessage(telegramId, refundText)
          logger.info('Inngest failure notice delivered to the paying user', {
            telegramId,
            jobId,
            refundable,
          })
        } else {
          logger.warn('No bot instance to deliver an Inngest failure notice', {
            telegramId,
            botName,
            botError,
            refundable,
          })
        }
      } catch (userNotifyErr) {
        // The admin alert above already fired; a broken user channel must not
        // turn one failure into two.
        logger.warn('Failed to notify the user about a failed paid job', {
          telegramId,
          jobId,
          error:
            userNotifyErr instanceof Error
              ? userNotifyErr.message
              : String(userNotifyErr),
        })
      }
    }
  }
}

export async function sendInngestEvent(
  eventName: InngestEventName,
  data: any
): Promise<void> {
  // 🔥 SAFETY CHECK: Проверяем наличие ключа ПЕРЕД отправкой
  const eventKey =
    process.env.INNGEST_EVENT_KEY || process.env.RENDER_INNGEST_EVENT_KEY

  if (!eventKey) {
    logger.error(`❌ [INNGEST] CRITICAL: No event key available!`, {
      eventName,
      INNGEST_EVENT_KEY: !!process.env.INNGEST_EVENT_KEY,
      RENDER_INNGEST_EVENT_KEY: !!process.env.RENDER_INNGEST_EVENT_KEY,
      envKeys: Object.keys(process.env)
        .filter(k => k.includes('INNGEST'))
        .join(', '),
      suggestion: 'Check that Infisical loaded secrets before this call',
    })
    throw new Error(
      'INNGEST_EVENT_KEY not found in process.env. ' +
        'Ensure initInfisical() was called before sending events.'
    )
  }

  try {
    logger.info(`📤 [INNGEST] Sending event: ${eventName}`, {
      eventName,
      dataKeys: Object.keys(data),
      hasEventKey: true,
      eventKeyPrefix: eventKey.substring(0, 10) + '...',
    })

    await inngest.send({
      name: eventName,
      data,
    })

    logger.info(`✅ [INNGEST] Event sent: ${eventName}`)
  } catch (error) {
    logger.error(`❌ [INNGEST] Failed to send event: ${eventName}`, {
      error: error instanceof Error ? error.message : String(error),
      eventKey: eventKey ? 'present' : 'MISSING',
    })
    throw error
  }
}

// ✅ Импортируем функции (после создания inngest client)
// Отключено: generateAdvancedLoopingVideoFunction - морфинг теперь работает через localMorphingProcessor
// import { generateAdvancedLoopingVideoFunction } from './functions/generateAdvancedLoopingVideoFunction'
// import { generateAIReelsFunction } from './functions/generateAIReelsFunction'
// import { generateModelTrainingFunction } from './functions/existing/generateModelTrainingFunction'

// ✅ Список активных Inngest функций
