import { MyContext } from '@/interfaces'
import { logger } from '@/utils/logger'
import { getStarsWord } from '@/utils/getStarsWord'

interface MessageOptions {
  ctx?: MyContext
  bot?: any
  telegram_id?: number
  isRu: boolean
}

/**
 * Sends a message about user's balance
 * Can work with either ctx or bot+telegram_id
 */
export async function sendBalanceMessage(
  balance: number,
  options: MessageOptions
): Promise<void> {
  try {
    const message = options.isRu
      ? `💰 Ваш баланс: ${balance} ${getStarsWord(balance, options.isRu)}`
      : `💰 Your balance: ${balance} stars`

    if (options.ctx) {
      await options.ctx.reply(message)
    } else if (options.bot && options.telegram_id) {
      await options.bot.telegram.sendMessage(options.telegram_id, message)
    } else {
      throw new Error('Either ctx or bot+telegram_id must be provided')
    }
  } catch (error) {
    logger.error({
      message: '❌ Error sending balance message',
      error: error instanceof Error ? error.message : 'Unknown error',
      balance,
      options,
    })
  }
}

/**
 * Sends a message about insufficient balance
 * Can work with either ctx or bot+telegram_id
 */
export async function sendInsufficientStarsMessage(
  balance: number,
  options: MessageOptions
): Promise<void> {
  try {
    const message = options.isRu
      ? `⚠️ Недостаточно звезд. У вас ${balance} ${getStarsWord(balance, options.isRu)}`
      : `⚠️ Insufficient stars. You have ${balance} stars`

    if (options.ctx) {
      await options.ctx.reply(message)
    } else if (options.bot && options.telegram_id) {
      await options.bot.telegram.sendMessage(options.telegram_id, message)
    } else {
      throw new Error('Either ctx or bot+telegram_id must be provided')
    }
  } catch (error) {
    logger.error({
      message: '❌ Error sending insufficient stars message',
      error: error instanceof Error ? error.message : 'Unknown error',
      balance,
      options,
    })
  }
}

/**
 * Sends a message about operation cost
 * Can work with either ctx or bot+telegram_id
 */
export async function sendCostMessage(
  cost: number,
  options: MessageOptions
): Promise<void> {
  try {
    const message = options.isRu
      ? `💫 Стоимость: ${cost} ${getStarsWord(cost, options.isRu)}`
      : `💫 Cost: ${cost} stars`

    if (options.ctx) {
      await options.ctx.reply(message)
    } else if (options.bot && options.telegram_id) {
      await options.bot.telegram.sendMessage(options.telegram_id, message)
    } else {
      throw new Error('Either ctx or bot+telegram_id must be provided')
    }
  } catch (error) {
    logger.error({
      message: '❌ Error sending cost message',
      error: error instanceof Error ? error.message : 'Unknown error',
      cost,
      options,
    })
  }
} 