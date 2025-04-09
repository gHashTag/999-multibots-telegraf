import { MyContext } from '@/interfaces'
import { TelegramId } from '@/interfaces/telegram.interface'
import { getUserBalance } from '@/core/supabase'
import { logger } from '@/utils/logger'
import { getStarsWord } from '@/utils/getStarsWord'
import { Telegraf, Telegram } from 'telegraf'

interface BalanceNotificationOptions {
  telegram_id: TelegramId
  bot: Telegraf | Telegram | MyContext
  botName?: string
  cost?: number
  showCost?: boolean
  showNewBalance?: boolean
  showInsufficientMessage?: boolean
  customMessage?: string
  isRu?: boolean
}

/**
 * Universal helper for checking balance and sending notifications
 * @param options Configuration options for balance check and notifications
 * @returns Object containing balance check result and current balance
 */
export const checkBalanceAndNotify = async ({
  telegram_id,
  bot,
  botName = 'Unknown',
  cost = 0,
  showCost = true,
  showNewBalance = true,
  showInsufficientMessage = true,
  customMessage = '',
  isRu = true,
}: BalanceNotificationOptions): Promise<{ success: boolean; currentBalance: number }> => {
  try {
    // Get current balance
    const currentBalance = await getUserBalance(telegram_id.toString(), botName)
    if (currentBalance === null) {
      throw new Error('Balance not found')
    }

    // Build message based on options
    let message = ''

    // Show cost if needed
    if (showCost && cost > 0) {
      message += isRu
        ? `💫 Стоимость: ${cost} ${getStarsWord(cost, isRu)}\n`
        : `💫 Cost: ${cost} ${getStarsWord(cost, isRu)}\n`
    }

    // Show current balance if needed
    if (showNewBalance) {
      message += isRu
        ? `💰 Баланс: ${currentBalance} ${getStarsWord(currentBalance, isRu)}\n`
        : `💰 Balance: ${currentBalance} ${getStarsWord(currentBalance, isRu)}\n`
    }

    // Show insufficient balance message if needed
    if (currentBalance < cost && showInsufficientMessage) {
      message += isRu
        ? `⚠️ Недостаточно звезд для выполнения операции\n`
        : `⚠️ Insufficient stars to perform the operation\n`
    }

    // Add custom message if provided
    if (customMessage) {
      message += `${customMessage}\n`
    }

    // Send message if not empty
    if (message) {
      const messageText = message.trim()
      if ('telegram' in bot) {
        await bot.telegram.sendMessage(telegram_id.toString(), messageText)
      } else {
        await bot.sendMessage(telegram_id.toString(), messageText)
      }
    }

    logger.info('✅ Balance check completed:', {
      description: 'Balance check completed',
      telegram_id,
      current_balance: currentBalance,
      required_amount: cost,
      is_sufficient: currentBalance >= cost,
    })

    return {
      success: currentBalance >= cost,
      currentBalance,
    }
  } catch (error) {
    logger.error('❌ Error checking balance:', {
      description: 'Error checking balance',
      error: error instanceof Error ? error.message : String(error),
      telegram_id,
      bot_name: botName,
    })
    return {
      success: false,
      currentBalance: 0,
    }
  }
} 