/**
 * 🕉️ GENERATE REELS IMAGES FUNCTION
 *
 * Вторая функция AI Reels Framework
 * Генерирует изображения из промптов для AI Reels
 */

import { Inngest } from 'inngest'
import { getBotByName } from '@/core/bot'
import { ReelsSessionManager } from '../utils/ReelsSessionManager'
import type { GenerateImagesEvent, ReelsImage } from '../types/reelsTypes'

// Создаем локальный экземпляр Inngest (избегаем циклических зависимостей)
const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

/**
 * 🎨 Функция генерации изображений для AI Reels
 */
export const generateReelsImagesFunction = inngest.createFunction(
  {
    id: 'generate-reels-images',
    name: 'Generate AI Reels Images',
  },
  { event: 'reels/generate-images' },
  async ({ event, step }) => {
    const startTime = Date.now()

    try {
      console.log('🎨 [AI REELS] Начинаем генерацию изображений...', {
        session_id: event.data.session_id,
        prompts_count: event.data.prompts?.length || 0,
        image_model: event.data.image_model,
      })

      // Шаг 1: Получаем сессию из базы данных
      const session = await step.run('load-session', async () => {
        const loadResult = await ReelsSessionManager.getSession(
          event.data.session_id
        )

        if (!loadResult.success || !loadResult.data) {
          throw new Error(`Сессия ${event.data.session_id} не найдена`)
        }

        console.log('📂 [AI REELS] Сессия загружена:', {
          session_id: loadResult.data.session_id,
          status: loadResult.data.status,
          prompts_count: loadResult.data.prompts?.length || 0,
        })

        return loadResult.data
      })

      // Шаг 2: Генерируем изображения из промптов
      const images = await step.run('generate-images', async () => {
        const prompts = event.data.prompts || session.prompts || []

        if (!prompts || prompts.length === 0) {
          throw new Error('Нет промптов для генерации изображений')
        }

        console.log('🧠 [AI REELS] Генерируем изображения...', {
          prompts_count: prompts.length,
          image_model: event.data.image_model,
        })

        // TODO: Здесь будет интеграция с FLUX Kontext или другими моделями
        // Пока возвращаем заглушку
        const generatedImages = await generateMockImages(
          prompts,
          event.data.image_model
        )

        console.log(
          '🎨 [AI REELS] Изображения сгенерированы:',
          generatedImages.length
        )
        return generatedImages
      })

      // Шаг 3: Сохраняем изображения в сессию
      await step.run('save-images-to-session', async () => {
        const saveResult = await ReelsSessionManager.saveImages(
          session.session_id,
          images as unknown as ReelsImage[] // Приводим через unknown для Inngest совместимости
        )

        if (!saveResult.success) {
          throw new Error(`Ошибка сохранения изображений: ${saveResult.error}`)
        }

        console.log('💾 [AI REELS] Изображения сохранены в БД')
        return saveResult.data!
      })

      // Шаг 4: Отправляем изображения клиенту в Telegram
      await step.run('send-images-to-client', async () => {
        const { bot } = getBotByName(event.data.bot_name)

        if (!bot) {
          throw new Error(`Бот ${event.data.bot_name} не найден`)
        }

        // Отправляем сообщение о готовности изображений
        const message = formatImagesMessage(
          images as unknown as ReelsImage[], // Приводим через unknown для Inngest совместимости
          session.style,
          session.task_description
        )

        await bot.telegram.sendMessage(event.data.telegram_id, message, {
          parse_mode: 'HTML',
        })

        // Отправляем каждое изображение (пока заглушки)
        for (let i = 0; i < Math.min(images.length, 3); i++) {
          const image = images[i]
          await bot.telegram.sendMessage(
            event.data.telegram_id,
            `🖼️ Изображение ${i + 1}: ${image.prompt.substring(0, 100)}...`
          )
        }

        console.log('📤 [AI REELS] Изображения отправлены клиенту')
      })

      // Шаг 5: Запускаем следующую функцию (генерацию видео)
      await step.run('trigger-next-function', async () => {
        await inngest.send({
          name: 'reels/generate-videos',
          data: {
            session_id: session.session_id,
            telegram_id: event.data.telegram_id,
            bot_name: event.data.bot_name,
            images: images as unknown as ReelsImage[], // Приводим через unknown для Inngest совместимости
            video_model: 'runway-gen3', // По умолчанию используем Runway Gen-3
            template_id: event.data.template_id || 'default', // Передаем template_id по цепочке
          },
        })

        console.log('🔄 [AI REELS] Запущена генерация видео')
      })

      const executionTime = (Date.now() - startTime) / 1000

      return {
        success: true,
        session_id: session.session_id,
        images_count: images.length,
        execution_time: executionTime,
        message: 'Изображения успешно сгенерированы и отправлены клиенту',
      }
    } catch (error) {
      console.error('❌ [AI REELS] Ошибка генерации изображений:', error)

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
 * 🎨 Генерация заглушки изображений (временно, до интеграции с FLUX Kontext)
 */
async function generateMockImages(
  prompts: string[],
  imageModel: string = 'flux-kontext'
): Promise<ReelsImage[]> {
  // Имитируем время генерации
  await new Promise(resolve => setTimeout(resolve, 2000))

  return prompts.map((prompt, index) => ({
    id: `img_${Date.now()}_${index}`,
    prompt: prompt,
    url: `https://placeholder.com/512x912/8B5CF6/FFFFFF?text=Frame+${index + 1}`, // Заглушка
    width: 512,
    height: 912, // 9:16 aspect ratio
    model_used: imageModel as any, // Приводим к типу ImageModel
    generation_time: Math.random() * 10 + 5, // 5-15 секунд
    created_at: new Date(),
  }))
}

/**
 * 💬 Форматирование сообщения с изображениями для Telegram
 */
function formatImagesMessage(
  images: ReelsImage[],
  style: string,
  taskDescription: string
): string {
  return `🎨 <b>AI REELS ИЗОБРАЖЕНИЯ ГОТОВЫ!</b>

📝 <b>Задача:</b> ${taskDescription}
🎨 <b>Стиль:</b> ${style}
🖼️ <b>Количество изображений:</b> ${images.length}

🎬 <b>ИЗОБРАЖЕНИЯ СГЕНЕРИРОВАНЫ:</b>

${images
  .map((img, index) => `Кадр ${index + 1}: ${img.prompt.substring(0, 80)}...`)
  .join('\n\n')}

✅ <b>Далее будут созданы видео из этих изображений..</b>`
}
