import { inngest } from '@/inngest-functions/clients'
import { logger } from '@/utils/logger'

import { sendTransactionNotification } from '@/helpers/sendTransactionNotification'
import { getUserBalance } from '@/core/supabase/getUserBalance'
import { v4 as uuidv4 } from 'uuid'

import { getUserByTelegramId } from '@/core/supabase/getUserByTelegramId'
import { getPaymentByInvId } from '@/core/supabase/getPaymentByInvId'
import { createSuccessfulPayment } from '@/core/supabase/createSuccessfulPayment'
import { supabase } from '@/core/supabase'
import { ModeEnum } from '@/price/helpers/modelsCost'
import { normalizeTelegramId } from '@/interfaces/telegram.interface'

export interface PaymentProcessEvent {
  data: {
    telegram_id: string
    amount: number // Всегда положительное число
    stars?: number // Всегда положительное число
    type: string
    description: string
    bot_name: string
    inv_id?: string
    metadata?: any
    service_type: ModeEnum // Используем ModeEnum для типизации
  }
}

/**
 * Централизованный процессор платежей через Inngest
 * Выполняет все операции с балансом пользователя
 */
export const paymentProcessor = inngest.createFunction(
  {
    id: 'payment-processor',
    name: 'Payment Processor',
    retries: 3,
  },
  { event: 'payment/process' },
  async ({ event, step }) => {
    const { telegram_id, amount, type, description, bot_name, service_type, stars } =
      event.data

    logger.info('🚀 Начало обработки платежа', {
      description: 'Starting payment processing',
      telegram_id,
      amount,
      type,
      bot_name,
      service_type,
    })

    try {
      // Валидация входных данных
      if (!telegram_id || !type || !description || !bot_name || !service_type) {
        throw new Error('Отсутствуют обязательные поля платежа')
      }

      // Нормализация telegram_id
      const normalizedTelegramId = normalizeTelegramId(telegram_id)

      // Проверка существования пользователя
      const user = await step.run('check-user', async () => {
        const user = await getUserByTelegramId(normalizedTelegramId)
        if (!user) {
          throw new Error(`Пользователь с ID ${normalizedTelegramId} не найден`)
        }
        return user
      })

      // Проверка суммы и звезд
      if (amount <= 0) {
        throw new Error(`Некорректная сумма платежа: ${amount}. Сумма должна быть положительной.`)
      }

      if (stars !== undefined && stars <= 0) {
        throw new Error(`Некорректное количество звезд: ${stars}. Количество должно быть положительным.`)
      }

      // Проверка дублирования платежа
      if (event.data.inv_id) {
        const existingPayment = await step.run('check-duplicate', async () => {
          return getPaymentByInvId(event.data.inv_id!)
        })

        if (existingPayment) {
          logger.info('⚠️ Дублирующий платеж', {
            description: 'Duplicate payment detected',
            inv_id: event.data.inv_id,
            telegram_id: normalizedTelegramId,
          })
          return {
            success: true,
            payment: existingPayment,
            isDuplicate: true,
          }
        }
      }

      // Начинаем транзакцию
      const { data: transactionResult, error: transactionError } = await supabase.rpc(
        'process_payment_transaction',
        {
          p_telegram_id: normalizedTelegramId,
          p_amount: amount,
          p_stars: stars || amount,
          p_type: type,
          p_description: description,
          p_bot_name: bot_name,
          p_service_type: service_type,
          p_payment_method: 'balance',
          p_inv_id: event.data.inv_id || uuidv4(),
          p_metadata: event.data.metadata || {}
        }
      )

      if (transactionError) {
        throw new Error(`Ошибка транзакции: ${transactionError.message}`)
      }

      const { payment, old_balance, new_balance } = transactionResult

      // Отправляем уведомление только если баланс действительно изменился
      const balanceDifference = Math.abs(new_balance - old_balance)
      
      if (balanceDifference > 0.01) { // Допускаем небольшую погрешность из-за округления
        await step.run('send-notification', async () => {
          const operationId = event.data.inv_id || payment.payment_id
          logger.info('📨 Отправка уведомления', {
            description: 'Sending notification',
            telegram_id: normalizedTelegramId,
            amount,
            operationId,
            old_balance,
            new_balance,
          })

          return sendTransactionNotification({
            telegram_id: Number(normalizedTelegramId),
            operationId,
            amount,
            currentBalance: old_balance,
            newBalance: new_balance,
            description,
            isRu: true,
            bot_name,
          })
        })
      } else {
        logger.info('ℹ️ Пропуск уведомления - баланс не изменился', {
          description: 'Skipping notification - balance unchanged',
          telegram_id: normalizedTelegramId,
          amount,
          old_balance,
          new_balance,
        })
      }

      logger.info('✅ Платеж успешно обработан', {
        description: 'Payment processed successfully',
        telegram_id: normalizedTelegramId,
        amount,
        type,
        old_balance,
        new_balance,
      })

      return { 
        success: true, 
        payment,
        balanceChange: {
          before: old_balance,
          after: new_balance,
          difference: new_balance - old_balance
        }
      }
    } catch (error) {
      logger.error('❌ Ошибка при обработке платежа', {
        description: 'Error processing payment',
        error: error instanceof Error ? error.message : String(error),
        telegram_id,
        amount,
        type,
        service_type,
      })

      throw error // Пробрасываем ошибку для ретрая Inngest
    }
  }
)
