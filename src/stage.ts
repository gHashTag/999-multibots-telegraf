import { Scenes } from 'telegraf'
<<<<<<< HEAD
import { MyContext } from './interfaces'
=======
import { MyContext } from '@/types'
>>>>>>> feature/digital-avatar-body-tests
import {
  startScene,
  subscriptionScene,
  subscriptionCheckScene,
  createUserScene,
  checkBalanceScene,
  chatWithAvatarWizard,
  menuScene,
  getEmailWizard,
  getRuBillWizard,
  balanceScene,
  neuroPhotoWizard,
  neuroPhotoWizardV2,
  improvePromptWizard,
  sizeWizard,
  inviteScene,
  helpScene,
  paymentScene,
  neuroCoderScene,
  cancelPredictionsWizard,
  selectModelScene,
<<<<<<< HEAD
  selectNeuroPhotoScene
=======
  selectNeuroPhotoScene,
>>>>>>> feature/digital-avatar-body-tests
} from './scenes'

export const stage = new Scenes.Stage<MyContext>([
  startScene,
  subscriptionScene,
  subscriptionCheckScene,
  createUserScene,
  checkBalanceScene,
  chatWithAvatarWizard,
  menuScene,
  getEmailWizard,
  getRuBillWizard,
  balanceScene,
  neuroPhotoWizard,
  neuroPhotoWizardV2,
  improvePromptWizard,
  sizeWizard,
  inviteScene,
  helpScene,
  paymentScene,
  neuroCoderScene,
  cancelPredictionsWizard,
  selectModelScene,
<<<<<<< HEAD
  selectNeuroPhotoScene
]) 
=======
  selectNeuroPhotoScene,
])
>>>>>>> feature/digital-avatar-body-tests
