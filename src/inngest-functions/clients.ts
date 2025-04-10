import { Inngest } from 'inngest'
<<<<<<< HEAD
import { INNGEST_EVENT_KEY } from '@/config'
import fetch, { Response } from 'node-fetch'
import type { RequestInit } from 'node-fetch'
import { Logger as logger } from '@/utils/logger'
// Добавляем лог для проверки инициализации
console.log('🔄 Initializing Inngest client...')
console.log('🔑 INNGEST_EVENT_KEY available:', !!INNGEST_EVENT_KEY)
console.log('🔧 NODE_ENV:', process.env.NODE_ENV)

if (INNGEST_EVENT_KEY) {
  console.log(
    '🔑 INNGEST_EVENT_KEY first 10 chars:',
    INNGEST_EVENT_KEY.substring(0, 10) + '...'
  )
}

// Создаем базовую конфигурацию Inngest - используем конфигурацию, которая работала три дня назад
const inngestConfig: any = {
  id: 'neuro-blogger',
  eventKey: INNGEST_EVENT_KEY || 'development-key',
}

// Для разработки настраиваем оба необходимых URL
if (process.env.NODE_ENV === 'development') {
  // baseUrl - для обработки функций через API сервер (в соответствии с документацией)
  inngestConfig.baseUrl = 'http://localhost:2999/api/inngest'

  // eventKey всегда должен быть доступен
  if (!inngestConfig.eventKey) {
    inngestConfig.eventKey = 'dev-key'
  }

  // Настраиваем дополнительный URL для отправки событий через Inngest CLI Dev Server
  inngestConfig.fetch = async (url: string, init: RequestInit) => {
    try {
      // Более подробное логирование для всех запросов Inngest
      const requestId = new Date().getTime().toString()
      logger.info('🔄 Inngest запрос', {
        description: 'Inngest request',
        request_id: requestId,
        url,
        method: init.method,
        headers: JSON.stringify(init.headers),
        body_size: init.body
          ? typeof init.body === 'string'
            ? init.body.length
            : 'not-string'
          : 0,
        timestamp: new Date().toISOString(),
      })

      // Если это отправка события (событие начинается с /e/),
      // то перенаправляем на Inngest Dev Server
      if (url.includes('/e/')) {
        // По документации Inngest, Dev Server слушает на порту 8288
        // Эндпоинт для отправки событий: /e/[key]
        // https://www.inngest.com/docs/dev-server
        const devKey = inngestConfig.eventKey || 'dev-key'
        const devServerUrl = `http://localhost:8288/e/${devKey}`

        const requestBody = init.body
          ? typeof init.body === 'string'
            ? JSON.parse(init.body)
            : '(не строка)'
          : '(пустое тело)'

        logger.info('🚀 Отправка события в Inngest', {
          description: 'Sending event to Inngest',
          request_id: requestId,
          originalUrl: url,
          redirectUrl: devServerUrl,
          method: init.method,
          eventName: requestBody.name || 'unknown',
          eventId: requestBody.id || 'no-id',
          requestBody: JSON.stringify(requestBody).substring(0, 200),
          timestamp: new Date().toISOString(),
        })

        try {
          logger.info('📤 Выполнение запроса', {
            description: 'Executing request',
            request_id: requestId,
            url: devServerUrl,
            timestamp: new Date().toISOString(),
          })

          const response = await fetch(devServerUrl, init)

          const responseStatus = response.status
          const responseText = await response.text()

          logger.info('✅ Ответ от Inngest Dev Server получен', {
            description: 'Response received from Inngest Dev Server',
            request_id: requestId,
            url: devServerUrl,
            status: responseStatus,
            responseBody:
              responseText.substring(0, 200) +
              (responseText.length > 200 ? '...' : ''),
            timestamp: new Date().toISOString(),
          })

          // Создаем новый Response объект, так как оригинальный уже был "использован" при чтении текста
          return new Response(responseText, {
            status: responseStatus,
            headers: response.headers,
          })
        } catch (err) {
          logger.error('❌ Ошибка при отправке события в Inngest Dev Server', {
            description: 'Error sending event to Inngest Dev Server',
            request_id: requestId,
            url: devServerUrl,
            error: err instanceof Error ? err.message : 'Unknown error',
            stack: err instanceof Error ? err.stack : undefined,
            timestamp: new Date().toISOString(),
          })

          // Пробуем альтернативный URL - вдруг порт другой
          try {
            logger.info('🔄 Попытка использования альтернативного URL', {
              description: 'Trying alternative URL',
              request_id: requestId,
              url: `http://localhost:2999/api/inngest/e`,
              timestamp: new Date().toISOString(),
            })

            const altResponse = await fetch(
              `http://localhost:2999/api/inngest/e`,
              init
            )
            const altResponseText = await altResponse.text()

            logger.info('✅ Ответ от альтернативного URL получен', {
              description: 'Response received from alternative URL',
              request_id: requestId,
              status: altResponse.status,
              responseBody:
                altResponseText.substring(0, 200) +
                (altResponseText.length > 200 ? '...' : ''),
              timestamp: new Date().toISOString(),
            })

            return new Response(altResponseText, {
              status: altResponse.status,
              headers: altResponse.headers,
            })
          } catch (altErr) {
            logger.error('❌ Ошибка при отправке на альтернативный URL', {
              description: 'Error sending to alternative URL',
              request_id: requestId,
              error: altErr instanceof Error ? altErr.message : 'Unknown error',
              timestamp: new Date().toISOString(),
            })
          }

          throw err
        }
      }

      // Для всех остальных запросов используем стандартный URL
      logger.info('🔍 Стандартный запрос Inngest', {
        description: 'Standard Inngest request',
        url,
        method: init.method,
        timestamp: new Date().toISOString(),
      })

      const response = await fetch(url, init)

      logger.info('✓ Стандартный ответ получен', {
        description: 'Standard response received',
        status: response.status,
        timestamp: new Date().toISOString(),
      })

      return response
    } catch (error) {
      logger.error('❌ Ошибка при отправке запроса Inngest', {
        description: 'Error sending Inngest request',
        possibleUrls: [
          'http://localhost:2999/api/inngest/event',
          'http://localhost:2999/api/inngest/e',
        ],
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })

      // Пробрасываем ошибку дальше
      throw error
    }
  }
}

// Создаем экземпляр с нужной конфигурацией
export const inngest = new Inngest(inngestConfig)

// Проверка экспорта
console.log('✅ Inngest client created:', !!inngest)
console.log(
  '⚙️ Inngest config:',
  JSON.stringify({
    id: inngestConfig.id,
    eventKey: inngestConfig.eventKey ? '***' : undefined,
    baseUrl: inngestConfig.baseUrl,
    customFetch: !!inngestConfig.fetch,
  })
)

// Экспорт функций напрямую из этого файла
=======
import { INNGEST_EVENT_KEY, INNGEST_URL } from '@/config'
import axios from 'axios'
import { logger } from '@/utils/logger'

logger.info('🚀 Инициализация Inngest клиента:', {
  description: 'Initializing Inngest client',
  hasEventKey: !!INNGEST_EVENT_KEY,
  hasUrl: !!INNGEST_URL,
  nodeEnv: process.env.NODE_ENV,
})

const createInngestClient = () => {
  const config = {
    id: process.env.NODE_ENV === 'test' ? 'test-client' : 'neuro-blogger',
    eventKey: INNGEST_EVENT_KEY || 'development-key',
    // В режиме разработки используем локальный URL
    baseUrl:
      process.env.NODE_ENV === 'development'
        ? 'http://localhost:8288'
        : INNGEST_URL || 'https://api.inngest.com',
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        const url = typeof input === 'string' ? input : input.toString()

        // Разрешаем как локальные URL для разработки, так и production URL
        const allowedUrls = ['http://localhost:8288', 'https://api.inngest.com']
        const isAllowedUrl = allowedUrls.some(allowed =>
          url.startsWith(allowed)
        )

        if (!isAllowedUrl) {
          logger.warn('⚠️ Попытка доступа к неразрешенному URL:', {
            description: 'Attempt to access unauthorized URL',
            url: url.split('?')[0],
          })
          throw new Error('Invalid Inngest API URL')
        }

        // Добавляем логирование запроса
        logger.info('🚀 Отправка запроса в Inngest:', {
          description: 'Sending request to Inngest',
          method: init?.method || 'GET',
          url: url.split('?')[0],
          hasBody: !!init?.body,
        })

        const response = await axios({
          method: init?.method || 'GET',
          url,
          data: init?.body,
          headers: {
            ...(init?.headers as any),
            'x-inngest-event-key': INNGEST_EVENT_KEY,
          },
          timeout: 30000,
        })

        logger.info('✅ Inngest запрос выполнен успешно:', {
          description: 'Inngest request successful',
          status: response.status,
          method: init?.method || 'GET',
          url: url.split('?')[0],
        })

        return {
          ok: response.status >= 200 && response.status < 300,
          status: response.status,
          json: async () => response.data,
        } as Response
      } catch (error) {
        logger.error('❌ Ошибка Inngest fetch:', {
          description: 'Inngest fetch error',
          error: error instanceof Error ? error.message : String(error),
          url:
            typeof input === 'string'
              ? input.split('?')[0]
              : input.toString().split('?')[0],
        })
        throw error
      }
    },
  }
  return new Inngest(config)
}

export const inngest: Inngest = createInngestClient()

logger.info('✅ Inngest клиент создан:', {
  description: 'Inngest client created',
  isInitialized: !!inngest,
  baseUrl:
    process.env.NODE_ENV === 'development'
      ? 'http://localhost:8288'
      : INNGEST_URL || 'https://api.inngest.com',
})

>>>>>>> feature/digital-avatar-body-tests
export const functions = []

// ВАЖНО: Не импортируем функции здесь напрямую, чтобы избежать циклических зависимостей
// Функции будут импортированы в serve.ts
