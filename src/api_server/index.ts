import express from 'express'
import healthRouter from './routes/health.routes' // Предполагаем, что этот файл будет создан
import robokassaRouter from './routes/robokassa.routes' // Добавляем маршрут для Robokassa
import { serve } from 'inngest/express'
import { inngest, functions as inngestFunctions } from '../inngest_app/client'
import path from 'path'

// Определяем порт. Берем из process.env.PORT, если есть, иначе 2999.
const PORT = process.env.PORT || '2999'

export function startApiServer(): void {
  const app: any = express()

  // Middleware для парсинга JSON с установленным лимитом в 10MB
  app.use(express.json({ limit: '10mb' }) as any)

  // Простой middleware для логгирования запросов
  app.use((req: any, res: any, next: any) => {
    console.log(`[API] ${new Date().toISOString()} | ${req.method} ${req.url}`)
    next()
  })

  // Регистрируем маршруты для проверки работоспособности
  app.use('/', healthRouter)

  // Регистрируем маршруты для Robokassa webhook
  app.use('/api', robokassaRouter)

  // Интеграция Inngest с API для версии 2.7.2
  // Используем type assertion, чтобы избежать ошибок типизации
  const inngestHandler = serve(inngestFunctions as any) as any
  app.use('/api/inngest', inngestHandler)

  // Маршрут hello world для тестирования
  app.get('/api/hello', (req: any, res: any) => {
    res.status(200).json({
      message: 'Hello from API Server!',
      timestamp: new Date().toISOString(),
    })
  })

  // Маршрут для тестирования Inngest функции hello world
  app.post('/api/test-inngest', async (req: any, res: any) => {
    try {
      // Отправляем тестовое событие в Inngest
      const result = await inngest.send({
        name: 'test/hello.world', // Имя события, на которое слушает наша функция
        data: {
          test: true,
          message: 'Test event from API',
          timestamp: new Date().toISOString(),
        },
      })

      res.status(200).json({
        status: 'success',
        message: 'Inngest test event sent successfully',
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      console.error('Error sending Inngest event:', error)
      res.status(500).json({
        status: 'error',
        message: 'Failed to send Inngest test event',
        error: String(error),
        timestamp: new Date().toISOString(),
      })
    }
  })

  // Полный маршрут для запуска AI Reels с FLUX Kontext
  app.post('/api/reels-full', async (req: any, res: any) => {
    try {
      const {
        telegram_id,
        username,
        bot_name,
        template_id,
        user_photo_url,
        additional_prompt,
        is_ru,
      } = req.body

      // Валидация обязательных параметров
      if (
        !telegram_id ||
        !username ||
        !bot_name ||
        !template_id ||
        !user_photo_url
      ) {
        return res.status(400).json({
          status: 'error',
          message:
            'Missing required parameters: telegram_id, username, bot_name, template_id, user_photo_url',
          timestamp: new Date().toISOString(),
        })
      }

      // Отправляем событие для полной генерации рилсов
      const result = await inngest.send({
        name: 'reels/generate',
        data: {
          telegram_id,
          username,
          bot_name,
          template_id,
          user_photo_url,
          additional_prompt:
            additional_prompt || 'создай кинематографический портрет',
          is_ru: is_ru || true,
        },
      })

      res.status(200).json({
        status: 'success',
        message: 'Full AI Reels generation started successfully',
        result: result,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      console.error('Error starting full reels generation:', error)
      res.status(500).json({
        status: 'error',
        message: 'Failed to start full reels generation',
        error: String(error),
        timestamp: new Date().toISOString(),
      })
    }
  })

  // Тестовый маршрут для запуска генерации рилсов (GET для удобства)
  app.get('/api/test-reels-full', async (req: any, res: any) => {
    try {
      // Отправляем тестовое событие для полной генерации рилсов с РЕАЛЬНЫМИ параметрами
      const result = await inngest.send({
        name: 'reels/generate',
        data: {
          telegram_id: '144022504', // Реальный ID администратора
          username: 'playra_admin', // Реальный username
          bot_name: 'ai_koshey_bot',
          template_id: 'product_advert', // 🛍️ НОВЫЙ ПРОДУКТОВЫЙ TEMPLATE!
          user_photo_url: 'https://picsum.photos/720/1280?random=1', // 🖼️ КРАСИВОЕ ТЕСТОВОЕ ФОТО 9:16
          // ❌ УБРАЛИ brand_logo_url - больше не нужен!
          product_image_url: 'https://picsum.photos/400/400?random=3', // 🛍️ КРАСИВЫЙ ПРОДУКТ 1:1
          product_name: 'COCOAGE Luxury Cream', // 🏷️ НАЗВАНИЕ!
          additional_prompt:
            'Multiple shots. A elegant [model] introduces luxury COCOAGE cream, demonstrating perfect skin transformation.',
          audio_file_path:
            '/Users/playra/999-multibots-telegraf/assets/examples/cocoage/daeneilo   - the weeknd   future - low life (slowed).MP3', // 🎵 МУЗЫКА!
          is_ru: true,
        },
      })

      res.status(200).json({
        status: 'success',
        message: 'Full AI Reels generation test started successfully',
        result: result,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      console.error('Error starting full reels test:', error)
      res.status(500).json({
        status: 'error',
        message: 'Failed to start full reels test',
        error: String(error),
        timestamp: new Date().toISOString(),
      })
    }
  })

  // Тестовый маршрут для простой генерации рилсов (для диагностики)
  app.get('/api/test-reels-simple', async (req: any, res: any) => {
    try {
      // Отправляем простое тестовое событие для AI Reels
      const result = await inngest.send({
        name: 'reels/generate-simple',
        data: {
          telegram_id: '144022504', // Реальный ID администратора
          username: 'playra_admin',
          bot_name: 'ai_koshey_bot',
          template_id: 'test_simple',
          user_photo_url: 'https://picsum.photos/720/1280?random=2', // 🖼️ КРАСИВОЕ ТЕСТОВОЕ ФОТО 9:16
          additional_prompt: 'тестовая генерация простого AI рилса',
          is_ru: true,
        },
      })

      res.status(200).json({
        status: 'success',
        message: 'Simple AI Reels test started successfully',
        result: result,
        timestamp: new Date().toISOString(),
        note: 'This is a simplified test for AI Reels functionality',
      })
    } catch (error) {
      console.error('Error starting simple reels test:', error)
      res.status(500).json({
        status: 'error',
        message: 'Failed to start simple reels test',
        error: String(error),
        timestamp: new Date().toISOString(),
      })
    }
  })

  // Тестовый эндпоинт для демонстрации COCOAGE параметров
  app.get('/api/test-cocoage-demo', async (req, res) => {
    try {
      // Отправляем событие в Inngest для демонстрации
      const eventId = await inngest.send({
        name: 'test/cocoage-demo',
        data: {
          // Можно передать пустой объект - функция использует дефолтные значения
          // Или переопределить любые параметры
          telegram_id: '144022504',
          username: 'demo_user',
        },
      })

      res.json({
        status: 'success',
        message: 'COCOAGE Demo test started successfully',
        eventId,
        timestamp: new Date().toISOString(),
        note: 'Check Inngest Dashboard to see the correct parameters in action!',
      })
    } catch (error) {
      console.error('Error starting COCOAGE demo test:', error)
      res.status(500).json({
        status: 'error',
        message: 'Failed to start COCOAGE demo test',
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  // Статический сервер для assets (чтобы локальные файлы были доступны по HTTP)
  app.use('/assets', express.static(path.join(__dirname, '../../assets')))

  // Обработка 404
  app.use((req: any, res: any) => {
    res.status(404).json({
      status: 'error',
      message: 'Route not found',
      path: req.url,
    })
  })

  // Запускаем сервер на указанном порту
  app.listen(PORT, () => {
    console.log(`[API] Server started on port ${PORT}`)
  })
}

// Если этот файл будет запускаться напрямую (например, для тестов или отдельного инстанса)
// if (require.main === module) {
//   startApiServer();
// }

// Экспортируем функцию для внешнего использования (например, в index.ts)
export default startApiServer
