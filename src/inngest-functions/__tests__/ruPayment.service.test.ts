import { ruPaymentProcessPayment } from '../ruPayment.service'
import { logger } from '@/utils/logger'
import assert from '@/test-utils/core/assert'
import { InngestFunctionTester } from '@/test-utils/testers/InngestFunctionTester'
import { v4 as uuidv4 } from 'uuid'

/**
 * Выполняет базовый тест обработки платежа Robokassa
 */
export async function testRuPaymentBasic(): Promise<any> {
  logger.info('🧪 Запуск базового теста обработки платежа Robokassa', {
    description: 'Running basic Robokassa payment processing test',
  })

  const tester = new InngestFunctionTester('ru-payment-processing', {
    name: 'RU Payment Basic Test',
  })

  const inv_id = `test-${uuidv4()}`
  const amount = 1000 // Сумма в рублях для пакета звезд
  const stars = 434 // Соответствующее количество звезд

  // Мокаем getTelegramIdFromInvId чтобы возвращал тестовые данные пользователя
  tester.mockFunction('@/helpers/getTelegramIdFromInvId', async (id: string) => {
    assert.equal(id, inv_id)
    return {
      telegram_id: 123456789,
      username: 'test_user',
      language_code: 'ru',
      bot_name: 'test_bot',
    }
  })

  // Мокаем updatePaymentStatus
  tester.mockFunction('@/core/supabase/updatePaymentStatus', async () => {
    return { success: true }
  })

  // Мокаем отправку события payment/process
  tester.mockFunction('inngest.send', async () => {
    return { success: true }
  })

  // Мокаем отправку уведомлений
  tester.mockFunction('@/price/helpers/sendPaymentNotificationToUser', async () => {
    return { success: true }
  })

  tester.mockFunction('@/price/helpers/sendPaymentNotificationWithBot', async () => {
    return { success: true }
  })

  tester.mockFunction('createBotByName', async () => {
    return { 
      bot: {
        telegram: {
          sendMessage: async () => ({ message_id: 123 })
        }
      },
      groupId: '9876543210'
    }
  })

  // Отправляем событие ru-payment/process-payment
  const result = await tester.sendEvent('ru-payment/process-payment', { 
    data: {
      IncSum: amount.toString(),
      inv_id,
    }
  })

  // Проверяем успешность
  assert.equal(result.success, true)
  assert.equal(result.stars, stars)
  assert.equal(parseInt(result.amount), amount)

  logger.info('✅ Базовый тест обработки платежа Robokassa завершен успешно', {
    description: 'Basic Robokassa payment processing test completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Базовый тест обработки платежа Robokassa',
    result,
  }
}

/**
 * Выполняет тест обработки платежа Robokassa для подписки
 */
export async function testRuPaymentSubscription(): Promise<any> {
  logger.info('🧪 Запуск теста обработки платежа Robokassa для подписки', {
    description: 'Running Robokassa subscription payment test',
  })

  const tester = new InngestFunctionTester('ru-payment-processing', {
    name: 'RU Payment Subscription Test',
  })

  const inv_id = `test-${uuidv4()}`
  const amount = 1110 // Сумма в рублях для подписки NeuroPhoto
  const stars = 476 // Соответствующее количество звезд
  const subscription = 'neurophoto'

  // Мокаем getTelegramIdFromInvId чтобы возвращал тестовые данные пользователя
  tester.mockFunction('@/helpers/getTelegramIdFromInvId', async (id: string) => {
    assert.equal(id, inv_id)
    return {
      telegram_id: 123456789,
      username: 'test_user',
      language_code: 'ru',
      bot_name: 'test_bot',
    }
  })

  // Мокаем updatePaymentStatus
  tester.mockFunction('@/core/supabase/updatePaymentStatus', async () => {
    return { success: true }
  })

  // Мокаем updateUserSubscription
  tester.mockFunction('@/core/supabase/updateUserSubscription', async () => {
    return { success: true }
  })

  // Мокаем отправку события payment/process
  tester.mockFunction('inngest.send', async () => {
    return { success: true }
  })

  // Мокаем отправку уведомлений
  tester.mockFunction('@/price/helpers/sendPaymentNotificationToUser', async () => {
    return { success: true }
  })

  tester.mockFunction('@/price/helpers/sendPaymentNotificationWithBot', async () => {
    return { success: true }
  })

  tester.mockFunction('createBotByName', async () => {
    return { 
      bot: {
        telegram: {
          sendMessage: async () => ({ message_id: 123 })
        }
      },
      groupId: '9876543210'
    }
  })

  // Отправляем событие ru-payment/process-payment
  const result = await tester.sendEvent('ru-payment/process-payment', { 
    data: {
      IncSum: amount.toString(),
      inv_id,
    }
  })

  // Проверяем успешность
  assert.equal(result.success, true)
  assert.equal(result.stars, stars)
  assert.equal(parseInt(result.amount), amount)
  assert.equal(result.subscription, subscription)

  logger.info('✅ Тест обработки платежа Robokassa для подписки завершен успешно', {
    description: 'Robokassa subscription payment test completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Тест обработки платежа Robokassa для подписки',
    result,
  }
}

/**
 * Выполняет тест обработки некорректной суммы платежа Robokassa
 */
export async function testRuPaymentInvalidAmount(): Promise<any> {
  logger.info('🧪 Запуск теста обработки некорректной суммы платежа Robokassa', {
    description: 'Running Robokassa invalid amount payment test',
  })

  const tester = new InngestFunctionTester('ru-payment-processing', {
    name: 'RU Payment Invalid Amount Test',
  })

  const inv_id = `test-${uuidv4()}`
  const amount = 1234 // Некорректная сумма, не соответствующая ни одному пакету или подписке

  // Мокаем getTelegramIdFromInvId чтобы возвращал тестовые данные пользователя
  tester.mockFunction('@/helpers/getTelegramIdFromInvId', async (id: string) => {
    assert.equal(id, inv_id)
    return {
      telegram_id: 123456789,
      username: 'test_user',
      language_code: 'ru',
      bot_name: 'test_bot',
    }
  })

  // Мокаем updatePaymentStatus
  tester.mockFunction('@/core/supabase/updatePaymentStatus', async () => {
    return { success: true }
  })

  // Отправляем событие ru-payment/process-payment
  const result = await tester.sendEvent('ru-payment/process-payment', { 
    data: {
      IncSum: amount.toString(),
      inv_id,
    }
  })

  // Проверяем отсутствие успеха
  assert.equal(result.success, false)
  assert.isTrue(!!result.reason, 'Должна быть указана причина ошибки')

  logger.info('✅ Тест обработки некорректной суммы платежа Robokassa завершен успешно', {
    description: 'Robokassa invalid amount payment test completed successfully',
    result,
  })

  return {
    success: true,
    name: 'Тест обработки некорректной суммы платежа Robokassa',
    result,
  }
}

/**
 * Запускает все тесты для обработки платежей Robokassa
 */
export async function testRuPayment(): Promise<any> {
  logger.info('🚀 Запуск всех тестов обработки платежей Robokassa', {
    description: 'Running all Robokassa payment tests',
  })

  const results = [];
  
  try {
    const basicResult = await testRuPaymentBasic();
    results.push(basicResult);
  } catch (error) {
    logger.error('❌ Ошибка в базовом тесте обработки платежа Robokassa', {
      error: error instanceof Error ? error.message : String(error),
    });
    results.push({
      success: false,
      name: 'Базовый тест обработки платежа Robokassa',
      error: error instanceof Error ? error.message : String(error),
    });
  }
  
  try {
    const subscriptionResult = await testRuPaymentSubscription();
    results.push(subscriptionResult);
  } catch (error) {
    logger.error('❌ Ошибка в тесте обработки платежа Robokassa для подписки', {
      error: error instanceof Error ? error.message : String(error),
    });
    results.push({
      success: false,
      name: 'Тест обработки платежа Robokassa для подписки',
      error: error instanceof Error ? error.message : String(error),
    });
  }
  
  try {
    const invalidAmountResult = await testRuPaymentInvalidAmount();
    results.push(invalidAmountResult);
  } catch (error) {
    logger.error('❌ Ошибка в тесте обработки некорректной суммы платежа Robokassa', {
      error: error instanceof Error ? error.message : String(error),
    });
    results.push({
      success: false,
      name: 'Тест обработки некорректной суммы платежа Robokassa',
      error: error instanceof Error ? error.message : String(error),
    });
  }

  const successCount = results.filter(r => r.success).length;
  const totalCount = results.length;

  logger.info('✅ Все тесты обработки платежей Robokassa выполнены', {
    description: 'All Robokassa payment tests completed',
    successCount,
    totalCount,
  });

  return {
    success: successCount === totalCount,
    results,
  };
} 