import { TestResult } from '../types';
import { TEST_CONFIG } from '../test-config';
import { MyContext, SuccessfulPaymentMessage } from '../../interfaces/telegram-bot.interface';
import { createMockBot } from '../mocks/botMock';
import { handleSuccessfulSubscriptionPayment } from '../../handlers/handleSuccessfulSubscriptionPayment';
import { inngest } from '../../inngest.client';
import { Button } from '../../interfaces/subscription.interface';
import { Context, Telegram } from 'telegraf';
import { Message, Update } from 'telegraf/typings/core/types/typegram';

const createTestContext = (): MyContext => {
  const bot = createMockBot();
  const defaultButtons: Button[] = ['start', 'help', 'subscription', 'balance', 'profile', 'settings'];
  
  const mockMessage: SuccessfulPaymentMessage = {
    message_id: 1,
    date: Math.floor(Date.now() / 1000),
    successful_payment: {
      invoice_payload: 'premium_2999',
      total_amount: TEST_CONFIG.payments.neurobase.cost,
      telegram_payment_charge_id: '_',
      provider_payment_charge_id: '_',
      currency: 'RUB'
    },
    from: {
      id: TEST_CONFIG.mocks.user.id,
      first_name: 'Test',
      is_bot: false
    },
    chat: {
      id: TEST_CONFIG.mocks.user.id,
      type: 'private',
      first_name: 'Test'
    }
  };

  const update: Update.MessageUpdate = {
    update_id: 1,
    message: mockMessage
  };

  const baseContext = new Context(update, bot.telegram as unknown as Telegram, bot);

  return {
    ...baseContext,
    session: {
      subscription: 'neurobase',
      buttons: defaultButtons
    } as MyContext['session'],
    attempts: 0,
    scene: {} as MyContext['scene'],
    wizard: {} as MyContext['wizard'],
    botInfo: {} as MyContext['botInfo']
  } as MyContext;
};

export const testSuccessfulPayment = async (): Promise<TestResult> => {
  const ctx = createTestContext();
  let paymentEventSent = false;
  
  // Мокаем функцию отправки события
  const originalSend = inngest.send;
  const mockSend = async (event: any) => {
    if (event.name === 'payment/process') {
      paymentEventSent = true;
    }
    return { ids: ['test-id'], serverToken: 'test-token' };
  };
  inngest.send = mockSend;

  try {
    await handleSuccessfulSubscriptionPayment(ctx);
    
    if (!paymentEventSent) {
      return {
        name: 'testSuccessfulPayment',
        passed: false,
        success: false,
        error: '🚨 Событие payment/process не было отправлено',
        testName: 'testSuccessfulPayment',
        duration: 0,
        message: '❌ Тест провален: событие оплаты не отправлено',
        details: { error: 'Обработчик должен отправить событие payment/process' }
      };
    }

    return {
      name: 'testSuccessfulPayment',
      passed: true,
      success: true,
      error: null,
      testName: 'testSuccessfulPayment',
      duration: 0,
      message: '✅ Тест успешно пройден',
      details: { message: 'Обработчик корректно обработал успешный платеж' }
    };
  } catch (error: any) {
    return {
      name: 'testSuccessfulPayment',
      passed: false,
      success: false,
      error: error.message,
      testName: 'testSuccessfulPayment',
      duration: 0,
      message: '❌ Тест провален: произошла ошибка',
      details: { error: error.message }
    };
  } finally {
    // Восстанавливаем оригинальную функцию
    inngest.send = originalSend;
  }
};

export const testMissingPaymentData = async (): Promise<TestResult> => {
  const ctx = createTestContext();
  delete (ctx.update as any).message.successful_payment;

  try {
    await handleSuccessfulSubscriptionPayment(ctx);
    
    return {
      name: 'testMissingPaymentData',
      passed: false,
      success: false,
      error: '🚨 Ожидалась ошибка при отсутствии данных об оплате',
      testName: 'testMissingPaymentData',
      duration: 0,
      message: '❌ Тест провален: обработчик не выбросил ошибку',
      details: { error: 'Обработчик должен выбрасывать ошибку при отсутствии данных об оплате' }
    };
  } catch (error: any) {
    return {
      name: 'testMissingPaymentData',
      passed: true,
      success: true,
      error: null,
      testName: 'testMissingPaymentData',
      duration: 0,
      message: '✅ Тест успешно пройден',
      details: { message: 'Обработчик корректно обработал отсутствие данных об оплате' }
    };
  }
}; 