import { inngest } from '@/core/inngest/functions/clients'
import { generateVoice as PlanBGenerateVoice } from './plan_b/generateVoice'
import { MyContext } from '@/interfaces'
import { getBotByName } from '@/core/bot'

// TODO: добавить тесты (unit/integration) после ручной проверки
export const generateVoice = async (
  text: string,
  model_type: string,
  telegram_id: string,
  ctx: MyContext,
  botName: string,
  is_ru: boolean = false
) => {
  const username = ctx.from?.username || ''
  const requestId = `txt2voice-${telegram_id}-${Date.now()}`
  const eventData = {
    text,
    model_type,
    telegram_id,
    username,
    is_ru,
    botName,
  }

  try {
    // Plan A: Inngest
    await inngest.send({
      id: requestId,
      name: 'text-to-voice/generate',
      data: eventData,
    })
    // Отправляем пользователю сообщение о принятии задачи
    await ctx.reply(
      is_ru
        ? '🚀 Ваш запрос на генерацию голоса принят! Результат будет отправлен в этот чат.'
        : '🚀 Your voice generation request has been accepted! The result will be sent to this chat.'
    )
    return { success: true, plan: 'A' }
  } catch (inngestError) {
    // Plan B: fallback Direct
    try {
      await ctx.reply(
        is_ru
          ? '⚙️ Inngest недоступен, переключаюсь на резервную генерацию...'
          : '⚙️ Inngest unavailable, switching to direct generation...'
      )
      // @ts-ignore
      let bot = ctx.bot || ctx.__bot
      if (!bot) {
        const botResult = getBotByName(botName)
        if (!botResult.bot) {
          throw new Error('Telegraf instance (bot) not found in context or by botName')
        }
        bot = botResult.bot
      }
      return await PlanBGenerateVoice(
        text,
        model_type,
        telegram_id,
        username,
        is_ru,
        bot,
        botName
      )
    } catch (directError) {
      await ctx.reply(
        is_ru
          ? '❌ Не удалось сгенерировать голос. Попробуйте позже.'
          : '❌ Failed to generate voice. Please try again later.'
      )
      throw directError
    }
  }
} 