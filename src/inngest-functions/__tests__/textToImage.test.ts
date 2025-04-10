import { textToImageFunction } from '../textToImage.inngest'
import { InngestFunctionTester } from '@/test-utils/testers/InngestFunctionTester'
import { logger } from '@/utils/logger'
import { ModeEnum } from '@/types/modes'
import assert from '@/test-utils/core/assert'

// Расширяем тип для InngestFunctionTester
declare module '@/test-utils/testers/InngestFunctionTester' {
  interface InngestFunctionTester {
    mockFunction(path: string, implementation: (...args: any[]) => any): void;
    sendEvent(name: string, payload: any): Promise<any>;
  }
}

/**
 * Базовый тест функции textToImage
 */
export async function testTextToImageBasic(): Promise<any> {
  logger.info('🧪 Запуск базового теста генерации изображения из текста', {
    description: 'Running basic text to image generation test',
  })

  const tester = new InngestFunctionTester({
    name: 'Text To Image Basic Test',
    verbose: true,
  })

  // Мокаем getUserBalance
  tester.mockFunction('@/core/supabase/getUserBalance', async () => {
    return 1000
  })

  // Мокаем getUserByTelegramIdString
  tester.mockFunction('@/core/supabase/getUserByTelegramIdString', async () => {
    return {
      id: 1,
      telegram_id: '123456789',
      level: 5,
      credits: 1000
    }
  })

  // Мокаем getAspectRatio
  tester.mockFunction('@/core/supabase/getAspectRatio', async () => {
    return '1:1'
  })

  // Мокаем savePrompt
  tester.mockFunction('@/core/supabase/savePrompt', async () => {
    return 'prompt-id-123'
  })

  // Мокаем saveFileLocally
  tester.mockFunction('@/helpers/saveFileLocally', async () => {
    return '/tmp/test-image.jpeg'
  })

  // Мокаем downloadFile
  tester.mockFunction('@/helpers/downloadFile', async () => {
    return Buffer.from('test-image-data')
  })

  // Мокаем pulse
  tester.mockFunction('@/helpers/pulse', async () => {
    return { success: true }
  })

  // Мокаем processApiResponse
  tester.mockFunction('@/helpers/processApiResponse', async () => {
    return 'https://example.com/generated-image.jpg'
  })

  // Мокаем replicate.run
  tester.mockFunction('@/core/replicate/run', async () => {
    return {
      output: ['https://example.com/generated-image.jpg']
    }
  })

  // Мокаем getBotByName
  tester.mockFunction('@/core/bot/getBotByName', async () => {
    return {
      bot: {
        telegram: {
          sendMessage: async () => true,
          sendPhoto: async () => true
        }
      }
    }
  })

  // Мокаем inngest.send
  tester.mockFunction('inngest.send', async () => {
    return { success: true }
  })

  // Отправляем событие
  const result = await tester.sendEvent('text-to-image.requested', {
    data: {
      prompt: 'A beautiful sunset over mountains',
      model: 'recraft v3',
      num_images: 1,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot'
    }
  })

  // Проверяем успешность
  assert.equal(result.success, true, 'Processing should be successful')

  logger.info('✅ Базовый тест генерации изображения из текста завершен успешно', {
    description: 'Basic text to image generation test completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Базовый тест генерации изображения из текста',
    result,
  }
}

/**
 * Тест генерации множества изображений из текста
 */
export async function testTextToImageMultiple(): Promise<any> {
  logger.info('🧪 Запуск теста генерации множества изображений из текста', {
    description: 'Running multiple images generation test',
  })

  const tester = new InngestFunctionTester({
    name: 'Text To Image Multiple Test',
    verbose: true,
  })

  // Мокаем getUserBalance
  tester.mockFunction('@/core/supabase/getUserBalance', async () => {
    return 5000
  })

  // Мокаем getUserByTelegramIdString
  tester.mockFunction('@/core/supabase/getUserByTelegramIdString', async () => {
    return {
      id: 1,
      telegram_id: '123456789',
      level: 5,
      credits: 5000
    }
  })

  // Мокаем getAspectRatio
  tester.mockFunction('@/core/supabase/getAspectRatio', async () => {
    return '1:1'
  })

  // Мокаем savePrompt
  tester.mockFunction('@/core/supabase/savePrompt', async () => {
    return 'prompt-id-123'
  })

  // Мокаем saveFileLocally
  tester.mockFunction('@/helpers/saveFileLocally', async () => {
    return '/tmp/test-image.jpeg'
  })

  // Мокаем downloadFile
  tester.mockFunction('@/helpers/downloadFile', async () => {
    return Buffer.from('test-image-data')
  })

  // Мокаем pulse
  tester.mockFunction('@/helpers/pulse', async () => {
    return { success: true }
  })

  // Мокаем processApiResponse
  tester.mockFunction('@/helpers/processApiResponse', async () => {
    return 'https://example.com/generated-image.jpg'
  })

  // Мокаем replicate.run
  tester.mockFunction('@/core/replicate/run', async () => {
    return {
      output: ['https://example.com/generated-image.jpg']
    }
  })

  // Мокаем getBotByName
  tester.mockFunction('@/core/bot/getBotByName', async () => {
    return {
      bot: {
        telegram: {
          sendMessage: async () => true,
          sendPhoto: async () => true
        }
      }
    }
  })

  // Мокаем inngest.send
  tester.mockFunction('inngest.send', async () => {
    return { success: true }
  })

  // Отправляем событие
  const result = await tester.sendEvent('text-to-image.requested', {
    data: {
      prompt: 'A beautiful sunset over mountains',
      model: 'recraft v3',
      num_images: 3,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot'
    }
  })

  // Проверяем успешность
  assert.equal(result.success, true, 'Processing should be successful')

  logger.info('✅ Тест генерации множества изображений из текста завершен успешно', {
    description: 'Multiple images generation test completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Тест генерации множества изображений из текста',
    result,
  }
}

/**
 * Тест генерации изображения из текста для русскоязычных пользователей
 */
export async function testTextToImageRussian(): Promise<any> {
  logger.info('🧪 Запуск теста генерации изображения для русскоязычного пользователя', {
    description: 'Running text to image generation test for Russian user',
  })

  const tester = new InngestFunctionTester({
    name: 'Text To Image Russian Test',
    verbose: true,
  })

  // Мокаем getUserBalance
  tester.mockFunction('@/core/supabase/getUserBalance', async () => {
    return 1000
  })

  // Мокаем getUserByTelegramIdString
  tester.mockFunction('@/core/supabase/getUserByTelegramIdString', async () => {
    return {
      id: 1,
      telegram_id: '123456789',
      level: 5,
      credits: 1000
    }
  })

  // Мокаем getAspectRatio
  tester.mockFunction('@/core/supabase/getAspectRatio', async () => {
    return '1:1'
  })

  // Мокаем savePrompt
  tester.mockFunction('@/core/supabase/savePrompt', async () => {
    return 'prompt-id-123'
  })

  // Мокаем saveFileLocally
  tester.mockFunction('@/helpers/saveFileLocally', async () => {
    return '/tmp/test-image.jpeg'
  })

  // Мокаем downloadFile
  tester.mockFunction('@/helpers/downloadFile', async () => {
    return Buffer.from('test-image-data')
  })

  // Мокаем pulse
  tester.mockFunction('@/helpers/pulse', async () => {
    return { success: true }
  })

  // Мокаем processApiResponse
  tester.mockFunction('@/helpers/processApiResponse', async () => {
    return 'https://example.com/generated-image.jpg'
  })

  // Мокаем replicate.run
  tester.mockFunction('@/core/replicate/run', async () => {
    return {
      output: ['https://example.com/generated-image.jpg']
    }
  })

  // Мокаем getBotByName с проверкой русских сообщений
  tester.mockFunction('@/core/bot/getBotByName', async () => {
    return {
      bot: {
        telegram: {
          sendMessage: async (chat_id: string, text: string, options?: any) => {
            // Проверяем, что сообщения на русском
            if (text.includes('Генерация') || text.includes('Готово')) {
              logger.info('✅ Получено сообщение на русском: ' + text)
            }
            return true
          },
          sendPhoto: async () => true
        }
      }
    }
  })

  // Мокаем inngest.send
  tester.mockFunction('inngest.send', async () => {
    return { success: true }
  })

  // Отправляем событие с русскоязычным пользователем
  const result = await tester.sendEvent('text-to-image.requested', {
    data: {
      prompt: 'Красивый закат над горами',
      model: 'recraft v3',
      num_images: 1,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: true,
      bot_name: 'test_bot'
    }
  })

  // Проверяем успешность
  assert.equal(result.success, true, 'Processing should be successful')

  logger.info('✅ Тест генерации изображения для русскоязычного пользователя завершен успешно', {
    description: 'Text to image generation test for Russian user completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Тест генерации изображения для русскоязычного пользователя',
    result,
  }
}

/**
 * Тест использования модели Luma/photon
 */
export async function testTextToImageLumaModel(): Promise<any> {
  logger.info('🧪 Запуск теста генерации изображения с моделью Luma/photon', {
    description: 'Running text to image generation test with Luma/photon model',
  })

  const tester = new InngestFunctionTester({
    name: 'Text To Image Luma Model Test',
    verbose: true,
  })

  // Мокаем getUserBalance
  tester.mockFunction('@/core/supabase/getUserBalance', async () => {
    return 1000
  })

  // Мокаем getUserByTelegramIdString
  tester.mockFunction('@/core/supabase/getUserByTelegramIdString', async () => {
    return {
      id: 1,
      telegram_id: '123456789',
      level: 5,
      credits: 1000
    }
  })

  // Мокаем getAspectRatio
  tester.mockFunction('@/core/supabase/getAspectRatio', async () => {
    return '16:9'  // Намеренно выбираем неподдерживаемое соотношение для Luma
  })

  // Мокаем savePrompt
  tester.mockFunction('@/core/supabase/savePrompt', async () => {
    return 'prompt-id-luma-123'
  })

  // Мокаем saveFileLocally
  tester.mockFunction('@/helpers/saveFileLocally', async () => {
    return '/tmp/luma-test-image.jpeg'
  })

  // Мокаем downloadFile
  tester.mockFunction('@/helpers/downloadFile', async () => {
    return Buffer.from('luma-test-image-data')
  })

  // Мокаем pulse
  tester.mockFunction('@/helpers/pulse', async () => {
    return { success: true }
  })

  // Мокаем processApiResponse
  tester.mockFunction('@/helpers/processApiResponse', async () => {
    return 'https://example.com/generated-luma-image.jpg'
  })

  // Мокаем replicate.run и проверяем, что аспект был установлен в 1:1 для Luma
  tester.mockFunction('@/core/replicate/run', async (modelKey, params) => {
    // Проверяем, что для Luma/photon всегда используется aspect_ratio 1:1
    logger.info('Проверка параметров модели:', { modelKey, params })
    
    assert.equal(modelKey, 'luma/photon', 'Model key should be luma/photon')
    assert.equal(params.input.aspect_ratio, '1:1', 'Aspect ratio should be forced to 1:1 for Luma model')
    
    return {
      output: ['https://example.com/generated-luma-image.jpg']
    }
  })

  // Мокаем getBotByName
  tester.mockFunction('@/core/bot/getBotByName', async () => {
    return {
      bot: {
        telegram: {
          sendMessage: async () => true,
          sendPhoto: async () => true
        }
      }
    }
  })

  // Мокаем inngest.send
  tester.mockFunction('inngest.send', async () => {
    return { success: true }
  })

  // Отправляем событие с моделью Luma/photon
  const result = await tester.sendEvent('text-to-image.requested', {
    data: {
      prompt: 'A futuristic cityscape',
      model: 'luma/photon',
      num_images: 1,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot'
    }
  })

  // Проверяем успешность
  assert.equal(result.success, true, 'Processing should be successful')

  logger.info('✅ Тест генерации изображения с моделью Luma/photon завершен успешно', {
    description: 'Text to image generation test with Luma/photon model completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Тест генерации изображения с моделью Luma/photon',
    result,
  }
}

/**
 * Основная функция для запуска всех тестов
 */
export async function testTextToImage(): Promise<any> {
  logger.info('🚀 Запуск тестов генерации изображений из текста', {
    description: 'Running text to image generation tests',
  })

  const basicResult = await testTextToImageBasic()
  const multipleResult = await testTextToImageMultiple()
  const russianResult = await testTextToImageRussian()
  const lumaModelResult = await testTextToImageLumaModel()

  return {
    success: basicResult.success && multipleResult.success && russianResult.success && lumaModelResult.success,
    message: 'Тесты генерации изображений из текста выполнены',
    tests: [basicResult, multipleResult, russianResult, lumaModelResult]
  }
}

// Если вызван напрямую, запускаем тест
if (require.main === module) {
  testTextToImage()
    .then(result => {
      console.log('Результаты тестов textToImage:', result);
      if (!result.success) {
        process.exit(1);
      }
    })
    .catch(error => {
      console.error('Ошибка при выполнении тестов textToImage:', error);
      process.exit(1);
    });
} 