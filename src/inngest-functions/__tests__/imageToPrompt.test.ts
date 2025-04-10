import { imageToPromptFunction } from '../imageToPrompt'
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
 * Базовый тест функции imageToPrompt
 */
export async function testImageToPromptBasic(): Promise<any> {
  logger.info('🧪 Запуск базового теста анализа изображения', {
    description: 'Running basic image analysis test',
  })

  const tester = new InngestFunctionTester({
    name: 'Image To Prompt Basic Test',
    verbose: true,
  })

  // Мокаем getUserBalance
  tester.mockFunction('@/core/supabase/getUserBalance', async () => {
    return 1000
  })

  // Мокаем getBotByName
  tester.mockFunction('@/core/bot/getBotByName', async () => {
    return {
      bot: {
        telegram: {
          sendMessage: async () => true
        }
      }
    }
  })

  // Мокаем axios.post
  tester.mockFunction('axios.post', async () => {
    return {
      data: {
        event_id: 'test-event-id'
      }
    }
  })

  // Мокаем axios.get
  tester.mockFunction('axios.get', async () => {
    return {
      data: 'data: ' + JSON.stringify(['dummy', 'A beautiful mountain landscape with snow and trees'])
    }
  })

  // Мокаем inngest.send
  tester.mockFunction('inngest.send', async () => {
    return { success: true }
  })

  // Отправляем событие
  const result = await tester.sendEvent('image/to-prompt.generate', {
    data: {
      image: 'https://example.com/test-image.jpg',
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot',
      cost_per_image: 50
    }
  })

  // Проверяем успешность
  assert.equal(result.success, true, 'Processing should be successful')

  logger.info('✅ Базовый тест анализа изображения завершен успешно', {
    description: 'Basic image analysis test completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Базовый тест анализа изображения',
    result,
  }
}

/**
 * Тест обработки изображения для русскоязычных пользователей
 */
export async function testImageToPromptRussian(): Promise<any> {
  logger.info('🧪 Запуск теста анализа изображения для русскоязычного пользователя', {
    description: 'Running image analysis test for Russian user',
  })

  const tester = new InngestFunctionTester({
    name: 'Image To Prompt Russian Test',
    verbose: true,
  })

  // Мокаем getUserBalance
  tester.mockFunction('@/core/supabase/getUserBalance', async () => {
    return 1000
  })

  // Мокаем getBotByName с проверкой русских сообщений
  tester.mockFunction('@/core/bot/getBotByName', async () => {
    return {
      bot: {
        telegram: {
          sendMessage: async (chat_id: string, text: string, options?: any) => {
            // Проверяем, что сообщения на русском
            if (text.includes('Генерация промпта')) {
              logger.info('✅ Получено сообщение на русском: ' + text)
            }
            return true
          }
        }
      }
    }
  })

  // Мокаем axios.post
  tester.mockFunction('axios.post', async () => {
    return {
      data: {
        event_id: 'test-event-id'
      }
    }
  })

  // Мокаем axios.get
  tester.mockFunction('axios.get', async () => {
    return {
      data: 'data: ' + JSON.stringify(['dummy', 'Красивый горный пейзаж со снегом и деревьями'])
    }
  })

  // Мокаем inngest.send
  tester.mockFunction('inngest.send', async () => {
    return { success: true }
  })

  // Отправляем событие с русскоязычным пользователем
  const result = await tester.sendEvent('image/to-prompt.generate', {
    data: {
      image: 'https://example.com/test-image.jpg',
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: true,
      bot_name: 'test_bot',
      cost_per_image: 50
    }
  })

  // Проверяем успешность
  assert.equal(result.success, true, 'Processing should be successful')

  logger.info('✅ Тест анализа изображения для русскоязычного пользователя завершен успешно', {
    description: 'Image analysis test for Russian user completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Тест анализа изображения для русскоязычного пользователя',
    result,
  }
}

/**
 * Основная функция для запуска всех тестов
 */
export async function testImageToPrompt(): Promise<any> {
  logger.info('🚀 Запуск тестов анализа изображения', {
    description: 'Running image analysis tests',
  })

  const basicResult = await testImageToPromptBasic()
  const russianResult = await testImageToPromptRussian()

  return {
    success: basicResult.success && russianResult.success,
    message: 'Тесты анализа изображения выполнены',
    tests: [basicResult, russianResult]
  }
}

// Если вызван напрямую, запускаем тест
if (require.main === module) {
  testImageToPrompt()
    .then(result => {
      console.log('Результаты тестов imageToPrompt:', result);
      if (!result.success) {
        process.exit(1);
      }
    })
    .catch(error => {
      console.error('Ошибка при выполнении тестов imageToPrompt:', error);
      process.exit(1);
    });
} 