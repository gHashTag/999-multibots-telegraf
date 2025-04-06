import { MyContext } from '@/interfaces/telegram-bot.interface'
import { handleSuccessfulSubscriptionPayment } from '.'
import { inngest } from '@/core/inngest/clients'
import { updateUserSubscription } from '@/core/supabase'
import { logger } from '@/utils/logger'
import { TEST_CONFIG } from '../../test-utils/test-config'
import { TestResult, runTest } from '../../test-utils/test-runner'
import { Mode, Subscription, UserModel } from '@/interfaces'
import { Scenes } from 'telegraf'

async function runSubscriptionPaymentTests(): Promise<TestResult[]> {
  const results: TestResult[] = []

  // Мок контекста для тестов
  const mockContext: Partial<MyContext> = {
    update: {
      message: {
        successful_payment: {
          total_amount: TEST_CONFIG.payments.neurobase.stars,
          invoice_payload: `neurobase_${TEST_CONFIG.payments.neurobase.stars}`
        },
        from: {
          id: TEST_CONFIG.mocks.user.id,
          username: TEST_CONFIG.mocks.user.username
        }
      }
    },
    botInfo: {
      username: TEST_CONFIG.mocks.telegram.token
    },
    telegram: {
      token: TEST_CONFIG.mocks.telegram.token,
      sendMessage: async () => ({})
    },
    reply: async () => ({}),
    session: {
      email: '',
      selectedModel: '',
      prompt: '',
      selectedSize: '',
      userModel: null as unknown as UserModel,
      numImages: 0,
      telegram_id: TEST_CONFIG.mocks.user.id,
      mode: 'default' as Mode,
      attempts: 0,
      videoModel: '',
      imageUrl: '',
      videoUrl: '',
      audioUrl: '',
      paymentAmount: 0,
      subscription: '' as Subscription,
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
        subscription: '' as Subscription
      },
      ...Scenes.WizardSession
    },
    attempts: 0,
    scene: {} as Scenes.SceneContextScene<MyContext, Scenes.WizardSessionData>,
    wizard: {} as Scenes.WizardContextWizard<MyContext>
  }

  // Моки для функций
  let sentInngestEvents: any[] = []
  let updatedSubscriptions: any[] = []
  let loggedErrors: any[] = []
  let loggedInfo: any[] = []

  const mockInngest = {
    send: async (event: any) => {
      sentInngestEvents.push(event)
    }
  }

  const mockUpdateUserSubscription = async (userId: string, subscription: string) => {
    updatedSubscriptions.push({ userId, subscription })
  }

  const mockLogger = {
    error: (message: string, data: any) => {
      loggedErrors.push({ message, data })
    },
    info: (message: string, data: any) => {
      loggedInfo.push({ message, data })
    }
  }

  // Подменяем реальные функции на моки
  ;(inngest as any).send = mockInngest.send
  ;(updateUserSubscription as any) = mockUpdateUserSubscription
  ;(logger as any).error = mockLogger.error
  ;(logger as any).info = mockLogger.info

  // Тест 1: Успешная обработка платежа за подписку
  await runTest({
    name: '✅ Успешная обработка платежа за подписку',
    fn: async () => {
      // Очищаем моки перед тестом
      sentInngestEvents = []
      updatedSubscriptions = []
      loggedErrors = []
      loggedInfo = []

      await handleSuccessfulSubscriptionPayment(mockContext as MyContext)

      // Проверяем обновление подписки
      if (updatedSubscriptions.length !== 1) {
        throw new Error('Подписка не была обновлена')
      }
      if (
        updatedSubscriptions[0].userId !== TEST_CONFIG.mocks.user.id.toString() ||
        updatedSubscriptions[0].subscription !== 'neurobase'
      ) {
        throw new Error('Неверные параметры обновления подписки')
      }

      // Проверяем отправку события в процессор платежей
      if (sentInngestEvents.length !== 1) {
        throw new Error('Событие не было отправлено в процессор платежей')
      }
      const event = sentInngestEvents[0]
      if (
        event.name !== 'payment/process' ||
        event.data.telegram_id !== TEST_CONFIG.mocks.user.id.toString() ||
        event.data.paymentAmount !== TEST_CONFIG.payments.neurobase.stars ||
        event.data.type !== 'income' ||
        !event.data.description.includes('neurobase') ||
        event.data.bot_name !== TEST_CONFIG.mocks.telegram.token
      ) {
        throw new Error('Неверные параметры события платежа')
      }

      // Проверяем логирование
      if (loggedInfo.length !== 2) {
        throw new Error('Не все информационные сообщения были залогированы')
      }
      if (!loggedInfo[0].message.includes('🚀') || !loggedInfo[1].message.includes('✅')) {
        throw new Error('Неверные сообщения логов')
      }

      // Проверяем очистку сессии
      if (mockContext.session.subscription !== '' || mockContext.session.buttons.length !== 0) {
        throw new Error('Сессия не была очищена')
      }

      return true
    },
    expectedResult: true,
    description: 'Проверяем успешную обработку платежа за подписку'
  })

  // Тест 2: Отсутствие данных о платеже
  await runTest({
    name: '❌ Отсутствие данных о платеже',
    fn: async () => {
      // Очищаем моки перед тестом
      sentInngestEvents = []
      updatedSubscriptions = []
      loggedErrors = []
      loggedInfo = []

      const invalidContext = { ...mockContext }
      invalidContext.update.message.successful_payment = undefined

      await handleSuccessfulSubscriptionPayment(invalidContext as MyContext)

      if (loggedErrors.length !== 1 || !loggedErrors[0].message.includes('❌')) {
        throw new Error('Ошибка не была залогирована')
      }
      if (updatedSubscriptions.length !== 0 || sentInngestEvents.length !== 0) {
        throw new Error('Были выполнены лишние операции')
      }

      return true
    },
    expectedResult: true,
    description: 'Проверяем обработку отсутствия данных о платеже'
  })

  // Тест 3: Отсутствие ID пользователя
  await runTest({
    name: '❌ Отсутствие ID пользователя',
    fn: async () => {
      // Очищаем моки перед тестом
      sentInngestEvents = []
      updatedSubscriptions = []
      loggedErrors = []
      loggedInfo = []

      const invalidContext = { ...mockContext }
      invalidContext.update.message.from = undefined

      await handleSuccessfulSubscriptionPayment(invalidContext as MyContext)

      if (loggedErrors.length !== 1 || !loggedErrors[0].message.includes('❌')) {
        throw new Error('Ошибка не была залогирована')
      }
      if (updatedSubscriptions.length !== 0 || sentInngestEvents.length !== 0) {
        throw new Error('Были выполнены лишние операции')
      }

      return true
    },
    expectedResult: true,
    description: 'Проверяем обработку отсутствия ID пользователя'
  })

  // Тест 4: Ошибка при обновлении подписки
  await runTest({
    name: '❌ Ошибка при обновлении подписки',
    fn: async () => {
      // Очищаем моки перед тестом
      sentInngestEvents = []
      updatedSubscriptions = []
      loggedErrors = []
      loggedInfo = []

      // Подменяем функцию обновления подписки на версию с ошибкой
      ;(updateUserSubscription as any) = async () => {
        throw new Error('Update subscription error')
      }

      let error: Error | null = null
      try {
        await handleSuccessfulSubscriptionPayment(mockContext as MyContext)
      } catch (e) {
        error = e as Error
      }

      if (!error || error.message !== 'Update subscription error') {
        throw new Error('Ожидаемая ошибка не была выброшена')
      }
      if (loggedErrors.length !== 1 || !loggedErrors[0].message.includes('❌')) {
        throw new Error('Ошибка не была залогирована')
      }

      return true
    },
    expectedResult: true,
    description: 'Проверяем обработку ошибки при обновлении подписки'
  })

  // Тест 5: Ошибка при отправке события в процессор платежей
  await runTest({
    name: '❌ Ошибка при отправке события в процессор платежей',
    fn: async () => {
      // Очищаем моки перед тестом
      sentInngestEvents = []
      updatedSubscriptions = []
      loggedErrors = []
      loggedInfo = []

      // Подменяем функцию отправки события на версию с ошибкой
      ;(inngest as any).send = async () => {
        throw new Error('Payment processor error')
      }

      let error: Error | null = null
      try {
        await handleSuccessfulSubscriptionPayment(mockContext as MyContext)
      } catch (e) {
        error = e as Error
      }

      if (!error || error.message !== 'Payment processor error') {
        throw new Error('Ожидаемая ошибка не была выброшена')
      }
      if (loggedErrors.length !== 1 || !loggedErrors[0].message.includes('❌')) {
        throw new Error('Ошибка не была залогирована')
      }

      return true
    },
    expectedResult: true,
    description: 'Проверяем обработку ошибки при отправке события в процессор платежей'
  })

  return results
}

// Запускаем тесты
runSubscriptionPaymentTests().then((results) => {
  console.log('🎯 Результаты тестов обработчика платежей за подписку:')
  results.forEach((result) => {
    console.log(`${result.success ? '✅' : '❌'} ${result.name}`)
    if (!result.success) {
      console.log(`   Ошибка: ${result.error}`)
    }
  })
}) 