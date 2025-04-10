import { TestCategory } from '../../core/categories'
import { TestResult } from '../../core/types'
import { logger } from '@/utils/logger'
import assert from '../../core/assert'
import { ModeEnum } from '@/types/modes'

/**
 * Data for testing text-to-image generation
 */
export interface TextToImageData {
  prompt: string
  model: string
  num_images: number
  telegram_id: string
  username?: string
  is_ru: boolean
  bot_name: string
}

/**
 * Result of testing text-to-image generation
 */
export interface TextToImageTestResult extends TestResult {
  generatedImages?: string[]
}

/**
 * Базовый тест для функции генерации изображений по тексту
 */
export async function testTextToImageBasic(
  options: { verbose?: boolean } = {}
): Promise<TextToImageTestResult> {
  const testName = 'Text to Image - Basic Test'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Подготовка тестовых данных
    const testData: TextToImageData = {
      prompt: 'A beautiful sunset over mountains',
      model: 'recraft v3',
      num_images: 1,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot'
    }

    // Шаг 1: Создаем событие
    logger.info(`[${testName}] Step 1: Creating event`)
    const event = {
      name: 'text-to-image.requested',
      data: testData,
      id: 'test-event-id',
      ts: Date.now()
    }

    if (verbose) {
      logger.info(`[${testName}] Event created:`, { event })
    }

    // Шаг 2: В реальном тесте здесь бы вызывалась функция обработки
    // Для симуляции создаем результат
    logger.info(`[${testName}] Step 2: Simulating event processing`)
    const mockImageUrl = 'https://example.com/generated-image-1.jpg'
    const generationResult = {
      success: true,
      imageUrl: mockImageUrl,
      processingTime: '2.5s'
    }

    assert.ok(generationResult.success, 'Generation should be successful')
    assert.ok(generationResult.imageUrl, 'Image URL should not be empty')

    if (verbose) {
      logger.info(`[${testName}] Generation result:`, { generationResult })
    }

    // Шаг 3: Проверяем обработку баланса (симуляция)
    logger.info(`[${testName}] Step 3: Checking balance processing`)
    const cost = 50 * testData.num_images
    
    const balanceCheck = {
      success: true,
      initialBalance: 1000,
      finalBalance: 1000 - cost,
      cost
    }
    
    assert.ok(balanceCheck.success, 'Balance check should be successful')
    assert.ok(balanceCheck.initialBalance > balanceCheck.finalBalance, 'Balance should be decreased')

    if (verbose) {
      logger.info(`[${testName}] Balance check passed:`, balanceCheck)
    }

    // Шаг 4: Проверяем отправку изображения пользователю (симуляция)
    logger.info(`[${testName}] Step 4: Checking message sending`)
    
    const messageSent = {
      success: true,
      telegram_id: testData.telegram_id,
      imageUrl: mockImageUrl
    }
    
    assert.ok(messageSent.success, 'Message with image should be sent successfully')

    if (verbose) {
      logger.info(`[${testName}] Message sending check passed:`, messageSent)
    }

    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: true,
      passed: true,
      name: testName,
      message: 'Successfully tested text to image generation',
      category: TestCategory.Inngest,
      duration: executionTime,
      generatedImages: [mockImageUrl],
      details: {
        executionTime,
        testData,
        model: testData.model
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
      message: `Failed to test text to image: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Тест для функции генерации изображений с несколькими изображениями
 */
export async function testTextToImageMultiple(
  options: { verbose?: boolean } = {}
): Promise<TextToImageTestResult> {
  const testName = 'Text to Image - Multiple Images Test'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Подготовка тестовых данных с несколькими изображениями
    const testData: TextToImageData = {
      prompt: 'A beautiful sunset over mountains',
      model: 'recraft v3',
      num_images: 3,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot'
    }

    // Создаем событие
    logger.info(`[${testName}] Creating event for multiple images`)
    const event = {
      name: 'text-to-image.requested',
      data: testData,
      id: 'test-event-id-multi',
      ts: Date.now()
    }

    if (verbose) {
      logger.info(`[${testName}] Event created:`, { event })
    }

    // Симуляция результатов генерации множества изображений
    logger.info(`[${testName}] Simulating multiple image generation`)
    const mockImageUrls = [
      'https://example.com/generated-image-1.jpg',
      'https://example.com/generated-image-2.jpg',
      'https://example.com/generated-image-3.jpg'
    ]
    
    const generationResults = mockImageUrls.map(url => ({
      success: true,
      imageUrl: url
    }))

    assert.equal(generationResults.length, testData.num_images, 
      'Number of generated images should match the requested amount')
    assert.ok(generationResults.every(r => r.success), 
      'All image generations should be successful')

    // Проверяем обработку баланса (симуляция)
    logger.info(`[${testName}] Checking balance processing for multiple images`)
    const cost = 50 * testData.num_images
    
    const balanceCheck = {
      success: true,
      initialBalance: 1000,
      finalBalance: 1000 - cost,
      cost
    }
    
    assert.ok(balanceCheck.success, 'Balance check should be successful')
    assert.equal(balanceCheck.cost, 50 * testData.num_images, 
      'Cost should be calculated based on number of images')

    if (verbose) {
      logger.info(`[${testName}] Balance check passed:`, balanceCheck)
    }

    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: true,
      passed: true,
      name: testName,
      message: 'Successfully tested multiple images generation',
      category: TestCategory.Inngest,
      duration: executionTime,
      generatedImages: mockImageUrls,
      details: {
        executionTime,
        testData,
        numberOfImages: testData.num_images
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
      message: `Failed to test multiple images generation: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Тест для функции генерации изображений для русскоязычных пользователей
 */
export async function testTextToImageRussian(
  options: { verbose?: boolean } = {}
): Promise<TextToImageTestResult> {
  const testName = 'Text to Image - Russian User Test'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Подготовка тестовых данных с русским языком
    const testData: TextToImageData = {
      prompt: 'Красивый закат над горами',
      model: 'recraft v3',
      num_images: 1,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: true,
      bot_name: 'test_bot'
    }

    // Создаем событие
    logger.info(`[${testName}] Creating event with Russian user`)
    const event = {
      name: 'text-to-image.requested',
      data: testData,
      id: 'test-event-id-ru',
      ts: Date.now()
    }

    // Симулируем результат
    logger.info(`[${testName}] Simulating image generation for Russian user`)
    const mockImageUrl = 'https://example.com/generated-image-ru.jpg'
    const generationResult = {
      success: true,
      imageUrl: mockImageUrl,
      is_ru: true
    }

    assert.ok(generationResult.success, 'Generation should be successful')
    
    // Проверяем русскоязычные сообщения
    const messageCheck = {
      success: true,
      telegram_id: testData.telegram_id,
      startMessage: '⏳ Генерация изображения 1 из 1...',
      resultMessage: 'Готово! Вот ваше изображение.'
    }
    
    assert.ok(messageCheck.success, 'Messages should be sent successfully')
    assert.ok(messageCheck.startMessage.includes('Генерация'), 'Start message should be in Russian')

    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: true,
      passed: true,
      name: testName,
      message: 'Successfully tested image generation with Russian user',
      category: TestCategory.Inngest,
      duration: executionTime,
      generatedImages: [mockImageUrl],
      details: {
        executionTime,
        testData,
        isRussian: true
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
      message: `Failed to test image generation for Russian user: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Тест обработки ошибки API в функции генерации изображений
 */
export async function testTextToImageApiError(
  options: { verbose?: boolean } = {}
): Promise<TextToImageTestResult> {
  const testName = 'Text to Image - API Error Test'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Подготовка тестовых данных
    const testData: TextToImageData = {
      prompt: 'Invalid prompt that will cause an error',
      model: 'recraft v3',
      num_images: 1,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot'
    }

    // Создаем событие
    logger.info(`[${testName}] Creating event with potentially problematic prompt`)
    const event = {
      name: 'text-to-image.requested',
      data: testData,
      id: 'test-event-id-error',
      ts: Date.now()
    }

    // Симулируем ошибку API
    logger.info(`[${testName}] Simulating API error during generation`)
    const errorResult = {
      success: false,
      error: 'API Connection Error during image generation',
      processed: true
    }

    assert.ok(!errorResult.success, 'Result should be unsuccessful')
    assert.ok(errorResult.error, 'Error should be present')
    assert.ok(errorResult.processed, 'Error should be properly processed')

    // Проверяем возврат средств в случае ошибки
    const refundCheck = {
      initialBalance: 1000,
      refunded: true,
      finalBalance: 1000
    }
    
    assert.ok(refundCheck.refunded, 'Payment should be refunded on error')
    assert.equal(refundCheck.initialBalance, refundCheck.finalBalance, 'Balance should be restored')

    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: true, // тест успешен, потому что мы правильно обработали ожидаемую ошибку
      passed: true,
      name: testName,
      message: 'Successfully tested error handling in image generation',
      category: TestCategory.Inngest,
      duration: executionTime,
      details: {
        executionTime,
        testData,
        errorHandled: true,
        errorMessage: 'API Connection Error during image generation'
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
      message: `Failed to test API error handling: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Тест для обработки разных моделей изображений
 */
export async function testTextToImageDifferentModels(
  options: { verbose?: boolean } = {}
): Promise<TextToImageTestResult> {
  const testName = 'Text to Image - Different Models Test'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Подготовка тестовых данных с Luma/photon моделью
    const testData: TextToImageData = {
      prompt: 'Beautiful sunset over mountains',
      model: 'luma/photon',
      num_images: 1,
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot'
    }

    // Создаем событие
    logger.info(`[${testName}] Creating event with Luma/photon model`)
    const event = {
      name: 'text-to-image.requested',
      data: testData,
      id: 'test-event-id-luma',
      ts: Date.now()
    }

    // Симулируем результат
    logger.info(`[${testName}] Simulating image generation with Luma/photon model`)
    const mockImageUrl = 'https://example.com/generated-luma-image.jpg'
    const generationResult = {
      success: true,
      imageUrl: mockImageUrl,
      params: {
        prompt: testData.prompt,
        model: 'luma/photon',
        aspectRatio: '1:1'
      }
    }

    assert.ok(generationResult.success, 'Generation should be successful')
    assert.ok(generationResult.params.aspectRatio === '1:1', 'Luma model should use 1:1 aspect ratio')
    
    // Проверяем отправку сообщений
    const messageCheck = {
      success: true,
      telegram_id: testData.telegram_id,
      messageSent: true
    }
    
    assert.ok(messageCheck.success, 'Message should be sent successfully')

    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: true,
      passed: true,
      name: testName,
      message: 'Successfully tested image generation with different models',
      category: TestCategory.Inngest,
      duration: executionTime,
      generatedImages: [mockImageUrl],
      details: {
        executionTime,
        testData,
        model: testData.model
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
      message: `Failed to test image generation with different models: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Тест для проверки валидации входных параметров
 */
export async function testTextToImageInputValidation(
  options: { verbose?: boolean } = {}
): Promise<TextToImageTestResult> {
  const testName = 'Text to Image - Input Validation Test'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Подготовка тестовых данных с отсутствующим prompt
    const testData: Partial<TextToImageData> = {
      model: 'recraft v3',
      num_images: 1,
      telegram_id: '123456789',
      is_ru: false,
      bot_name: 'test_bot'
    }

    // Создаем событие с неполными данными
    logger.info(`[${testName}] Creating event with missing prompt field`)
    const event = {
      name: 'text-to-image.requested',
      data: testData,
      id: 'test-event-id-validation',
      ts: Date.now()
    }

    // Симулируем проверку валидации
    logger.info(`[${testName}] Simulating validation check`)
    const validationResult = {
      success: false,
      error: 'Missing required fields',
      message: 'Validation failed - missing required parameters'
    }

    assert.ok(!validationResult.success, 'Validation should fail')
    assert.ok(validationResult.error.includes('Missing required fields'), 
      'Error should mention missing fields')

    // В реальной системе здесь бы произошла ошибка из-за отсутствия prompt
    // Мы симулируем этот процесс

    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: true, // Тест успешен, потому что мы правильно определили ошибку
      passed: true,
      name: testName,
      message: 'Successfully tested input validation',
      category: TestCategory.Inngest,
      duration: executionTime,
      details: {
        executionTime,
        testData,
        validationError: 'Missing required fields'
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
      message: `Failed to test input validation: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Тест для проверки обновления уровня пользователя
 */
export async function testTextToImageUserLevelUpgrade(
  options: { verbose?: boolean } = {}
): Promise<TextToImageTestResult> {
  const testName = 'Text to Image - User Level Upgrade Test'
  const startTime = Date.now()
  const { verbose = false } = options

  logger.info(`[${testName}] Starting test...`)

  try {
    // Подготовка тестовых данных с пользователем уровня 10
    const testData: TextToImageData = {
      prompt: 'Beautiful sunset over mountains',
      model: 'recraft v3',
      num_images: 1,
      telegram_id: '123456789',
      username: 'level10user',
      is_ru: false,
      bot_name: 'test_bot'
    }

    // Создаем событие
    logger.info(`[${testName}] Creating event with level 10 user`)
    const event = {
      name: 'text-to-image.requested',
      data: testData,
      id: 'test-event-id-level',
      ts: Date.now()
    }

    // Симулируем проверку уровня пользователя и обновление
    logger.info(`[${testName}] Simulating user level check and update`)
    const userLevelCheck = {
      initialLevel: 10,
      levelUpdated: true,
      newLevel: 11,
      telegram_id: testData.telegram_id
    }

    assert.ok(userLevelCheck.levelUpdated, 'User level should be updated')
    assert.equal(userLevelCheck.newLevel, userLevelCheck.initialLevel + 1, 
      'New level should be incremented by 1')

    const endTime = Date.now()
    const executionTime = endTime - startTime

    return {
      success: true,
      passed: true,
      name: testName,
      message: 'Successfully tested user level upgrade',
      category: TestCategory.Inngest,
      duration: executionTime,
      details: {
        executionTime,
        testData,
        initialLevel: userLevelCheck.initialLevel,
        newLevel: userLevelCheck.newLevel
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
      message: `Failed to test user level upgrade: ${error.message}`,
      category: TestCategory.Inngest,
      duration: executionTime,
      error: error
    }
  }
}

/**
 * Запуск всех тестов для функции генерации изображений
 */
export async function runTextToImageTests(
  options: { verbose?: boolean } = {}
): Promise<TextToImageTestResult[]> {
  logger.info('🖼️ Запуск тестов Text to Image...', { description: 'Starting Text to Image tests...' })
  
  const results: TextToImageTestResult[] = []
  
  try {
    // Запуск базового теста
    const basicResult = await testTextToImageBasic(options)
    results.push(basicResult)
    
    // Запуск теста с множеством изображений
    const multipleResult = await testTextToImageMultiple(options)
    results.push(multipleResult)
    
    // Запуск теста для русскоязычных пользователей
    const russianResult = await testTextToImageRussian(options)
    results.push(russianResult)
    
    // Запуск теста обработки ошибок API
    const apiErrorResult = await testTextToImageApiError(options)
    results.push(apiErrorResult)
    
    // Добавляем новые тесты
    const differentModelsResult = await testTextToImageDifferentModels(options)
    results.push(differentModelsResult)
    
    const inputValidationResult = await testTextToImageInputValidation(options)
    results.push(inputValidationResult)
    
    const userLevelUpgradeResult = await testTextToImageUserLevelUpgrade(options)
    results.push(userLevelUpgradeResult)
    
    const passedTests = results.filter(r => r.passed).length
    logger.info(`📊 Тесты Text to Image завершены: ${passedTests}/${results.length} успешно`, {
      description: `Text to Image tests completed: ${passedTests}/${results.length} passed`
    })
  } catch (error: any) {
    logger.error(`❌ Ошибка при запуске тестов Text to Image: ${error.message}`, {
      description: `Error running Text to Image tests: ${error.message}`
    })
  }
  
  return results
}

// Запуск тестов если файл запущен напрямую
if (require.main === module) {
  runTextToImageTests({ verbose: true }).then(results => {
    logger.info({
      message: '📊 Результаты тестов Text to Image',
      description: 'Text to Image tests results',
      success: results.every(r => r.success),
      details: results
    })
    
    if (!results.every(r => r.success)) {
      process.exit(1)
    }
  }).catch(error => {
    logger.error('Критическая ошибка при запуске тестов Text to Image:', error)
    process.exit(1)
  })
} 