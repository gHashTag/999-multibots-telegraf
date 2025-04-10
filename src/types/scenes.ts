<<<<<<< HEAD
export enum SceneEnum {
  MainMenu = 'main_menu',
  CreateUser = 'create_user_scene',
  SubscriptionCheck = 'subscription_check_scene',
  CheckBalance = 'check_balance_scene',
  ChatWithAvatar = 'chat_with_avatar',
  DigitalAvatarBody = 'digital_avatar_body',
  DigitalAvatarBodyV2 = 'digital_avatar_body_v2',
  NeuroPhoto = 'neuro_photo',
  NeuroPhotoV2 = 'neuro_photo_v2',
  SelectModel = 'select_model',
  SelectModelWizard = 'select_model_wizard',
  Voice = 'voice',
=======
import { ModeEnum } from '@/types/modes'

/**
 * Enum для всех возможных сцен в боте
 */
export enum SceneEnum {
  // Основные сцены
  MainMenu = ModeEnum.MenuScene,
  StartScene = 'start_scene',
  HelpScene = 'help_scene',
  BalanceScene = 'balance_scene',
  CheckBalanceScene = 'check_balance_scene',
  CreateUserScene = 'create_user_scene',
  InviteScene = 'invite_scene',
  SubscriptionScene = 'subscription_scene',
  SubscriptionCheckScene = 'subscription_check_scene',
  PaymentScene = 'payment_scene',

  // Сцены сервисов
  NeuroPhoto = 'neuro_photo',
  NeuroPhotoV2 = 'neuro_photo_v2',
>>>>>>> feature/digital-avatar-body-tests
  TextToSpeech = 'text_to_speech',
  ImageToVideo = 'image_to_video',
  TextToVideo = 'text_to_video',
  TextToImage = 'text_to_image',
<<<<<<< HEAD
  SelectNeuroPhoto = 'select_neuro_photo',
  ChangeSize = 'change_size',
  Invite = 'invite_scene',
  Help = 'help_scene',
  Balance = 'balance_scene',
  ImprovePrompt = 'improve_prompt_wizard',
  Payment = 'payment_scene',
  NeuroCoder = 'neuro_coder_scene',
  CancelPredictions = 'cancel_predictions_wizard',
  Email = 'email_wizard',
  GetRuBill = 'get_ru_bill_wizard',
  Subscription = 'subscription_scene',
  VoiceToText = 'voice_to_text'
} 
=======
  ImageToPrompt = 'image_to_prompt_wizard',
  ChatWithAvatar = 'chat_with_avatar',
  Voice = 'voice',
  VoiceToText = 'voice_to_text',
  NeuroCoderScene = 'neuro_coder_scene',

  // Вспомогательные сцены
  SelectModel = 'select_model',
  SelectModelWizard = 'select_model_wizard',
  ImprovePrompt = 'improve_prompt',
  ImprovePromptWizard = 'improve_prompt_wizard',
  SizeWizard = 'size_wizard',
  BroadcastWizard = 'broadcast_wizard',
  EmailWizard = 'email_wizard',
  GetRuBillWizard = 'get_ru_bill_wizard',
  CancelPredictionsWizard = 'cancel_predictions_wizard',
}

/**
 * Тип для объекта с маппингом сцен
 */
export type Scenes = Record<SceneEnum, string>

/**
 * Маппинг сцен на их строковые идентификаторы
 */
export const sceneMap: Scenes = {
  [SceneEnum.MainMenu]: ModeEnum.MenuScene,
  [SceneEnum.StartScene]: 'start_scene',
  [SceneEnum.HelpScene]: 'help_scene',
  [SceneEnum.BalanceScene]: 'balance_scene',
  [SceneEnum.CheckBalanceScene]: 'check_balance_scene',
  [SceneEnum.CreateUserScene]: 'create_user_scene',
  [SceneEnum.InviteScene]: 'invite_scene',
  [SceneEnum.SubscriptionScene]: 'subscription_scene',
  [SceneEnum.SubscriptionCheckScene]: 'subscription_check_scene',
  [SceneEnum.PaymentScene]: 'payment_scene',

  [SceneEnum.NeuroPhoto]: 'neuro_photo',
  [SceneEnum.NeuroPhotoV2]: 'neuro_photo_v2',
  [SceneEnum.TextToSpeech]: 'text_to_speech',
  [SceneEnum.ImageToVideo]: 'image_to_video',
  [SceneEnum.TextToVideo]: 'text_to_video',
  [SceneEnum.TextToImage]: 'text_to_image',
  [SceneEnum.ImageToPrompt]: 'image_to_prompt_wizard',
  [SceneEnum.ChatWithAvatar]: 'chat_with_avatar',
  [SceneEnum.Voice]: 'voice',
  [SceneEnum.VoiceToText]: 'voice_to_text',
  [SceneEnum.NeuroCoderScene]: 'neuro_coder_scene',

  [SceneEnum.SelectModel]: 'select_model',
  [SceneEnum.SelectModelWizard]: 'select_model_wizard',
  [SceneEnum.ImprovePrompt]: 'improve_prompt',
  [SceneEnum.ImprovePromptWizard]: 'improve_prompt_wizard',
  [SceneEnum.SizeWizard]: 'size_wizard',
  [SceneEnum.BroadcastWizard]: 'broadcast_wizard',
  [SceneEnum.EmailWizard]: 'email_wizard',
  [SceneEnum.GetRuBillWizard]: 'get_ru_bill_wizard',
  [SceneEnum.CancelPredictionsWizard]: 'cancel_predictions_wizard',
}
>>>>>>> feature/digital-avatar-body-tests
