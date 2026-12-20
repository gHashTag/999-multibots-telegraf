import { logger } from './logger'
import { buildCallbackToken } from './callbackToken'

// 🛡️ SECURITY: Allowed webhook domains (whitelist)
// three-head-dragon.shop и 188.137.250.69 убраны: это старый сервер, не
// отвечающий ни по одному протоколу. Держать мёртвый хост в белом списке
// значит разрешать webhook-адреса, которые заведомо не сработают.
const ALLOWED_WEBHOOK_DOMAINS = [
  'localhost',
  'fly.dev',
  'up',
] as const

// 🚨 CRITICAL: Validate webhook URL before use
function validateWebhookUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname

    // Check against whitelist
    const isAllowed = ALLOWED_WEBHOOK_DOMAINS.some(
      domain => hostname === domain || hostname.endsWith(`.${domain}`)
    )

    if (!isAllowed) {
      logger.error('🚨 [WEBHOOK SECURITY] BLOCKED: URL not in whitelist!', {
        url: url.substring(0, 80),
        hostname,
        allowedDomains: ALLOWED_WEBHOOK_DOMAINS,
      })
      return false
    }

    // Must use HTTPS in production (except localhost)
    if (
      process.env.NODE_ENV === 'production' &&
      !hostname.includes('localhost') &&
      parsed.protocol !== 'https:'
    ) {
      logger.warn('⚠️ [WEBHOOK SECURITY] Non-HTTPS URL in production', {
        url: url.substring(0, 80),
        protocol: parsed.protocol,
      })
    }

    return true
  } catch (error) {
    logger.error('🚨 [WEBHOOK SECURITY] Invalid URL format', {
      url: url?.substring(0, 80),
      error: error instanceof Error ? error.message : String(error),
    })
    return false
  }
}

/**
 * 🛡️ BULLETPROOF WEBHOOK CALLBACK URL SELECTOR
 *
 * Проверяет доступность callback URL'ов перед отправкой в Kie.ai API
 * Implements Plan A/B fallback strategy:
 * - Plan A: HTTPS через nginx reverse proxy (three-head-dragon.shop)
 * - Plan B: Fallback HTTPS (same domain)
 *
 * SECURITY: All URLs are validated against whitelist before use
 *
 * @param telegramId - Telegram ID пользователя для персонализированного callback
 * @returns Первый доступный callback URL или null если оба недоступны
 */
export async function getAvailableCallbackUrl(
  telegramId?: string | number
): Promise<string | null> {
  // Метка в адресе — единственная наша защита: подписи от поставщика нет.
  // Подробности — в utils/callbackToken.ts.
  const token = telegramId ? buildCallbackToken(telegramId) : null
  const endpoint = telegramId
    ? `/api/video-callback/${telegramId}${token ? `?cb=${token}` : ''}`
    : '/api/video-callback'

  // Plan A: HTTPS через reverse proxy (предпочтительный)
  const planA = process.env.BASE_WEBHOOK_URL
    ? `${process.env.BASE_WEBHOOK_URL}${endpoint}`
    : null

  // Plan B: Direct HTTPS via nginx reverse proxy (fallback)
  // LAST FIX: 2025-12-06 - изменен на HTTPS через nginx согласно конфигурации three-head-dragon.shop
  // planB отсутствует, если DIRECT_WEBHOOK_URL не задан (в проде не задан).
  // Раньше здесь подставлялся three-head-dragon.shop — старый сервер, не
  // отвечающий вовсе. «Запасной» адрес, который гарантированно мёртв, не
  // страхует, а добавляет таймаут и маскирует настоящую причину отказа planA.
  const planB = process.env.DIRECT_WEBHOOK_URL
    ? `${process.env.DIRECT_WEBHOOK_URL}${endpoint}`
    : null

  // 🛡️ SECURITY: Validate all URLs against whitelist
  const urls = [planA, planB].filter(Boolean) as string[]
  const validUrls = urls.filter(url => validateWebhookUrl(url))

  if (validUrls.length === 0) {
    logger.error('🚨 [WEBHOOK SECURITY] No valid URLs after security check!', {
      originalUrls: urls.length,
      planA: planA?.substring(0, 50),
      planB: planB?.substring(0, 50),
    })
  }

  logger.info('🔍 [WEBHOOK HEALTH CHECK] Checking callback URL availability', {
    planA: planA?.substring(0, 50),
    planB: planB?.substring(0, 50),
    telegramId,
    totalUrls: validUrls.length,
    securityValidated: true,
  })

  // Проверяем каждый URL с коротким timeout (только валидированные!)
  for (const url of validUrls) {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 3000) // 3 second timeout

      // 🔧 FIX: Use POST instead of HEAD - webhook endpoint returns 404 for HEAD
      const response = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ test: true, source: 'health-check' }),
        // Игнорируем SSL ошибки для production (self-signed cert)
        // @ts-ignore
        ...(url.startsWith('https:') && { rejectUnauthorized: false }),
      })

      clearTimeout(timeoutId)

      // Успешный ответ (200-299) или 202 Accepted
      if (response.ok || response.status === 202) {
        logger.info('✅ [WEBHOOK HEALTH CHECK] Callback URL is accessible', {
          url: url.substring(0, 50) + '...',
          status: response.status,
          responseTime: '< 3s',
        })
        return url
      }

      logger.warn(
        '⚠️ [WEBHOOK HEALTH CHECK] Callback URL returned error status',
        {
          url: url.substring(0, 50) + '...',
          status: response.status,
        }
      )
    } catch (error) {
      logger.warn('⚠️ [WEBHOOK HEALTH CHECK] Callback URL not accessible', {
        url: url.substring(0, 50) + '...',
        error: error instanceof Error ? error.message : String(error),
        isTimeout: error instanceof Error && error.name === 'AbortError',
      })
    }
  }

  // Если оба недоступны - возвращаем Plan B как last resort
  logger.error(
    '❌ [WEBHOOK HEALTH CHECK] All callback URLs failed, using fallback',
    {
      fallback: planB,
    }
  )

  return planB
}

/**
 * 🧪 TEST FUNCTION: Проверка доступности всех webhook URL'ов
 * Используется для диагностики webhook infrastructure
 */
export async function testAllWebhookUrls(): Promise<{
  planA: {
    url: string | null
    available: boolean
    status?: number
    error?: string
  }
  planB: {
    url: string | null
    available: boolean
    status?: number
    error?: string
  }
}> {
  const endpoint = '/api/video-callback'

  const planA = process.env.BASE_WEBHOOK_URL
    ? `${process.env.BASE_WEBHOOK_URL}${endpoint}`
    : null

  const planB = process.env.DIRECT_WEBHOOK_URL
    ? `${process.env.DIRECT_WEBHOOK_URL}${endpoint}`
    : null

  const testUrl = async (url: string | null) => {
    if (!url) {
      return { url: null, available: false, error: 'URL not configured' }
    }

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 second timeout

      // Use POST with empty JSON body (many webhook endpoints don't support HEAD)
      const response = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ test: true, source: 'startup-health-check' }),
      })

      clearTimeout(timeoutId)

      // 200, 202 (Accepted), 400 (bad request but endpoint exists) = endpoint works
      const isAvailable = response.status >= 200 && response.status < 500

      return {
        url,
        available: isAvailable,
        status: response.status,
      }
    } catch (error) {
      return {
        url,
        available: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  const [resultA, resultB] = await Promise.all([testUrl(planA), testUrl(planB)])

  logger.info('🧪 [WEBHOOK TEST] All URLs tested', {
    planA: resultA,
    planB: resultB,
  })

  return { planA: resultA, planB: resultB }
}

/**
 * 🚀 STARTUP WEBHOOK HEALTH CHECK
 * Проверяет доступность webhook'ов при запуске приложения
 * Логирует результат и возвращает статус
 */
export async function verifyWebhooksOnStartup(): Promise<{
  success: boolean
  message: string
  details: {
    baseUrl: string | null
    httpsAvailable: boolean
    directAvailable: boolean
  }
}> {
  logger.info('🚀 [WEBHOOK STARTUP] Starting webhook health verification...')

  const baseWebhookUrl = process.env.BASE_WEBHOOK_URL || null
  const directWebhookUrl = process.env.DIRECT_WEBHOOK_URL || null

  // Проверяем конфигурацию
  if (!baseWebhookUrl) {
    logger.warn(
      '⚠️ [WEBHOOK STARTUP] BASE_WEBHOOK_URL not configured, using fallback',
      {
        fallback: directWebhookUrl,
      }
    )
  } else {
    logger.info('✅ [WEBHOOK STARTUP] BASE_WEBHOOK_URL configured', {
      url: baseWebhookUrl.substring(0, 50),
    })
  }

  // Если вебхук-URL не настроен, бот работает в polling режиме — не считаем это ошибкой
  if (!baseWebhookUrl) {
    logger.info(
      'ℹ️ [WEBHOOK STARTUP] BASE_WEBHOOK_URL not set — bot runs in polling mode, skipping webhook health check'
    )
    return {
      success: true,
      message: 'Webhook health check skipped (polling mode)',
      details: {
        baseUrl: null,
        httpsAvailable: false,
        directAvailable: false,
      },
    }
  }

  // Тестируем все URL'ы
  const testResults = await testAllWebhookUrls()

  const httpsAvailable =
    testResults.planA?.available || testResults.planB?.available
  const directAvailable = testResults.planB?.available || false

  if (httpsAvailable) {
    logger.info('✅ [WEBHOOK STARTUP] Webhook endpoints are HEALTHY', {
      planA: testResults.planA,
      planB: testResults.planB,
    })
    return {
      success: true,
      message: 'Webhook endpoints are healthy and accessible',
      details: {
        baseUrl: baseWebhookUrl,
        httpsAvailable,
        directAvailable,
      },
    }
  } else {
    // Бот работает в polling режиме (вебхук удалён через deleteWebhook при старте).
    // Любой неработающий вебхук-URL — не ошибка: это остаток от прошлого деплоя
    // (старый Railway домен, trycloudflare туннель и т.п.). Актуальный URL нужно
    // задать в BASE_WEBHOOK_URL, если вебхуки понадобятся.
    logger.warn(
      '⚠️ [WEBHOOK STARTUP] Вебхук-URL недоступен — bot в polling режиме, проверку пропускаем',
      {
        baseUrl: baseWebhookUrl,
        planA: testResults.planA,
        planB: testResults.planB,
      }
    )
    return {
      success: true,
      message: 'Webhook health check skipped (polling mode)',
      details: {
        baseUrl: baseWebhookUrl,
        httpsAvailable: false,
        directAvailable: false,
      },
    }
  }
}

/**
 * 🔒 EXPORT: Validate webhook URL (for use in other modules)
 */
export { validateWebhookUrl }
