import { config } from 'dotenv'
import { generateImageToVideo } from '@/services/neuro/video/generateImageToVideo'
import { logger } from '@/utils/logger'

// Загружаем переменные окружения из .env файла
config()

async function testGenerateImageToVideo() {
  logger.info('🎬 Начинаем тестирование generateImageToVideo')
  
  // Проверяем наличие токена
  if (!process.env.REPLICATE_API_TOKEN) {
    logger.error('❌ REPLICATE_API_TOKEN не найден в .env файле')
    process.exit(1)
  }
  
  // Тестовые данные
  const testCases = [
    {
      name: '✅ Генерация видео из реального изображения',
      input: {
        telegramId: '42424242',
        imageUrl: 'https://raw.githubusercontent.com/CompVis/stable-diffusion/main/assets/stable-samples/img2img/sketch-mountains-input.jpg',
        prompt: 'Convert this mountain sketch into a cinematic video with realistic mountains, snow peaks, and dynamic clouds'
      }
    },
    {
      name: '✅ Успешная генерация видео',
      input: {
        telegramId: '123',
        imageUrl: 'https://example.com/image.jpg',
        prompt: 'test prompt'
      }
    },
    {
      name: '✅ Генерация с русским промптом',
      input: {
        telegramId: '123',
        imageUrl: 'https://example.com/image.jpg',
        prompt: 'тестовый промпт на русском'
      }
    },
    {
      name: '❌ Проверка на пустые параметры',
      input: {
        telegramId: '',
        imageUrl: '',
        prompt: ''
      },
      shouldFail: true
    }
  ]

  // Прогоняем тесты
  for (const test of testCases) {
    try {
      logger.info(`\n🧪 Тест: ${test.name}`)
      logger.info('📥 Входные данные:', test.input)
      
      const result = await generateImageToVideo(test.input)
      
      if (test.shouldFail) {
        logger.error('❌ Тест провален: должна была быть ошибка')
        process.exit(1)
      }

      // Проверяем, что результат - это валидный URL видео
      const isValidVideoUrl = result.startsWith('https://') && 
        (result.endsWith('.mp4') || result.includes('replicate.delivery')) &&
        result.includes('replicate')

      if (!isValidVideoUrl) {
        logger.error('❌ Тест провален: неверный формат URL')
        logger.error(`Получили: ${result}`)
        logger.error('URL должен быть в формате https://*.replicate.*/**.mp4')
        process.exit(1)
      }

      logger.info('✅ Тест пройден успешно!')
      logger.info('📤 Сгенерированное видео:', result)

    } catch (error) {
      if (test.shouldFail) {
        logger.info('✅ Тест пройден: ошибка получена как ожидалось')
        continue
      }
      
      logger.error('❌ Тест провален с ошибкой:', error)
      process.exit(1)
    }
  }

  logger.info('\n🎉 Все тесты пройдены успешно!')
}

// Запускаем тесты
testGenerateImageToVideo().catch(error => {
  logger.error('❌ Ошибка при выполнении тестов:', error)
  process.exit(1)
}) 