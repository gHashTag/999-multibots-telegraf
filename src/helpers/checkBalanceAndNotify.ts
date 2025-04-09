import { TelegramId } from '@/interfaces/telegram.interface'
import { getUserBalance } from '@/core/supabase/getUserBalance'
import { getStarsWord } from '@/utils/getStarsWord'
import { Telegraf } from 'telegraf'
import { logger } from '@/utils/logger'

interface BalanceNotificationOptions {
  telegram_id: TelegramId
  bot: Telegraf
  botName?: string
  cost?: number
  showCost?: boolean
  showNewBalance?: boolean
  showInsufficientMessage?: boolean
  customMessage?: string
  isRu?: boolean
  // Дополнительные поля для транзакций
  operationId?: string
  oldBalance?: number
  newBalance?: number
  amount?: number
  isTransaction?: boolean
}

/**
 * Централизованная функция для проверки баланса и отправки уведомлений
 * Обрабатывает как проверку баланса перед операцией, так и уведомления о транзакциях
 */
export async function checkBalanceAndNotify({
  telegram_id,
  bot,
  botName = 'Unknown',
  cost = 0,
  showCost = true,
  showNewBalance = true,
  showInsufficientMessage = true,
  customMessage = '',
  isRu = true,
  operationId = '',
  oldBalance,
  newBalance,
  amount,
  isTransaction = false,
}: BalanceNotificationOptions): Promise<{ success: boolean; balance: number }> {
  const logContext = {
    telegram_id,
    botName,
    cost,
    operationId,
    oldBalance,
    newBalance,
    amount,
  }

  try {
    // Проверка валидности telegram_id
    const telegramIdNumber = Number(telegram_id)
    if (!telegramIdNumber || telegramIdNumber <= 0) {
      logger.error('❌ Invalid telegram_id:', { ...logContext })
      return { success: false, balance: 0 }
    }

    let currentBalance: number
    
    if (isTransaction && oldBalance !== undefined) {
      currentBalance = oldBalance
    } else {
      currentBalance = await getUserBalance(telegram_id)
      if (!currentBalance && currentBalance !== 0) {
        logger.error(`[${botName}] Failed to get balance for user`, { ...logContext })
        return { success: false, balance: 0 }
      }
    }

    let message = ''

    if (isTransaction && amount !== undefined && newBalance !== undefined) {
      // Проверяем корректность изменения баланса
      const expectedNewBalance = currentBalance + amount
      const balanceDifference = Math.abs(expectedNewBalance - newBalance)
      
      if (balanceDifference > 0.01) {
        logger.warn('⚠️ Suspicious balance change:', {
          expected_new_balance: expectedNewBalance,
          balance_difference: balanceDifference,
          ...logContext,
        })
      }

      message = isRu
        ? `ID: ${operationId}
Сумма: ${amount.toFixed(2)} ⭐️
Старый баланс: ${currentBalance.toFixed(2)} ⭐️
Новый баланс: ${newBalance.toFixed(2)} ⭐️`
        : `ID: ${operationId}
Amount: ${amount.toFixed(2)} ⭐️
Old balance: ${currentBalance.toFixed(2)} ⭐️
New balance: ${newBalance.toFixed(2)} ⭐️`
    } else {
      // Обычная проверка баланса
      if (customMessage) {
        message = customMessage.replace('${currentBalance}', currentBalance.toString())
      } else {
        if (cost > 0) {
          message += `💫 ${isRu ? 'Стоимость' : 'Cost'}: ${cost} ${getStarsWord(cost, isRu)}\n`
        }

        if (showNewBalance) {
          message += `💰 ${isRu ? 'Баланс' : 'Balance'}: ${currentBalance} ${getStarsWord(currentBalance, isRu)}\n`
        }

        if (cost > 0 && currentBalance < cost && showInsufficientMessage) {
          message += isRu 
            ? `❌ Недостаточно звезд для выполнения операции\n`
            : `❌ Insufficient stars to perform the operation\n`
        }
      }
    }

    if (message) {
      try {
        await bot.telegram.sendMessage(telegram_id, message.trim())
        logger.info('✅ Notification sent:', { ...logContext })
      } catch (sendError) {
        logger.error('❌ Error sending message:', {
          error: sendError instanceof Error ? sendError.message : String(sendError),
          ...logContext,
        })
        
        // Retry once after 1 second
        try {
          await new Promise(resolve => setTimeout(resolve, 1000))
          await bot.telegram.sendMessage(telegram_id, message.trim())
          logger.info('✅ Notification sent on retry:', { ...logContext })
        } catch (retrySendError) {
          logger.error('❌ Error sending message on retry:', {
            error: retrySendError instanceof Error ? retrySendError.message : String(retrySendError),
            ...logContext,
          })
          throw retrySendError
        }
      }
    }

    return {
      success: isTransaction ? true : currentBalance >= (cost || 0),
      balance: isTransaction ? newBalance || currentBalance : currentBalance,
    }
  } catch (error) {
    logger.error('❌ Error in checkBalanceAndNotify:', {
      error: error instanceof Error ? error.message : String(error),
      ...logContext,
    })
    return { success: false, balance: 0 }
  }
} 

