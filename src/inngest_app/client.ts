import { Inngest } from 'inngest'
import { logger } from '@/utils/logger'
import { supabase } from '@/core/supabase'
import {
  generateFluxKontext,
  FluxKontextParams,
} from '@/services/generateFluxKontext'
import { updateUserBalance } from '@/core/supabase/updateUserBalance'
import { PaymentType } from '@/interfaces/payments.interface'
import { getBotByName } from '@/core/bot'
import { mkdir } from 'fs/promises'
import path from 'path'
import { COCOAGE_BEAUTY_SCENES } from '../scenes/reelsGenerationScene/templates/cosmeticsTemplate'
import { generateCocoageAiReelsFunction } from './functions/generateCocoageAiReelsFunction'
import { generateReelsPromptsFunction } from './functions/generateReelsPromptsFunction'
import { generateReelsImagesFunction } from './functions/generateReelsImagesFunction'
import { generateReelsVideosFunction } from './functions/generateReelsVideosFunction'
import { combineReelsVideosFunction } from './functions/combineReelsVideosFunction'
import {
  generateReelsMorphingFunction,
  generateReelsMorphingImagesFunction,
  generateReelsMorphingVideoFunction,
} from './functions/generateReelsMorphingFunction'
import { generateUniversalLoopFunction } from './functions/generateUniversalLoopFunction'

// Функция расчета стоимости (из checkBalanceScene.ts)
function calculateFinalStarCostFromDollars(baseDollarCost: number): number {
  const STAR_TO_DOLLAR_RATE = 50 // 1$ = 50 stars
  return Math.ceil(baseDollarCost * STAR_TO_DOLLAR_RATE)
}

// Интерфейсы для типизации
interface ReelsGenerationEvent {
  telegram_id: string
  username: string
  bot_name: string
  template_id: string
  user_photo_url: string
  // ❌ УБРАЛИ brand_logo_url - больше не используем!
  product_image_url?: string // 🛍️ URL изображения продукта для рекламы
  product_name?: string // 🏷️ Название продукта
  additional_prompt?: string
  audio_file_path?: string // 🎵 Путь к музыкальному файлу
  is_ru: boolean
}

interface GeneratedFrame {
  id: number
  prompt: string
  image_url: string
  duration: number
  camera_angle: string
  cinematic_movement?: string // NEW: Cinematic camera movement
  frame_composition?: string // NEW: Professional frame composition
  lighting: string
  mood: string
  scene_id: string
  scene_title: string // NEW: Scene title for captions
  description: string // NEW: Scene description for captions
  sub_scene_id: string
}

interface ReelsResult {
  success: boolean
  video_url?: string
  frames?: GeneratedFrame[]
  error?: string
  cost_stars?: number
}

// Шаблоны для генерации (из существующего кода)
const TEMPLATES = {
  arthouse: {
    id: 'arthouse',
    name: 'Артхаус Портрет',
    description: 'Кинематографический портрет с художественным освещением',
    frames: 18,
    cost_dollars: 1.5, // 18 кадров × ~$0.08
    scenes: [
      {
        id: 1,
        name: 'Крупный план - знакомство',
        duration: 5,
        camera_angles: ['close-up', 'extreme-close-up'],
        lighting: ['soft-key', 'dramatic-side'],
        prompts: [
          'consistent character from reference photo, [camera: close-up shot, shallow depth of field] cinematic portrait, soft dramatic lighting, film grain, artistic composition',
          'consistent character from reference photo, [camera: extreme close-up] eyes detail, emotional expression, cinematic lighting, shallow focus',
          'consistent character from reference photo, [camera: close-up] subtle smile, warm lighting, artistic portrait style',
        ],
      },
      {
        id: 2,
        name: 'Средний план - эмоция',
        duration: 5,
        camera_angles: ['medium-shot', 'medium-close-up'],
        lighting: ['rim-light', 'natural-window'],
        prompts: [
          'consistent character from reference photo, [camera: medium shot, balanced composition] thoughtful expression, natural window lighting, cinematic style',
          'consistent character from reference photo, [camera: medium close-up] emotional moment, rim lighting, artistic composition',
          'consistent character from reference photo, [camera: medium shot] confident pose, dramatic lighting, film aesthetic',
        ],
      },
      {
        id: 3,
        name: 'Общий план - контекст',
        duration: 5,
        camera_angles: ['wide-shot', 'establishing-shot'],
        lighting: ['environmental', 'golden-hour'],
        prompts: [
          'consistent character from reference photo, [camera: wide establishing shot, environmental context] full figure, cinematic composition, artistic lighting',
          'consistent character from reference photo, [camera: wide shot] environmental portrait, golden hour lighting, cinematic framing',
          'consistent character from reference photo, [camera: establishing shot] artistic wide composition, dramatic environmental lighting',
        ],
      },
      {
        id: 4,
        name: 'Детали - акценты',
        duration: 5,
        camera_angles: ['detail-shot', 'macro'],
        lighting: ['focused-spot', 'soft-fill'],
        prompts: [
          'consistent character from reference photo, [camera: detail shot] hands gesture, focused lighting, artistic composition',
          'consistent character from reference photo, [camera: macro detail] facial expression detail, soft focused lighting',
          'consistent character from reference photo, [camera: detail shot] artistic detail focus, cinematic lighting',
        ],
      },
      {
        id: 5,
        name: 'Движение - динамика',
        duration: 5,
        camera_angles: ['tracking-shot', 'dutch-angle'],
        lighting: ['dynamic-light', 'contrast-lighting'],
        prompts: [
          'consistent character from reference photo, [camera: tracking shot] subtle movement, dynamic lighting, cinematic motion',
          'consistent character from reference photo, [camera: dutch angle] creative composition, contrast lighting, artistic angle',
          'consistent character from reference photo, [camera: tracking movement] flowing motion, dramatic lighting',
        ],
      },
      {
        id: 6,
        name: 'Финал - завершение',
        duration: 5,
        camera_angles: ['portrait-shot', 'hero-shot'],
        lighting: ['hero-lighting', 'dramatic-finale'],
        prompts: [
          'consistent character from reference photo, [camera: portrait shot] final emotional moment, hero lighting, cinematic conclusion',
          'consistent character from reference photo, [camera: hero shot] powerful final frame, dramatic lighting, artistic finale',
          'consistent character from reference photo, [camera: portrait close-up] memorable ending, cinematic lighting, film aesthetic',
        ],
      },
    ],
  },
}

// Экспортируем все функции для использования в index.ts
// export const functions: any[] = [] // ❌ УБРАНО - будет в конце файла

// Создаем клиент Inngest
export const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

// Наша первая Inngest функция - Hello World
export const helloWorld = inngest.createFunction(
  {
    name: 'hello-world-function',
    id: 'hello-world-function',
  },
  { event: 'test/hello.world' }, // Событие, на которое триггерится функция
  async ({ event, step, logger }) => {
    logger.info('[Inngest:hello-world-function] Function started', {
      eventName: event.name,
    })

    // В версии 2.x используем правильный синтаксис для step.sleep
    await step.sleep('wait-1s', '1s')

    const message = `Hello from Inngest! Event received: ${event.name}. Data: ${JSON.stringify(event.data)}`
    logger.info('[Inngest:hello-world-function] Processing complete', {
      message,
    })

    return {
      message,
      receivedAt: new Date().toISOString(),
    }
  }
)

/**
 * 🎬 Полная Inngest-функция для AI Рилсов с FLUX Kontext
 * Работает ТОЛЬКО с одним фото модели, создает кинематографический WOW-эффект
 */
export const generateReelsFunction = inngest.createFunction(
  {
    id: 'generate-ai-reels-full',
    name: 'Generate AI Reels Full',
  },
  { event: 'reels/generate' },
  async ({ event, step, logger: inngestLogger }) => {
    const {
      telegram_id,
      username,
      bot_name,
      template_id,
      user_prompt,
      additional_prompt,
      user_photo_url,
      product_image_url, // 🛍️ URL продукта
      product_name, // 🏷️ Название продукта
      is_ru,
    } = event.data as {
      telegram_id: string
      username: string
      bot_name: string
      template_id: string
      user_prompt?: string
      additional_prompt?: string
      user_photo_url: string
      product_image_url?: string
      product_name?: string
      is_ru: boolean
    }

    // ✅ Используем additional_prompt если user_prompt не задан
    const finalUserPrompt = user_prompt || additional_prompt || ''

    inngestLogger.info(
      '🎬 AI Reels Full generation started - DYNAMIC SCENARIO MODE',
      {
        telegram_id,
        username,
        bot_name,
        template_id,
        user_photo_url: user_photo_url ? 'provided' : 'missing',
        user_prompt: finalUserPrompt?.substring(0, 100) + '...',
        product_name,
        is_ru,
      }
    )

    // Шаг 1: Проверка баланса и списание средств
    await step.run('check-balance-and-charge', async () => {
      const { getUserBalance } = await import('../core/supabase/getUserBalance')
      const { updateUserBalance } = await import(
        '../core/supabase/updateUserBalance'
      )

      const costStars = 54 // 6 кадров × 9 звезд за кадр

      const currentBalance = await getUserBalance(telegram_id)

      if (currentBalance < costStars) {
        throw new Error(
          `Недостаточно звезд. Требуется: ${costStars}, доступно: ${currentBalance}`
        )
      }

      const balanceResult = await updateUserBalance(
        telegram_id,
        54, // Фиксированная стоимость 54 звезды
        PaymentType.MONEY_OUTCOME,
        'AI Reels Generation - 6 luxury frames'
      )

      inngestLogger.info('💰 Balance charged for AI Reels', {
        telegram_id,
        cost: costStars,
        remaining_balance: currentBalance - costStars, // Вычисляем остаток
      })
    })

    // Шаг 2: Уведомление о начале
    await step.run('notify-start', async () => {
      // ✅ Извлекаем числовой telegram_id для отправки сообщений
      const numericTelegramId = String(telegram_id).split('_')[0]

      await sendMessageToUser(
        numericTelegramId, // ✅ Используем числовой ID
        `🎬 Создаю luxury AI рилс из вашего фото!\n\n📸 Будет создано 6 кинематографических кадров\n🎭 Разные углы камеры и движения\n✨ ${finalUserPrompt || 'Элегантный beauty контент'}\n\n⏱️ Ожидайте ~2-3 минуты...`,
        bot_name
      )
    })

    // Шаг 3: Генерация кадров
    const frames = await step.run('generate-frames', async () => {
      const generatedFrames: GeneratedFrame[] = []

      // 🎯 Выбираем правильные сцены в зависимости от template
      const frameCount = 6 // Всегда генерируем 6 кадров

      // 🎬 НОВАЯ ЛОГИКА: Используем динамическую генерацию сценария
      inngestLogger.info('🎭 Using dynamic scenario generation', {
        telegram_id,
        template_id,
        product_name,
        step: 'DYNAMIC_SCENARIO_START',
      })

      // 🎨 Создаем шаблон для генерации
      const template = {
        id: template_id,
        title_ru:
          template_id === 'product_advert'
            ? '🛍️ Реклама продукта'
            : '💄 Косметика',
        title_en:
          template_id === 'product_advert'
            ? '🛍️ Product Advertisement'
            : '💄 Cosmetics',
        scenes: [], // Не используется в новой логике
        totalFrames: frameCount,
        totalDuration: frameCount * 5, // 5 секунд на кадр
      }

      // 🚀 Используем новую функцию генерации с динамическим сценарием
      const { generateAIReel } = await import(
        '../scenes/reelsGenerationScene/services/reelsGenerationService'
      )

      const reelResult = await generateAIReel({
        template,
        userPrompt: finalUserPrompt,
        avatarPhotoUrl: user_photo_url,
        productImageUrl: product_image_url,
        productName: product_name,
        telegram_id,
        username,
        is_ru,
        ctx: null, // В inngest контексте нет ctx
      })

      if (!reelResult.success) {
        throw new Error(`Reel generation failed: ${reelResult.error}`)
      }

      inngestLogger.info('🎉 Dynamic reel generation completed', {
        telegram_id,
        framesGenerated: reelResult.totalFrames,
        totalDuration: reelResult.totalDuration,
        step: 'REEL_GENERATION_COMPLETE',
      })

      return reelResult.frames
    })

    // Шаг 4: Сохранение кадров в базу данных
    await step.run('save-frames-to-database', async () => {
      inngestLogger.info('💾 Сохраняю кадры в базу данных', {
        telegram_id,
        template_id,
        totalFrames: frames.length,
      })

      // ✅ ИСПРАВЛЕНО: Реально сохраняем кадры в БД!
      await saveFramesToDatabase(telegram_id, template_id, frames)

      inngestLogger.info('💾 Frames saved to database successfully', {
        telegram_id,
        template_id,
        totalFrames: frames.length,
      })
    })

    // Шаг 5: Отправка кадров пользователю с кнопкой подтверждения
    await step.run('send-frames-with-confirmation', async () => {
      // ✅ Извлекаем числовой telegram_id для отправки сообщений
      const numericTelegramId = String(telegram_id).split('_')[0]

      inngestLogger.info(
        '📤 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Отправляю кадры пользователю',
        {
          telegram_id,
          numeric_telegram_id: numericTelegramId,
          totalFrames: frames.length,
          step: 'SENDING_FRAMES_WITH_CONFIRMATION',
        }
      )

      // Отправляем все кадры
      for (let i = 0; i < frames.length; i++) {
        const frame = frames[i]
        const frameNumber = i + 1

        try {
          const caption = `💄 Кадр ${frameNumber}/${frames.length} - ${product_name || 'LUXURY Beauty'}\n\n🎬 Сцена ${frameNumber}\n✨ ${frame.prompt}\n\n🎭 Camera: ${frame.cameraAngle}\n💡 Lighting: ${frame.lighting}\n🎨 Mood: ${frame.mood}\n\n#LuxuryBeauty #AIReels`

          await sendPhotoToUser(
            numericTelegramId,
            frame.imageUrl,
            caption,
            bot_name
          )

          inngestLogger.info('📸 LUXURY FRAME DELIVERED', {
            telegram_id,
            frameNumber,
            scene_title: `Frame ${frameNumber}`,
            camera_angle: frame.cameraAngle,
            lighting: frame.lighting,
            mood: frame.mood,
          })

          // Пауза между кадрами (1 секунда для быстрой доставки)
          if (i < frames.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 1000))
          }
        } catch (error) {
          inngestLogger.error('❌ Ошибка отправки кадра', {
            telegram_id,
            frameNumber,
            error: error instanceof Error ? error.message : String(error),
          })
        }
      }

      // После всех кадров отправляем сообщение с кнопкой подтверждения
      await sendVideoConfirmationMessage(
        numericTelegramId,
        frames.length,
        bot_name
      )

      inngestLogger.info(
        '✅ Все кадры отправлены, ожидаем подтверждение пользователя',
        {
          telegram_id,
          totalFrames: frames.length,
        }
      )
    })

    // Возвращаем результат с кадрами (БЕЗ создания видео)
    inngestLogger.info('🎉 AI Reels frames generation completed', {
      telegram_id,
      username,
      bot_name,
      template_id,
      totalFrames: frames.length,
      step: 'FRAMES_COMPLETED_AWAITING_CONFIRMATION',
    })

    return {
      success: true,
      frames,
      message:
        'Luxury frames generated successfully, awaiting user confirmation for video creation',
    }
  }
)

/**
 * 🧪 Простая Inngest-функция для тестирования AI Reels
 * Отправляет тестовые сообщения без реальной генерации
 */
export const generateReelsSimpleFunction = inngest.createFunction(
  {
    id: 'generate-reels-simple',
    name: 'Generate Reels Simple Test',
  },
  { event: 'reels/generate-simple' },
  async ({ event, step, logger: inngestLogger }) => {
    const {
      telegram_id,
      username,
      bot_name,
      template_id,
      user_photo_url,
      additional_prompt,
      is_ru,
    } = event.data as {
      telegram_id: string
      username: string
      bot_name: string
      template_id: string
      user_photo_url: string
      additional_prompt?: string
      is_ru: boolean
    }

    inngestLogger.info('🎬 Simple AI Reels test started', {
      telegram_id,
      username,
      bot_name,
      template_id,
      additional_prompt,
    })

    // Шаг 1: Отправка уведомления о начале
    await step.run('notify-start', async () => {
      await sendMessageToUser(
        telegram_id,
        '🎬 Тестовый AI Рилс запущен!\n\n📸 Имитируем генерацию 3 тестовых кадров\n⏱️ Демонстрация займет ~10 секунд',
        bot_name
      )
      inngestLogger.info('✅ Start notification sent', { telegram_id })
    })

    // Шаг 2: Имитация генерации кадров
    await step.run('simulate-frame-generation', async () => {
      for (let i = 1; i <= 3; i++) {
        // Пауза между кадрами
        await new Promise(resolve => setTimeout(resolve, 2000))

        const caption = `🎬 Тестовый кадр ${i}/3\n\n📸 Имитация FLUX Kontext генерации\n✨ Промпт: ${additional_prompt || 'тестовый промпт'}\n🎭 Camera: ${i === 1 ? 'close-up' : i === 2 ? 'medium-shot' : 'wide-shot'}\n💡 Lighting: ${i === 1 ? 'soft-key' : i === 2 ? 'dramatic' : 'natural'}\n\n🧪 Это тестовая демонстрация!`

        // Отправляем тестовое изображение
        await sendPhotoToUser(
          telegram_id,
          user_photo_url, // Используем переданное фото
          caption,
          bot_name
        )

        inngestLogger.info(`📸 Test frame ${i} sent`, { telegram_id })
      }
    })

    // Шаг 3: Финальное сообщение
    await step.run('send-completion', async () => {
      await sendMessageToUser(
        telegram_id,
        '🎉 Тестовый AI Рилс завершен!\n\n✅ Все системы работают корректно\n🔧 Для реальной генерации используйте полную функцию\n📊 Проверьте Inngest Dashboard для логов',
        bot_name
      )
      inngestLogger.info('✅ Completion notification sent', { telegram_id })
    })

    inngestLogger.info('🎉 Simple AI Reels test completed', {
      telegram_id,
      template_id,
      frames_simulated: 3,
    })

    return {
      success: true,
      message: 'Simple AI Reels test completed successfully',
      frames_simulated: 3,
      timestamp: new Date().toISOString(),
    }
  }
)

/**
 * 🧪 Тестовая функция для демонстрации правильных параметров COCOAGE
 */
export const testCocoageFunction = inngest.createFunction(
  {
    id: 'test-cocoage-demo',
    name: 'Test COCOAGE Demo',
  },
  { event: 'test/cocoage-demo' },
  async ({ event, step, logger: inngestLogger }) => {
    // Дефолтные параметры для демонстрации
    const defaultData = {
      telegram_id: '144022504',
      username: 'playra_admin',
      bot_name: 'ai_koshey_bot',
      template_id: 'cocoage_beauty',
      user_photo_url: 'https://picsum.photos/720/1280?random=4', // 🖼️ КРАСИВОЕ ТЕСТОВОЕ ФОТО 9:16
      brand_logo_url: 'https://picsum.photos/200/200?random=5', // 🏷️ ЛОГОТИП
      additional_prompt:
        'создай элегантную косметическую рекламу COCOAGE с профессиональным макияжем, роскошной эстетикой и брендингом',
      is_ru: true,
    }

    // Используем переданные данные или дефолтные
    const data = { ...defaultData, ...event.data }

    inngestLogger.info('🧪 COCOAGE Demo function started', {
      receivedData: event.data,
      finalData: data,
      filesUsed: {
        modelPhoto: data.user_photo_url,
        brandLogo: data.brand_logo_url,
      },
    })

    return {
      success: true,
      message: '🎉 COCOAGE Demo completed successfully!',
      data,
      timestamp: new Date().toISOString(),
    }
  }
)

/**
 * 🎥 Inngest-функция для создания luxury видео из кадров с ByDance Pro
 */
export const createVideoFromFramesFunction = inngest.createFunction(
  {
    id: 'create-video-from-frames',
    name: 'Create Video From Frames',
  },
  { event: 'video/create-from-frames' },
  async ({ event, step }) => {
    const {
      telegram_id,
      username,
      bot_name,
      template_id,
      additional_prompt,
      is_ru,
    } = event.data as {
      telegram_id: string
      username: string
      bot_name: string
      template_id: string
      additional_prompt?: string
      is_ru: boolean
    }

    inngestLogger.info('🎬 LUXURY REELS: Creating video from static frames', {
      telegram_id,
      username,
      bot_name,
      template_id,
    })

    // Получаем кадры из базы данных
    const frames = await step.run('get-frames-from-database', async () => {
      try {
        inngestLogger.info('📥 Получаю кадры из базы данных', {
          telegram_id,
          template_id,
        })

        const framesResult = await getFramesFromDatabase(
          telegram_id,
          template_id
        )

        inngestLogger.info('📥 Кадры получены успешно', {
          telegram_id,
          template_id,
          frames_count: framesResult.length,
          frames_sample: framesResult.slice(0, 2), // Показываем первые 2 кадра для отладки
        })

        return framesResult
      } catch (error) {
        inngestLogger.error('📥 ОШИБКА получения кадров из базы данных', {
          telegram_id,
          template_id,
          error: error instanceof Error ? error.message : String(error),
          error_stack: error instanceof Error ? error.stack : undefined,
        })
        throw error
      }
    })

    inngestLogger.info('🔍 Проверка полученных кадров ПОСЛЕ step.run', {
      telegram_id,
      template_id,
      frames_count: frames?.length || 0,
      frames_type: typeof frames,
      frames_is_array: Array.isArray(frames),
    })

    if (frames.length === 0) {
      inngestLogger.error('❌ НЕТ КАДРОВ ДЛЯ СОЗДАНИЯ ВИДЕО', {
        telegram_id,
        template_id,
        frames_count: frames.length,
      })
      throw new Error('No video frames available for composition')
    }

    // Шаг 1: Проверка баланса и списание средств
    await step.run('check-balance-and-charge', async () => {
      const { getUserBalance } = await import('../core/supabase/getUserBalance')
      const { updateUserBalance } = await import(
        '../core/supabase/updateUserBalance'
      )
      const { PaymentType } = await import('../interfaces/payments.interface')

      // ✅ Извлекаем числовой telegram_id для работы с балансом
      const numericTelegramId = String(telegram_id).split('_')[0]

      // Стоимость создания видео из статичных кадров (значительно дешевле)
      const videoCost = 50 // 50 звезд за склейку кадров

      // Получаем текущий баланс
      const currentBalance = await getUserBalance(numericTelegramId)

      inngestLogger.info('💰 Проверка баланса для создания видео', {
        telegram_id,
        numeric_telegram_id: numericTelegramId,
        currentBalance,
        videoCost,
        required: videoCost,
      })

      // Проверяем достаточность средств
      if (currentBalance < videoCost) {
        const errorMessage = `❌ Недостаточно звёзд для создания видео!\n\n💰 Нужно: ${videoCost} ⭐\n💎 Доступно: ${currentBalance} ⭐\n📈 Нехватает: ${videoCost - currentBalance} ⭐\n\n💳 Пополните баланс в главном меню`

        await sendMessageToUser(numericTelegramId, errorMessage, bot_name)

        throw new Error(
          `Insufficient balance: ${currentBalance} < ${videoCost}`
        )
      }

      // Списываем средства
      const balanceResult = await updateUserBalance(
        numericTelegramId, // ✅ Используем числовой ID
        videoCost, // Стоимость склейки кадров
        PaymentType.MONEY_OUTCOME,
        'AI Reels Video Creation from Static Frames'
      )

      inngestLogger.info('✅ Баланс списан успешно', {
        telegram_id,
        charged: videoCost,
        remaining_balance: currentBalance - videoCost,
      })

      // Отправляем уведомление о начале создания видео
      await sendMessageToUser(
        numericTelegramId, // ✅ Используем числовой ID
        `🎬 Создаю luxury видео из ваших кадров...\n\n📸 Склеиваю ${frames.length} кадров\n🎵 Добавляю музыку и переходы\n💰 Списано: ${videoCost} ⭐\n⏱️ Ожидайте ~1-2 минуты\n\n💫 Создается ваш персональный AI Reels!`,
        bot_name
      )

      inngestLogger.info('🎬 Video creation notification sent', {
        telegram_id,
        framesCount: frames.length,
        charged: videoCost,
      })
    })

    // Шаг 2: Композиция финального видео из статичных кадров
    const finalVideo = await step.run(
      'compose-video-from-static-frames',
      async () => {
        const { VideoCompositionService } = await import(
          '../scenes/reelsGenerationScene/services/videoCompositionService'
        )

        // Путь к аудио файлу
        const audioFilePath =
          '/Users/playra/999-multibots-telegraf/assets/examples/cocoage/daeneilo   - the weeknd   future - low life (slowed).MP3'

        // Путь для выходного видео
        const outputPath = `/Users/playra/999-multibots-telegraf/temp/luxury-reels-${telegram_id}-${Date.now()}.mp4`

        inngestLogger.info('🎵 Starting video composition from static frames', {
          telegram_id,
          static_frames: frames.length,
          audio_file: audioFilePath,
          output_path: outputPath,
        })

        // Преобразуем статичные кадры в формат для VideoCompositionService
        // Каждый кадр будет показываться 5 секунд с переходами
        const videoFrames = frames.map((frame, index) => ({
          id: frame.id || index + 1,
          video_url: frame.image_url, // Используем URL изображения как "видео"
          duration: 5, // 5 секунд на кадр
          transition_type: 'fade',
        }))

        const compositionResult =
          await VideoCompositionService.createLuxuryReelsVideo({
            frames: videoFrames,
            audio_file_path: audioFilePath,
            output_path: outputPath,
            transitions: true, // Включаем стильные переходы между кадрами
          })

        if (!compositionResult.success) {
          throw new Error(compositionResult.error || 'Video composition failed')
        }

        inngestLogger.info('✅ Luxury video composition completed', {
          telegram_id,
          video_url: compositionResult.video_url,
          duration: compositionResult.duration,
          file_size: compositionResult.file_size,
        })

        return compositionResult
      }
    )

    // Шаг 3: Отправка результата пользователю
    await step.run('send-video-result', async () => {
      // ✅ Извлекаем числовой telegram_id для отправки сообщений
      const numericTelegramId = String(telegram_id).split('_')[0]

      if (
        finalVideo &&
        'success' in finalVideo &&
        finalVideo.success &&
        'video_url' in finalVideo &&
        finalVideo.video_url
      ) {
        // Отправляем финальное видео
        const videoCaption = `🎬 **COCOAGE LUXURY AI REELS** 🎬\n\n✨ Ваш персональный luxury beauty фильм готов!\n\n🎭 ${frames.length} кинематографических кадров\n🎥 Плавные переходы между сценами\n💎 Luxury освещение и композиция\n🎵 Синхронизация с музыкой\n📱 Формат: 1080x1920 (9:16)\n⏱️ Длительность: ${finalVideo.duration || 30} секунд\n💰 Стоимость: 50 ⭐\n\n💫 Создано с любовью для ${username}\n\n#COCOAGE #LuxuryBeauty #AIReels #PersonalizedBeauty`

        await sendVideoToUser(
          numericTelegramId, // ✅ Используем числовой ID
          finalVideo.video_url,
          videoCaption,
          bot_name
        )

        inngestLogger.info('🎉 LUXURY VIDEO DELIVERED', {
          telegram_id,
          video_url: finalVideo.video_url,
          duration: 'duration' in finalVideo ? finalVideo.duration : 30,
          file_size:
            'file_size' in finalVideo ? finalVideo.file_size : 'unknown',
        })
      } else {
        // Ошибка создания видео
        const errorMessage =
          finalVideo && 'error' in finalVideo
            ? finalVideo.error
            : 'Unknown error'

        await sendMessageToUser(
          numericTelegramId, // ✅ Используем числовой ID
          `❌ Произошла ошибка при создании видео:\n\n${errorMessage}\n\n🔄 Попробуйте позже или обратитесь в поддержку.\n\n💫 Ваши luxury кадры остаются доступными!`,
          bot_name
        )

        inngestLogger.error('❌ Video creation failed', {
          telegram_id,
          error: errorMessage,
        })
      }
    })

    return {
      success: finalVideo.success,
      video_url: finalVideo.video_url,
      error: finalVideo.error,
    }
  }
)

// Добавляем функции в экспортируемый массив
// ❌ УБРАНО - функции экспортируются в конце файла
// functions.push(helloWorld)
// functions.push(generateReelsFunction) // Активируем полную функцию!
// functions.push(testCocoageFunction)
// functions.push(createVideoFromFramesFunction)

// Создаем специальный логгер для Inngest
const inngestLogger = {
  info: (message: string, data?: any) => {
    console.log(`[INNGEST] ${message}`, data || '')
    logger.info(`[INNGEST] ${message}`, data)
  },
  error: (message: string, data?: any) => {
    console.error(`[INNGEST] ${message}`, data || '')
    logger.error(`[INNGEST] ${message}`, data)
  },
}

// 🎬 Вспомогательные функции для отправки контента
async function sendPhotoToUser(
  telegram_id: string,
  photo_url: string,
  caption: string,
  bot_name: string
): Promise<void> {
  const { bot } = getBotByName(bot_name)
  if (bot) {
    await bot.telegram.sendPhoto(telegram_id, photo_url, { caption })
  }
}

async function sendVideoToUser(
  telegram_id: string,
  video_path: string, // Теперь это локальный путь к файлу
  caption: string,
  bot_name: string
): Promise<void> {
  const { bot } = getBotByName(bot_name)
  if (bot) {
    try {
      // Если это локальный путь - читаем файл
      if (video_path.startsWith('/') || video_path.startsWith('./')) {
        const fs = await import('fs')
        // const { Input } = await import('telegraf/typings/core/types/typegram')

        // Читаем файл как Buffer
        const videoBuffer = fs.readFileSync(video_path)

        // Отправляем файл через Buffer
        await bot.telegram.sendVideo(
          telegram_id,
          {
            source: videoBuffer,
            filename: 'luxury-reels.mp4',
          },
          {
            caption,
            parse_mode: 'Markdown',
          }
        )
      } else {
        // Если это HTTP URL - отправляем как обычно
        await bot.telegram.sendVideo(telegram_id, video_path, {
          caption,
          parse_mode: 'Markdown',
        })
      }
    } catch (error) {
      console.error('❌ Error sending video:', error)
      // Если не получилось отправить видео - отправляем сообщение об ошибке
      await bot.telegram.sendMessage(
        telegram_id,
        `❌ Не удалось отправить видео: ${error}`
      )
    }
  }
}

async function sendMessageToUser(
  telegram_id: string,
  message: string,
  bot_name: string
): Promise<void> {
  const { bot } = getBotByName(bot_name)
  if (bot) {
    await bot.telegram.sendMessage(telegram_id, message)
  }
}

// 🎥 Функция создания luxury видео из кадров
async function createLuxuryReelsVideo(params: {
  frames: GeneratedFrame[]
  telegram_id: string
  template_id: string
  duration: number
  transitions: string[]
  music: string
  branding: string
}): Promise<{
  success: boolean
  video_url?: string
  duration?: number
  file_size?: string
  error?: string
}> {
  try {
    // Пока что возвращаем заглушку - в будущем здесь будет интеграция с FFmpeg или видео-сервисом
    inngestLogger.info('🎬 LUXURY VIDEO: Creating cinematic masterpiece', {
      telegram_id: params.telegram_id,
      frames_count: params.frames.length,
      duration: params.duration,
      music: params.music,
      branding: params.branding,
    })

    // TODO: Интеграция с видео-сервисом (FFmpeg, Remotion, или другой)
    // Пока возвращаем успех без реального видео
    return {
      success: false,
      error:
        'Video creation service not implemented yet - enjoying individual luxury frames!',
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

async function sendVideoConfirmationMessage(
  telegram_id: string,
  framesCount: number,
  bot_name: string
): Promise<void> {
  const { bot } = getBotByName(bot_name)
  if (bot) {
    const message = `🎬 **COCOAGE LUXURY КАДРЫ ГОТОВЫ!** ✨\n\n📸 Сгенерировано ${framesCount} кинематографических кадров\n🎭 Профессиональные углы камеры\n💎 Luxury освещение и композиция\n\n💫 Хотите создать финальное видео?\n🎥 Будет использована модель ByDance Pro\n⏱️ Время создания: ~2-3 минуты\n\n👆 Нажмите кнопку ниже для подтверждения:`

    const keyboard = {
      inline_keyboard: [
        [
          {
            text: '🎬 Создать Luxury Видео',
            callback_data: `create_video_${telegram_id}_cocoage_beauty`,
          },
        ],
        [
          {
            text: '❌ Пока не нужно',
            callback_data: `cancel_video_${telegram_id}`,
          },
        ],
      ],
    }

    await bot.telegram.sendMessage(telegram_id, message, {
      parse_mode: 'Markdown',
      reply_markup: keyboard,
    })
  }
}

/**
 * 💾 Функция для сохранения кадров в базу данных
 */
async function saveFramesToDatabase(
  telegram_id: string,
  template_id: string,
  frames: any[] // ✅ Принимаем любой формат кадров
): Promise<void> {
  try {
    const { supabase } = await import('@/core/supabase')

    // ✅ Извлекаем числовой telegram_id из строки
    const numericTelegramId = telegram_id.toString().includes('_')
      ? String(telegram_id).split('_')[0]
      : telegram_id

    inngestLogger.info('💾 Saving frames to database', {
      original_telegram_id: telegram_id,
      numeric_telegram_id: numericTelegramId,
      template_id,
      frames_count: frames.length,
    })

    // ✅ Конвертируем кадры в правильный формат для БД
    const convertedFrames = frames.map((frame, index) => ({
      id: frame.frameNumber || frame.id || index + 1,
      prompt: frame.prompt,
      image_url: frame.imageUrl || frame.image_url,
      duration: frame.duration,
      camera_angle: frame.cameraAngle || frame.camera_angle,
      lighting: frame.lighting,
      mood: frame.mood,
      scene_id: frame.sceneId || frame.scene_id,
      scene_title: frame.scene_title || `Frame ${index + 1}`,
      description: frame.description || frame.prompt,
      sub_scene_id: frame.subSceneId || frame.sub_scene_id,
    }))

    // Сохраняем кадры как JSON в таблице assets
    const { error } = await supabase.from('assets').insert({
      type: 'ai_reels_frames',
      trigger_word: template_id,
      template_id: template_id, // ✅ Добавляем template_id как отдельное поле
      telegram_id: numericTelegramId, // ✅ Используем числовой ID
      storage_path: '',
      public_url: '',
      text: JSON.stringify(convertedFrames),
      data: { frames: convertedFrames, template_id }, // ✅ Добавляем в data для совместимости
      created_at: new Date().toISOString(),
    })

    if (error) {
      inngestLogger.error('💾 Failed to save frames to database', {
        telegram_id,
        template_id,
        error: error.message,
      })
      throw error
    }

    inngestLogger.info('💾 Frames saved to database successfully', {
      telegram_id,
      template_id,
      framesCount: convertedFrames.length,
    })
  } catch (error) {
    inngestLogger.error('💾 Error saving frames to database', {
      telegram_id,
      template_id,
      error: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}

/**
 * 📥 Функция для получения кадров из базы данных
 */
async function getFramesFromDatabase(
  telegram_id: string,
  template_id: string
): Promise<GeneratedFrame[]> {
  try {
    const { supabase } = await import('@/core/supabase')

    // ✅ Извлекаем числовой telegram_id из строки типа "144022504_cocoage"
    const numericTelegramId = String(telegram_id).split('_')[0]

    inngestLogger.info('📥 Searching for frames in database', {
      original_telegram_id: telegram_id,
      numeric_telegram_id: numericTelegramId,
      template_id,
    })

    // Получаем последние сохраненные кадры для пользователя и шаблона
    const { data: assets, error } = await supabase
      .from('assets')
      .select('*')
      .eq('telegram_id', numericTelegramId)
      .eq('type', 'ai_reels_frames')
      .eq('trigger_word', template_id)
      .order('created_at', { ascending: false })
      .limit(1) // Берем последний набор кадров

    if (error) {
      inngestLogger.error('📥 Database query error', {
        error: error.message,
        details: error.details,
      })
      throw new Error(`Database error: ${error.message}`)
    }

    inngestLogger.info('📥 Database query result', {
      telegram_id: numericTelegramId,
      template_id,
      assets_found: assets?.length || 0,
      assets_sample: assets?.slice(0, 1).map(a => ({
        id: a.id,
        type: a.type,
        trigger_word: a.trigger_word,
        has_text: !!a.text,
        text_length: a.text?.length || 0,
        created_at: a.created_at,
      })),
    })

    if (!assets || assets.length === 0) {
      inngestLogger.error('📥 No frames found in database', {
        telegram_id: numericTelegramId,
        template_id,
      })
      return []
    }

    // ✅ Парсим JSON из поля text - там хранятся кадры
    const asset = assets[0] // Берем последний набор
    if (!asset.text) {
      inngestLogger.error('📥 Asset has no text field with frames', {
        asset_id: asset.id,
        telegram_id: numericTelegramId,
        template_id,
      })
      return []
    }

    let framesFromJson: GeneratedFrame[]
    try {
      framesFromJson = JSON.parse(asset.text)

      inngestLogger.info('📥 Frames parsed from JSON successfully', {
        telegram_id: numericTelegramId,
        template_id,
        frames_count: framesFromJson.length,
        frames_sample: framesFromJson.slice(0, 2).map(f => ({
          id: f.id,
          image_url: f.image_url?.substring(0, 50) + '...',
          duration: f.duration,
          camera_angle: f.camera_angle,
        })),
      })
    } catch (parseError) {
      inngestLogger.error('📥 Failed to parse frames JSON', {
        telegram_id: numericTelegramId,
        template_id,
        parse_error:
          parseError instanceof Error ? parseError.message : String(parseError),
        text_preview: asset.text.substring(0, 200) + '...',
      })
      return []
    }

    // ✅ Проверяем что все кадры имеют image_url
    const validFrames = framesFromJson.filter(frame => frame.image_url)

    if (validFrames.length === 0) {
      inngestLogger.error('📥 No frames with valid image_url found', {
        telegram_id: numericTelegramId,
        template_id,
        total_frames: framesFromJson.length,
        frames_without_urls: framesFromJson.length - validFrames.length,
      })
      return []
    }

    inngestLogger.info('📥 Valid frames extracted successfully', {
      telegram_id: numericTelegramId,
      template_id,
      total_frames: framesFromJson.length,
      valid_frames: validFrames.length,
      sample_urls: validFrames
        .slice(0, 2)
        .map(f => f.image_url?.substring(0, 50) + '...'),
    })

    return validFrames
  } catch (error) {
    inngestLogger.error('📥 Failed to get frames from database', {
      telegram_id,
      template_id,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    throw error
  }
}

// ✅ ЭКСПОРТ ВСЕХ ФУНКЦИЙ ДЛЯ INNGEST
export const functions = [
  helloWorld,
  generateReelsFunction,
  generateReelsSimpleFunction, // 🧪 Простая тестовая функция
  testCocoageFunction,
  createVideoFromFramesFunction,
  generateCocoageAiReelsFunction, // 🕉️ Новая COCOAGE AI Reels функция
  generateReelsPromptsFunction, // 📝 Новая функция генерации промптов
  generateReelsImagesFunction,
  generateReelsVideosFunction,
  combineReelsVideosFunction,
  generateReelsMorphingFunction,
  generateReelsMorphingImagesFunction,
  generateReelsMorphingVideoFunction,
  generateUniversalLoopFunction,
]

// ✅ ЭКСПОРТ УТИЛИТНЫХ ФУНКЦИЙ ДЛЯ ВНЕШНЕГО ИСПОЛЬЗОВАНИЯ
export {
  getFramesFromDatabase,
  saveFramesToDatabase,
  sendVideoToUser,
  sendMessageToUser,
  sendPhotoToUser,
}
