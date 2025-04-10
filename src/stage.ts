import { Scenes } from 'telegraf'
<<<<<<< HEAD
import { MyContext } from '@/types'
=======
import { MyContext } from './interfaces'
>>>>>>> origin/main-with-tests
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
  selectNeuroPhotoScene,
=======
  selectNeuroPhotoScene
>>>>>>> origin/main-with-tests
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
  selectNeuroPhotoScene,
])
=======
  selectNeuroPhotoScene
]) 
>>>>>>> origin/main-with-tests
