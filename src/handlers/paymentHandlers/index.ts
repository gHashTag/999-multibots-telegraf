import { MyContext } from '@/interfaces'
import { isRussian } from '@/core/i18n/language'
import { updateUserSubscription } from '@/core/supabase'
import { inngest } from '@/core/inngest/clients'
import { logger } from '@/utils/logger'
import { v4 as uuidv4 } from 'uuid'
import { Context, Scenes } from 'telegraf'
import { Message } from 'telegraf/types'

// Используйте SessionFlavor для добавления сессий
interface SessionData {
  subscription: string
  telegram_id: number
  email: string
  buttons: any[]
}

type PaymentContext = Context &
  MyContext &
  Scenes.SceneContext & {
    session: {
      subscriptionEndDate: Date | null
      balance: number
      selectedMode: string
      selectedModel: string
      selectedVoice: string
      selectedLanguage: string
      selectedSpeaker: string
      selectedGender: string
      selectedEmotion: string
      selectedAccent: string
      selectedStyle: string
      selectedSpeed: number
      selectedPitch: number
      selectedVolume: number
      selectedStability: number
      selectedSimilarityBoost: number
      selectedStyle2: string
      selectedEmotion2: string
      selectedAccent2: string
      selectedGender2: string
      selectedSpeaker2: string
      selectedVoice2: string
      selectedLanguage2: string
      selectedModel2: string
      selectedMode2: string
      selectedSpeed2: number
      selectedPitch2: number
      selectedVolume2: number
      selectedStability2: number
      selectedSimilarityBoost2: number
      subscription: string
      buttons: any[]
      telegram_id: number
      email: string
    }
    message: {
      successful_payment?: {
        total_amount: number
        invoice_payload: string
      }
    } & Message
  }

async function processPayment(
  ctx: PaymentContext,
  amount: number,
  subscriptionName: string,
  stars: number
) {
  const userId = ctx.from?.id.toString()
  const username = ctx.from?.username
  const payload = ctx.message?.successful_payment?.invoice_payload
  const isRu = isRussian(ctx)
  const operationId = `payment-${userId}-${Date.now()}-${uuidv4()}`

  logger.info('🚀 Обработка платежа через Telegram', {
    description: 'Processing payment via Telegram',
    userId,
    username,
    amount,
    stars,
    subscriptionName,
    operationId,
  })

  // Обновляем подписку пользователя
  await updateUserSubscription(userId, subscriptionName)

  // Отправляем событие в централизованный процессор платежей
  const result = await inngest.send({
    id: operationId,
    name: 'payment/process',
    data: {
      telegram_id: userId,
      paymentAmount: stars,
      type: 'income',
      description: `Покупка подписки ${subscriptionName}`,
      bot_name: ctx.botInfo.username,
      is_ru: isRu,
      metadata: {
        payment_method: 'Telegram',
        subscription: subscriptionName,
        operation_id: operationId,
        invoice_payload: payload,
        amount_paid: amount,
      },
    },
  })

  // Отправляем уведомление администратору
  await ctx.telegram.sendMessage(
    process.env.ADMIN_GROUP_ID,
    `💫 Пользователь: @${username} (ID: ${userId})\n` +
      `📦 Купил: ${subscriptionName}\n и получил ${stars} звезд 🌟`
  )

  // Отправляем сообщение пользователю
  await ctx.reply(
    isRu
      ? `✅ **Спасибо за покупку! На ваш баланс добавлено ${stars} ⭐️!**\n` +
          `✨ Теперь вы можете использовать свою подписку. Для этого перейдите в главное меню, нажав на кнопку ниже:\n` +
          `🏠 /menu\n` +
          `❓ Если у вас есть вопросы, не стесняйтесь обращаться за помощью /tech\n` +
          `Мы всегда рады помочь!`
      : `✅ **Thank you for your purchase! ${stars} stars added to your balance!**\n` +
          `✨ Now you can use your subscription. Go to the main menu by clicking the button below:\n` +
          `🏠 /menu\n` +
          `❓ If you have any questions, feel free to ask for help /tech\n` +
          `We are always happy to help!`,
    {
      parse_mode: 'Markdown',
    }
  )

  ctx.session.subscription = ''
  ctx.session.buttons = []

  return result
}

export async function handleSuccessfulPayment(ctx: PaymentContext) {
  try {
    if (!ctx.chat) {
      logger.error('❌ Update does not belong to a chat')
      return
    }

    const stars = ctx.message?.successful_payment?.total_amount || 0
    const subscriptionType = ctx.session.subscription

    logger.info('💫 Обработка успешного платежа', {
      description: 'Processing successful payment',
      userId: ctx.from.id,
      stars,
      subscriptionType,
    })

    // Получаем кнопки из переводов
    const buttons = [
      { callback_data: 'premium', stars_price: 1000 },
      { callback_data: 'pro', stars_price: 2000 },
      { callback_data: 'ultimate', stars_price: 5000 },
    ]

    const selectedButton = buttons.find(
      button => button.callback_data === subscriptionType
    )

    if (selectedButton) {
      const { stars_price, callback_data } = selectedButton
      await processPayment(ctx, stars_price, callback_data, stars)
    } else {
      // Если это не покупка подписки, обрабатываем как пополнение баланса
      const operationId = `payment-${ctx.from.id}-${Date.now()}-${uuidv4()}`

      // Отправляем событие в централизованный процессор платежей и ждем его завершения
      await inngest.send({
        id: operationId,
        name: 'payment/process',
        data: {
          telegram_id: ctx.from.id.toString(),
          paymentAmount: stars,
          type: 'income',
          description: 'Пополнение баланса через Telegram',
          bot_name: ctx.botInfo.username,
          is_ru: isRussian(ctx),
          metadata: {
            payment_method: 'Telegram',
            operation_id: operationId,
            invoice_payload: ctx.message?.successful_payment?.invoice_payload,
          },
        },
      })

      // Отправляем сообщение пользователю
      await ctx.reply(
        isRussian(ctx)
          ? `💫 Ваш баланс пополнен на ${stars}⭐️ звезд!`
          : `💫 Your balance has been replenished by ${stars}⭐️ stars!`
      )

      // Отправляем уведомление администратору
      await ctx.telegram.sendMessage(
        process.env.ADMIN_GROUP_ID,
        `💫 Пользователь @${ctx.from.username} (ID: ${ctx.from.id}) пополнил баланс на ${stars} звезд!`
      )

      ctx.session.subscription = ''
      ctx.session.buttons = []
    }
  } catch (error) {
    logger.error('❌ Ошибка при обработке платежа:', {
      description: 'Error processing payment',
      error: error instanceof Error ? error.message : String(error),
      userId: ctx.from?.id,
    })
  }
}
