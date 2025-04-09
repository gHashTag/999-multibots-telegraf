import { Scenes } from 'telegraf'
import { MyContext } from '@/interfaces'
import { getUserBalance } from '@/core/supabase'
import { calculateModeCost } from '@/price/helpers'
import { getUserInfo } from '@/handlers/getUserInfo'
import { logger } from '@/utils/logger'
import { ModeEnum } from '@/price/helpers/modelsCost'
import { isRussian } from '@/helpers/language'
import { checkBalanceAndNotify } from '@/helpers/checkBalanceAndNotify'
import { createBotByName } from '@/core/bot'

export const checkBalanceScene = new Scenes.BaseScene<MyContext>(
  ModeEnum.CheckBalanceScene
)

checkBalanceScene.enter(async ctx => {
  const isRu = isRussian(ctx)
  const { telegramId } = await getUserInfo(ctx)
  const mode = ctx.session.mode as ModeEnum
  const botName = ctx.botInfo?.username

  logger.info('💫 Вход в сцену проверки баланса', {
    telegram_id: telegramId,
    mode,
    bot: botName
  })

  try {
    const costResult = calculateModeCost({ mode })
    const cost = costResult.stars

    logger.info('💰 Расчет стоимости операции', {
      telegram_id: telegramId,
      cost,
      mode,
      bot: botName
    })

    const bot = await createBotByName(botName)
    if (!bot) {
      throw new Error('Failed to create bot instance')
    }

    const balanceCheck = await checkBalanceAndNotify({
      telegram_id: telegramId,
      bot: bot as any,
      botName,
      cost,
      showCost: true,
      showNewBalance: true,
      showInsufficientMessage: true,
      customMessage: isRu 
        ? `💫 Стоимость операции: ${cost} звезд`
        : `💫 Operation cost: ${cost} stars`,
      isRu
    })

    if (!balanceCheck.success) {
      logger.warn('⚠️ Недостаточно средств', {
        telegram_id: telegramId,
        current_balance: balanceCheck.balance,
        cost,
        mode,
        bot: botName
      })
      return ctx.scene.leave()
    }

    logger.info('✅ Проверка баланса успешна', {
      telegram_id: telegramId,
      current_balance: balanceCheck.balance,
      cost,
      mode,
      bot: botName
    })

    // Переход к соответствующей сцене в зависимости от режима
    logger.info('🔄 Переход к следующей сцене', {
      telegram_id: telegramId,
      target_scene: mode,
      bot: botName
    })

    switch (mode) {
      case ModeEnum.DigitalAvatarBody:
        return ctx.scene.enter(ModeEnum.DigitalAvatarBody)
      case ModeEnum.DigitalAvatarBodyV2:
        return ctx.scene.enter(ModeEnum.DigitalAvatarBodyV2)
      case ModeEnum.NeuroPhoto:
        return ctx.scene.enter(ModeEnum.NeuroPhoto)
      case ModeEnum.NeuroPhotoV2:
        return ctx.scene.enter(ModeEnum.NeuroPhotoV2)
      case ModeEnum.ImageToPrompt:
        return ctx.scene.enter(ModeEnum.ImageToPrompt)
      case ModeEnum.Avatar:
        return ctx.scene.enter(ModeEnum.Avatar)
      case ModeEnum.ChatWithAvatar:
        return ctx.scene.enter(ModeEnum.ChatWithAvatar)
      case ModeEnum.SelectModel:
        return ctx.scene.enter(ModeEnum.SelectModel)
      case ModeEnum.Voice:
        return ctx.scene.enter(ModeEnum.Voice)
      case ModeEnum.TextToSpeech:
        return ctx.scene.enter(ModeEnum.TextToSpeech)
      case ModeEnum.ImageToVideo:
        return ctx.scene.enter(ModeEnum.ImageToVideo)
      case ModeEnum.TextToVideo:
        return ctx.scene.enter(ModeEnum.TextToVideo)
      case ModeEnum.TextToImage:
        return ctx.scene.enter(ModeEnum.TextToImage)
      case ModeEnum.LipSync:
        return ctx.scene.enter(ModeEnum.LipSync)
      case ModeEnum.SelectModelWizard:
        return ctx.scene.enter(ModeEnum.SelectModelWizard)
      default:
        logger.warn('⚠️ Неизвестный режим', {
          telegram_id: telegramId,
          mode,
          bot: botName
        })
        return ctx.scene.leave()
    }
  } catch (error) {
    logger.error('❌ Ошибка в сцене проверки баланса', {
      telegram_id: telegramId,
      error: error instanceof Error ? error.message : String(error),
      mode,
      bot: botName
    })
    
    await ctx.reply(
      isRu 
        ? '❌ Произошла ошибка при проверке баланса. Пожалуйста, попробуйте позже.' 
        : '❌ An error occurred while checking the balance. Please try again later.'
    )
    
    return ctx.scene.leave()
  }
})
