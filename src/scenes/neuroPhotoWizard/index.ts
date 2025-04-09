import { Scenes } from 'telegraf'
import { MyContext, UserModel } from '@/interfaces'
import { mainMenu, mainMenuButton, sendPhotoDescriptionRequest, sendGenericErrorMessage } from '@/menu'
import { isRussian } from '@/helpers/language'
import { generateNeuroImage } from '@/services/generateNeuroImage'
import { checkBalanceAndNotify } from '@/helpers/checkBalanceAndNotify'
import { calculateModeCost, ModeEnum } from '@/price/helpers/modelsCost'
import { getUserInfo } from '@/handlers/getUserInfo'
import {
  getLatestUserModel,
  getReferalsCountAndUserData,
} from '@/core/supabase'
import { handleHelpCancel } from '@/handlers/handleHelpCancel'
import { WizardScene } from 'telegraf/scenes'
import { handleMenu } from '@/handlers'
import { logger } from '@/utils/logger'

export const neuroPhotoConversationStep = async (ctx: MyContext) => {
  const isRu = isRussian(ctx)
  
  try {
    if (!ctx.botInfo) {
      throw new Error('Bot info is not available')
    }

    if (!ctx.message || !('text' in ctx.message)) {
      throw new Error('Invalid message type')
    }

    const userInfo = getUserInfo(ctx)

    if (!userInfo.telegramId) {
      await ctx.reply(
        isRu
          ? 'Ошибка получения данных пользователя'
          : 'Error getting user data'
      )
      return
    }

    const userModel = await getLatestUserModel(userInfo.telegramId, 'replicate')

    const { count, subscription, level } = await getReferalsCountAndUserData(
      userInfo.telegramId
    )

    if (!userModel || !userModel.model_url) {
      await ctx.reply(
        isRu
          ? '❌ У вас нет обученных моделей.\n\nИспользуйте команду "🤖 Цифровое тело аватара", в главном меню, чтобы создать свою ИИ модель для генерации нейрофото в вашим лицом. '
          : "❌ You don't have any trained models.\n\nUse the '🤖  Digital avatar body' command in the main menu to create your AI model for generating neurophotos with your face.",
        {
          reply_markup: {
            keyboard: (
              await mainMenu({
                isRu,
                inviteCount: count,
                subscription: subscription || 'stars',
                ctx,
                level,
              })
            ).reply_markup.keyboard,
          },
        }
      )

      return ctx.scene.leave()
    }

    ctx.session.userModel = userModel as UserModel

    await sendPhotoDescriptionRequest(ctx, isRu, 'neuro_photo')
    const isCancel = await handleHelpCancel(ctx)
    console.log('isCancel', isCancel)
    if (isCancel) {
      return ctx.scene.leave()
    }
    console.log('CASE: neuroPhotoConversation next')
    ctx.wizard.next()
    return
  } catch (error) {
    console.error('Error in neuroPhotoConversationStep:', error)
    await sendGenericErrorMessage(ctx, isRu, error as Error)
    throw error
  }
}

const neuroPhotoPromptStep = async (ctx: MyContext) => {
  try {
    console.log('Starting neuroPhotoPromptStep')
    
    // Get user info and language
    const userInfo = await getUserInfo(ctx)
    const { telegramId } = userInfo
    const isRu = ctx.from?.language_code === 'ru'
    console.log('User language:', isRu ? 'Russian' : 'English')
    console.log('Telegram ID:', telegramId)

    // Check if message exists and is text
    const message = ctx.message
    if (!message || !('text' in message)) {
      console.log('Message is not text, sending error')
      await ctx.reply(isRu ? 'Пожалуйста, отправьте текстовое сообщение' : 'Please send a text message')
      return
    }

    const promptText = message.text
    console.log('Prompt text:', promptText)

    // Check for cancel command
    if (await handleHelpCancel(ctx)) {
      console.log('Cancel command detected')
      return
    }

    // Get model URL and trigger word
    const modelUrl = process.env.MODEL_URL
    const triggerWord = process.env.TRIGGER_WORD
    console.log('Model URL:', modelUrl)
    console.log('Trigger word:', triggerWord)

    // Calculate cost and check balance
    const cost = calculateModeCost({ mode: ModeEnum.NeuroPhoto }).stars
    logger.info('💫 Проверка баланса для генерации изображения', {
      telegram_id: telegramId,
      cost,
      bot: ctx.botInfo?.username
    })
    
    const balanceCheck = await checkBalanceAndNotify({
      telegram_id: telegramId,
      bot: ctx as any,
      cost: cost,
      isRu,
      showCost: true,
      showNewBalance: true,
      showInsufficientMessage: true,
      customMessage: isRu 
        ? `⭐️ Генерация изображения\n\nСтоимость: ${cost} звезд\nВаш баланс: \${currentBalance} звезд`
        : `⭐️ Image Generation\n\nCost: ${cost} stars\nYour balance: \${currentBalance} stars`
    })

    logger.info('✅ Результат проверки баланса:', {
      telegram_id: telegramId,
      success: balanceCheck.success,
      balance: balanceCheck.balance,
      cost,
      bot: ctx.botInfo?.username
    })

    if (!balanceCheck.success || balanceCheck.balance < cost) {
      logger.warn('⚠️ Недостаточно средств для генерации:', {
        telegram_id: telegramId,
        balance: balanceCheck.balance,
        required: cost,
        bot: ctx.botInfo?.username
      })
      return ctx.scene.leave()
    }

    if (modelUrl && triggerWord) {
      const fullPrompt = `${triggerWord}, ${promptText}`
      await generateNeuroImage(
        fullPrompt,
        modelUrl,
        1,
        telegramId,
        ctx,
        ctx.botInfo?.username
      )
      ctx.wizard.next()
      return
    } else {
      await ctx.reply(isRu ? '❌ Некорректный промпт' : '❌ Invalid prompt')
      ctx.scene.leave()
      return
    }
  } catch (error) {
    console.error('Error in neuroPhotoPromptStep:', error)
    throw error
  }
}

const neuroPhotoButtonStep = async (ctx: MyContext) => {
  console.log('CASE 3: neuroPhotoButtonStep')
  if (ctx.message && 'text' in ctx.message) {
    const text = ctx.message.text
    console.log(`CASE: Нажата кнопка ${text}`)
    const isRu = ctx.from?.language_code === 'ru'

    // Обработка кнопок "Улучшить промпт" и "Изменить размер"
    if (text === '⬆️ Улучшить промпт' || text === '⬆️ Improve prompt') {
      console.log('CASE: Улучшить промпт')
      await ctx.scene.enter('improvePromptWizard')
      return
    }

    if (text === '📐 Изменить размер' || text === '📐 Change size') {
      console.log('CASE: Изменить размер')
      await ctx.scene.enter('sizeWizard')
      return
    }

    if (text === mainMenuButton.title_ru || text === mainMenuButton.title_en) {
      console.log('CASE: Главное меню')
      await handleMenu(ctx)
      return
    }

    await handleMenu(ctx)

    // Обработка кнопок с числами
    const numImages = parseInt(text[0])
    const prompt = ctx.session.prompt
    const telegramId = ctx.from?.id.toString()
    if (!telegramId) {
      await ctx.reply(
        isRu
          ? 'Произошла ошибка при обработке вашего профиля 😔'
          : 'An error occurred while processing your profile 😔'
      )
      return ctx.scene.leave()
    }
    const generate = async (num: number) => {
      await generateNeuroImage(
        prompt,
        ctx.session.userModel.model_url,
        num,
        telegramId,
        ctx,
        ctx.botInfo?.username
      )
    }

    if (numImages >= 1 && numImages <= 4) {
      await generate(numImages)
    } else {
      const { count, subscription, level } = await getReferalsCountAndUserData(
        ctx.from?.id?.toString() || ''
      )
      if (!subscription) {
        await ctx.reply(
          isRu
            ? 'Произошла ошибка при обработке вашего профиля 😔'
            : 'An error occurred while processing your profile 😔'
        )
        return ctx.scene.leave()
      }
      await mainMenu({ isRu, inviteCount: count, subscription, ctx, level })
    }
  }
}

export const neuroPhotoWizard = new WizardScene<MyContext>(
  ModeEnum.NeuroPhoto,
  neuroPhotoConversationStep,
  neuroPhotoPromptStep,
  neuroPhotoButtonStep
)
