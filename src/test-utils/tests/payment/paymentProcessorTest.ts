import { logger } from '@/utils/logger'
<<<<<<< HEAD
import assert from '@/test-utils/core/assert'
import { InngestFunctionTester } from '../../testers/InngestFunctionTester'
import { ModeEnum } from '@/types/modes'
import { v4 as uuidv4 } from 'uuid'

/**
 * Тестер для функции Payment Processor
 * Позволяет тестировать различные сценарии обработки платежей
 */
export class PaymentProcessorTester extends InngestFunctionTester<any, any> {
  constructor(options: any = {}) {
    super('payment-processor', {
      name: 'Payment Processor Test',
      ...options,
    })
  }

  /**
   * Тестирует успешную обработку пополнения баланса
   */
  async testSuccessfulBalanceTopUp(): Promise<any> {
    const telegram_id = '123456789'
    const amount = 100
    const bot_name = 'test_bot'

    logger.info('🧪 Тест успешного пополнения баланса', {
      description: 'Testing successful balance top-up',
      telegram_id,
      amount,
    })

    // Создаем данные для события
    const eventData = {
      telegram_id,
      amount,
      type: 'money_income',
      description: 'Пополнение баланса',
      bot_name,
      service_type: ModeEnum.TextToImage,
      stars: amount,
    }

    // Мокаем getUserBalance чтобы он возвращал предсказуемые значения
    this._mockGetUserBalance(telegram_id, 500)

    // Мокаем createSuccessfulPayment чтобы он просто возвращал данные
    this._mockCreateSuccessfulPayment()

    // Мокаем обновление баланса
    this._mockUpdateBalance()

    // Мокаем отправку уведомления
    this._mockSendNotification()

    // Отправляем событие payment/process
    const result = await this.sendEvent('payment/process', { data: eventData })

    // Проверяем успешность
    assert.equal(result.success, true)
    
    // Проверяем изменение баланса
    assert.equal(result.balanceChange.before, 500)
    assert.equal(result.balanceChange.after, 600)
    assert.equal(result.balanceChange.difference, 100)

    logger.info('✅ Тест успешного пополнения баланса завершен', {
      description: 'Successful balance top-up test completed',
      result,
    })

    return result
  }

  /**
   * Тестирует успешное списание средств с баланса
   */
  async testSuccessfulBalanceCharge(): Promise<any> {
    const telegram_id = '123456789'
    const amount = 50 // Списываемая сумма
    const bot_name = 'test_bot'
    const initialBalance = 200 // Начальный баланс

    logger.info('🧪 Тест успешного списания с баланса', {
      description: 'Testing successful balance charge',
      telegram_id,
      amount,
      initialBalance,
    })

    // Создаем данные для события
    const eventData = {
      telegram_id,
      amount,
      type: 'money_expense',
      description: 'Оплата услуги',
      bot_name,
      service_type: ModeEnum.TextToImage,
      stars: amount,
    }

    // Мокаем getUserBalance чтобы он возвращал предсказуемые значения
    this._mockGetUserBalance(telegram_id, initialBalance)

    // Мокаем createSuccessfulPayment чтобы он просто возвращал данные
    this._mockCreateSuccessfulPayment()

    // Мокаем обновление баланса
    this._mockUpdateBalance()

    // Мокаем отправку уведомления
    this._mockSendNotification()

    // Отправляем событие payment/process
    const result = await this.sendEvent('payment/process', { data: eventData })

    // Проверяем успешность
    assert.equal(result.success, true)
    
    // Проверяем изменение баланса
    assert.equal(result.balanceChange.before, initialBalance)
    assert.equal(result.balanceChange.after, initialBalance - amount)
    assert.equal(result.balanceChange.difference, -amount)

    logger.info('✅ Тест успешного списания с баланса завершен', {
      description: 'Successful balance charge test completed',
      result,
    })

    return result
  }

  /**
   * Тестирует ошибку при недостаточном балансе для списания
   */
  async testInsufficientFunds(): Promise<any> {
    const telegram_id = '123456789'
    const amount = 100 // Списываемая сумма
    const initialBalance = 50 // Недостаточный начальный баланс
    const bot_name = 'test_bot'

    logger.info('🧪 Тест недостаточного баланса', {
      description: 'Testing insufficient funds',
      telegram_id,
      amount,
      initialBalance,
    })

    // Создаем данные для события
    const eventData = {
      telegram_id,
      amount,
      type: 'money_expense',
      description: 'Оплата услуги',
      bot_name,
      service_type: ModeEnum.TextToImage,
    }

    // Мокаем getUserBalance чтобы он возвращал предсказуемые значения
    this._mockGetUserBalance(telegram_id, initialBalance)

    try {
      // Отправляем событие payment/process
      await this.sendEvent('payment/process', { data: eventData })
      
      // Если мы здесь, значит ошибки не было, что неправильно
      assert.fail('Должна была возникнуть ошибка из-за недостаточного баланса')
      return { success: false }
    } catch (error) {
      // Проверяем, что ошибка соответствует ожидаемой
      const errorMessage = error instanceof Error ? error.message : String(error)
      assert.isTrue(
        errorMessage.includes('Недостаточно средств') || 
        errorMessage.includes('insufficient funds'),
        `Ожидалась ошибка о недостаточных средствах, получено: ${errorMessage}`
      )

      logger.info('✅ Тест недостаточного баланса завершен', {
        description: 'Insufficient funds test completed successfully',
        errorMessage,
      })

      return { 
        success: true, 
        errorCaught: true,
        errorMessage 
      }
    }
  }

  /**
   * Тестирует ошибку при отрицательной сумме платежа
   */
  async testNegativeAmount(): Promise<any> {
    const telegram_id = '123456789'
    const amount = -50 // Отрицательная сумма
    const bot_name = 'test_bot'

    logger.info('🧪 Тест отрицательной суммы платежа', {
      description: 'Testing negative payment amount',
      telegram_id,
      amount,
    })

    // Создаем данные для события
    const eventData = {
      telegram_id,
      amount,
      type: 'money_income',
      description: 'Пополнение баланса с отрицательной суммой',
      bot_name,
      service_type: ModeEnum.TextToImage,
    }

    try {
      // Отправляем событие payment/process
      await this.sendEvent('payment/process', { data: eventData })
      
      // Если мы здесь, значит ошибки не было, что неправильно
      assert.fail('Должна была возникнуть ошибка из-за отрицательной суммы')
      return { success: false }
    } catch (error) {
      // Проверяем, что ошибка соответствует ожидаемой
      const errorMessage = error instanceof Error ? error.message : String(error)
      assert.isTrue(
        errorMessage.includes('Некорректная сумма') || 
        errorMessage.includes('должна быть положительной') ||
        errorMessage.includes('Invalid amount'),
        `Ожидалась ошибка о некорректной сумме, получено: ${errorMessage}`
      )

      logger.info('✅ Тест отрицательной суммы платежа завершен', {
        description: 'Negative payment amount test completed successfully',
        errorMessage,
      })

      return { 
        success: true, 
        errorCaught: true,
        errorMessage 
      }
    }
  }

  /**
   * Запуск всех тестов для Payment Processor
   */
  async runAllTests(): Promise<any[]> {
    logger.info('🚀 Запуск всех тестов Payment Processor', {
      description: 'Running all Payment Processor tests',
    })

    const results = []

    try {
      const topUpResult = await this.testSuccessfulBalanceTopUp()
      results.push({
        name: 'Успешное пополнение баланса',
        success: topUpResult.success,
        result: topUpResult,
      })
    } catch (error) {
      results.push({
        name: 'Успешное пополнение баланса',
        success: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }

    try {
      const chargeResult = await this.testSuccessfulBalanceCharge()
      results.push({
        name: 'Успешное списание с баланса',
        success: chargeResult.success,
        result: chargeResult,
      })
    } catch (error) {
      results.push({
        name: 'Успешное списание с баланса',
        success: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }

    try {
      const insufficientResult = await this.testInsufficientFunds()
      results.push({
        name: 'Обработка недостаточного баланса',
        success: insufficientResult.success && insufficientResult.errorCaught,
        result: insufficientResult,
      })
    } catch (error) {
      results.push({
        name: 'Обработка недостаточного баланса',
        success: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }

    try {
      const negativeResult = await this.testNegativeAmount()
      results.push({
        name: 'Обработка отрицательной суммы',
        success: negativeResult.success && negativeResult.errorCaught,
        result: negativeResult,
      })
    } catch (error) {
      results.push({
        name: 'Обработка отрицательной суммы',
        success: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }

    const successCount = results.filter(r => r.success).length
    const totalCount = results.length

    logger.info('✅ Все тесты Payment Processor выполнены', {
      description: 'All Payment Processor tests completed',
      successCount,
      totalCount,
    })

    return results
  }

  /**
   * Выполняет тестирование Payment Processor
   */
  async executeTest(method?: string): Promise<any> {
    logger.info('🧪 Выполнение тестов Payment Processor', {
      description: 'Executing Payment Processor tests',
      method: method || 'all',
    })

    const startTime = Date.now()

    try {
      let result

      if (!method || method === 'all') {
        result = await this.runAllTests()
      } else if (method === 'topUp') {
        result = await this.testSuccessfulBalanceTopUp()
      } else if (method === 'charge') {
        result = await this.testSuccessfulBalanceCharge()
      } else if (method === 'insufficient') {
        result = await this.testInsufficientFunds()
      } else if (method === 'negative') {
        result = await this.testNegativeAmount()
      } else {
        throw new Error(`Неизвестный метод: ${method}`)
      }

      const endTime = Date.now()
      const duration = endTime - startTime

      logger.info('✅ Тесты Payment Processor успешно выполнены', {
        description: 'Payment Processor tests successfully completed',
        duration,
        method: method || 'all',
      })

      return result
    } catch (error) {
      const endTime = Date.now()
      const duration = endTime - startTime

      logger.error('❌ Ошибка при выполнении тестов Payment Processor', {
        description: 'Error executing Payment Processor tests',
        error: error instanceof Error ? error.message : String(error),
        duration,
        method: method || 'all',
      })

      throw error
    }
  }

  // Вспомогательные методы для мокирования

  private _mockGetUserBalance(telegram_id: string, initialBalance: number): void {
    this.mockFunction('@/core/supabase/getUserBalance', async (tid: string) => {
      // Проверяем, что функция вызвана с правильными параметрами
      assert.equal(tid, telegram_id)
      return initialBalance
    })
  }

  private _mockCreateSuccessfulPayment(): void {
    this.mockFunction('@/core/supabase/createSuccessfulPayment', async (params: any) => {
      // Просто возвращаем данные, которые были переданы
      return {
        id: uuidv4(),
        created_at: new Date().toISOString(),
        ...params,
      }
    })
  }

  private _mockUpdateBalance(): void {
    this.mockFunction('supabase.from', () => ({
      update: () => ({
        eq: () => ({
          eq: () => ({ error: null })
        })
      })
    }))
  }

  private _mockSendNotification(): void {
    this.mockFunction('@/helpers/sendTransactionNotification', async () => {
      return { success: true }
    })
=======
import { TEST_CONFIG } from '../../test-config'
import { TestResult } from '../../types'
import { InngestTestEngineMock } from '../../test-config'
import { ModeEnum } from '@/price/helpers/modelsCost'

/**
 * Модуль содержит тесты для функции обработки платежей (paymentProcessor)
 *
 * Тесты проверяют:
 * 1. Обработку операций пополнения баланса
 * 2. Обработку операций списания средств
 * 3. Обработку платежей с использованием моков
 *
 * Для запуска используйте:
 * - npm run test:payment
 * - npx ts-node -r tsconfig-paths/register src/test-utils/index.ts --category=payment
 *
 * @module src/test-utils/tests/payment/paymentProcessorTest
 */

// Создаем экземпляр тестового движка
const inngestTestEngine = new InngestTestEngineMock()

/**
 * Тестирует пополнение баланса через процессор платежей
 * @returns Результат теста
 */
export async function testPaymentProcessorIncome(): Promise<TestResult> {
  const testName = 'Тест пополнения баланса через процессор платежей'
  const startTime = Date.now()

  logger.info('🧪 Запуск теста пополнения баланса', {
    description: 'Starting payment processor income test',
    test: testName,
  })

  try {
    // Подготовка данных для теста
    const paymentData = {
      telegram_id: TEST_CONFIG.TEST_DATA.TEST_USER_TELEGRAM_ID,
      amount: TEST_CONFIG.TEST_DATA.TEST_AMOUNT,
      stars: TEST_CONFIG.TEST_DATA.TEST_STARS,
      type: 'money_income',
      description: 'Тестовое пополнение баланса',
      bot_name: TEST_CONFIG.TEST_DATA.TEST_BOT_NAME,
      service_type: ModeEnum.TopUpBalance,
    }

    // Отправляем событие пополнения баланса
    const result = await inngestTestEngine.sendEvent(
      'payment/process',
      paymentData
    )

    // Проверяем результат
    if (!result) {
      throw new Error('Не удалось отправить событие payment/process')
    }

    const duration = Date.now() - startTime
    logger.info('✅ Тест пополнения баланса успешно выполнен', {
      description: 'Payment processor income test successfully completed',
      test: testName,
      duration,
    })

    return {
      success: true,
      name: testName,
      message: 'Пополнение баланса через процессор платежей работает корректно',
      details: {
        telegram_id: TEST_CONFIG.TEST_DATA.TEST_USER_TELEGRAM_ID,
        amount: TEST_CONFIG.TEST_DATA.TEST_AMOUNT,
        duration,
      },
    }
  } catch (error) {
    const duration = Date.now() - startTime
    const errorMessage = error instanceof Error ? error.message : String(error)

    logger.error('❌ Ошибка при выполнении теста пополнения баланса', {
      description: 'Error executing payment processor income test',
      error: errorMessage,
      test: testName,
      duration,
    })

    return {
      success: false,
      name: testName,
      message: `Ошибка при пополнении баланса: ${errorMessage}`,
      details: {
        error: errorMessage,
        duration,
      },
    }
>>>>>>> origin/main-with-tests
  }
}

/**
<<<<<<< HEAD
 * Запускает тесты для Payment Processor
 */
export async function runPaymentProcessorTests(options: { verbose?: boolean } = {}): Promise<any> {
  const tester = new PaymentProcessorTester({
    verbose: options.verbose,
  })

  logger.info('🚀 Запуск тестов Payment Processor...', {
    description: 'Starting Payment Processor Tests...',
  })

  try {
    const results = await tester.executeTest()
    
    return {
      success: true,
      results,
    }
  } catch (error) {
    logger.error('❌ Ошибка при выполнении тестов Payment Processor', {
      error: error instanceof Error ? error.message : String(error),
    })
    
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
} 
=======
 * Тестирует списание средств через процессор платежей
 * @returns Результат теста
 */
export async function testPaymentProcessorExpense(): Promise<TestResult> {
  const testName = 'Тест списания средств через процессор платежей'
  const startTime = Date.now()

  logger.info('🧪 Запуск теста списания средств', {
    description: 'Starting payment processor expense test',
    test: testName,
  })

  try {
    // Подготовка данных для теста
    const paymentData = {
      telegram_id: TEST_CONFIG.TEST_DATA.TEST_USER_TELEGRAM_ID,
      amount: TEST_CONFIG.TEST_DATA.TEST_AMOUNT / 2, // Используем половину суммы
      stars: TEST_CONFIG.TEST_DATA.TEST_STARS / 2, // Используем половину звезд
      type: 'money_expense',
      description: 'Тестовое списание средств',
      bot_name: TEST_CONFIG.TEST_DATA.TEST_BOT_NAME,
      service_type: ModeEnum.TextToImage,
    }

    // Отправляем событие списания средств
    const result = await inngestTestEngine.sendEvent(
      'payment/process',
      paymentData
    )

    // Проверяем результат
    if (!result) {
      throw new Error('Не удалось отправить событие payment/process')
    }

    const duration = Date.now() - startTime
    logger.info('✅ Тест списания средств успешно выполнен', {
      description: 'Payment processor expense test successfully completed',
      test: testName,
      duration,
    })

    return {
      success: true,
      name: testName,
      message: 'Списание средств через процессор платежей работает корректно',
      details: {
        telegram_id: TEST_CONFIG.TEST_DATA.TEST_USER_TELEGRAM_ID,
        amount: TEST_CONFIG.TEST_DATA.TEST_AMOUNT / 2,
        duration,
      },
    }
  } catch (error) {
    const duration = Date.now() - startTime
    const errorMessage = error instanceof Error ? error.message : String(error)

    logger.error('❌ Ошибка при выполнении теста списания средств', {
      description: 'Error executing payment processor expense test',
      error: errorMessage,
      test: testName,
      duration,
    })

    return {
      success: false,
      name: testName,
      message: `Ошибка при списании средств: ${errorMessage}`,
      details: {
        error: errorMessage,
        duration,
      },
    }
  }
}

/**
 * Тестирует обработку некорректного платежа (с отрицательной суммой)
 * @returns Результат теста
 */
export async function testPaymentProcessorNegativeAmount(): Promise<TestResult> {
  const testName = 'Тест обработки платежа с отрицательной суммой'
  const startTime = Date.now()

  logger.info('🧪 Запуск теста обработки некорректного платежа', {
    description: 'Starting invalid payment test',
    test: testName,
  })

  try {
    // Подготовка данных для теста с отрицательной суммой
    const paymentData = {
      telegram_id: TEST_CONFIG.TEST_DATA.TEST_USER_TELEGRAM_ID,
      amount: -50, // Отрицательная сумма
      stars: 50,
      type: 'money_income',
      description: 'Тестовый некорректный платеж',
      bot_name: TEST_CONFIG.TEST_DATA.TEST_BOT_NAME,
      service_type: ModeEnum.TopUpBalance,
    }

    try {
      // Отправляем событие пополнения баланса
      await inngestTestEngine.sendEvent('payment/process', paymentData)

      // Если код дошёл до этой точки без исключения, значит тест провален
      throw new Error('Платеж с отрицательной суммой был принят, это ошибка')
    } catch (paymentError) {
      // Проверяем, содержит ли сообщение об ошибке ожидаемый текст об отрицательной сумме
      const errorMessage =
        paymentError instanceof Error
          ? paymentError.message
          : String(paymentError)

      if (errorMessage.includes('Платеж с отрицательной суммой был принят')) {
        // Это наше собственное исключение - тест провален
        throw paymentError
      }

      // Если получили другую ошибку - тест пройден, так как мы и ожидали ошибку
      const duration = Date.now() - startTime
      logger.info('✅ Тест обработки некорректного платежа успешно выполнен', {
        description:
          'Invalid payment test successfully completed with expected error',
        test: testName,
        duration,
        error: errorMessage,
      })

      return {
        success: true,
        name: testName,
        message:
          'Обработка некорректного платежа работает правильно (ожидаемая ошибка получена)',
        details: {
          error: errorMessage,
          duration,
        },
      }
    }

    // Этот код не должен выполниться, но оставим для надежности
    throw new Error('Платеж с отрицательной суммой был принят, это ошибка')
  } catch (error) {
    const duration = Date.now() - startTime
    const errorMessage = error instanceof Error ? error.message : String(error)

    logger.error(
      '❌ Ошибка при выполнении теста обработки некорректного платежа',
      {
        description: 'Error executing invalid payment test',
        error: errorMessage,
        test: testName,
        duration,
      }
    )

    return {
      success: false,
      name: testName,
      message: `Ошибка при тестировании некорректного платежа: ${errorMessage}`,
      details: {
        error: errorMessage,
        duration,
      },
    }
  }
}

/**
 * Запускает все тесты платежного процессора
 * @param options Опции запуска тестов
 * @returns Массив результатов тестов
 */
export async function runPaymentProcessorTests(
  options: { verbose?: boolean } = {}
): Promise<TestResult[]> {
  const startTime = Date.now()
  const results: TestResult[] = []

  logger.info('🚀 Запуск тестов платежного процессора', {
    description: 'Starting payment processor tests',
    verbose: options.verbose,
  })

  try {
    // Тест пополнения баланса
    const incomeResult = await testPaymentProcessorIncome()
    results.push(incomeResult)

    // Если пополнение прошло успешно, запускаем тест списания
    if (incomeResult.success) {
      const expenseResult = await testPaymentProcessorExpense()
      results.push(expenseResult)
    } else {
      logger.warn(
        '⚠️ Тест списания средств пропущен из-за ошибки в тесте пополнения',
        {
          description: 'Expense test skipped due to income test failure',
        }
      )

      // Добавляем пропущенный тест в результаты
      results.push({
        success: false,
        name: 'Тест списания средств через процессор платежей (пропущен)',
        message: 'Тест пропущен из-за ошибки в тесте пополнения баланса',
      })
    }

    // Запускаем тест обработки некорректного платежа
    const invalidResult = await testPaymentProcessorNegativeAmount()
    results.push(invalidResult)

    // Собираем статистику
    const duration = Date.now() - startTime
    const successfulTests = results.filter(r => r.success).length
    const totalTests = results.length

    logger.info('✅ Тесты платежного процессора завершены', {
      description: 'Payment processor tests completed',
      duration,
      successful: successfulTests,
      total: totalTests,
      success_rate: `${Math.round((successfulTests / totalTests) * 100)}%`,
    })

    return results
  } catch (error) {
    const duration = Date.now() - startTime
    const errorMessage = error instanceof Error ? error.message : String(error)

    logger.error('❌ Ошибка при запуске тестов платежного процессора', {
      description: 'Error running payment processor tests',
      error: errorMessage,
      duration,
    })

    // Возвращаем результат с ошибкой
    return [
      {
        success: false,
        name: 'Тесты платежного процессора',
        message: `Ошибка при запуске тестов: ${errorMessage}`,
      },
    ]
  }
}
>>>>>>> origin/main-with-tests
