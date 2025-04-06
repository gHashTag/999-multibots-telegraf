import { MyContext, SuccessfulPaymentMessage } from '../../interfaces/telegram-bot.interface'
import { inngest } from '../../core/inngest/clients'
import { updateUserSubscription } from '../../core/supabase'
import { logger } from '../../utils/logger'
import { isRussian } from '../../helpers'

declare const process: {
  env: {
    ADMIN_GROUP_ID?: string
  }
}

export async function handleSuccessfulSubscriptionPayment(ctx: MyContext) {
  try {
    const message = ctx.update?.message as SuccessfulPaymentMessage | undefined
    if (!message?.successful_payment) {
      logger.error('❌ Нет данных об успешном платеже', {
        description: 'No successful payment data'
      })
      return
    }

    if (!message.from) {
      logger.error('❌ Нет данных о пользователе', {
        description: 'No user data'
      })
      return
    }

    const { total_amount, invoice_payload } = message.successful_payment
    const [subscriptionType, amount] = invoice_payload.split('_')
    const userId = message.from.id.toString()
    const username = message.from.username
    const isRu = isRussian(ctx)
    const operationId = `payment-${userId}-${Date.now()}`

    logger.info('🚀 Обработка успешного платежа за подписку', {
      description: 'Processing successful subscription payment',
      userId,
      username,
      total_amount,
      subscriptionType,
      amount
    })

    try {
      // 1. Обновляем подписку пользователя
      await updateUserSubscription(userId, subscriptionType)
    } catch (error) {
      logger.error('❌ Не удалось обновить подписку пользователя', {
        description: 'Failed to update user subscription',
        error: error instanceof Error ? error.message : String(error),
        userId,
        subscriptionType
      })
      throw error
    }

    try {
      // 2. Отправляем событие в централизованный процессор платежей
      await inngest.send({
        id: operationId,
        name: 'payment/process',
        data: {
          telegram_id: userId,
          paymentAmount: total_amount,
          type: 'income',
          description: `Покупка подписки ${subscriptionType} за звезды`,
          bot_name: ctx.botInfo.username,
          is_ru: isRu,
          metadata: {
            payment_method: 'TelegramStars',
            subscription: subscriptionType,
            operation_id: operationId,
            invoice_payload,
            amount_paid: total_amount
          }
        }
      })
    } catch (error) {
      logger.error('❌ Не удалось отправить событие в процессор платежей', {
        description: 'Failed to send event to payment processor',
        error: error instanceof Error ? error.message : String(error),
        userId,
        subscriptionType,
        total_amount
      })
      throw error
    }

    try {
      // 3. Отправляем уведомление администратору
      await ctx.telegram.sendMessage(
        process.env.ADMIN_GROUP_ID || '',
        `💫 Пользователь: @${username} (ID: ${userId})\n` +
        `📦 Купил подписку ${subscriptionType} за ${total_amount} звезд 🌟`
      )
    } catch (error) {
      logger.error('❌ Не удалось отправить уведомление администратору', {
        description: 'Failed to send notification to admin',
        error: error instanceof Error ? error.message : String(error),
        userId,
        subscriptionType
      })
      // Не выбрасываем ошибку, так как это не критичная операция
    }

    try {
      // 4. Отправляем сообщение пользователю
      await ctx.reply(
        isRu
          ? `✅ Спасибо за покупку подписки ${subscriptionType}!\n` +
            `✨ Теперь вы можете использовать все возможности подписки. Для начала перейдите в главное меню:\n` +
            `🏠 /menu\n` +
            `❓ Если у вас есть вопросы, не стесняйтесь обращаться за помощью /tech`
          : `✅ Thank you for purchasing ${subscriptionType} subscription!\n` +
            `✨ Now you can use all subscription features. To start, go to the main menu:\n` +
            `🏠 /menu\n` +
            `❓ If you have any questions, feel free to ask for help /tech`,
        { parse_mode: 'Markdown' }
      )
    } catch (error) {
      logger.error('❌ Не удалось отправить сообщение пользователю', {
        description: 'Failed to send message to user',
        error: error instanceof Error ? error.message : String(error),
        userId,
        subscriptionType
      })
      // Не выбрасываем ошибку, так как это не критичная операция
    }

    // 5. Очищаем сессию
    ctx.session.subscription = ''
    ctx.session.buttons = []

    logger.info('✅ Платеж за подписку успешно обработан', {
      description: 'Subscription payment processed successfully',
      userId,
      subscriptionType,
      total_amount
    })
  } catch (error) {
    logger.error('❌ Ошибка при обработке платежа за подписку:', {
      description: 'Error processing subscription payment',
      error: error instanceof Error ? error.message : String(error)
    })
    throw error
  }
} 