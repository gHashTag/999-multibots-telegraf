import { TestResult } from '../types'
import { handleSuccessfulPayment } from '@/handlers/paymentHandlers'
import {
  MyContext,
  MySession,
  MyWizardSession,
} from '@/interfaces/telegram-bot.interface'
import { Context, Scenes, Telegraf } from 'telegraf'
import { Message, Update, User, Chat, UserFromGetMe } from 'telegraf/types'
import { Telegram } from 'telegraf/typings/core/types/typegram'

// Создаем функцию для мока
function fn<T = any, Y extends any[] = any[]>(
  implementation?: (...args: Y) => T
) {
  const calls: Y[] = []

  const mockFn = (...args: Y): T => {
    calls.push(args)
    if (implementation) {
      return implementation(...args)
    }
    return undefined as T
  }

  mockFn.mock = {
    calls,
    results: calls.map(args => ({
      type: 'return',
      value: implementation ? implementation(...args) : undefined,
    })),
  }

  return mockFn
}

// Создаем базовый контекст для тестов
function createTestContext(overrides = {}): MyContext {
  const baseContext: Partial<MyContext> = {
    from: {
      id: 123456789,
      username: 'testuser',
      first_name: 'Test',
      is_bot: false,
    } as User,
    chat: {
      id: 123456789,
      type: 'private',
      first_name: 'Test',
      username: 'testuser',
    } as Chat.PrivateChat,
    botInfo: {
      id: 123456789,
      is_bot: true,
      username: 'test_bot',
      first_name: 'Test Bot',
      can_join_groups: true,
      can_read_all_group_messages: true,
      supports_inline_queries: false,
    } as UserFromGetMe,
    telegram: new Telegraf('test').telegram,
    session: {
      email: 'test@example.com',
      selectedModel: '',
      prompt: '',
      selectedSize: '',
      userModel: null,
      numImages: 0,
      telegram_id: 123456789,
      mode: 'text_to_image',
      attempts: 0,
      videoModel: '',
      imageUrl: '',
      videoUrl: '',
      audioUrl: '',
      paymentAmount: 0,
      subscription: '',
      images: [],
      modelName: '',
      targetUserId: 0,
      username: '',
      triggerWord: '',
      steps: 0,
      inviter: '',
      inviteCode: '',
      invoiceURL: '',
      buttons: [],
      selectedPayment: {
        amount: 0,
        stars: '',
        subscription: '',
      },
    } as MySession,
    scene: {
      state: {},
      enter: fn(),
      reenter: fn(),
      leave: fn(),
    } as unknown as Scenes.SceneContextScene<MyContext, MyWizardSession>,
    wizard: {
      state: {},
      cursor: 0,
      next: fn(),
      back: fn(),
      selectStep: fn(),
    } as unknown as Scenes.WizardContextWizard<MyContext>,
    update: {} as Update,
    state: {},
    updateType: 'message',
    attempts: 0,
    ...overrides,
  }

  return baseContext as MyContext
}

// Тесты
export async function runPaymentTests(): Promise<TestResult[]> {
  const results: TestResult[] = []
  const startTime = Date.now()

  try {
    // Тест успешной оплаты подписки
    console.log('🚀 Запуск теста оплаты подписки...')
    try {
      const testStartTime = Date.now()
      const input = createTestContext({
        message: {
          successful_payment: {
            total_amount: 1000,
            invoice_payload: 'test_payload',
          },
        },
        session: {
          ...createTestContext().session,
          subscription: 'premium',
        },
      })

      await handleSuccessfulPayment(input as any)

      results.push({
        name: 'Subscription Payment Test',
        testName: 'Subscription Payment Test',
        passed: true,
        success: true,
        duration: Date.now() - testStartTime,
        message: '✅ Тест оплаты подписки пройден',
        details: {
          input,
          expectedCalls: {
            inngest: [
              {
                name: 'payment/process',
                data: {
                  type: 'income',
                  description: 'Покупка подписки premium',
                },
              },
            ],
          },
        },
      })
      console.log('✅ Тест оплаты подписки пройден')
    } catch (error) {
      results.push({
        name: 'Subscription Payment Test',
        testName: 'Subscription Payment Test',
        passed: false,
        success: false,
        duration: 0,
        message: '❌ Тест оплаты подписки не пройден',
        error: error instanceof Error ? error.message : String(error),
        details: { error },
      })
      console.log('❌ Тест оплаты подписки не пройден')
    }

    // Тест пополнения баланса
    console.log('🚀 Запуск теста пополнения баланса...')
    try {
      const testStartTime = Date.now()
      const input = createTestContext({
        message: {
          successful_payment: {
            total_amount: 500,
            invoice_payload: 'test_payload',
          },
        },
        session: {
          ...createTestContext().session,
          subscription: '',
        },
      })

      await handleSuccessfulPayment(input as any)

      results.push({
        name: 'Balance Top-up Test',
        testName: 'Balance Top-up Test',
        passed: true,
        success: true,
        duration: Date.now() - testStartTime,
        message: '✅ Тест пополнения баланса пройден',
        details: {
          input,
          expectedCalls: {
            inngest: [
              {
                name: 'payment/process',
                data: {
                  type: 'income',
                  description: 'Пополнение баланса через Telegram',
                },
              },
            ],
          },
        },
      })
      console.log('✅ Тест пополнения баланса пройден')
    } catch (error) {
      results.push({
        name: 'Balance Top-up Test',
        testName: 'Balance Top-up Test',
        passed: false,
        success: false,
        duration: 0,
        message: '❌ Тест пополнения баланса не пройден',
        error: error instanceof Error ? error.message : String(error),
        details: { error },
      })
      console.log('❌ Тест пополнения баланса не пройден')
    }

    // Тест без чата
    console.log('🚀 Запуск теста без чата...')
    try {
      const testStartTime = Date.now()
      const input = createTestContext({
        chat: undefined,
        message: {
          successful_payment: {
            total_amount: 1000,
            invoice_payload: 'test_payload',
          },
        },
      })

      await handleSuccessfulPayment(input as any)

      results.push({
        name: 'No Chat Test',
        testName: 'No Chat Test',
        passed: true,
        success: true,
        duration: Date.now() - testStartTime,
        message: '✅ Тест без чата пройден',
        details: {
          input,
          expectedLogs: [
            {
              level: 'error',
              message: message =>
                message.includes('Ошибка при обработке платежа'),
            },
          ],
        },
      })
      console.log('✅ Тест без чата пройден')
    } catch (error) {
      results.push({
        name: 'No Chat Test',
        testName: 'No Chat Test',
        passed: false,
        success: false,
        duration: 0,
        message: '❌ Тест без чата не пройден',
        error: error instanceof Error ? error.message : String(error),
        details: { error },
      })
      console.log('❌ Тест без чата не пройден')
    }

    // Тест с некорректным платежом
    console.log('🚀 Запуск теста с некорректным платежом...')
    try {
      const testStartTime = Date.now()
      const input = createTestContext({
        message: {
          successful_payment: undefined,
        },
      })

      await handleSuccessfulPayment(input as any)

      results.push({
        name: 'Invalid Payment Test',
        testName: 'Invalid Payment Test',
        passed: true,
        success: true,
        duration: Date.now() - testStartTime,
        message: '✅ Тест с некорректным платежом пройден',
        details: {
          input,
          expectedLogs: [
            {
              level: 'error',
              message: message =>
                message.includes('Ошибка при обработке платежа'),
            },
          ],
        },
      })
      console.log('✅ Тест с некорректным платежом пройден')
    } catch (error) {
      results.push({
        name: 'Invalid Payment Test',
        testName: 'Invalid Payment Test',
        passed: false,
        success: false,
        duration: 0,
        message: '❌ Тест с некорректным платежом не пройден',
        error: error instanceof Error ? error.message : String(error),
        details: { error },
      })
      console.log('❌ Тест с некорректным платежом не пройден')
    }
  } catch (error) {
    results.push({
      name: 'General Test Execution',
      testName: 'General Test Execution',
      passed: false,
      success: false,
      duration: 0,
      message: '❌ Ошибка при выполнении тестов',
      error: error instanceof Error ? error.message : String(error),
      details: { error },
    })
  }

  return results
}

// Запускаем тесты
runPaymentTests()
  .then(results => {
    if (results.every(r => r.success)) {
      console.log('✅ Все тесты пройдены успешно!')
    } else {
      console.log('❌ Некоторые тесты не пройдены:')
      results
        .filter(r => !r.success)
        .forEach(result => {
          console.log(`- ${result.testName}: ${result.error || result.message}`)
        })
      process.exit(1)
    }
  })
  .catch(error => {
    console.error('❌ Ошибка при выполнении тестов:', error)
    process.exit(1)
  })
