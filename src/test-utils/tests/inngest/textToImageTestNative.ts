import { logger } from '@/utils/logger'
import { TestCategory } from '../../core/categories'
import { TestResult } from '../../core/types'
import {
  testTextToImageBasic,
  testTextToImageMultiple,
  testTextToImageRussian,
  testTextToImageLumaModel,
  testTextToImage
} from '@/inngest-functions/__tests__/textToImage.test'

/**
 * Результат тестирования textToImage
 */
export interface TextToImageNativeTestResult extends TestResult {
  details?: {
    originalTestResult?: any;
    [key: string]: any;
  };
}

/**
 * Запуск базового теста textToImage через нативную систему тестирования
 */
export async function testTextToImageBasicNative(
  options: { verbose?: boolean } = {}
): Promise<TextToImageNativeTestResult> {
  const testName = 'Text to Image - Basic Test (Native)'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Запускаем тест из Jest-подобной системы
    const result = await testTextToImageBasic()
    
    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: result.success,
      passed: result.success,
      name: testName,
      message: 'Successfully tested text to image generation using native test system',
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
      message: `Failed to test text to image with native system: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Запуск теста textToImage для множества изображений через нативную систему тестирования
 */
export async function testTextToImageMultipleNative(
  options: { verbose?: boolean } = {}
): Promise<TextToImageNativeTestResult> {
  const testName = 'Text to Image - Multiple Images Test (Native)'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Запускаем тест из Jest-подобной системы
    const result = await testTextToImageMultiple()
    
    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: result.success,
      passed: result.success,
      name: testName,
      message: 'Successfully tested multiple images generation using native test system',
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
      message: `Failed to test multiple images generation with native system: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Запуск теста textToImage для русскоязычных пользователей через нативную систему тестирования
 */
export async function testTextToImageRussianNative(
  options: { verbose?: boolean } = {}
): Promise<TextToImageNativeTestResult> {
  const testName = 'Text to Image - Russian User Test (Native)'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Запускаем тест из Jest-подобной системы
    const result = await testTextToImageRussian()
    
    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: result.success,
      passed: result.success,
      name: testName,
      message: 'Successfully tested text to image generation for Russian users using native test system',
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
      message: `Failed to test text to image for Russian users with native system: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Запуск теста textToImage для модели Luma/photon через нативную систему тестирования
 */
export async function testTextToImageLumaModelNative(
  options: { verbose?: boolean } = {}
): Promise<TextToImageNativeTestResult> {
  const testName = 'Text to Image - Luma Model Test (Native)'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Запускаем тест из Jest-подобной системы
    const result = await testTextToImageLumaModel()
    
    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: result.success,
      passed: result.success,
      name: testName,
      message: 'Successfully tested text to image generation with Luma/photon model using native test system',
      category: TestCategory.Inngest,
      duration: executionTime,
      details: {
        executionTime,
        originalTestResult: result,
        model: 'luma/photon'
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
      message: `Failed to test text to image with Luma/photon model with native system: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Запуск всех тестов для textToImage через нативную систему тестирования
 */
export async function runTextToImageNativeTests(
  options: { verbose?: boolean } = {}
): Promise<TextToImageNativeTestResult[]> {
  logger.info('🖼️ Запуск нативных тестов Text to Image...', { 
    description: 'Starting native Text to Image tests...' 
  })
  
  const results: TextToImageNativeTestResult[] = []
  
  try {
    // Запуск базового теста
    const basicResult = await testTextToImageBasicNative(options)
    results.push(basicResult)
    
    // Запуск теста множественных изображений
    const multipleResult = await testTextToImageMultipleNative(options)
    results.push(multipleResult)
    
    // Запуск теста для русскоязычных пользователей
    const russianResult = await testTextToImageRussianNative(options)
    results.push(russianResult)
    
    // Запуск теста для модели Luma/photon
    const lumaModelResult = await testTextToImageLumaModelNative(options)
    results.push(lumaModelResult)
    
    const passedTests = results.filter(r => r.passed).length
    logger.info(`📊 Нативные тесты Text to Image завершены: ${passedTests}/${results.length} успешно`, {
      description: `Native Text to Image tests completed: ${passedTests}/${results.length} passed`
    })
  } catch (error: any) {
    logger.error(`❌ Ошибка при запуске нативных тестов Text to Image: ${error.message}`, {
      description: `Error running native Text to Image tests: ${error.message}`
    })
  }
  
  return results
}

// Запуск тестов если файл запущен напрямую
if (require.main === module) {
  runTextToImageNativeTests({ verbose: true }).then(results => {
    logger.info({
      message: '📊 Результаты нативных тестов Text to Image',
      description: 'Native Text to Image tests results',
      success: results.every(r => r.success),
      details: results
    })
    
    if (!results.every(r => r.success)) {
      process.exit(1)
    }
  }).catch(error => {
    logger.error('Критическая ошибка при запуске нативных тестов Text to Image:', error)
    process.exit(1)
  })
} 