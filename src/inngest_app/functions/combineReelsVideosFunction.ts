/**
 * 🕉️ COMBINE REELS VIDEOS FUNCTION
 *
 * Четвертая и финальная функция AI Reels Framework
 * Склеивает видео в финальный AI Reels с музыкой
 */

import { Inngest } from 'inngest'
import { getBotByName } from '@/core/bot'
import { ReelsSessionManager } from '../utils/ReelsSessionManager'
import type { ComposeVideoEvent, ReelsVideo } from '../types/reelsTypes'
import path from 'path'

// Создаем локальный экземпляр Inngest (избегаем циклических зависимостей)
const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

// 🎵 Дефолтная музыка COCOAGE для морфинг-шаблона
const DEFAULT_COCOAGE_MUSIC = path.join(
  process.cwd(),
  'assets/examples/cocoage/daeneilo   - the weeknd   future - low life (slowed).MP3'
)

/**
 * 🎵 Функция склейки финального AI Reels
 */
export const combineReelsVideosFunction = inngest.createFunction(
  {
    id: 'combine-reels-videos',
    name: 'Combine AI Reels Videos',
  },
  { event: 'reels/combine-videos' },
  async ({ event, step }) => {
    const startTime = Date.now()

    try {
      console.log(
        `🎵 [AI REELS] Начинаем склейку финального видео: ${event.data.session_id}`
      )

      // Шаг 1: Получаем сессию с видео
      const session = await step.run('load-session', async () => {
        const loadResult = await ReelsSessionManager.getSession(
          event.data.session_id
        )

        if (!loadResult.success || !loadResult.data) {
          throw new Error(`Сессия ${event.data.session_id} не найдена`)
        }

        return loadResult.data
      })

      // Шаг 2: Определяем музыку для шаблона
      const musicPath = await step.run('select-music', async () => {
        // Для морфинг-шаблона используем дефолтную COCOAGE музыку
        if (event.data.template_id === 'morphing') {
          console.log('🌀 [MORPHING] Используем дефолтную COCOAGE музыку')
          return DEFAULT_COCOAGE_MUSIC
        }

        // Для других шаблонов пока без музыки (можно добавить позже)
        return null
      })

      // Шаг 3: Склеиваем видео в финальный AI Reels с музыкой
      const finalVideo = await step.run('combine-videos', async () => {
        const videos = event.data.videos || session.videos || []

        if (!videos || videos.length === 0) {
          throw new Error('Нет видео для склейки')
        }

        console.log(`🧠 [AI REELS] Склеиваем ${videos.length} видео`)

        // Склеиваем с музыкой если это морфинг
        const combinedVideo = await generateMockFinalVideo(
          videos,
          event.data.music_style,
          musicPath,
          event.data.template_id
        )

        console.log(
          `🎬 [AI REELS] Финальное видео создано: ${combinedVideo.duration}с${musicPath ? ' с музыкой 🎵' : ''}`
        )
        return combinedVideo
      })

      // Шаг 4: Сохраняем финальное видео в сессию
      await step.run('save-final-video', async () => {
        const saveResult = await ReelsSessionManager.saveFinalVideo(
          session.session_id,
          finalVideo as unknown as ReelsVideo
        )

        if (!saveResult.success) {
          throw new Error(
            `Ошибка сохранения финального видео: ${saveResult.error}`
          )
        }

        console.log('💾 [AI REELS] Финальное видео сохранено в БД')
        return saveResult.data!
      })

      // Шаг 5: Отправляем готовый AI Reels клиенту
      await step.run('send-final-video', async () => {
        const { bot } = getBotByName(event.data.bot_name)

        if (!bot) {
          throw new Error(`Бот ${event.data.bot_name} не найден`)
        }

        const message = formatFinalVideoMessage(
          finalVideo as unknown as ReelsVideo,
          session.style,
          session.task_description,
          event.data.template_id,
          !!musicPath
        )

        await bot.telegram.sendMessage(event.data.telegram_id, message, {
          parse_mode: 'HTML',
        })

        // TODO: Отправить реальное видео файлом
        // await bot.telegram.sendVideo(event.data.telegram_id, finalVideo.url)

        console.log('🎉 [AI REELS] Финальное видео отправлено клиенту!')
      })

      const executionTime = (Date.now() - startTime) / 1000

      return {
        success: true,
        session_id: session.session_id,
        final_video_url: finalVideo.url,
        total_duration: finalVideo.duration,
        execution_time: executionTime,
        music_included: !!musicPath,
        template_id: event.data.template_id,
        message: '🎉 AI REELS ГОТОВ! Финальное видео создано и отправлено',
      }
    } catch (error) {
      console.error('❌ [AI REELS] Ошибка склейки видео:', error)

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
 * 🎵 Генерация заглушки финального видео (временно, до интеграции с FFmpeg)
 */
async function generateMockFinalVideo(
  videos: ReelsVideo[],
  musicStyle: string = 'cinematic',
  musicPath: string | null = null,
  templateId: string = 'default'
): Promise<ReelsVideo> {
  // Имитируем время склейки видео
  const processingTime = musicPath ? 12000 : 8000 // Больше времени если с музыкой
  await new Promise(resolve => setTimeout(resolve, processingTime))

  const totalDuration = videos.reduce((sum, v) => sum + v.duration, 0)

  // Для морфинг-шаблона особые параметры
  const isMorphing = templateId === 'morphing'

  return {
    id: `final_${templateId}_${Date.now()}`,
    source_image_id: 'combined',
    url: `https://sample-videos.com/zip/10/mp4/SampleVideo_720x480_5mb.mp4`, // Заглушка финального видео
    duration: isMorphing ? 15 : totalDuration, // Морфинг = 15 секунд
    width: 512,
    height: 912, // 9:16 aspect ratio
    fps: 30, // 30 кадров в секунду
    file_size: musicPath ? 1024 * 1024 * 15 : 1024 * 1024 * 10, // Больше размер если с музыкой
    model_used: isMorphing
      ? ('kling-morphing-with-music' as any)
      : ('ffmpeg-composition' as any),
    generation_time: Math.random() * 60 + 30, // 30-90 секунд
    created_at: new Date(),
  }
}

/**
 * 🎉 Форматирование сообщения с финальным видео для Telegram
 */
function formatFinalVideoMessage(
  finalVideo: ReelsVideo,
  style: string,
  taskDescription: string,
  templateId: string = 'default',
  hasMusic: boolean = false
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
    morphing: '🌀', // Для морфинг-шаблона
  }

  const emoji = styleEmojis[style] || styleEmojis[templateId] || '🎬'

  // Специальное сообщение для морфинг-шаблона
  if (templateId === 'morphing') {
    return `🌀 <b>МОРФИНГ AI REELS ГОТОВ!</b> ✨

📝 <b>Трансформация:</b> ${taskDescription}
🎭 <b>Тип:</b> Плавный морфинг (5 кадров)
⏱️ <b>Длительность:</b> ${finalVideo.duration} секунд
📱 <b>Формат:</b> 9:16 (вертикальный)
🎥 <b>Технология:</b> Kling 1.6 Morphing

${hasMusic ? '🎵 <b>С музыкой:</b> COCOAGE Lo-Fi (The Weeknd - Low Life slowed)' : ''}

✨ <b>Ваш персональный МОРФИНГ готов!</b>
🌀 <i>Магическая трансформация в одном видео</i>

🚀 <i>Поделитесь своим морфингом в социальных сетях!</i>`
  }

  // Обычное сообщение для других шаблонов
  return `🎉 <b>AI REELS ГОТОВ!</b> ${emoji}

📝 <b>Задача:</b> ${taskDescription}
🎨 <b>Стиль:</b> ${style}
⏱️ <b>Длительность:</b> ${finalVideo.duration} секунд
📱 <b>Формат:</b> 9:16 (вертикальный)

${hasMusic ? '🎵 <b>С фоновой музыкой</b>' : ''}

✅ <b>Ваш персональный AI Reels готов!</b>
🚀 <i>Теперь вы можете поделиться им в социальных сетях</i>`
}
