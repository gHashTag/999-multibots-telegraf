import { Inngest } from 'inngest'
import { ReelsSessionManager } from '../utils/ReelsSessionManager'
import { sendMessageToTelegram } from '../utils/telegramNotifier'
import type { ReelsImage, ReelsVideo } from '../types/reelsTypes'
import { generateFluxKontextForInngest } from '@/services/generateFluxKontext'
import Replicate from 'replicate'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'

// Создаем локальный экземпляр Inngest (избегаем циклических зависимостей)
const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

/**
 * 🌀 Inngest функция для генерации МОРФИНГ релсов - ШАГ 1: ТОЛЬКО ПРОМПТЫ
 *
 * Новая логика пошагового согласования:
 * 1. Создает сессию
 * 2. Генерирует 5 промптов для морфинга
 * 3. Сохраняет промпты в БД
 * 4. Отправляет промпты пользователю на согласование
 * 5. ОСТАНАВЛИВАЕТСЯ и ждет подтверждения
 */
export const generateReelsMorphingFunction = inngest.createFunction(
  {
    id: 'generate-reels-morphing-prompts',
    name: 'Generate Reels Morphing Prompts',
  },
  { event: 'reels/generate-morphing-prompts' },
  async ({ event, step }) => {
    const {
      telegram_id,
      username,
      bot_name,
      template_id,
      user_photo_url,
      additional_prompt,
      is_ru,
      morphing_mode = true,
      total_frames = 5,
    } = event.data

    console.log('🌀 Starting MORPHING prompts generation', {
      telegram_id,
      username,
      template_id,
      morphing_mode,
      total_frames,
    })

    // Шаг 1: Создаем сессию для морфинга
    const sessionId = await step.run('create-morphing-session', async () => {
      const session = await ReelsSessionManager.createSession({
        telegram_id: telegram_id.toString(),
        bot_name,
        task_description: `Morphing transformation: ${additional_prompt}`,
        style: 'cinematic',
        aspect_ratio: '9:16',
        prompts_count: 5,
      })

      if (!session.success || !session.session_id) {
        throw new Error(`Failed to create morphing session: ${session.error}`)
      }

      return session.session_id
    })

    // Шаг 2: Генерируем промпты для 5 кадров морфинга
    const morphingPrompts = await step.run(
      'generate-morphing-prompts',
      async () => {
        const prompts = []

        for (let i = 1; i <= 5; i++) {
          let framePrompt = ''

          if (i === 1) {
            framePrompt = `Beautiful woman with natural makeup, base look, front facing portrait, ${additional_prompt}`
          } else if (i === 2) {
            framePrompt = `Same woman with slightly enhanced makeup, subtle style change, front facing portrait, ${additional_prompt}`
          } else if (i === 3) {
            framePrompt = `Same woman with noticeable makeup transformation, style evolution, front facing portrait, ${additional_prompt}`
          } else if (i === 4) {
            framePrompt = `Same woman with dramatic makeup change, significant style shift, front facing portrait, ${additional_prompt}`
          } else {
            framePrompt = `Same woman with complete style transformation, final glamorous look, front facing portrait, ${additional_prompt}`
          }

          // Добавляем консистентность для морфинга
          framePrompt +=
            ', consistent character positioning, same model identity, stable lighting setup, morphing ready, professional studio photography, 4K quality'

          prompts.push(framePrompt)
        }

        console.log('🌀 Generated morphing prompts', {
          session_id: sessionId,
          prompts_count: prompts.length,
          telegram_id,
        })

        return prompts
      }
    )

    // Шаг 3: Сохраняем промпты в сессию
    await step.run('save-morphing-prompts', async () => {
      const saveResult = await ReelsSessionManager.savePrompts(
        sessionId,
        morphingPrompts
      )

      if (!saveResult.success) {
        throw new Error(`Failed to save morphing prompts: ${saveResult.error}`)
      }

      console.log('💾 [MORPHING] Промпты сохранены в сессию', {
        session_id: sessionId,
        prompts_count: morphingPrompts.length,
      })

      return saveResult.data
    })

    // Шаг 4: Отправляем промпты пользователю для согласования
    await step.run('send-prompts-for-approval', async () => {
      const promptsText = morphingPrompts
        .map((prompt, index) => {
          const frameNumber = index + 1
          const frameTitle = is_ru
            ? frameNumber === 1
              ? 'Базовый образ'
              : frameNumber === 2
                ? 'Тонкие изменения'
                : frameNumber === 3
                  ? 'Средние изменения'
                  : frameNumber === 4
                    ? 'Драматические изменения'
                    : 'Финальный образ'
            : frameNumber === 1
              ? 'Base look'
              : frameNumber === 2
                ? 'Subtle changes'
                : frameNumber === 3
                  ? 'Medium changes'
                  : frameNumber === 4
                    ? 'Dramatic changes'
                    : 'Final look'

          return `${frameNumber}️⃣ **${frameTitle}**\n${prompt.slice(0, 100)}...`
        })
        .join('\n\n')

      const message = is_ru
        ? `🎨 **ПРОМПТЫ ДЛЯ МОРФИНГА СОЗДАНЫ**\n\n🌀 **Сессия:** ${sessionId}\n\n📝 **5 промптов для генерации:**\n\n${promptsText}\n\n**Согласовываете эти промпты?**`
        : `🎨 **MORPHING PROMPTS CREATED**\n\n🌀 **Session:** ${sessionId}\n\n📝 **5 prompts for generation:**\n\n${promptsText}\n\n**Do you approve these prompts?**`

      await sendMessageToTelegram({
        bot_name,
        telegram_id: telegram_id.toString(),
        message,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: is_ru ? '✅ Согласовать промпты' : '✅ Approve prompts',
                callback_data: `approve_morphing_prompts_${sessionId}`,
              },
              {
                text: is_ru ? '❌ Изменить' : '❌ Change',
                callback_data: `reject_morphing_prompts_${sessionId}`,
              },
            ],
            [
              {
                text: is_ru ? '🏠 Главное меню' : '🏠 Main Menu',
                callback_data: 'go_main_menu',
              },
            ],
          ],
        },
      })

      console.log('📤 [MORPHING] Промпты отправлены для согласования', {
        session_id: sessionId,
        telegram_id,
      })
    })

    return {
      success: true,
      session_id: sessionId,
      step: 'prompts_approval_pending',
      morphing_prompts: morphingPrompts,
      message: 'MORPHING prompts generated and sent for approval',
    }
  }
)

/**
 * 🎨 Inngest функция для генерации изображений - ШАГ 2: ТОЛЬКО ИЗОБРАЖЕНИЯ
 */
export const generateReelsMorphingImagesFunction = inngest.createFunction(
  {
    id: 'generate-reels-morphing-images',
    name: 'Generate Reels Morphing Images',
  },
  { event: 'reels/generate-morphing-images' },
  async ({ event, step }) => {
    const { session_id, telegram_id, bot_name, user_photo_url, is_ru } =
      event.data

    console.log('🎨 Starting MORPHING images generation', {
      session_id,
      telegram_id,
    })

    // Загружаем сессию и промпты
    const session = await step.run('load-session', async () => {
      const result = await ReelsSessionManager.getSession(session_id)
      if (!result.success) {
        throw new Error(`Failed to load session: ${result.error}`)
      }
      return result.data
    })

    // Генерируем изображения
    const images = await step.run('generate-images', async () => {
      console.log('🧠 [MORPHING] Генерируем изображения...', {
        prompts_count: session.prompts?.length || 0,
        session_id,
      })

      // Реальная генерация изображений через FLUX Kontext
      const generatedImages: ReelsImage[] = []

      if (!session.prompts || session.prompts.length === 0) {
        throw new Error('No prompts found in session')
      }

      for (let i = 0; i < session.prompts.length; i++) {
        const prompt = session.prompts[i]

        console.log(
          `🎨 [MORPHING] Генерируем изображение ${i + 1}/${session.prompts.length}`,
          {
            prompt: prompt.slice(0, 100) + '...',
          }
        )

        const result = await generateFluxKontextForInngest({
          prompt,
          inputImageUrl: user_photo_url,
          modelType: 'pro',
          telegram_id: telegram_id.toString(),
          username: telegram_id.toString(),
          is_ru: is_ru || false,
        })

        if (!result.success || !result.image_url) {
          throw new Error(`Failed to generate image ${i + 1}: ${result.error}`)
        }

        generatedImages.push({
          id: `img_${Date.now()}_${i}`,
          url: result.image_url,
          prompt: prompt,
          width: 512,
          height: 912,
          model_used: 'flux-kontext' as const,
          generation_time: 30,
          created_at: new Date(),
        })

        console.log(`✅ [MORPHING] Изображение ${i + 1} сгенерировано`, {
          image_url: result.image_url.slice(0, 50) + '...',
        })
      }

      console.log(
        '🎨 [MORPHING] Все изображения сгенерированы:',
        generatedImages.length
      )
      return generatedImages
    })

    // Сохраняем изображения
    await step.run('save-images', async () => {
      const saveResult = await ReelsSessionManager.saveImages(
        session_id,
        images as unknown as ReelsImage[]
      )

      if (!saveResult.success) {
        throw new Error(`Failed to save images: ${saveResult.error}`)
      }

      console.log('💾 [MORPHING] Изображения сохранены в БД')
    })

    // Отправляем изображения для согласования
    await step.run('send-images-for-approval', async () => {
      const message = is_ru
        ? `🎨 **ИЗОБРАЖЕНИЯ ДЛЯ МОРФИНГА СОЗДАНЫ**\n\n🌀 **Сессия:** ${session_id}\n\n📸 **5 изображений готовы к морфингу:**\n\n${images.map((_, i) => `${i + 1}️⃣ Кадр ${i + 1}`).join('\n')}\n\n**Согласовываете эти изображения?**`
        : `🎨 **MORPHING IMAGES CREATED**\n\n🌀 **Session:** ${session_id}\n\n📸 **5 images ready for morphing:**\n\n${images.map((_, i) => `${i + 1}️⃣ Frame ${i + 1}`).join('\n')}\n\n**Do you approve these images?**`

      await sendMessageToTelegram({
        bot_name,
        telegram_id: telegram_id.toString(),
        message,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: is_ru
                  ? '✅ Согласовать изображения'
                  : '✅ Approve images',
                callback_data: `approve_morphing_images_${session_id}`,
              },
              {
                text: is_ru ? '❌ Пересоздать' : '❌ Recreate',
                callback_data: `reject_morphing_images_${session_id}`,
              },
            ],
            [
              {
                text: is_ru ? '🏠 Главное меню' : '🏠 Main Menu',
                callback_data: 'go_main_menu',
              },
            ],
          ],
        },
      })

      // Отправляем каждое изображение
      for (const image of images) {
        await sendMessageToTelegram({
          bot_name,
          telegram_id: telegram_id.toString(),
          photo: image.url,
          caption: is_ru
            ? `🎨 Кадр ${images.indexOf(image) + 1}`
            : `🎨 Frame ${images.indexOf(image) + 1}`,
        })
      }

      console.log('📤 [MORPHING] Изображения отправлены для согласования')
    })

    return {
      success: true,
      session_id,
      step: 'images_approval_pending',
      images_count: images.length,
      message: 'MORPHING images generated and sent for approval',
    }
  }
)

/**
 * 🎬 Inngest функция для генерации финального видео - ШАГ 3: ФИНАЛЬНОЕ ВИДЕО
 */
export const generateReelsMorphingVideoFunction = inngest.createFunction(
  {
    id: 'generate-reels-morphing-video',
    name: 'Generate Reels Morphing Video',
  },
  { event: 'reels/generate-morphing-video' },
  async ({ event, step }) => {
    const { session_id, telegram_id, bot_name, is_ru } = event.data

    console.log('🎬 Starting MORPHING video generation', {
      session_id,
      telegram_id,
    })

    // Загружаем сессию с изображениями
    const session = await step.run('load-session-with-images', async () => {
      const result = await ReelsSessionManager.getSession(session_id)
      if (!result.success) {
        throw new Error(`Failed to load session: ${result.error}`)
      }
      return result.data
    })

    // Создаем финальное морфинг-видео
    const finalVideo = await step.run('create-morphing-video', async () => {
      console.log(
        '🧠 [MORPHING] Создаем финальное видео с плавными переходами...',
        {
          images_count: session.images?.length || 0,
          session_id,
        }
      )

      if (!session.images || session.images.length < 2) {
        throw new Error('Need at least 2 images for morphing')
      }

      // Используем первое и последнее изображение для морфинга
      const firstImage = session.images[0]
      const lastImage = session.images[session.images.length - 1]

      console.log(
        '🎬 [MORPHING] Генерируем морфинг-видео через Kling v1.6 Pro',
        {
          first_image: firstImage.url.slice(0, 50) + '...',
          last_image: lastImage.url.slice(0, 50) + '...',
        }
      )

      // Настройка Replicate
      const replicate = new Replicate({
        auth: process.env.REPLICATE_API_TOKEN,
      })

      const modelInput = {
        prompt_optimizer: true,
        cfg_scale: 0.5,
        duration: 15, // 15 секунд для морфинга
        start_image: firstImage.url,
        end_image: lastImage.url,
        prompt: 'smooth morphing transformation, cinematic, high quality',
      }

      console.log('🚀 [MORPHING] Запускаем Replicate для морфинга', {
        model: 'kwaivgi/kling-v1.6-pro',
        session_id,
      })

      const replicateResult = await replicate.run(
        'kwaivgi/kling-v1.6-pro' as any,
        { input: modelInput }
      )

      let videoUrl: string | undefined
      if (
        Array.isArray(replicateResult) &&
        replicateResult.length > 0 &&
        typeof replicateResult[0] === 'string'
      ) {
        videoUrl = replicateResult[0]
      } else if (typeof replicateResult === 'string') {
        videoUrl = replicateResult
      } else {
        throw new Error('Failed to extract video URL from Replicate')
      }

      console.log('✅ [MORPHING] Видео сгенерировано:', {
        video_url: videoUrl.slice(0, 50) + '...',
      })

      // Скачиваем видео локально
      const videoResponse = await fetch(videoUrl)
      const videoBuffer = await videoResponse.arrayBuffer()

      const dirPath = path.join(process.cwd(), 'assets', 'temp_morphing_videos')
      await mkdir(dirPath, { recursive: true })

      const timestamp = Date.now()
      const localVideoPath = path.join(
        dirPath,
        `morphing_${session_id}_${timestamp}.mp4`
      )
      await writeFile(localVideoPath, Buffer.from(videoBuffer))

      console.log('💾 [MORPHING] Видео сохранено локально:', {
        local_path: localVideoPath,
      })

      const videoResult: ReelsVideo = {
        id: `vid_morphing_${Date.now()}`,
        source_image_id: firstImage.id,
        url: videoUrl,
        local_path: localVideoPath,
        duration: 15,
        width: 512,
        height: 912,
        fps: 30,
        file_size: Buffer.from(videoBuffer).length,
        model_used: 'kling-v1.6-pro' as const,
        generation_time: 120,
        created_at: new Date(),
      }

      console.log(
        '🎬 [MORPHING] Финальное видео создано:',
        videoResult.duration,
        'секунд'
      )
      return videoResult
    })

    // Сохраняем финальное видео
    await step.run('save-final-video', async () => {
      const saveResult = await ReelsSessionManager.saveFinalVideo(
        session_id,
        finalVideo as unknown as ReelsVideo
      )

      if (!saveResult.success) {
        throw new Error(`Failed to save final video: ${saveResult.error}`)
      }

      console.log('💾 [MORPHING] Финальное видео сохранено в БД')
    })

    // Отправляем готовое видео пользователю
    await step.run('send-final-video', async () => {
      const message = is_ru
        ? `🎉 **МОРФИНГ ГОТОВ!**\n\n🌀 **Сессия:** ${session_id}\n\n🎬 **Финальное видео:**\n• Длительность: ${finalVideo.duration} секунд\n• Размер: ${Math.round(finalVideo.file_size / 1024 / 1024)}MB\n• Плавные переходы через Kling v1.6 Pro\n• Автоматическая музыка\n\n✨ **Ваш морфинг готов к просмотру!**`
        : `🎉 **MORPHING READY!**\n\n🌀 **Session:** ${session_id}\n\n🎬 **Final video:**\n• Duration: ${finalVideo.duration} seconds\n• Size: ${Math.round(finalVideo.file_size / 1024 / 1024)}MB\n• Smooth transitions via Kling v1.6 Pro\n• Auto music\n\n✨ **Your morphing is ready to watch!**`

      await sendMessageToTelegram({
        bot_name,
        telegram_id: telegram_id.toString(),
        message,
      })

      // Отправляем локальный файл видео
      if (finalVideo.local_path) {
        await sendMessageToTelegram({
          bot_name,
          telegram_id: telegram_id.toString(),
          video: finalVideo.local_path,
          caption: is_ru
            ? '🌀 Ваш морфинг-рилс готов!'
            : '🌀 Your morphing reel is ready!',
        })
      } else {
        // Fallback к URL если локальный файл недоступен
        await sendMessageToTelegram({
          bot_name,
          telegram_id: telegram_id.toString(),
          video: finalVideo.url,
          caption: is_ru
            ? '🌀 Ваш морфинг-рилс готов!'
            : '🌀 Your morphing reel is ready!',
        })
      }

      console.log('🎉 [MORPHING] Финальное видео отправлено пользователю!')
    })

    // Очищаем временные файлы
    await step.run('cleanup-temp-files', async () => {
      try {
        if (finalVideo.local_path) {
          const fs = await import('fs/promises')
          await fs.unlink(finalVideo.local_path)
          console.log(
            '🗑️ [MORPHING] Временный файл удален:',
            finalVideo.local_path
          )
        }
      } catch (error) {
        console.warn('⚠️ [MORPHING] Не удалось удалить временный файл:', error)
      }
    })

    return {
      success: true,
      session_id,
      step: 'completed',
      final_video: finalVideo,
      message: 'MORPHING video completed and sent to user',
    }
  }
)
