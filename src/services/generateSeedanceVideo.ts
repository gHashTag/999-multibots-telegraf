import { logger } from '@/utils/logger'
import { replicate } from '@/core/replicate'

export interface SeedanceVideoParams {
  inputImageUrl: string
  prompt: string
  telegram_id: string
  username: string
  is_ru: boolean
  duration?: number
  fps?: number
  resolution?: string
}

export interface SeedanceVideoResult {
  success: boolean
  video_url?: string
  duration?: number
  error?: string
}

/**
 * 🎥 Генерирует видео из изображения с помощью Seedance Pro
 */
export async function generateSeedanceVideo(
  params: SeedanceVideoParams
): Promise<SeedanceVideoResult> {
  const {
    inputImageUrl,
    prompt,
    telegram_id,
    username,
    duration = 5,
    fps = 24,
    resolution = '1080p',
  } = params

  try {
    logger.info('🎬 Starting Seedance Pro video generation', {
      telegram_id,
      username,
      inputImageUrl: inputImageUrl.substring(0, 100) + '...',
      prompt: prompt.substring(0, 100) + '...',
      duration,
      fps,
      resolution,
    })

    // Читаем изображение локально если это localhost URL
    let imageInput = inputImageUrl
    if (inputImageUrl.includes('localhost')) {
      const path = inputImageUrl.replace('http://localhost:2999', '')
      const fs = await import('fs')
      const fullPath = `/Users/playra/999-multibots-telegraf${path}`

      try {
        const imageBuffer = fs.readFileSync(fullPath)
        const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`
        imageInput = base64Image

        logger.info('📁 Local image converted to base64', {
          telegram_id,
          originalPath: fullPath,
          base64Length: base64Image.length,
        })
      } catch (error) {
        logger.warn('⚠️ Failed to read local image, using URL', {
          telegram_id,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    // Используем точно тот же паттерн, что и в generateImageToVideo.ts
    const { VIDEO_MODELS_CONFIG } = await import(
      '@/modules/videoGenerator/config/models.config'
    )
    const modelConfig = VIDEO_MODELS_CONFIG['seedance-1-pro']

    if (!modelConfig) {
      throw new Error('Seedance Pro model configuration not found')
    }

    // Создаем input точно так же, как в рабочем коде
    const modelInput = {
      ...modelConfig.api.input, // Включаем базовые параметры API
      prompt: prompt,
      resolution: resolution,
      [modelConfig.imageKey]: imageInput, // Используем правильный imageKey из конфига
    }

    logger.info('🔧 Using existing working pattern for Seedance Pro', {
      telegram_id,
      modelInput: {
        ...modelInput,
        [modelConfig.imageKey]: imageInput.substring(0, 50) + '...',
      },
      imageKey: modelConfig.imageKey,
    })

    // Вызываем Seedance Pro через Replicate точно так же, как в рабочем коде
    const replicateResult = await replicate.run(modelConfig.api.model as any, {
      input: modelInput,
    })

    logger.info('🎥 Seedance Pro result received', {
      telegram_id,
      resultType: typeof replicateResult,
      isArray: Array.isArray(replicateResult),
    })

    // Обрабатываем результат
    let videoUrl: string | undefined
    if (Array.isArray(replicateResult) && replicateResult.length > 0) {
      videoUrl = replicateResult[0] as string
    } else if (typeof replicateResult === 'string') {
      videoUrl = replicateResult
    }

    if (!videoUrl) {
      throw new Error('Failed to get video URL from Seedance Pro')
    }

    logger.info('✅ Seedance Pro video generated successfully', {
      telegram_id,
      videoUrl: videoUrl.substring(0, 100) + '...',
      duration,
    })

    return {
      success: true,
      video_url: videoUrl,
      duration: duration,
    }
  } catch (error) {
    logger.error('❌ Seedance Pro video generation failed', {
      telegram_id,
      error: error instanceof Error ? error.message : String(error),
    })

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Video generation failed',
    }
  }
}
