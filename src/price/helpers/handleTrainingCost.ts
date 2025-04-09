import { MyContext } from '@/interfaces'
import { calculateCost } from '@/price/priceCalculator'
import { checkBalanceAndNotify } from '@/helpers/balanceNotifications'

export async function handleTrainingCost(
  ctx: MyContext,
  steps: number,
  isRu: boolean,
  version: 'v1' | 'v2'
): Promise<{
  leaveScene: boolean
  trainingCostInStars: number
  currentBalance: number
}> {
  const trainingCostInStars = calculateCost(steps, version).stars
  
  // Используем новый универсальный хелпер для проверки баланса
  const { success, currentBalance } = await checkBalanceAndNotify(
    ctx.from?.id.toString() || '',
    trainingCostInStars,
    isRu,
    ctx,
    ctx.botInfo.username,
    {
      showCost: true,
      showNewBalance: true,
      showInsufficientMessage: true,
      customMessage: isRu
        ? '\nДля продолжения обучения модели пополните баланс командой /buy'
        : '\nTo continue model training, top up your balance using the /buy command'
    }
  )

  return {
    leaveScene: !success,
    trainingCostInStars,
    currentBalance,
  }
}
