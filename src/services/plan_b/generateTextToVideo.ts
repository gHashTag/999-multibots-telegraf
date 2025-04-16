import Replicate from 'replicate'
import { supabase } from '@/core/supabase'
import { errorMessage, errorMessageAdmin } from '@/helpers'
import { getBotByName } from '@/core/bot'
import { processBalanceOperation } from '@/price/helpers'
import { createWriteStream } from 'fs'
import { mkdir } from 'fs/promises'
import { pipeline } from 'stream/promises'
import fetch from 'node-fetch'
import path from 'path'
import { TransactionType } from '@/interfaces/payments.interface'

interface VideoGenerationResult {
  success: boolean
  videoUrl?: string
  error?: string
}

interface ProcessVideoParams {
  videoModel: `${string}/${string}` | `${string}/${string}:${string}`
  aspect_ratio?: string
  prompt: string
}

export const processVideoGeneration = async ({
  videoModel,
  aspect_ratio = '16:9',
  prompt
}: ProcessVideoParams): Promise<VideoGenerationResult> => {
  try {
    const replicate = new Replicate({
      auth: process.env.REPLICATE_API_TOKEN as string
    })

    const output = await replicate.run(videoModel, {
      input: {
        prompt,
        aspect_ratio
      }
    })

    if (!output || typeof output !== 'string') {
      throw new Error('Invalid output from Replicate API')
    }

    return {
      success: true,
      videoUrl: output
    }
  } catch (error) {
    console.error('Error in processVideoGeneration:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error in video generation'
    }
  }
}

interface GenerateVideoParams {
  prompt: string
  videoModel: `${string}/${string}` | `${string}/${string}:${string}`
  telegram_id: string
  username: string
  is_ru: boolean
  bot_name: string
}

export const generateTextToVideo = async ({
  prompt,
  videoModel,
  telegram_id,
  username,
  is_ru,
  bot_name
}: GenerateVideoParams): Promise<void> => {
  const startTime = Date.now()
  const cost = 15 // Стоимость генерации видео

  try {
    // Проверяем баланс пользователя
    const { data: user } = await supabase
      .from('users')
      .select('*')
      .eq('telegram_id', telegram_id)
      .single()

    if (!user) {
      throw new Error('User not found')
    }

    if (user.balance < cost) {
      throw new Error('Insufficient balance')
    }

    // Создаем временный контекст для обработки баланса
    const tempCtx = {
      from: {
        id: parseInt(telegram_id),
        username
      }
    }

    // Генерируем видео
    const { success, videoUrl, error } = await processVideoGeneration({
      videoModel,
      prompt
    })

    if (!success || !videoUrl) {
      throw new Error(error || 'Failed to generate video')
    }

    // Создаем директорию для сохранения видео
    const videoDir = path.join(process.cwd(), 'videos')
    await mkdir(videoDir, { recursive: true })

    // Скачиваем видео
    const videoPath = path.join(videoDir, `${telegram_id}_${Date.now()}.mp4`)
    const response = await fetch(videoUrl)
    
    if (!response.ok) {
      throw new Error('Failed to download video')
    }

    await pipeline(
      response.body!,
      createWriteStream(videoPath)
    )

    // Сохраняем URL видео в базу данных
    await supabase
      .from('videos')
      .insert({
        telegram_id,
        url: videoUrl,
        prompt,
        model: videoModel
      })

    // Обрабатываем баланс
    const botInstance = getBotByName(bot_name).bot
    if (!botInstance) {
      throw new Error('Bot instance not found')
    }

    await processBalanceOperation({
      telegram_id,
      amount: cost,
      is_ru,
      bot: botInstance,
      bot_name,
      description: is_ru 
        ? `Оплата за генерацию видео с промптом: ${prompt.substring(0, 30)}...`
        : `Payment for video generation with prompt: ${prompt.substring(0, 30)}...`,
      type: TransactionType.MONEY_EXPENSE
    })

    // Отправляем видео пользователю
    await botInstance.telegram.sendVideo(
      telegram_id,
      { source: videoPath },
      {
        caption: is_ru
          ? `✨ Видео сгенерировано за ${((Date.now() - startTime) / 1000).toFixed(1)} сек\n🎯 Промпт: ${prompt}\n💰 Стоимость: ${cost} токенов`
          : `✨ Video generated in ${((Date.now() - startTime) / 1000).toFixed(1)} sec\n🎯 Prompt: ${prompt}\n💰 Cost: ${cost} tokens`
      }
    )

  } catch (error) {
    console.error('Error in generateTextToVideo:', error)
    errorMessage(error as Error, telegram_id, is_ru)
    errorMessageAdmin(error as Error)
    throw error
  }
}
