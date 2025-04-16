import { Scenes, Markup } from 'telegraf'
import { MyContext, VideoModel } from '@/interfaces'
import {
  sendBalanceMessage,
  validateAndCalculateVideoModelPrice,
} from '@/price/helpers'
import { isRussian } from '@/helpers/language'
import { sendGenericErrorMessage, videoModelKeyboard } from '@/menu'
import { getUserBalance } from '@/core/supabase'
import { ModeEnum } from '@/interfaces/modes'
import { handleHelpCancel } from '@/handlers'
import { inngest } from '@/core/inngest/functions/clients'
import { VIDEO_MODELS_CONFIG, VideoModelConfig } from '@/menu/videoModelMenu'
import { replicate } from '@/core/replicate'
import { logger } from '@/utils/logger'
import { downloadFile } from '@/helpers/downloadFile'

// План B: Прямая генерация видео через Replicate API
async function generateVideoDirectPlanReplicate(
  prompt: string,
  imageUrl: string,
  videoModel: VideoModel,
  telegram_id: string,
  ctx: MyContext,
  isRu: boolean
): Promise<void> {
  try {
    logger.info('🎥 Starting direct video generation', {
      model: videoModel,
      telegram_id
    })

    await ctx.reply(
      isRu
        ? '🎬 Начинаю прямую генерацию видео...'
        : '🎬 Starting direct video generation...'
    )

    const modelConfig = VIDEO_MODELS_CONFIG[videoModel]
    const imageKey = modelConfig?.imageKey || 'image'

    const prediction = await replicate.predictions.create({
      version: modelConfig.api.version as string,
      input: {
        prompt,
        [imageKey]: imageUrl
      }
    })

    logger.info('🎯 Prediction created', { prediction_id: prediction.id })

    let result = await replicate.predictions.get(prediction.id)
    while (result.status !== 'succeeded' && result.status !== 'failed') {
      await new Promise(resolve => setTimeout(resolve, 1000))
      result = await replicate.predictions.get(prediction.id)
    }

    if (result.status === 'succeeded') {
      await ctx.replyWithVideo(result.output as string, {
        caption: isRu
          ? '✨ Ваше видео готово!'
          : '✨ Your video is ready!'
      })
      
      logger.info('✅ Video generated and sent successfully', {
        telegram_id,
        model: videoModel
      })
    } else {
      throw new Error('Video generation failed')
    }
  } catch (error) {
    logger.error('❌ Error in direct video generation:', error)
    await ctx.reply(
      isRu
        ? '❌ Произошла ошибка при прямой генерации видео'
        : '❌ Error occurred during direct video generation'
    )
    throw error
  }
}

// План B: Прямая генерация видео через Run API
const generateVideoDirectPlan = async (
  modelConfig: VideoModelConfig,
  prompt: string,
  imageUrl: string,
  userAspectRatio: string
): Promise<string> => {
  logger.info('Starting direct video generation', {
    model: modelConfig.id,
    prompt,
    aspectRatio: userAspectRatio
  })

  const imageBuffer = await downloadFile(imageUrl)
  
  const modelInput = {
    ...modelConfig.api.input,
    prompt,
    aspect_ratio: userAspectRatio,
    [(modelConfig.imageKey || 'image') as string]: imageBuffer
  }

  const result = await replicate.run(
    modelConfig.api.model as `${string}/${string}`,
    { input: modelInput }
  ) as { output: string }

  if (!result?.output) {
    throw new Error('No output URL in response')
  }

  logger.info('Video generated successfully', {
    model: modelConfig.id,
    outputUrl: result.output
  })

  return result.output
}

export const imageToVideoWizard = new Scenes.WizardScene<MyContext>(
  ModeEnum.ImageToVideo,
  async ctx => {
    const isRu = isRussian(ctx)
    try {
      logger.info('🎬 Starting image to video wizard')
      await ctx.reply(
        isRu
          ? '🎥 Выберите модель для генерации видео:'
          : '🎥 Choose video generation model:',
        {
          reply_markup: videoModelKeyboard(isRu, 'image').reply_markup,
        }
      )
      ctx.wizard.next()
      return
    } catch (error: unknown) {
      logger.error('❌ Error in image_to_video:', error)
      const errorMessage = error instanceof Error ? error.message : String(error)
      await ctx.reply(
        isRu
          ? `❌ Произошла ошибка: ${errorMessage}`
          : `❌ An error occurred: ${errorMessage}`
      )
      return ctx.scene.leave()
    }
  },
  async ctx => {
    const isRu = isRussian(ctx)
    const message = ctx.message as { text?: string }
    if (!message.text) {
      logger.error('❌ Could not identify model')
      throw new Error(
        isRu
          ? 'image_to_video: Не удалось определить модель'
          : 'image_to_video: Could not identify model'
      )
    }

    if (message && 'text' in message) {
      if (!ctx.from) {
        logger.error('❌ Could not identify user')
        throw new Error(
          isRu
            ? 'image_to_video: Не удалось определить пользователя'
            : 'image_to_video: Could not identify user'
        )
      }
      const videoModel = message.text?.toLowerCase()
      logger.info('🎬 Selected video model:', { model: videoModel })

      const currentBalance = await getUserBalance(
        ctx.from.id.toString(),
        ctx.botInfo.username
      )
      logger.info('💰 Current balance:', { balance: currentBalance })
      
      if (currentBalance === null) {
        await ctx.reply(
          isRu ? 'Не удалось определить баланс' : 'Could not identify balance'
        )
        return ctx.scene.leave()
      }
      
      const isCancel = await handleHelpCancel(ctx)
      if (isCancel) {
        return ctx.scene.leave()
      }

      const result = await validateAndCalculateVideoModelPrice(
        videoModel,
        currentBalance,
        isRu,
        ctx,
        'image'
      )
      if (!result) {
        return ctx.scene.leave()
      }
      
      const { amount, modelId } = result
      logger.info('💵 Generation details:', { cost: amount, model_id: modelId })
      
      if (amount === null) {
        return ctx.scene.leave()
      }

      ctx.session.videoModel = modelId as VideoModel
      await sendBalanceMessage(
        ctx.from.id.toString(),
        currentBalance,
        amount,
        isRu,
        ctx.telegram
      )

      await ctx.reply(
        isRu
          ? '🖼️ Пожалуйста, отправьте изображение для генерации видео'
          : '🖼️ Please send an image for video generation',
        Markup.removeKeyboard()
      )
      ctx.session.amount = amount
      return ctx.wizard.next()
    } else {
      logger.error('❌ Invalid message format')
      await sendGenericErrorMessage(ctx, isRu)
      return ctx.scene.leave()
    }
  },
  async ctx => {
    const isRu = isRussian(ctx)
    const message = ctx.message

    if (!message || !('photo' in message)) {
      await ctx.reply(
        isRu
          ? '❌ Пожалуйста, отправьте изображение для генерации видео'
          : '❌ Please send an image for video generation'
      )
      return
    }

    const photos = message.photo
    if (!photos || photos.length === 0) {
      logger.error('❌ Failed to get image')
      await ctx.reply(
        isRu
          ? '❌ Не удалось получить изображение'
          : '❌ Failed to get the image'
      )
      return
    }

    const fileId = photos[photos.length - 1].file_id
    const file = await ctx.telegram.getFile(fileId)
    const imageUrl = `https://api.telegram.org/file/bot${process.env.BOT_TOKEN}/${file.file_path}`

    logger.info('📸 Image received', { file_id: fileId })
    ctx.session.imageUrl = imageUrl

    await ctx.reply(
      isRu
        ? '✍️ Теперь отправьте текстовое описание для генерации видео'
        : '✍️ Now send a text description for video generation'
    )
    return ctx.wizard.next()
  },
  async ctx => {
    const isRu = isRussian(ctx)
    const message = ctx.message

    if (message && 'text' in message) {
      const prompt = message.text
      logger.info('📝 Received prompt:', { prompt })

      if (!prompt) {
        logger.error('❌ Could not identify text')
        throw new Error(
          isRu ? 'Не удалось определить текст' : 'Could not identify text'
        )
      }

      const videoModel = ctx.session.videoModel
      const imageUrl = ctx.session.imageUrl
      logger.info('🎥 Generation parameters:', { 
        model: videoModel, 
        image_url: imageUrl 
      })

      if (prompt && videoModel && imageUrl && ctx.from) {
        try {
          // План A: Попытка через Inngest
          logger.info('🔄 Attempting Plan A (Inngest)')
          const modelConfig = VIDEO_MODELS_CONFIG[videoModel]
          const imageKey = modelConfig?.imageKey || 'image'

          await inngest.send({
            name: 'text-to-video.requested',
            data: {
              prompt,
              telegram_id: ctx.from.id.toString(),
              is_ru: isRu,
              bot_name: ctx.botInfo?.username || '',
              model_id: videoModel,
              username: ctx.from.username || '',
              [imageKey]: imageUrl,
            },
          })

          logger.info('✅ Plan A successful: Event sent to Inngest')
          await ctx.reply(
            isRu
              ? '🎬 Запрос на генерацию видео отправлен! Я пришлю результат, как только он будет готов.'
              : '🎬 Video generation request sent! I will send you the result as soon as it is ready.'
          )
        } catch (error) {
          // План B: Прямая генерация при ошибке Inngest
          logger.warn('⚠️ Plan A failed, switching to Plan B', { error })
          try {
            const typedVideoModel = videoModel as VideoModel
            await generateVideoDirectPlanReplicate(
              prompt,
              imageUrl,
              typedVideoModel,
              ctx.from.id.toString(),
              ctx,
              isRu
            )
          } catch (directError) {
            logger.error('❌ Both Plan A and Plan B failed', { 
              inngest_error: error,
              direct_error: directError 
            })
            await ctx.reply(
              isRu
                ? '❌ Не удалось сгенерировать видео. Пожалуйста, попробуйте позже.'
                : '❌ Failed to generate video. Please try again later.'
            )
          }
        }
      }

      await ctx.scene.leave()
    } else {
      logger.error('❌ Invalid message format in final step')
      await sendGenericErrorMessage(ctx, isRu)
      await ctx.scene.leave()
    }
  }
)

export default imageToVideoWizard
