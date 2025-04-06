import { Context, NarrowedContext, Scenes, Telegram } from 'telegraf'
import { ModelUrl, Subscription, UserModel } from './index'
import type { Update, Message, UserFromGetMe } from 'telegraf/typings/core/types/typegram'
import { Buffer } from 'buffer'
import { Mode } from './cost.interface'
import { BroadcastContentType } from '@/scenes/broadcastWizard'
import { Button } from './subscription.interface'

export type BufferType = { buffer: Buffer; filename: string }[]
export interface Level {
  title_ru: string
  title_en: string
}

export interface SessionData {
  selectedModel: string
  text: string
  model_type: ModelUrl
  selectedSize: string
  userModel: UserModel
  mode: Mode
  videoModel: string
  imageUrl: string
  paymentAmount: number
  images: BufferType
  modelName: string
  targetUserId: number
  username: string
  triggerWord: string
  steps: number
  selectedPayment: string
}

export interface MyWizardSession extends Scenes.WizardSessionData {
  data: string
  imageUrl?: string
  text?: string
  textRu?: string
  textEn?: string
  textInputStep?: string
  ownerTelegramId?: string
  broadcastId?: string
  broadcastImageUrl?: string
  broadcastText?: string
  broadcastFileId?: string
  broadcastContentType?: BroadcastContentType
  broadcastPostLink?: string
  broadcastVideoUrl?: string
  broadcastAudioUrl?: string
  broadcastPhotoUrl?: string
  contentType?: BroadcastContentType
  mediaFileId?: string
  photoFileId?: string
  videoFileId?: string
  postLink?: string
  botName?: string
}

export interface MySession extends Scenes.WizardSession<MyWizardSession> {
  subscription: Subscription
  buttons: Button[]
  email?: string
  selectedModel?: string
  prompt?: string
  selectedSize?: string
  selectedStyle?: string
  selectedFormat?: string
  selectedQuality?: string
  selectedRatio?: string
  selectedLanguage?: string
  selectedVoice?: string
  selectedSpeed?: string
  selectedPitch?: string
  selectedVolume?: string
  selectedEmotion?: string
  selectedGender?: string
  selectedAge?: string
  selectedAccent?: string
  selectedBackground?: string
  selectedEffect?: string
  selectedFilter?: string
  selectedFont?: string
  selectedColor?: string
}

export interface SuccessfulPaymentMessage {
  message_id: number
  date: number
  successful_payment: {
    total_amount: number
    invoice_payload: string
    currency: string
    telegram_payment_charge_id: string
    provider_payment_charge_id: string
  }
  from: {
    id: number
    username?: string
    is_bot: boolean
    first_name: string
  }
  chat: {
    id: number
    type: 'private'
    first_name: string
    username?: string
  }
}

export interface MyContext extends Context {
  session: MySession
  attempts: number
  scene: Scenes.SceneContextScene<MyContext, MyWizardSession>
  wizard: Scenes.WizardContextWizard<MyContext>
  update: Update
  botInfo: UserFromGetMe
  telegram: Telegram
  reply: (text: string, extra?: any) => Promise<any>
}

// Создайте новый тип, объединяющий MyContext и WizardContext
export type MyWizardContext = MyContext & Scenes.WizardContext<MyWizardSession>

export type MyTextMessageContext = NarrowedContext<
  MyContext,
  Update.MessageUpdate<Message.TextMessage>
>
