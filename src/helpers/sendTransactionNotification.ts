import { logger } from '@/utils/logger'
import { createBotByName } from '@/core/bot'

interface TransactionNotificationParams {
  telegram_id: number
  operationId: string
  amount: number
  currentBalance: number
  newBalance: number
  description: string
  isRu: boolean
  bot_name: string
}

export const sendTransactionNotification = async ({
  telegram_id,
  operationId,
  amount,
  currentBalance,
  newBalance,
  isRu,
  bot_name,
}: TransactionNotificationParams) => {
  const logContext = {
    telegram_id,
    operationId,
    amount,
    currentBalance,
    newBalance,
  }

  try {
    // Проверка валидности telegram_id
    if (!telegram_id || telegram_id <= 0) {
      logger.error('❌ Некорректный telegram_id:', {
        description: 'Invalid telegram_id',
        ...logContext,
      })
      throw new Error('Invalid telegram_id')
    }

    // Преобразуем баланс к числу для корректных вычислений
    const oldBalanceNumber = Number(currentBalance)
    const newBalanceNumber = Number(newBalance)
    const amountNumber = Number(amount)

    if (isNaN(oldBalanceNumber) || isNaN(newBalanceNumber) || isNaN(amountNumber)) {
      logger.error('❌ Некорректные значения баланса:', {
        description: 'Invalid balance values',
        ...logContext,
      })
      throw new Error('Invalid balance values')
    }

    // Проверяем направление операции и корректность изменения баланса
    const expectedNewBalance = oldBalanceNumber + amountNumber
    const balanceDifference = Math.abs(expectedNewBalance - newBalanceNumber)
    
    if (balanceDifference > 0.01) { // Допускаем небольшую погрешность из-за округления
      logger.warn('⚠️ Подозрительное изменение баланса:', {
        description: 'Suspicious balance change',
        expected_new_balance: expectedNewBalance,
        balance_difference: balanceDifference,
        ...logContext,
      })
    }

    const botData = await createBotByName(bot_name)

    if (!botData?.bot) {
      logger.error('❌ Бот не найден:', {
        description: 'Bot not found',
        bot_name,
        ...logContext,
      })
      throw new Error(`Bot ${bot_name} not found or invalid`)
    }

    const message = isRu
      ? `
ID: ${operationId}
Сумма: ${amountNumber.toFixed(2)} ⭐️
Старый баланс: ${oldBalanceNumber.toFixed(2)} ⭐️
Новый баланс: ${newBalanceNumber.toFixed(2)} ⭐️`
      : `
ID: ${operationId}
Amount: ${amountNumber.toFixed(2)} ⭐️
Old balance: ${oldBalanceNumber.toFixed(2)} ⭐️
New balance: ${newBalanceNumber.toFixed(2)} ⭐️`

    try {
      await botData.bot.telegram.sendMessage(telegram_id, message.trim())
      
      logger.info('✅ Уведомление отправлено:', {
        description: 'Transaction notification sent',
        ...logContext,
      })
    } catch (sendError) {
      logger.error('❌ Ошибка при отправке сообщения:', {
        description: 'Error sending message',
        error: sendError instanceof Error ? sendError.message : String(sendError),
        ...logContext,
      })
      
      // Пробуем отправить сообщение еще раз через 1 секунду
      try {
        await new Promise(resolve => setTimeout(resolve, 1000))
        await botData.bot.telegram.sendMessage(telegram_id, message.trim())
        
        logger.info('✅ Уведомление отправлено со второй попытки:', {
          description: 'Transaction notification sent on retry',
          ...logContext,
        })
      } catch (retrySendError) {
        logger.error('❌ Ошибка при повторной отправке сообщения:', {
          description: 'Error sending message on retry',
          error: retrySendError instanceof Error ? retrySendError.message : String(retrySendError),
          ...logContext,
        })
        throw retrySendError
      }
    }
  } catch (error) {
    logger.error('❌ Ошибка при отправке уведомления:', {
      description: 'Error sending transaction notification',
      error: error instanceof Error ? error.message : String(error),
      ...logContext,
    })
    throw error
  }
}
