import { Scenes } from 'telegraf'
import { MyContext } from '../interfaces'
import { isRussian } from '../helpers'
import { getUserBalance } from '../core/supabase'
import { calculateModeCost } from '../price/helpers/modelsCost'
import { sendInsufficientStarsMessage } from '../price/helpers'
import { Logger as logger } from '@/utils/logger'
import { ModeEnum } from '@/price/helpers/modelsCost'
import { enterScene } from '@/utils/sceneHelpers'
import { SceneEnum } from '@/types/scenes'

const modeToSceneMap: Record<ModeEnum, SceneEnum> = {
  [ModeEnum.ChatWithAvatar]: SceneEnum.ChatWithAvatar,
  [ModeEnum.NeuroPhoto]: SceneEnum.NeuroPhoto,
  [ModeEnum.NeuroPhotoV2]: SceneEnum.NeuroPhotoV2,
  [ModeEnum.Voice]: SceneEnum.Voice,
  [ModeEnum.TextToSpeech]: SceneEnum.TextToSpeech,
  [ModeEnum.ImageToVideo]: SceneEnum.ImageToVideo,
  [ModeEnum.TextToVideo]: SceneEnum.TextToVideo,
  [ModeEnum.TextToImage]: SceneEnum.TextToImage,
  [ModeEnum.MainMenu]: SceneEnum.MainMenu,
  [ModeEnum.CheckBalanceScene]: SceneEnum.CheckBalance,
  [ModeEnum.SubscriptionCheckScene]: SceneEnum.SubscriptionCheck,
  [ModeEnum.SubscriptionScene]: SceneEnum.Subscription,
  [ModeEnum.DigitalAvatarBody]: SceneEnum.DigitalAvatarBody,
  [ModeEnum.DigitalAvatarBodyV2]: SceneEnum.DigitalAvatarBodyV2,
  [ModeEnum.InviteScene]: SceneEnum.Invite,
  // Map remaining modes to MainMenu
  [ModeEnum.Subscribe]: SceneEnum.MainMenu,
  [ModeEnum.ImageToPrompt]: SceneEnum.MainMenu,
  [ModeEnum.Avatar]: SceneEnum.MainMenu,
  [ModeEnum.SelectModel]: SceneEnum.SelectModel,
  [ModeEnum.SelectModelWizard]: SceneEnum.SelectModelWizard,
  [ModeEnum.LipSync]: SceneEnum.MainMenu,
  [ModeEnum.SelectNeuroPhoto]: SceneEnum.SelectNeuroPhoto,
  [ModeEnum.ChangeSize]: SceneEnum.ChangeSize,
  [ModeEnum.Invite]: SceneEnum.Invite,
  [ModeEnum.Help]: SceneEnum.Help,
  [ModeEnum.Balance]: SceneEnum.Balance,
  [ModeEnum.ImprovePrompt]: SceneEnum.ImprovePrompt,
  [ModeEnum.TopUpBalance]: SceneEnum.MainMenu,
  [ModeEnum.VideoInUrl]: SceneEnum.MainMenu,
  [ModeEnum.Tech]: SceneEnum.MainMenu,
  [ModeEnum.Stats]: SceneEnum.MainMenu,
  [ModeEnum.BroadcastWizard]: SceneEnum.MainMenu,
  [ModeEnum.ImprovePromptWizard]: SceneEnum.ImprovePrompt,
  [ModeEnum.SizeWizard]: SceneEnum.ChangeSize,
  [ModeEnum.PaymentScene]: SceneEnum.Payment,
  [ModeEnum.Step0]: SceneEnum.MainMenu,
  [ModeEnum.NeuroCoderScene]: SceneEnum.NeuroCoder,
  [ModeEnum.HelpScene]: SceneEnum.Help,
  [ModeEnum.CancelPredictionsWizard]: SceneEnum.CancelPredictions,
  [ModeEnum.EmailWizard]: SceneEnum.Email,
  [ModeEnum.GetRuBillWizard]: SceneEnum.GetRuBill,
  [ModeEnum.CreateUserScene]: SceneEnum.CreateUser,
  [ModeEnum.VoiceToText]: SceneEnum.VoiceToText,
  [ModeEnum.BalanceScene]: SceneEnum.Balance
}

export const checkBalanceScene = new Scenes.BaseScene<MyContext>(ModeEnum.CheckBalanceScene)

checkBalanceScene.enter(async (ctx) => {
  const telegramId = ctx.from?.id
  const mode = ctx.session?.mode

  logger.info('🎯 Entering check balance scene', {
    telegram_id: telegramId,
    mode: mode
  })

  if (!telegramId) {
    logger.error('❌ Telegram ID not found in check balance scene', {
      telegram_id: telegramId
    })
    return
  }

  if (!mode) {
    logger.error('❌ Mode not found in check balance scene', {
      telegram_id: telegramId
    })
    return
  }

  try {
    // Get user's current balance
    const balance = await getUserBalance(telegramId.toString())
    if (balance === null) {
      logger.error('❌ Failed to get user balance', {
        telegram_id: telegramId
      })
      return
    }

    // Calculate cost for the selected mode
    const costResult = calculateModeCost({ mode })
    if (!costResult || !costResult.stars) {
      logger.error('❌ Failed to calculate mode cost', {
        telegram_id: telegramId,
        mode: mode
      })
      return
    }

    const cost = costResult.stars

    // Check if user has sufficient balance
    if (balance < cost) {
      logger.info('⚠️ Insufficient balance', {
        telegram_id: telegramId,
        balance: balance,
        cost: cost,
        mode: mode
      })
      await sendInsufficientStarsMessage(ctx, balance, cost)
      return
    }

    logger.info('✅ Balance check passed', {
      telegram_id: telegramId,
      balance: balance,
      cost: cost,
      mode: mode
    })

    // Transition to appropriate scene based on mode
    if (mode in ModeEnum) {
      const targetScene = modeToSceneMap[mode as ModeEnum] || SceneEnum.MainMenu
      logger.info('🎯 Transitioning to scene', {
        mode,
        targetScene,
        telegram_id: telegramId
      })
      return enterScene(ctx, targetScene, telegramId)
    } else {
      logger.error('❌ Invalid mode for scene transition', {
        telegram_id: telegramId,
        mode: mode
      })
      const isRu = isRussian(ctx)
      await ctx.reply(
        isRu
          ? '❌ Неверный режим работы'
          : '❌ Invalid operation mode'
      )
      return
    }
  } catch (error) {
    logger.error('❌ Error in check balance scene', {
      telegram_id: telegramId,
      error: error instanceof Error ? error.message : 'Unknown error',
      mode: mode
    })
    const isRu = isRussian(ctx)
    await ctx.reply(
      isRu
        ? '❌ Произошла ошибка при проверке баланса'
        : '❌ Error occurred while checking balance'
    )
  }
})
