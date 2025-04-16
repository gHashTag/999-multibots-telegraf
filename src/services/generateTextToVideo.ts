import { Context } from 'telegraf'
import { inngest } from '@/core/inngest'
import { generateTextToVideo as planBGeneration } from './plan_b/generateTextToVideo'
import { errorMessage, errorMessageAdmin } from '@/helpers'
import { getBotByName } from '@/core/bot'
import { logger } from '@/utils/logger'

interface GenerateVideoParams {
  prompt: string
  model_type: `${string}/${string}` | `${string}/${string}:${string}`
  telegram_id: string
  ctx: Context
  botName: string
  is_ru?: boolean
}

// TODO: добавить тесты (unit/integration) после ручной проверки
export const generateTextToVideo = async ({
  prompt,
  model_type,
  telegram_id,
  ctx,
  botName,
  is_ru = false
}: GenerateVideoParams): Promise<void> => {
  const requestId = `txt2vid-${telegram_id}-${Date.now()}`
  const username = ctx.from?.username || 'unknown'

  logger.info('Starting video generation', {
    requestId,
    telegram_id,
    model_type,
    plan: 'A'
  })

  try {
    // План A: Inngest
    try {
      await inngest.send({
        id: requestId,
        name: 'app/generate.video',
        data: {
          prompt,
          model_type,
          telegram_id,
          is_ru,
          bot_name: botName,
          username
        }
      })

      logger.info('Successfully sent to Inngest', { requestId })

      await ctx.reply(
        is_ru
          ? '⏳ Ваш запрос принят в обработку. Видео будет отправлено в этот чат.'
          : '⏳ Your request has been accepted. The video will be sent to this chat.'
      )
      
      return
    } catch (inngestError) {
      logger.warn('Inngest failed, switching to Plan B', {
        error: inngestError,
        requestId
      })

      await ctx.reply(
        is_ru
          ? '⚙️ Переключаюсь на резервную генерацию...'
          : '⚙️ Switching to backup generation...'
      )
    }

    // План B: Прямая генерация
    logger.info('Starting Plan B generation', {
      requestId,
      telegram_id,
      model_type
    })
    
    await planBGeneration({
      prompt,
      videoModel: model_type,
      telegram_id,
      username,
      is_ru,
      bot_name: botName
    })

    logger.info('Plan B generation successful', { requestId })

  } catch (error) {
    logger.error('Both Plan A and B failed', {
      requestId,
      error
    })

    errorMessage(error as Error, telegram_id, is_ru)
    errorMessageAdmin(error as Error)
    
    await ctx.reply(
      is_ru
        ? '❌ Произошла ошибка при генерации видео. Пожалуйста, попробуйте позже.'
        : '❌ An error occurred while generating the video. Please try again later.'
    )

    throw error
  }
}
