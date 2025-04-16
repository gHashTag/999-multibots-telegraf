import { inngest } from '@/core/inngest/client'
import { generateImageToVideo as PlanBGenerateImageToVideo } from './plan_b/generateImageToVideo'
import { MyContext } from '@/interfaces'
import { getBotByName } from '@/core/bot'

// TODO: добавить тесты (unit/integration) после ручной проверки
export const generateImageToVideo = async (
  imageUrl: string,
  prompt: string,
  videoModel: string,
  telegram_id: string,
  ctx: MyContext,
  botName: string,
  isRu: boolean = false
) => {
  const username = ctx.from?.username || ''
  const requestId = `img2vid-${telegram_id}-${Date.now()}`
  const eventData = {
    imageUrl,
    prompt,
    videoModel,
    telegram_id,
    username,
    isRu,
    botName,
  }
  try {
    // Plan A: Inngest
    await inngest.send({
      id: requestId,
      name: 'image-to-video/generate',
      data: eventData,
    })
    // Можно отправить пользователю сообщение, что задача принята
    await ctx.reply(
      isRu
        ? '🚀 Ваш запрос на генерацию видео принят! Результат будет отправлен в этот чат.'
        : '🚀 Your video generation request has been accepted! The result will be sent to this chat.'
    )
    return { success: true, plan: 'A' }
  } catch (inngestError) {
    // Plan B: fallback Direct
    try {
      await ctx.reply(
        isRu
          ? '⚙️ Inngest недоступен, переключаюсь на резервную генерацию...'
          : '⚙️ Inngest unavailable, switching to direct generation...'
      )
      return await PlanBGenerateImageToVideo(
        imageUrl,
        prompt,
        videoModel,
        telegram_id,
        username,
        isRu,
        botName
      )
    } catch (directError) {
      await ctx.reply(
        isRu
          ? '❌ Не удалось сгенерировать видео. Попробуйте позже.'
          : '❌ Failed to generate video. Please try again later.'
      )
      throw directError
    }
  }
}
