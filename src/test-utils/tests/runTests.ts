import { TestResult } from '../core/types'
import { logger } from '@/utils/logger'
import { runImageToPromptTests } from './inngest/imageToPromptTest'
import { runNeuroImageGenerationTests } from './inngest/neuroImageGenerationTest'
import { runTextToImageTests } from './inngest/textToImageTest'
import { runImageToPromptNativeTests } from './inngest/imageToPromptTestNative'
import { runTextToImageNativeTests } from './inngest/textToImageTestNative'

export async function runAllTests(options: { verbose?: boolean } = {}): Promise<TestResult[]> {
  logger.info('Running all tests...')
  
  const allResults: TestResult[] = []
  
  try {
    // Inngest function tests
    const imageToPromptResults = await runImageToPromptTests(options)
    allResults.push(...imageToPromptResults)
    
    // Запуск нативных тестов imageToPrompt
    const imageToPromptNativeResults = await runImageToPromptNativeTests(options)
    allResults.push(...imageToPromptNativeResults)
    
    // Запуск нативных тестов textToImage
    const textToImageNativeResults = await runTextToImageNativeTests(options)
    allResults.push(...textToImageNativeResults)
    
    const neuroImageResults = await runNeuroImageGenerationTests(options)
    allResults.push(...neuroImageResults)
    
    const textToImageResults = await runTextToImageTests(options)
    allResults.push(...textToImageResults)
    
    const passedTests = allResults.filter(r => r.passed).length
    logger.info(`📊 Тесты выполнены: ${passedTests}/${allResults.length} успешно`, {
      description: `Tests completed: ${passedTests}/${allResults.length} passed`
    })
  } catch (error: any) {
    logger.error(`❌ Критическая ошибка при запуске тестов: ${error.message}`, {
      description: `Critical error running tests: ${error.message}`
    })
  }
  
  return allResults
}

// Запускаем тесты если файл запущен напрямую
if (require.main === module) {
  runAllTests({ verbose: true }).then(results => {
    logger.info({
      message: '📊 Результаты всех тестов',
      description: 'All tests results',
      success: results.every(r => r.passed),
      details: results
    })
    
    if (!results.every(r => r.passed)) {
      process.exit(1)
    }
  }).catch(error => {
    logger.error('Критическая ошибка при запуске тестов:', error)
    process.exit(1)
  })
} 