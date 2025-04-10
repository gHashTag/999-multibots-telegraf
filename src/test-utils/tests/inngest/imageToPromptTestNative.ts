import { logger } from '@/utils/logger'
import { TestCategory } from '../../core/categories'
import { TestResult } from '../../core/types'
import {
  testImageToPromptBasic,
  testImageToPromptRussian,
  testImageToPrompt
} from '@/inngest-functions/__tests__/imageToPrompt.test'

/**
 * Результат тестирования imageToPrompt
 */
export interface ImageToPromptNativeTestResult extends TestResult {
  details?: {
    originalTestResult?: any;
    [key: string]: any;
  };
}

/**
 * Запуск базового теста imageToPrompt через нативную систему тестирования
 */
export async function testImageToPromptBasicNative(
  options: { verbose?: boolean } = {}
): Promise<ImageToPromptNativeTestResult> {
  const testName = 'Image to Prompt - Basic Test (Native)'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Запускаем тест из Jest-подобной системы
    const result = await testImageToPromptBasic()
    
    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: result.success,
      passed: result.success,
      name: testName,
      message: 'Successfully tested image to prompt generation using native test system',
      category: TestCategory.Inngest,
      duration: executionTime,
      details: {
        executionTime,
        originalTestResult: result
      }
    }
  } catch (error: any) {
    const endTime = Date.now()
    const executionTime = endTime - startTime

    logger.error(`[${testName}] Test failed: ${error.message}`)

    return {
      success: false,
      passed: false,
      name: testName,
      message: `Failed to test image to prompt with native system: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Запуск теста imageToPrompt для русскоязычных пользователей через нативную систему тестирования
 */
export async function testImageToPromptRussianNative(
  options: { verbose?: boolean } = {}
): Promise<ImageToPromptNativeTestResult> {
  const testName = 'Image to Prompt - Russian User Test (Native)'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Запускаем тест из Jest-подобной системы
    const result = await testImageToPromptRussian()
    
    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: result.success,
      passed: result.success,
      name: testName,
      message: 'Successfully tested image to prompt generation for Russian users using native test system',
      category: TestCategory.Inngest,
      duration: executionTime,
      details: {
        executionTime,
        originalTestResult: result,
        isRussianTest: true
      }
    }
  } catch (error: any) {
    const endTime = Date.now()
    const executionTime = endTime - startTime

    logger.error(`[${testName}] Test failed: ${error.message}`)

    return {
      success: false,
      passed: false,
      name: testName,
      message: `Failed to test image to prompt for Russian users with native system: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Запуск всех тестов для imageToPrompt через нативную систему тестирования
 */
export async function runImageToPromptNativeTests(
  options: { verbose?: boolean } = {}
): Promise<ImageToPromptNativeTestResult[]> {
  logger.info('🏙️ Запуск нативных тестов Image to Prompt...', { 
    description: 'Starting native Image to Prompt tests...' 
  })
  
  const results: ImageToPromptNativeTestResult[] = []
  
  try {
    // Запуск базового теста
    const basicResult = await testImageToPromptBasicNative(options)
    results.push(basicResult)
    
    // Запуск теста для русскоязычных пользователей
    const russianResult = await testImageToPromptRussianNative(options)
    results.push(russianResult)
    
    const passedTests = results.filter(r => r.passed).length
    logger.info(`📊 Нативные тесты Image to Prompt завершены: ${passedTests}/${results.length} успешно`, {
      description: `Native Image to Prompt tests completed: ${passedTests}/${results.length} passed`
    })
  } catch (error: any) {
    logger.error(`❌ Ошибка при запуске нативных тестов Image to Prompt: ${error.message}`, {
      description: `Error running native Image to Prompt tests: ${error.message}`
    })
  }
  
  return results
}

// Запуск тестов если файл запущен напрямую
if (require.main === module) {
  runImageToPromptNativeTests({ verbose: true }).then(results => {
    logger.info({
      message: '📊 Результаты нативных тестов Image to Prompt',
      description: 'Native Image to Prompt tests results',
      success: results.every(r => r.success),
      details: results
    })
    
    if (!results.every(r => r.success)) {
      process.exit(1)
    }
  }).catch(error => {
    logger.error('Критическая ошибка при запуске нативных тестов Image to Prompt:', error)
    process.exit(1)
  })
} 