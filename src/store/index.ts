<<<<<<< HEAD
import { MySession } from '@/types'
import { ModeEnum } from '@/types/modes'

export const defaultSession = (): MySession => ({
  memory: {
    messages: [],
  },
  email: '',
  selected_model: '',
  prompt: '',
  selectedSize: '',
  language_code: 'en',
  is_ru: false,
  targetScene: ModeEnum.StartScene,
=======
import { MySession } from '../interfaces'
import { ModeEnum } from '../price/helpers/modelsCost'
import { LocalSubscription } from '../scenes/getRuBillWizard'

export const defaultSession = (): MySession => ({
  memory: {
    messages: []
  },
  email: '',
  selectedModel: '',
  prompt: '',
  selectedSize: '',
>>>>>>> origin/main-with-tests
  userModel: {
    model_name: '',
    trigger_word: '',
    model_url: '' as `${string}/${string}:${string}`,
<<<<<<< HEAD
    model_key: '' as `${string}/${string}:${string}`,
=======
    model_key: '' as `${string}/${string}:${string}`
>>>>>>> origin/main-with-tests
  },
  numImages: 1,
  telegram_id: '',
  mode: ModeEnum.TextToImage,
  attempts: 0,
  videoModel: '',
  imageUrl: '',
  videoUrl: '',
  audioUrl: '',
  amount: 0,
  subscription: '',
  images: [],
  modelName: '',
  targetUserId: 0,
  username: '',
  triggerWord: '',
  steps: 0,
  inviter: '',
  inviteCode: '',
  invoiceURL: '',
  buttons: [],
  selectedPayment: {
    amount: 0,
<<<<<<< HEAD
    stars: 0,
  },
=======
    stars: 0
  }
>>>>>>> origin/main-with-tests
})
