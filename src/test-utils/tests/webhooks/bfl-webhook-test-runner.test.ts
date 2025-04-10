/**
 * Скрипт для тестирования вебхуков BFL
 */
<<<<<<< HEAD:src/test-utils/bfl-webhook-test-runner.ts
import { BFLWebhookTester } from './webhook-tests'
import { Logger as logger } from '../utils/logger'

// Интерфейс для результатов теста (должен совпадать с интерфейсом в webhook-tests.ts)
interface TestResult {
  name: string
  success: boolean
  message: string
  details?: any
  error?: string
  duration?: number
}
=======
import { BFLWebhookTester } from './webhook.test'
import { logger } from '@/utils/logger'
import { TestResult } from './types'
>>>>>>> feature/digital-avatar-body-tests:src/test-utils/tests/webhooks/bfl-webhook-test-runner.test.ts

// Интерфейс для итогов тестирования
interface TestSummary {
  success: boolean
  totalTests: number
  successCount: number
  failCount: number
  results: TestResult[]
}

async function runBFLWebhookTests(): Promise<TestSummary> {
  logger.info({
    message: '🚀 Запуск тестов BFL вебхуков',
    description: 'Starting BFL webhook tests',
  })

  const tester = new BFLWebhookTester()
  const results = await tester.runAllTests()

  // Подсчитываем статистику
  const successCount = results.filter(r => r.success).length
  const failCount = results.length - successCount

  logger.info({
    message: '📊 Результаты тестов BFL вебхуков',
    description: 'BFL webhook test results',
    successCount,
    failCount,
    totalTests: results.length,
  })

  return {
    success: failCount === 0,
    totalTests: results.length,
    successCount,
    failCount,
    results,
  }
}

// Запускаем тесты, если файл запущен напрямую
if (require.main === module) {
  runBFLWebhookTests()
    .then(summary => {
      logger.info({
        message: '📊 Итоги тестирования BFL вебхуков',
        description: 'BFL webhook testing summary',
        summary,
      })

      // Завершаем процесс с соответствующим статусом
      process.exit(summary.success ? 0 : 1)
    })
    .catch(error => {
      logger.error({
        message: '💥 Критическая ошибка при запуске тестов BFL вебхуков',
        description: 'Critical error during BFL webhook tests',
        error: error.message,
        stack: error.stack,
      })
      process.exit(1)
    })
}

export { runBFLWebhookTests }
