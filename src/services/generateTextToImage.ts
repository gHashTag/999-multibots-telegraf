import { ApiResponse, GenerationResult } from '@/interfaces'
import { replicate } from '@/core/replicate'
import { getAspectRatio, savePrompt, getUserByTelegramId, updateUserLevelPlusOne } from '@/core/supabase'
import { downloadFile } from '@/helpers/downloadFile'
import { processApiResponse } from '@/helpers/processApiResponse'
import { IMAGES_MODELS } from '@/price/models/IMAGES_MODELS'
import { ModeEnum } from '@/interfaces/modes'
import { processBalanceOperation } from '@/price/helpers'
import { TransactionType } from '@/interfaces/payments.interface'
import { Telegraf } from 'telegraf'
import { MyContext } from '@/interfaces/telegram-bot.interface'
import { saveFileLocally } from '@/helpers/saveFileLocally'
import { API_URL } from '@/config'
import path from 'path'
import fs from 'fs'
import { inngest } from '@/core/inngest'
import { SendEventBaseOutput } from 'inngest'
import { logger } from '@/utils/logger'

const supportedSizes = [
  '1024x1024',
  '1365x1024',
  '1024x1365',
  '1536x1024',
  '1024x1536',
  '1820x1024',
  '1024x1820',
  '1024x2048',
  '2048x1024',
  '1434x1024',
  '1024x1434',
  '1024x1280',
  '1280x1024',
  '1024x1707',
  '1707x1024',
] as const

type SupportedSize = typeof supportedSizes[number]
type ModelKey = `${string}/${string}` | `${string}/${string}:${string}`

export interface GenerateImageParams {
  prompt: string
  modelType: string
  numImages: number
  telegramId: string
  username: string
  isRu: boolean
  botName: string
  bot: Telegraf<MyContext>
  ctx: MyContext
}

export const generateTextToImage = async ({
  prompt,
  modelType,
  numImages,
  telegramId,
  username,
  isRu,
  botName,
  bot,
  ctx
}: GenerateImageParams): Promise<GenerationResult[]> => {
  const requestId = Math.random().toString(36).substring(7)
  
  logger.info({
    message: 'Starting image generation',
    requestId,
    user: { telegramId, username },
    params: { prompt, modelType, numImages }
  })

  // Plan A: Try using Inngest
  try {
    logger.info({ message: 'Attempting Plan A (Inngest)', requestId })
    
    const result = await inngest.send({
      name: 'image.generate',
      data: {
        prompt,
        modelType,
        numImages,
        telegramId,
        username,
        isRu,
        botName
      }
    }) as SendEventBaseOutput & { data: GenerationResult[] }

    logger.info({ 
      message: 'Plan A successful',
      requestId,
      result
    })
    return result.data
  } catch (error) {
    logger.warn({
      message: 'Plan A failed, switching to Plan B',
      requestId,
      error: error instanceof Error ? error.message : 'Unknown error'
    })
  }

  // Plan B: Direct generation
  try {
    const userExists = await getUserByTelegramId(telegramId)
    if (!userExists) {
      throw new Error('User not found')
    }

    const userLevel = Number(userExists.level ?? 0)
    if (userLevel >= 10) {
      await updateUserLevelPlusOne(telegramId, userLevel)
    }

    const modelKey = modelType.toLowerCase()
    const modelConfig = IMAGES_MODELS[modelKey]
    logger.debug('Model config:', { modelConfig })

    if (!modelConfig) {
      throw new Error(`Unsupported model type: ${modelType}`)
    }

    const balanceCheck = await processBalanceOperation({
      telegram_id: telegramId,
      amount: modelConfig.costPerImage * numImages,
      is_ru: isRu,
      bot: bot,
      bot_name: botName,
      description: `Payment for generating ${numImages} image${
        numImages === 1 ? '' : 's'
      } with prompt: ${prompt.substring(0, 30)}...`,
      type: TransactionType.MONEY_EXPENSE,
    })

    if (!balanceCheck.success) {
      throw new Error('Not enough stars')
    }

    const aspect_ratio = await getAspectRatio(telegramId)

    let size: SupportedSize | undefined
    if (modelType.toLowerCase() === 'recraft v3') {
      const [widthRatio, heightRatio] = aspect_ratio.split(':').map(Number)
      const baseWidth = 1024
      const calculatedHeight = Math.round(
        (baseWidth / widthRatio) * heightRatio
      )

      const calculatedSize = `${baseWidth}x${calculatedHeight}` as SupportedSize
      size = supportedSizes.includes(calculatedSize)
        ? calculatedSize
        : '1024x1024'
    } else {
      size = '1024x1024'
    }

    const input = {
      prompt,
      ...(size ? { size } : { aspect_ratio }),
    }

    const results: GenerationResult[] = []

    for (let i = 0; i < numImages; i++) {
      if (numImages > 1) {
        await bot.telegram.sendMessage(
          telegramId,
          isRu
            ? `⏳ Генерация изображения ${i + 1} из ${numImages}`
            : `⏳ Generating image ${i + 1} of ${numImages}`
        )
      } else {
        await bot.telegram.sendMessage(
          telegramId,
          isRu ? '⏳ Генерация...' : '⏳ Generating...',
          {
            reply_markup: { remove_keyboard: true },
          }
        )
      }

      const replicateModelKey = Object.keys(IMAGES_MODELS).find(
        key => key === modelType.toLowerCase()
      ) as ModelKey

      const output: ApiResponse = (await replicate.run(replicateModelKey, {
        input,
      })) as ApiResponse
      const imageUrl = await processApiResponse(output)

      const imageLocalPath = await saveFileLocally(
        telegramId,
        imageUrl,
        'text-to-image',
        '.jpeg'
      )

      const imageLocalUrl = `${API_URL}/uploads/${telegramId}/text-to-image/${path.basename(
        imageLocalPath
      )}`

      const prompt_id = await savePrompt(
        prompt,
        replicateModelKey,
        ModeEnum.TextToImage,
        imageLocalUrl,
        telegramId,
        'SUCCESS'
      )

      const image = await downloadFile(imageUrl)

      await bot.telegram.sendPhoto(telegramId, {
        source: fs.createReadStream(imageLocalPath),
      })

      results.push({
        url: imageUrl,
        localPath: imageLocalPath,
        promptId: prompt_id?.toString(),
        output: [imageUrl],
        status: 'SUCCESS'
      })
    }

    logger.info({
      message: 'Plan B successful',
      requestId,
      result: results
    })

    return results
  } catch (error) {
    logger.error({
      message: 'Plan B failed',
      requestId,
      error: error instanceof Error ? error.message : 'Unknown error'
    })
    throw error
  }
}
