<<<<<<< HEAD:src/interfaces/cost.interface.ts
import { VideoModel } from '@/interfaces'
import { ModeEnum } from '../price/helpers/modelsCost'
import { ServiceEnum } from '@/types/services'
import { SceneEnum } from '@/types/scenes'
=======
import { VideoModel } from '@/types'
import { ModeEnum } from '@/types/modes'
>>>>>>> feature/digital-avatar-body-tests:src/types/cost.interface.ts

export interface VideoModelConfig {
  name: VideoModel
  title: string
  description: string
}

export const VIDEO_MODELS: VideoModelConfig[] = [
  {
    name: 'minimax',
    title: 'Minimax',
    description: 'Оптимальное качество и скорость',
  },
  {
    name: 'haiper',
    title: 'Haiper',
    description: 'Высокое качество, длительность 6 секунд',
  },
  {
    name: 'ray',
    title: 'Ray',
    description: 'Реалистичная анимация',
  },
  {
    name: 'i2vgen-xl',
    title: 'I2VGen-XL',
    description: 'Продвинутая модель для детальной анимации',
  },
]

// Дополнительные режимы, не входящие в ModeEnum
export type AdditionalMode =
  | 'start_learning'
  | 'top_up_balance'
  | 'balance'
  | ModeEnum.MenuScene
  | 'improve_prompt'
  | 'change_size'
  | 'getRuBill'
  | 'getEmailWizard'
  | 'price'
  | 'video_in_url'
  | 'tech'
  | 'stats'
  | 'invite'
  | 'help'

<<<<<<< HEAD:src/interfaces/cost.interface.ts
export type Mode = ServiceEnum | SceneEnum | string
=======
export type Mode = ModeEnum | string
>>>>>>> feature/digital-avatar-body-tests:src/types/cost.interface.ts

export type ModeCosts = Required<Record<Mode, number>>
