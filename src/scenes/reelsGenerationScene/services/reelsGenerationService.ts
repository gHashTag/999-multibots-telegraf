import { MyContext } from '@/interfaces'
import {
  generateFluxKontextForInngest,
  generateMultiImageFluxKontext,
} from '@/services/generateFluxKontext'
import {
  ReelsScene,
  ReelsSubScene,
  generateCosmeticsPrompt,
} from '../templates/cosmeticsTemplate'
import { generateProductAdvertPrompt } from '../templates/productAdvertTemplate'
import { logger } from '@/utils/logger'
import { saveFileLocally } from '@/helpers/saveFileLocally'
import { answerAi } from '@/core/openai/requests'
import path from 'path'

export interface ReelsGenerationParams {
  template: {
    id: string
    title_ru: string
    title_en: string
    scenes: ReelsScene[]
    totalFrames: number
    totalDuration: number
  }
  userPrompt: string
  avatarPhotoUrl: string
  productImageUrl?: string // 🛍️ URL изображения продукта
  productName?: string // 🏷️ Название продукта
  telegram_id: string
  username: string
  is_ru: boolean
  ctx: MyContext
}

export interface GeneratedFrame {
  sceneId: string
  subSceneId: string
  frameNumber: number
  imageUrl: string
  prompt: string
  cameraAngle: string
  lighting: string
  mood: string
  duration: number
  timestamp: number // Время в секундах от начала релса
}

export interface ReelsGenerationResult {
  success: boolean
  frames: GeneratedFrame[]
  totalFrames: number
  totalDuration: number
  error?: string
}

/**
 * 🎬 Основная функция генерации AI релса
 *
 * Техническая логика:
 * 1. Парсит шаблон и создает очередь кадров
 * 2. Для каждого кадра создает JSON параметры для FLUX Kontext
 * 3. Генерирует изображения последовательно
 * 4. Сохраняет результаты локально
 */
/**
 * 🎬 Основная функция генерации AI релса
 *
 * Техническая логика:
 * 1. Генерирует динамический сценарий с помощью GPT
 * 2. Для каждого кадра создает уникальный промпт
 * 3. Генерирует изображения последовательно
 * 4. Сохраняет результаты локально
 */
export const generateAIReel = async (
  params: ReelsGenerationParams
): Promise<ReelsGenerationResult> => {
  const {
    template,
    userPrompt,
    avatarPhotoUrl,
    productImageUrl,
    productName,
    telegram_id,
    username,
    is_ru,
    ctx,
  } = params

  logger.info('🎬 Starting AI Reel generation with dynamic scenario', {
    templateId: template.id,
    totalFrames: template.totalFrames,
    userPrompt,
    telegram_id,
  })

  const generatedFrames: GeneratedFrame[] = []
  let currentTimestamp = 0

  try {
    // 🎭 Генерируем динамический сценарий
    const scenarioResult = await generateReelsScenario({
      productName: productName || 'luxury product',
      productDescription: userPrompt || 'Premium cosmetics product',
      targetAudience: 'luxury beauty enthusiasts',
      style: template.id === 'product_advert' ? 'luxury' : 'arthaus',
      frameCount: template.totalFrames,
      language: is_ru ? 'ru' : 'en',
    })

    if (!scenarioResult.success) {
      throw new Error(`Scenario generation failed: ${scenarioResult.error}`)
    }

    console.log(`
🎬 ДИНАМИЧЕСКИЙ СЦЕНАРИЙ СОЗДАН:
📊 Кадров: ${scenarioResult.scenario.length}
🎭 Первый кадр: ${scenarioResult.scenario[0]?.title}
    `)

    // 🎬 Генерируем кадры по сценарию
    for (let i = 0; i < scenarioResult.scenario.length; i++) {
      const sceneFrame = scenarioResult.scenario[i]
      const frameNumber = i + 1

      console.log(`
🎬 === ГЕНЕРАЦИЯ КАДРА ${frameNumber}/${scenarioResult.scenario.length} ===
🎭 Название: ${sceneFrame.title}
📝 Описание: ${sceneFrame.description}
📸 Ракурс: ${sceneFrame.cameraAngle}
💡 Освещение: ${sceneFrame.lighting}
🎨 Настроение: ${sceneFrame.mood}
      `)

      // Выбираем промпт в зависимости от языка
      const prompt = is_ru ? sceneFrame.prompt_ru : sceneFrame.prompt_en

      console.log(`
🔤 ПРОМПТ ДЛЯ ГЕНЕРАЦИИ:
RU: ${sceneFrame.prompt_ru}
EN: ${sceneFrame.prompt_en}

🎯 ИСПОЛЬЗУЕМЫЙ: ${prompt}
      `)

      // Создаем параметры для FLUX Kontext
      const fluxParams = {
        prompt: prompt,
        inputImageUrl: avatarPhotoUrl,
        modelType: 'pro' as const,
        telegram_id,
        username,
        is_ru,
      }

      // Генерируем изображение
      const generationResult = await generateFluxKontextForInngest(fluxParams)

      if (!generationResult.success || !generationResult.image_url) {
        logger.error(`❌ Frame ${frameNumber} generation failed`, {
          frameNumber,
          error: generationResult.error,
        })
        continue
      }

      // Сохраняем информацию о кадре
      const frameData: GeneratedFrame = {
        sceneId: `scene_${frameNumber}`,
        subSceneId: `frame_${frameNumber}`,
        frameNumber,
        imageUrl: generationResult.image_url,
        prompt: prompt,
        cameraAngle: sceneFrame.cameraAngle,
        lighting: sceneFrame.lighting,
        mood: sceneFrame.mood,
        duration: sceneFrame.duration,
        timestamp: currentTimestamp,
      }

      generatedFrames.push(frameData)
      currentTimestamp += sceneFrame.duration

      logger.info(`✅ Frame ${frameNumber} generated successfully`, {
        frameNumber,
        imageUrl: generationResult.image_url,
        timestamp: currentTimestamp,
      })
    }

    logger.info('🎬 AI Reel generation completed successfully', {
      totalFrames: generatedFrames.length,
      totalDuration: currentTimestamp,
      telegram_id,
    })

    return {
      success: true,
      frames: generatedFrames,
      totalFrames: generatedFrames.length,
      totalDuration: currentTimestamp,
    }
  } catch (error) {
    logger.error('❌ AI Reel generation failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      framesGenerated: generatedFrames.length,
      telegram_id,
    })

    return {
      success: false,
      frames: generatedFrames,
      totalFrames: generatedFrames.length,
      totalDuration: currentTimestamp,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * 📢 Уведомление о прогрессе генерации
 */
async function notifyProgress(
  ctx: MyContext,
  currentFrame: number,
  totalFrames: number,
  scene: ReelsScene,
  is_ru: boolean
) {
  const progressPercent = Math.round((currentFrame / totalFrames) * 100)
  const sceneTitle = is_ru ? scene.title_ru : scene.title_en

  const message = is_ru
    ? `🎬 Генерация кадра ${currentFrame}/${totalFrames} (${progressPercent}%)\n🎭 Сцена: ${sceneTitle}`
    : `🎬 Generating frame ${currentFrame}/${totalFrames} (${progressPercent}%)\n🎭 Scene: ${sceneTitle}`

  try {
    if (ctx.chat?.id) {
      await ctx.telegram.sendMessage(ctx.chat.id, message)
    }
  } catch (error) {
    // Игнорируем ошибки уведомлений
    logger.warn('Failed to send progress notification', { error })
  }
}

/**
 * 🎞️ Сборка видео из кадров (будущая функция)
 */
export const assembleReelVideo = async (
  frames: GeneratedFrame[],
  telegram_id: string
): Promise<string> => {
  // TODO: Реализовать сборку видео из кадров
  // Можно использовать ffmpeg или специальный сервис

  logger.info('🎞️ Video assembly started', {
    framesCount: frames.length,
    totalDuration: frames.reduce((sum, frame) => sum + frame.duration, 0),
    telegram_id,
  })

  // Placeholder - возвращаем путь к будущему видео
  return `/uploads/${telegram_id}/reels/final_reel.mp4`
}

/**
 * 📊 Анализ шаблона и создание метаданных
 */
export const analyzeTemplate = (scenes: ReelsScene[]) => {
  const totalFrames = scenes.reduce(
    (sum, scene) => sum + scene.subScenes.length,
    0
  )
  const totalDuration = scenes.reduce((sum, scene) => sum + scene.duration, 0)

  const cameraAngles = scenes.flatMap(scene =>
    scene.subScenes.map(sub => sub.cameraAngle)
  )

  const uniqueCameraAngles = [...new Set(cameraAngles)]

  const lightingSetups = scenes.flatMap(scene =>
    scene.subScenes.map(sub => sub.lighting)
  )

  const uniqueLightingSetups = [...new Set(lightingSetups)]

  return {
    totalFrames,
    totalDuration,
    scenesCount: scenes.length,
    uniqueCameraAngles,
    uniqueLightingSetups,
    averageFramesPerScene: totalFrames / scenes.length,
    averageDurationPerFrame: totalDuration / totalFrames,
  }
}

/**
 * 🎬 Генерирует динамический сценарий релса с помощью GPT
 */
export const generateReelsScenario = async ({
  productName,
  productDescription,
  targetAudience,
  style,
  frameCount = 6,
  language = 'ru',
}: {
  productName: string
  productDescription: string
  targetAudience: string
  style: string // 'luxury', 'casual', 'arthaus', 'commercial'
  frameCount?: number
  language?: 'ru' | 'en'
}): Promise<{
  success: boolean
  scenario: Array<{
    frameNumber: number
    title: string
    description: string
    prompt_ru: string
    prompt_en: string
    cameraAngle: string
    lighting: string
    mood: string
    duration: number
  }>
  error?: string
}> => {
  try {
    const systemPrompt = `Ты - эксперт по созданию сценариев для коротких рекламных роликов (reels).

ЗАДАЧА: Создай сценарий для ${frameCount} кадров рекламного ролика.

ВАЖНЫЕ ПРАВИЛА:
1. КАЖДЫЙ КАДР = ОДНА ДЕВУШКА в ОДНОМ ракурсе (НЕ коллаж!)
2. Кадры должны быть СВЯЗАНЫ между собой как единая история
3. Промпты должны содержать "Same woman" для консистентности
4. НЕ используй "Multiple shots", "Cut to", "[Shot 1]" и подобное
5. Создай УНИКАЛЬНЫЕ промпты для каждого кадра

СТИЛЬ: ${style}
ЦЕЛЕВАЯ АУДИТОРИЯ: ${targetAudience}

Ответь ТОЛЬКО в JSON формате:`

    const userPrompt = `Создай сценарий рекламного ролика для "${productName}".

Описание продукта: ${productDescription}

Количество кадров: ${frameCount}

Формат ответа (JSON):
{
  "scenario": [
    {
      "frameNumber": 1,
      "title": "Краткое название кадра",
      "description": "Описание что происходит в кадре",
      "prompt_ru": "Промпт на русском для генерации изображения",
      "prompt_en": "Prompt in English for image generation",
      "cameraAngle": "medium_shot/close_up/wide_shot/profile/beauty_closeup",
      "lighting": "studio_lighting/natural_light/golden_hour/soft_beauty",
      "mood": "elegant/confident/luxurious/natural",
      "duration": 5
    }
  ]
}`

    console.log(`
🎬 ГЕНЕРАЦИЯ СЦЕНАРИЯ РЕЛСА:
📝 Продукт: ${productName}
🎭 Стиль: ${style}
👥 Аудитория: ${targetAudience}
🎞️ Кадров: ${frameCount}
    `)

    // Создаем фиктивные данные пользователя для answerAi
    const userData = {
      username: 'reels_generator',
      first_name: 'AI',
      last_name: 'Assistant',
      company: 'NeuroBlogger',
      position: 'Content Creator',
      designation: 'AI',
    }

    const aiResponse = await answerAi(
      'gpt-4o',
      userData,
      userPrompt,
      language === 'ru' ? 'Russian' : 'English',
      systemPrompt
    )

    if (!aiResponse) {
      throw new Error('Failed to generate scenario with AI')
    }

    console.log(`
🤖 RAW AI RESPONSE:
${aiResponse}
    `)

    // Очищаем ответ от markdown блоков
    let cleanResponse = aiResponse.trim()

    // Удаляем markdown блоки ```json и ```
    if (cleanResponse.startsWith('```json')) {
      cleanResponse = cleanResponse
        .replace(/^```json\s*/, '')
        .replace(/\s*```$/, '')
    } else if (cleanResponse.startsWith('```')) {
      cleanResponse = cleanResponse
        .replace(/^```\s*/, '')
        .replace(/\s*```$/, '')
    }

    console.log(`
🧹 CLEANED RESPONSE:
${cleanResponse}
    `)

    // Парсим JSON ответ
    const scenarioData = JSON.parse(cleanResponse)

    console.log(`
✅ СЦЕНАРИЙ СОЗДАН УСПЕШНО:
📊 Кадров сгенерировано: ${scenarioData.scenario.length}
🎬 Первый кадр: ${scenarioData.scenario[0]?.title}
🎬 Последний кадр: ${scenarioData.scenario[scenarioData.scenario.length - 1]?.title}
    `)

    return {
      success: true,
      scenario: scenarioData.scenario,
    }
  } catch (error) {
    logger.error('❌ Failed to generate reels scenario', {
      error: error instanceof Error ? error.message : 'Unknown error',
      productName,
      frameCount,
    })

    return {
      success: false,
      scenario: [],
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
