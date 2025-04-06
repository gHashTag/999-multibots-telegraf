import { MyContext } from '@/interfaces'
import { inngest } from '@/core/inngest/clients'
import { updateUserSubscription } from '@/core/supabase'
import { logger } from '@/utils/logger'

interface BuyParams {
  ctx: MyContext
  isRu: boolean
}

export async function handleBuySubscription({ ctx, isRu }: BuyParams) {
  try {
    const subscriptionType = ctx.session.subscription
    logger.info('🔔 Начало покупки подписки', {
      description: 'Starting subscription purchase',
      subscriptionType
    })

    const selectedButton = ctx.session.buttons.find(
      button => button.callback_data === ctx.session.subscription
    )
    logger.info('🔔 Найдена кнопка подписки', {
      description: 'Found subscription button',
      selectedButton
    })

    if (!selectedButton) {
      logger.error('❌ Кнопка для подписки не найдена:', {
        description: 'Subscription button not found',
        subscriptionType
      })
      await ctx.reply(
        isRu
          ? 'Ошибка: тип подписки не найден.'
          : 'Error: subscription type not found.'
      )
      return
    }

    const amount = selectedButton.stars_price
    logger.info('🔔 Стоимость подписки', {
      description: 'Subscription cost',
      amount
    })

    const title = selectedButton.text || `${amount} ⭐️`
    const description =
      selectedButton.description ||
      (isRu
        ? `💬 Получите ${amount} звезд.\nИспользуйте звезды для различных функций нашего бота и наслаждайтесь новыми возможностями!`
        : `💬 Get ${amount} stars.\nUse stars for various functions of our bot and enjoy new opportunities!`)

    // Получаем provider_token из переменных окружения
    const provider_token = process.env.TELEGRAM_PAYMENT_TOKEN
    if (!provider_token) {
      logger.error('❌ Отсутствует TELEGRAM_PAYMENT_TOKEN', {
        description: 'Missing TELEGRAM_PAYMENT_TOKEN'
      })
      throw new Error('Missing TELEGRAM_PAYMENT_TOKEN')
    }

    await ctx.replyWithInvoice({
      title,
      description,
      payload: `${subscriptionType}_${amount}_${Date.now()}`,
      currency: 'XTR', // Pass "XTR" for payments in Telegram Stars
      prices: [
        {
          label: isRu ? 'Цена' : 'Price',
          amount: amount,
        },
      ],
      provider_token,
    })

    logger.info('✅ Счет на оплату отправлен', {
      description: 'Invoice sent',
      subscriptionType,
      amount
    })

    return
  } catch (error) {
    logger.error('❌ Ошибка в handleBuySubscription:', {
      description: 'Error in handleBuySubscription',
      error: error instanceof Error ? error.message : String(error)
    })
    throw error
  }
}
