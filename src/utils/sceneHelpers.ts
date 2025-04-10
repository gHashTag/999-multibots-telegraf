<<<<<<< HEAD
import { SceneEnum } from '@/types/scenes'
import { Logger as logger } from '@/utils/logger'
import { MyContext } from '@/interfaces'

export async function enterScene(ctx: MyContext, scene: SceneEnum, telegramId?: string | number) {
  const sceneMap: Record<SceneEnum, string> = {
    [SceneEnum.MainMenu]: 'main_menu',
    [SceneEnum.CreateUser]: 'create_user_scene',
    [SceneEnum.SubscriptionCheck]: 'subscription_check_scene',
    [SceneEnum.CheckBalance]: 'check_balance_scene',
    [SceneEnum.ChatWithAvatar]: 'chat_with_avatar',
    [SceneEnum.DigitalAvatarBody]: 'digital_avatar_body',
    [SceneEnum.DigitalAvatarBodyV2]: 'digital_avatar_body_v2',
    [SceneEnum.NeuroPhoto]: 'neuro_photo',
    [SceneEnum.NeuroPhotoV2]: 'neuro_photo_v2',
    [SceneEnum.SelectModel]: 'select_model',
    [SceneEnum.SelectModelWizard]: 'select_model_wizard',
    [SceneEnum.Voice]: 'voice',
    [SceneEnum.TextToSpeech]: 'text_to_speech',
    [SceneEnum.ImageToVideo]: 'image_to_video',
    [SceneEnum.TextToVideo]: 'text_to_video',
    [SceneEnum.TextToImage]: 'text_to_image',
    [SceneEnum.SelectNeuroPhoto]: 'select_neuro_photo',
    [SceneEnum.ChangeSize]: 'change_size',
    [SceneEnum.Invite]: 'invite_scene',
    [SceneEnum.Help]: 'help_scene',
    [SceneEnum.Balance]: 'balance_scene',
    [SceneEnum.ImprovePrompt]: 'improve_prompt_wizard',
    [SceneEnum.Payment]: 'payment_scene',
    [SceneEnum.NeuroCoder]: 'neuro_coder_scene',
    [SceneEnum.CancelPredictions]: 'cancel_predictions_wizard',
    [SceneEnum.Email]: 'email_wizard',
    [SceneEnum.GetRuBill]: 'get_ru_bill_wizard',
    [SceneEnum.Subscription]: 'subscription_scene',
    [SceneEnum.VoiceToText]: 'voice_to_text'
  }

  const sceneName = sceneMap[scene]
  if (!sceneName) {
    logger.error('❌ Unknown scene for transition', {
      scene,
      telegram_id: telegramId
    })
    throw new Error(`Unknown scene: ${scene}`)
  }

  logger.info('🎯 Scene transition', {
    from_scene: ctx.session?.mode,
    to_scene: scene,
    scene_name: sceneName,
    telegram_id: telegramId
  })

  ctx.session.mode = scene
  return ctx.scene.enter(sceneName)
} 
=======
import { logger } from '@/utils/logger'
import { MyContext } from '@/types'
import { ModeEnum } from '@/types/modes'

export const sceneMap: Record<ModeEnum, string> = {
  [ModeEnum.AvatarBrainWizard]: 'avatar_brain_wizard',
  [ModeEnum.CreateUserScene]: 'create_user_scene',
  [ModeEnum.SubscriptionCheckScene]: 'subscription_check_scene',
  [ModeEnum.CheckBalanceScene]: 'check_balance_scene',
  [ModeEnum.ChatWithAvatar]: 'chat_with_avatar',
  [ModeEnum.DigitalAvatarBody]: 'digital_avatar_body',
  [ModeEnum.DigitalAvatarBodyV2]: 'digital_avatar_body_v2',
  [ModeEnum.NeuroPhoto]: 'neuro_photo',
  [ModeEnum.NeuroPhotoV2]: 'neuro_photo_v2',
  [ModeEnum.SelectModel]: 'select_model',
  [ModeEnum.SelectModelWizard]: 'select_model_wizard',
  [ModeEnum.Voice]: 'voice',
  [ModeEnum.TextToSpeech]: 'text_to_speech',
  [ModeEnum.ImageToVideo]: 'image_to_video',
  [ModeEnum.TextToVideo]: 'text_to_video',
  [ModeEnum.TextToImage]: 'text_to_image',
  [ModeEnum.SelectNeuroPhoto]: 'select_neuro_photo',
  [ModeEnum.ChangeSize]: 'change_size',
  [ModeEnum.InviteScene]: 'invite_scene',
  [ModeEnum.HelpScene]: 'help_scene',
  [ModeEnum.BalanceScene]: 'balance_scene',
  [ModeEnum.ImprovePromptWizard]: 'improve_prompt_wizard',
  [ModeEnum.PaymentScene]: 'payment_scene',
  [ModeEnum.NeuroCoderScene]: 'neuro_coder_scene',
  [ModeEnum.CancelPredictionsWizard]: 'cancel_predictions_wizard',
  [ModeEnum.EmailWizard]: 'email_wizard',
  [ModeEnum.GetRuBillWizard]: 'get_ru_bill_wizard',
  [ModeEnum.SubscriptionScene]: 'subscription_scene',
  [ModeEnum.VoiceToText]: 'voice_to_text',
  [ModeEnum.MenuScene]: 'menu_scene',
  [ModeEnum.StartScene]: 'start_scene',
  [ModeEnum.Subscribe]: 'subscribe',
  [ModeEnum.ImageToPrompt]: 'image_to_prompt_wizard',
  [ModeEnum.Avatar]: 'avatar',
  [ModeEnum.LipSync]: 'lip_sync',
  [ModeEnum.Tech]: 'tech',
  [ModeEnum.Stats]: 'stats',
  [ModeEnum.BroadcastWizard]: 'broadcast_wizard',
  [ModeEnum.ImprovePrompt]: 'improve_prompt',
  [ModeEnum.TopUpBalance]: 'top_up_balance',
  [ModeEnum.VideoInUrl]: 'video_in_url',
  [ModeEnum.Step0]: 'step0',
  [ModeEnum.Invite]: 'invite',
  [ModeEnum.Help]: 'help',
  [ModeEnum.Balance]: 'balance',
  [ModeEnum.SizeWizard]: 'size_wizard',
  [ModeEnum.Price]: 'price',
}

export async function enterScene(
  ctx: MyContext,
  scene: ModeEnum,
  telegramId?: string | number
) {
  const sceneName = sceneMap[scene] || scene
  if (!sceneName) {
    logger.error('❌ Unknown scene for transition', {
      scene,
      telegramId: telegramId || ctx.from?.id,
    })
    return
  }

  await ctx.scene.enter(sceneName)
}
>>>>>>> feature/digital-avatar-body-tests
