import { logger } from '@/utils/logger'
import Replicate from 'replicate'
import { generateImageToVideo as PlanBGenerateImageToVideo } from '@/services/plan_b/generateImageToVideo'

interface GenerateImageToVideoParams {
  telegramId: string
  imageUrl: string
  prompt: string
  username?: string
  isRu?: boolean
  botName?: string
  options?: {
    disable_telegram_sending?: boolean
  }
}

/**
 * Генерирует видео из изображения используя Replicate API и отправляет его в Telegram
 */
export async function generateImageToVideo(params: GenerateImageToVideoParams): Promise<string> {
  const { telegramId = '144022504', imageUrl = '', prompt = '', username = '', isRu = false, botName = 'main', options = {} } = params
  
  // Валидация
  if (!telegramId || !imageUrl || !prompt) {
    throw new Error('Invalid parameters')
  }

  // Проверяем наличие токена
  if (!process.env.REPLICATE_API_TOKEN) {
    throw new Error('REPLICATE_API_TOKEN not found in environment variables')
  }

  try {
    logger.info('🎬 Начинаем генерацию видео', { telegramId, imageUrl })
    
    // Используем Plan B версию для генерации и отправки
    const result = await PlanBGenerateImageToVideo(
      imageUrl,
      prompt,
      'haiper-video-2', // Используем модель по умолчанию
      telegramId,
      username,
      isRu,
      botName
    )

    // Проверяем и преобразуем результат
    if (typeof result === 'string') {
      return result
    } else if (result.videoUrl) {
      return result.videoUrl
    }

    throw new Error('Invalid response format')

  } catch (error) {
    logger.error('❌ Ошибка при генерации видео:', error)
    throw error
  }
} 