/**
 * 🕉️ GENERATE REELS VIDEOS FUNCTION
 *
 * Третья функция AI Reels Framework
 * Генерирует видео из изображений для AI Reels
 */

import { Inngest } from 'inngest'
import { getBotByName } from '@/core/bot'
import { ReelsSessionManager } from '../utils/ReelsSessionManager'
import type { GenerateVideosEvent, ReelsVideo } from '../types/reelsTypes'

// Создаем локальный экземпляр Inngest (избегаем циклических зависимостей)
const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

/**
 * 🎬 Функция генерации видео для AI Reels
 */
export const generateReelsVideosFunction = inngest.createFunction(
  {
    id: 'generate-reels-videos',
    name: 'Generate AI Reels Videos',
  },
  { event: 'reels/generate-videos' },
  async ({ event, step }) => {
    const startTime = Date.now()

    try {
      console.log(
        `🎬 [AI REELS] Начинаем генерацию видео: ${event.data.session_id}`
      )

      // Шаг 1: Получаем сессию с изображениями
      const session = await step.run('load-session', async () => {
        const loadResult = await ReelsSessionManager.getSession(
          event.data.session_id
        )

        if (!loadResult.success || !loadResult.data) {
          throw new Error(`Сессия ${event.data.session_id} не найдена`)
        }

        return loadResult.data
      })

      // Шаг 2: Генерируем видео из изображений
      const videos = await step.run('generate-videos', async () => {
        const images = event.data.images || session.images || []

        if (!images || images.length === 0) {
          throw new Error('Нет изображений для генерации видео')
        }

        console.log(`🧠 [AI REELS] Генерируем ${images.length} видео`)

        // TODO: Здесь будет интеграция с Runway Gen-3 или другими моделями
        const generatedVideos = await generateMockVideos(
          images,
          event.data.video_model
        )

        console.log(
          `🎬 [AI REELS] Видео сгенерированы: ${generatedVideos.length}`
        )
        return generatedVideos
      })

      // Шаг 3: Сохраняем видео в сессию
      await step.run('save-videos-to-session', async () => {
        const saveResult = await ReelsSessionManager.saveVideos(
          session.session_id,
          videos as unknown as ReelsVideo[]
        )

        if (!saveResult.success) {
          throw new Error(`Ошибка сохранения видео: ${saveResult.error}`)
        }

        console.log('💾 [AI REELS] Видео сохранены в БД')
        return saveResult.data!
      })

      // Шаг 4: Отправляем уведомление клиенту
      await step.run('send-videos-notification', async () => {
        const { bot } = getBotByName(event.data.bot_name)

        if (!bot) {
          throw new Error(`Бот ${event.data.bot_name} не найден`)
        }

        const message = formatVideosMessage(
          videos as unknown as ReelsVideo[],
          session.style,
          session.task_description
        )

        await bot.telegram.sendMessage(event.data.telegram_id, message, {
          parse_mode: 'HTML',
        })

        console.log('📤 [AI REELS] Уведомление о видео отправлено')
      })

      // Шаг 5: Запускаем финальную функцию (склейка видео)
      await step.run('trigger-final-function', async () => {
        await inngest.send({
          name: 'reels/combine-videos',
          data: {
            session_id: session.session_id,
            telegram_id: event.data.telegram_id,
            bot_name: event.data.bot_name,
            videos: videos as unknown as ReelsVideo[],
            music_style: session.style,
            template_id: event.data.template_id || 'default',
          },
        })

        console.log('🔄 [AI REELS] Запущена склейка финального видео')
      })

      const executionTime = (Date.now() - startTime) / 1000

      return {
        success: true,
        session_id: session.session_id,
        videos_count: videos.length,
        execution_time: executionTime,
        message: 'Видео успешно сгенерированы',
      }
    } catch (error) {
      console.error('❌ [AI REELS] Ошибка генерации видео:', error)

      const executionTime = (Date.now() - startTime) / 1000

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Неизвестная ошибка',
        execution_time: executionTime,
      }
    }
  }
)

/**
 * 🎬 Генерация заглушки видео (временно, до интеграции с Runway Gen-3)
 */
async function generateMockVideos(
  images: any[],
  videoModel: string = 'runway-gen3'
): Promise<ReelsVideo[]> {
  // Имитируем время генерации видео (дольше чем изображения)
  await new Promise(resolve => setTimeout(resolve, 5000))

  return images.map((image, index) => ({
    id: `vid_${Date.now()}_${index}`,
    source_image_id: image.id,
    url: `https://sample-videos.com/zip/10/mp4/SampleVideo_360x240_1mb.mp4`, // Заглушка
    duration: 3, // 3 секунды на кадр
    width: 512,
    height: 912, // 9:16 aspect ratio
    fps: 30, // 30 кадров в секунду
    file_size: 1024 * 1024 * 5, // 5MB заглушка
    model_used: videoModel as any,
    generation_time: Math.random() * 30 + 20, // 20-50 секунд
    created_at: new Date(),
  }))
}

/**
 * 💬 Форматирование сообщения с видео для Telegram
 */
function formatVideosMessage(
  videos: ReelsVideo[],
  style: string,
  taskDescription: string
): string {
  const styleEmojis = {
    luxury: '💎',
    fitness: '💪',
    cocoage: '🌿',
    minimal: '⚪',
    dramatic: '🎭',
    cinematic: '🎬',
    fashion: '👗',
    tech: '🚀',
  }

  const emoji = styleEmojis[style] || '🎬'

  return `${emoji} <b>AI REELS ВИДЕО ГОТОВЫ!</b>

📝 <b>Задача:</b> ${taskDescription}
🎨 <b>Стиль:</b> ${style}
🎬 <b>Количество видео:</b> ${videos.length}
⏱️ <b>Общая длительность:</b> ${videos.reduce((sum, v) => sum + v.duration, 0)} сек

✅ <i>Далее видео будут склеены в финальный AI Reels...</i>`
}
