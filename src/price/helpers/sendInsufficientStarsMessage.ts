import { isRussian } from '@/helpers/language'
import { getStarsWord } from '@/utils/getStarsWord'

<<<<<<< HEAD
export async function sendInsufficientStarsMessage(ctx: any, balance: number, requiredStars: number) {
=======
export async function sendInsufficientStarsMessage(
  ctx: any,
  balance: number,
  requiredStars: number
) {
>>>>>>> feature/digital-avatar-body-tests
  const isRu = isRussian(ctx)
  const message = isRu
    ? `⚠️ Недостаточно звезд на балансе. Необходимо: ${requiredStars} ${getStarsWord(requiredStars, isRu)}. Текущий баланс: ${balance} ${getStarsWord(balance, isRu)}`
    : `⚠️ Insufficient stars balance. Required: ${requiredStars} ${getStarsWord(requiredStars, isRu)}. Current balance: ${balance} ${getStarsWord(balance, isRu)}`

  await ctx.reply(message)
}
