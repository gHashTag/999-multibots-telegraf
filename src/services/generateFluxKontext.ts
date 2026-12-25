import { ApiResponse, GenerationResult } from '@/interfaces'
import { replicate } from '@/core/replicate'
import { savePrompt } from '@/core/supabase'
import { downloadFile } from '@/helpers'
import { processApiResponse } from '@/helpers/error'
import { pulse } from '@/helpers/pulse'
import {
  getUserByTelegramIdString,
  updateUserLevelPlusOne,
} from '@/core/supabase'
import { FLUX_KONTEXT_MODELS } from '@/price/models'
import { calculateFinalImageCostInStars } from '@/price/models/IMAGES_MODELS'
import { logger, logSessionSafely } from '@/utils/logger'
import { ModeEnum } from '@/interfaces/modes'
import { processBalanceOperation } from '@/price/helpers'
import { refundUser } from '@/price/helpers/refundUser'
import { calculateFinalPriceInStars } from '@/interfaces/paidServices'
import { MyContext } from '@/interfaces'
import { saveFileLocally } from '@/helpers/saveFileLocally'
import path from 'path'
import fs from 'fs'
import { Markup } from 'telegraf'
import { PaymentType } from '@/interfaces/payments.interface'

// Создание клавиатуры для результатов редактирования
const createEditResultKeyboard = (is_ru: boolean) => {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(
        is_ru ? '✨ Ещё редактирование' : '✨ More editing',
        'more_editing'
      ),
    ],
    [
      Markup.button.callback(
        is_ru ? '⬆️ Увеличить качество' : '⬆️ Upscale',
        'upscale_image'
      ),
    ],
    [
      Markup.button.callback(
        is_ru ? '🏠 Главное меню' : '🏠 Main menu',
        'go_main_menu'
      ),
    ],
  ])
}

export interface FluxKontextParams {
  prompt: string
  inputImageUrl: string
  modelType: 'pro' | 'max'
  telegram_id: string
  username: string
  is_ru: boolean
  ctx: MyContext
}

// Новый интерфейс для продвинутого FLUX Kontext
export interface AdvancedFluxKontextParams {
  prompt: string
  mode:
    | 'single'
    | 'multi'
    | 'portrait_series'
    | 'haircut'
    | 'landmarks'
    | 'headshot'
  imageA: string // Первое изображение (обязательно)
  imageB?: string // Второе изображение (для multi режима)
  modelType: 'pro' | 'max'
  telegram_id: string
  username: string
  is_ru: boolean
  ctx: MyContext
}

export const generateFluxKontext = async (
  params: FluxKontextParams
): Promise<GenerationResult> => {
  try {
    const {
      prompt,
      inputImageUrl,
      modelType,
      telegram_id,
      username,
      is_ru,
      ctx,
    } = params

    const modelKey = `black-forest-labs/flux-kontext-${modelType}`
    const modelConfig = FLUX_KONTEXT_MODELS[modelKey]

    if (!modelConfig) {
      throw new Error(`Неподдерживаемый тип модели: ${modelKey}`)
    }

    // Проверка существования пользователя
    const userExists = await getUserByTelegramIdString(telegram_id)
    if (!userExists) {
      throw new Error(`User with ID ${telegram_id} does not exist.`)
    }

    const level = userExists.level
    if (level === 10) {
      await updateUserLevelPlusOne(telegram_id, level)
    }

    // Проверка баланса
    const balanceCheck = await processBalanceOperation({
      ctx,
      telegram_id: Number(telegram_id),
      paymentAmount: modelConfig.costPerImage,
      is_ru,
    })

    if (!balanceCheck.success) {
      throw new Error('Not enough stars')
    }

    // Отправка сообщения о начале редактирования
    ctx.telegram.sendMessage(
      telegram_id,
      is_ru
        ? '✨ Редактирую изображение с помощью FLUX Kontext...'
        : '✨ Editing image with FLUX Kontext...',
      {
        reply_markup: { remove_keyboard: true },
      }
    )

    // Подготовка параметров для API
    const inputParams = {
      prompt,
      input_image: inputImageUrl,
      width: 720, // ✅ ИСПРАВЛЕНО: 9:16 формат для Reels (720x1280)
      height: 1280,
      aspect_ratio: '9:16', // Явно указываем формат
    }

    logger.info(`FLUX Kontext editing started`, {
      modelKey,
      prompt,
      telegram_id,
      inputParams,
    })

    // Генерация отредактированного изображения
    const output: ApiResponse = (await replicate.run(modelKey as any, {
      input: inputParams,
    })) as ApiResponse

    const editedImageUrl = await processApiResponse(output)

    // Сохранение локально
    const imageLocalPath = await saveFileLocally(
      telegram_id,
      editedImageUrl,
      'flux-kontext-edit',
      '.jpeg'
    )

    const imageLocalUrl = `/uploads/${telegram_id}/flux-kontext-edit/${path.basename(
      imageLocalPath
    )}`

    // Сохранение промпта
    const prompt_id = await savePrompt(
      `KONTEXT EDIT: ${prompt}`,
      modelKey,
      imageLocalUrl,
      Number(telegram_id)
    )

    if (prompt_id === null) {
      throw new Error('prompt_id is null')
    }

    // Скачивание для отправки
    const image = await downloadFile(editedImageUrl)

    // Отправка отредактированного изображения
    await ctx.telegram.sendPhoto(
      telegram_id,
      {
        source: fs.createReadStream(imageLocalPath),
      },
      {
        caption: is_ru
          ? `✨ Изображение отредактировано!\n\n📝 Запрос: ${prompt}\n🤖 Модель: FLUX Kontext ${modelType.toUpperCase()}`
          : `✨ Image edited!\n\n📝 Prompt: ${prompt}\n🤖 Model: FLUX Kontext ${modelType.toUpperCase()}`,
        reply_markup: createEditResultKeyboard(is_ru).reply_markup,
      }
    )

    // Сохраняем информацию о последнем изображении для upscaling
    if (ctx.session) {
      ctx.session.lastGeneratedImageUrl = editedImageUrl
      ctx.session.lastGeneratedPrompt = prompt
      logSessionSafely(
        {
          telegram_id,
          lastImageUrl: editedImageUrl,
          lastPrompt: prompt,
          sessionExists: !!ctx.session,
        },
        '🔍 SAVE SESSION: Standard FLUX Kontext'
      )
    } else {
      console.log(
        '❌ SAVE SESSION: ctx.session is null for standard FLUX Kontext',
        { telegram_id }
      )
    }

    // Pulse для аналитики
    await pulse(
      imageLocalPath,
      `KONTEXT: ${prompt}`,
      `/flux-kontext-${modelType}`,
      telegram_id,
      username,
      is_ru,
      ctx.botInfo?.username ?? 'unknown_bot'
    )

    logger.info(`FLUX Kontext editing completed successfully`, {
      prompt_id,
      telegram_id,
      modelKey,
    })

    return { image, prompt_id }
  } catch (error) {
    logger.error('FLUX Kontext editing failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      telegram_id: params.telegram_id,
      prompt: params.prompt,
    })

    let errorMessageToUser = '❌ Произошла ошибка при редактировании.'
    if (error instanceof Error) {
      if (error.message && error.message.includes('NSFW content detected')) {
        errorMessageToUser = params.is_ru
          ? '❌ Обнаружен NSFW контент. Пожалуйста, попробуйте другой запрос.'
          : '❌ NSFW content detected. Please try another prompt.'
      } else if (error.message && error.message.includes('Not enough stars')) {
        errorMessageToUser = params.is_ru
          ? '❌ Недостаточно звёзд для редактирования изображения.'
          : '❌ Not enough stars for image editing.'
      } else if (error.message) {
        const match = error.message.match(/{"detail":"(.*?)"/)
        if (match) {
          errorMessageToUser = `❌ ${match[1]}`
        }
      }
    }

    params.ctx.telegram.sendMessage(params.telegram_id, errorMessageToUser)
    throw error
  }
}

// Продвинутая функция для FLUX Kontext с поддержкой нескольких изображений
export const generateAdvancedFluxKontext = async (
  params: AdvancedFluxKontextParams
): Promise<GenerationResult> => {
  try {
    const {
      prompt,
      mode,
      imageA,
      imageB,
      modelType,
      telegram_id,
      username,
      is_ru,
      ctx,
    } = params

    const modelKey = `black-forest-labs/flux-kontext-${modelType}`
    const modelConfig = FLUX_KONTEXT_MODELS[modelKey]

    if (!modelConfig) {
      throw new Error(`Неподдерживаемый тип модели: ${modelKey}`)
    }

    // Проверка существования пользователя
    const userExists = await getUserByTelegramIdString(telegram_id)
    if (!userExists) {
      throw new Error(`User with ID ${telegram_id} does not exist.`)
    }

    const level = userExists.level
    if (level === 10) {
      await updateUserLevelPlusOne(telegram_id, level)
    }

    // Определяем стоимость в зависимости от режима
    let cost = modelConfig.costPerImage
    const originalCost = cost

    if (mode === 'multi' || mode === 'portrait_series') {
      cost = Math.round(cost * 1.5) // Увеличиваем стоимость для сложных режимов

      logger.info(`Advanced FLUX Kontext pricing applied`, {
        mode,
        originalCost,
        finalCost: cost,
        markup: '50%',
        telegram_id,
      })
    } else {
      logger.info(`Standard FLUX Kontext pricing`, {
        mode,
        cost,
        telegram_id,
      })
    }

    // Проверка баланса
    const balanceCheck = await processBalanceOperation({
      ctx,
      telegram_id: Number(telegram_id),
      paymentAmount: cost,
      is_ru,
    })

    if (!balanceCheck.success) {
      throw new Error('Not enough stars')
    }

    // Получаем название режима для отображения
    const modeNames = {
      single: is_ru ? 'Одиночное редактирование' : 'Single Image Edit',
      multi: is_ru ? 'Объединение изображений' : 'Multi-Image Combine',
      portrait_series: is_ru ? 'Серия портретов' : 'Portrait Series',
      haircut: is_ru ? 'Изменение стрижки' : 'Change Haircut',
      landmarks: is_ru ? 'Знаменитые места' : 'Iconic Locations',
      headshot: is_ru ? 'Профессиональный портрет' : 'Professional Headshot',
    }

    // Отправка сообщения о начале обработки
    await ctx.telegram.sendMessage(
      telegram_id,
      is_ru
        ? `✨ Обрабатываю изображение в режиме "${modeNames[mode]}"...\n\n💎 Стоимость: ${cost} ⭐${cost > originalCost ? ` (базовая ${originalCost}⭐ + наценка ${cost - originalCost}⭐)` : ''}`
        : `✨ Processing image in "${modeNames[mode]}" mode...\n\n💎 Cost: ${cost} ⭐${cost > originalCost ? ` (base ${originalCost}⭐ + markup ${cost - originalCost}⭐)` : ''}`,
      {
        reply_markup: { remove_keyboard: true },
      }
    )

    // Подготовка параметров в зависимости от режима
    const inputParams: any = {
      prompt: enhancePromptForMode(prompt, mode, is_ru),
      input_image: imageA,
      width: 720, // ✅ ИСПРАВЛЕНО: 9:16 формат для Reels (720x1280)
      height: 1280,
      aspect_ratio: '9:16', // Явно указываем формат
    }

    // Для мульти-режима добавляем второе изображение
    if (mode === 'multi' && imageB) {
      // В FLUX Kontext для объединения изображений может использоваться специальный подход
      // Пока используем первое изображение и модифицируем промпт
      inputParams.prompt = `Combine with second image: ${prompt}. Merge the elements, people, or objects from both images seamlessly while maintaining natural lighting and composition.`

      // TODO: Здесь можно добавить специальную логику для обработки второго изображения
      // Например, создать композитное изображение или использовать специальные техники
    }

    logger.info(`Advanced FLUX Kontext editing started`, {
      modelKey,
      mode,
      prompt: inputParams.prompt,
      telegram_id,
      hasImageB: !!imageB,
    })

    // Генерация отредактированного изображения
    const output: ApiResponse = (await replicate.run(modelKey as any, {
      input: inputParams,
    })) as ApiResponse

    const editedImageUrl = await processApiResponse(output)

    // Сохранение локально
    const imageLocalPath = await saveFileLocally(
      telegram_id,
      editedImageUrl,
      `flux-kontext-${mode}`,
      '.jpeg'
    )

    const imageLocalUrl = `/uploads/${telegram_id}/flux-kontext-${mode}/${path.basename(
      imageLocalPath
    )}`

    // Сохранение промпта с указанием режима
    const prompt_id = await savePrompt(
      `FLUX KONTEXT [${mode.toUpperCase()}]: ${prompt}`,
      modelKey,
      imageLocalUrl,
      Number(telegram_id)
    )

    if (prompt_id === null) {
      throw new Error('prompt_id is null')
    }

    // Скачивание для отправки
    const image = await downloadFile(editedImageUrl)

    // Создание упрощенной клавиатуры для результатов
    const advancedKeyboard = Markup.inlineKeyboard([
      [
        Markup.button.callback(
          is_ru ? '✨ Ещё редактирование' : '✨ More editing',
          'more_editing'
        ),
        Markup.button.callback(
          is_ru ? '🔄 Другой режим' : '🔄 Different mode',
          'different_mode'
        ),
      ],
      [
        Markup.button.callback(
          is_ru ? '⬆️ Увеличить качество' : '⬆️ Upscale',
          'upscale_image'
        ),
      ],
      [
        Markup.button.callback(
          is_ru ? '🏠 Главное меню' : '🏠 Main menu',
          'go_main_menu'
        ),
      ],
    ])

    // Отправка результата
    await ctx.telegram.sendPhoto(
      telegram_id,
      {
        source: fs.createReadStream(imageLocalPath),
      },
      {
        caption: is_ru
          ? `✨ Изображение обработано!\n\n🎯 Режим: ${modeNames[mode]}\n📝 Запрос: ${prompt}\n🤖 Модель: FLUX Kontext ${modelType.toUpperCase()}\n💎 Стоимость: ${cost} ⭐${cost > originalCost ? ` (базовая ${originalCost}⭐ + наценка ${cost - originalCost}⭐)` : ''}`
          : `✨ Image processed!\n\n🎯 Mode: ${modeNames[mode]}\n📝 Prompt: ${prompt}\n🤖 Model: FLUX Kontext ${modelType.toUpperCase()}\n💎 Cost: ${cost} ⭐${cost > originalCost ? ` (base ${originalCost}⭐ + markup ${cost - originalCost}⭐)` : ''}`,
        reply_markup: advancedKeyboard.reply_markup,
      }
    )

    // Сохраняем информацию о последнем изображении для upscaling
    if (ctx.session) {
      ctx.session.lastGeneratedImageUrl = editedImageUrl
      ctx.session.lastGeneratedPrompt = prompt
      logSessionSafely(
        {
          telegram_id,
          lastImageUrl: editedImageUrl,
          lastPrompt: prompt,
          sessionExists: !!ctx.session,
        },
        '🔍 SAVE SESSION: Advanced FLUX Kontext'
      )
    } else {
      console.log(
        '❌ SAVE SESSION: ctx.session is null for advanced FLUX Kontext',
        { telegram_id }
      )
    }

    // Pulse для аналитики
    await pulse(
      imageLocalPath,
      `FLUX KONTEXT [${mode.toUpperCase()}]: ${prompt}`,
      `/flux-kontext-advanced-${mode}`,
      telegram_id,
      username,
      is_ru,
      ctx.botInfo?.username ?? 'unknown_bot'
    )

    logger.info(`Advanced FLUX Kontext editing completed successfully`, {
      prompt_id,
      telegram_id,
      modelKey,
      mode,
    })

    return { image, prompt_id }
  } catch (error) {
    logger.error('Advanced FLUX Kontext editing failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      telegram_id: params.telegram_id,
      prompt: params.prompt,
      mode: params.mode,
    })

    let errorMessageToUser = '❌ Произошла ошибка при обработке изображения.'
    if (error instanceof Error) {
      if (error.message && error.message.includes('NSFW content detected')) {
        errorMessageToUser = params.is_ru
          ? '❌ Обнаружен NSFW контент. Пожалуйста, попробуйте другой запрос.'
          : '❌ NSFW content detected. Please try another prompt.'
      } else if (error.message && error.message.includes('Not enough stars')) {
        errorMessageToUser = params.is_ru
          ? '❌ Недостаточно звёзд для обработки изображения.'
          : '❌ Not enough stars for image processing.'
      } else if (
        error.message &&
        error.message.includes('flagged as sensitive')
      ) {
        errorMessageToUser = params.is_ru
          ? '🚫 Изображение или промпт содержат чувствительный контент.\n\n💡 Попробуйте:\n• Изменить описание\n• Использовать другое изображение\n• Упростить запрос\n\n🔄 Можете попробовать еще раз!'
          : '🚫 The image or prompt contains sensitive content.\n\n💡 Try:\n• Change the description\n• Use a different image\n• Simplify the request\n\n🔄 You can try again!'
      } else if (
        (error.message && error.message.includes('Prediction interrupted')) ||
        (error.message && error.message.includes('code: PA'))
      ) {
        errorMessageToUser = params.is_ru
          ? '⏸️ Обработка была прервана сервером.\n\n🔄 Это временная проблема - можете попробовать еще раз!\n\n💡 Совет: попробуйте через несколько секунд.'
          : '⏸️ Processing was interrupted by the server.\n\n🔄 This is a temporary issue - you can try again!\n\n💡 Tip: try again in a few seconds.'
      }
    }

    // Создаем клавиатуру с кнопкой "Попробовать снова" для определенных ошибок
    let replyMarkup: any = { remove_keyboard: true }

    if (
      error instanceof Error &&
      (error.message.includes('flagged as sensitive') ||
        error.message.includes('Prediction interrupted') ||
        error.message.includes('code: PA'))
    ) {
      replyMarkup = {
        inline_keyboard: [
          [
            {
              text: params.is_ru ? '🔄 Попробовать снова' : '🔄 Try Again',
              callback_data: 'flux_kontext_retry',
            },
          ],
          [
            {
              text: params.is_ru ? '🏠 Главное меню' : '🏠 Main Menu',
              callback_data: 'go_main_menu',
            },
          ],
        ],
      }
    }

    await params.ctx.telegram.sendMessage(
      params.telegram_id,
      errorMessageToUser,
      {
        reply_markup: replyMarkup,
      }
    )

    throw error
  }
}

// Функция для улучшения промпта в зависимости от режима
const enhancePromptForMode = (
  prompt: string,
  mode: string,
  is_ru: boolean
): string => {
  const enhancements = {
    single: prompt, // Обычное редактирование
    multi: `Combine and merge elements: ${prompt}. Seamlessly blend the composition, lighting, and style to create a cohesive single image.`,
    portrait_series: `Create a professional portrait series: ${prompt}. Generate multiple high-quality portrait variations with different expressions, lighting, and angles while maintaining the same person's identity.`,
    haircut: `Hair and hairstyle transformation: ${prompt}. Focus on changing the hairstyle, hair color, or hair length while preserving the person's facial features and identity perfectly.`,
    landmarks: `Place in iconic location: ${prompt}. Seamlessly integrate the person into a famous landmark or tourist destination background while maintaining realistic lighting and perspective.`,
    headshot: `Professional business headshot: ${prompt}. Create a clean, professional portrait suitable for business use with neutral background, professional lighting, and polished appearance.`,
  }

  return enhancements[mode as keyof typeof enhancements] || prompt
}

// Функция для upscaling изображения с помощью Real-ESRGAN
export const upscaleFluxKontextImage = async (params: {
  imageUrl: string
  telegram_id: string
  username: string
  is_ru: boolean
  ctx: MyContext
  originalPrompt?: string
}): Promise<GenerationResult> => {
  const { imageUrl, telegram_id, username, is_ru, ctx, originalPrompt } = params

  // Стоимость upscaling - Clarity Upscaler с обновленной ценой $0.04 и наценкой 50%
  const clarityUpscalerCostUSD = 0.04 // Обновленная себестоимость Clarity Upscaler для разумной наценки
  const upscaleCost = calculateFinalPriceInStars(clarityUpscalerCostUSD) // Автоматический расчет с наценкой 50%

  // Объявляем переменную для проверки баланса в области видимости функции
  let balanceCheck: any = null

  try {
    // Проверка существования пользователя
    const userExists = await getUserByTelegramIdString(telegram_id)
    if (!userExists) {
      throw new Error(`User with ID ${telegram_id} does not exist.`)
    }

    // Проверка баланса
    balanceCheck = await processBalanceOperation({
      ctx,
      telegram_id: Number(telegram_id),
      paymentAmount: upscaleCost,
      is_ru,
    })

    if (!balanceCheck.success) {
      throw new Error('Not enough stars')
    }

    // Отправка сообщения о начале upscaling
    await ctx.telegram.sendMessage(
      telegram_id,
      is_ru
        ? `⬆️ Увеличиваю качество изображения с помощью Clarity Upscaler...\n\n🎯 Режим: Максимальное сохранение оригинала\n💎 Стоимость: ${upscaleCost} ⭐`
        : `⬆️ Upscaling image quality with Clarity Upscaler...\n\n🎯 Mode: Maximum original preservation\n💎 Cost: ${upscaleCost} ⭐`,
      {
        reply_markup: { remove_keyboard: true },
      }
    )

    logger.info(`Image upscaling started`, {
      model: 'philz1337x/clarity-upscaler',
      telegram_id,
      originalPrompt,
    })

    // Параметры для philz1337x/clarity-upscaler - используем только базовое изображение
    // Модель автоматически применит оптимальные настройки для качественного апскейлинга без креативных изменений
    const inputParams = {
      image: imageUrl,
      creativity: 0.1,
    }

    // Генерация upscaled изображения
    const output: ApiResponse = (await replicate.run(
      'philz1337x/clarity-upscaler:dfad41707589d68ecdccd1dfa600d55a208f9310748e44bfe35b4a6291453d5e',
      {
        input: inputParams,
      }
    )) as ApiResponse

    const upscaledImageUrl = await processApiResponse(output)

    // Сохранение локально
    const imageLocalPath = await saveFileLocally(
      telegram_id,
      upscaledImageUrl,
      'flux-kontext-upscaled',
      '.webp'
    )

    const imageLocalUrl = `/uploads/${telegram_id}/flux-kontext-upscaled/${path.basename(
      imageLocalPath
    )}`

    // Сохранение промпта
    const prompt_id = await savePrompt(
      `FLUX KONTEXT UPSCALED: ${originalPrompt || 'Image upscaling'}`,
      'philz1337x/clarity-upscaler',
      imageLocalUrl,
      Number(telegram_id)
    )

    if (prompt_id === null) {
      throw new Error('prompt_id is null')
    }

    // Отправка upscaled изображения (используем уже сохраненный локальный файл)
    await ctx.telegram.sendPhoto(
      telegram_id,
      {
        source: fs.createReadStream(imageLocalPath),
      },
      {
        caption: is_ru
          ? `⬆️ Качество изображения увеличено в 2 раза!\n\n🔧 Модель: Clarity Upscaler\n🎯 Режим: Сохранение оригинала\n✨ Качество: Высокое без искажений\n💎 Стоимость: ${upscaleCost} ⭐${originalPrompt ? `\n📝 Исходный запрос: ${originalPrompt}` : ''}`
          : `⬆️ Image quality enhanced 2x!\n\n🔧 Model: Clarity Upscaler\n🎯 Mode: Original preservation\n✨ Quality: High without distortion\n💎 Cost: ${upscaleCost} ⭐${originalPrompt ? `\n📝 Original prompt: ${originalPrompt}` : ''}`,
        reply_markup: createEditResultKeyboard(is_ru).reply_markup,
      }
    )

    // Pulse для аналитики
    await pulse(
      imageLocalPath,
      `UPSCALED: ${originalPrompt || 'Image upscaling'}`,
      '/flux-kontext-upscale',
      telegram_id,
      username,
      is_ru,
      ctx.botInfo?.username ?? 'unknown_bot'
    )

    logger.info(`Image upscaling completed successfully`, {
      prompt_id,
      telegram_id,
      model: 'philz1337x/clarity-upscaler',
    })

    return { image: Buffer.alloc(0), prompt_id } // Возвращаем пустой буфер, т.к. файл уже отправлен
  } catch (error) {
    logger.error('Image upscaling failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      telegram_id: params.telegram_id,
      originalPrompt: params.originalPrompt,
    })

    // Возврат средств при ошибке (если деньги уже списались)
    if (balanceCheck?.success) {
      logger.info('Refunding user due to upscaling failure', {
        telegram_id: params.telegram_id,
        amount: upscaleCost,
      })
      try {
        await refundUser(params.ctx, upscaleCost)
      } catch (refundError) {
        logger.error('Failed to refund user after upscaling failure', {
          telegram_id: params.telegram_id,
          refundError:
            refundError instanceof Error
              ? refundError.message
              : 'Unknown refund error',
        })
      }
    }

    let errorMessageToUser = '❌ Произошла ошибка при увеличении качества.'
    if (error instanceof Error) {
      if (error.message && error.message.includes('Not enough stars')) {
        errorMessageToUser = params.is_ru
          ? '❌ Недостаточно звёзд для увеличения качества изображения.'
          : '❌ Not enough stars for image upscaling.'
      } else if (error.message) {
        const match = error.message.match(/{"detail":"(.*?)"/)
        if (match) {
          errorMessageToUser = `❌ ${match[1]}`
        }
      } else {
        // Добавляем информацию о возврате средств при ошибке
        errorMessageToUser = params.is_ru
          ? '❌ Произошла ошибка при увеличении качества. Средства возвращены на баланс.'
          : '❌ Error occurred during upscaling. Funds have been refunded.'
      }
    }

    await params.ctx.telegram.sendMessage(
      params.telegram_id,
      errorMessageToUser,
      {
        reply_markup: { remove_keyboard: true },
      }
    )

    throw error
  }
}

// Функция для генерации без Telegram контекста (для Inngest)
export const generateFluxKontextForInngest = async (params: {
  prompt: string
  inputImageUrl: string
  modelType: 'pro' | 'max'
  telegram_id: string
  username: string
  is_ru: boolean
}): Promise<{ success: boolean; image_url?: string; error?: string }> => {
  const { prompt, inputImageUrl, modelType, telegram_id, username, is_ru } =
    params

  // ✅ ЗАЩИТА ОТ UNDEFINED
  if (!inputImageUrl) {
    const errorMsg = 'inputImageUrl is required but was undefined or empty'
    console.error('❌ КРИТИЧЕСКАЯ ОШИБКА: inputImageUrl отсутствует', {
      telegram_id,
      username,
      inputImageUrl,
      step: 'MISSING_INPUT_IMAGE_URL',
    })
    return { success: false, error: errorMsg }
  }

  try {
    console.log(
      '🔍 ДЕТАЛЬНАЯ ДИАГНОСТИКА: generateFluxKontextForInngest вызвана',
      {
        telegram_id,
        username,
        modelType,
        promptLength: prompt.length,
        inputImageUrl: inputImageUrl.substring(0, 100) + '...',
        is_ru,
        step: 'FUNCTION_START',
      }
    )

    const modelKey = `black-forest-labs/flux-kontext-${modelType}`
    const modelConfig = FLUX_KONTEXT_MODELS[modelKey]

    if (!modelConfig) {
      const errorMsg = `Неподдерживаемый тип модели: ${modelKey}`
      console.error('❌ ДЕТАЛЬНАЯ ДИАГНОСТИКА: Модель не найдена', {
        telegram_id,
        modelKey,
        availableModels: Object.keys(FLUX_KONTEXT_MODELS),
        step: 'MODEL_NOT_FOUND',
      })
      throw new Error(errorMsg)
    }

    console.log('✅ ДЕТАЛЬНАЯ ДИАГНОСТИКА: Модель найдена', {
      telegram_id,
      modelKey,
      modelConfig: {
        costPerImage: modelConfig.costPerImage,
        shortName: modelConfig.shortName,
      },
      step: 'MODEL_FOUND',
    })

    // 💰 ПРОВЕРКА И СПИСАНИЕ БАЛАНСА
    const { getUserBalance } = await import('@/core/supabase/getUserBalance')
    const { updateUserBalance } = await import(
      '@/core/supabase/updateUserBalance'
    )

    console.log('💰 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Проверяю баланс пользователя', {
      telegram_id,
      step: 'CHECKING_BALANCE',
    })

    // Получаем текущий баланс
    const currentBalance = await getUserBalance(telegram_id)
    const requiredStars = modelConfig.costPerImage

    console.log('💰 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Баланс получен', {
      telegram_id,
      currentBalance,
      requiredStars,
      hasEnoughBalance: currentBalance >= requiredStars,
      step: 'BALANCE_CHECKED',
    })

    if (currentBalance < requiredStars) {
      const errorMsg = is_ru
        ? `Недостаточно звезд. Нужно: ${requiredStars}, есть: ${currentBalance}`
        : `Insufficient stars. Required: ${requiredStars}, have: ${currentBalance}`

      console.error('❌ ДЕТАЛЬНАЯ ДИАГНОСТИКА: Недостаточно средств', {
        telegram_id,
        currentBalance,
        requiredStars,
        deficit: requiredStars - currentBalance,
        step: 'INSUFFICIENT_BALANCE',
      })

      return { success: false, error: errorMsg }
    }

    console.log('💸 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Списываю звезды', {
      telegram_id,
      amountToDeduct: requiredStars,
      step: 'DEDUCTING_BALANCE',
    })

    // Списываем звезды
    await updateUserBalance(
      telegram_id,
      -requiredStars,
      PaymentType.MONEY_OUTCOME
    )

    console.log('✅ ДЕТАЛЬНАЯ ДИАГНОСТИКА: Звезды списаны успешно', {
      telegram_id,
      deductedStars: requiredStars,
      step: 'BALANCE_DEDUCTED',
    })

    // 🎨 ГЕНЕРАЦИЯ ИЗОБРАЖЕНИЯ
    console.log('🎨 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Начинаю генерацию через Replicate', {
      telegram_id,
      modelKey,
      step: 'STARTING_REPLICATE_GENERATION',
    })

    // Проверяем, является ли inputImageUrl локальным файлом
    let processedImageUrl = inputImageUrl
    if (
      inputImageUrl.startsWith('http://localhost:') ||
      inputImageUrl.startsWith('file://') ||
      inputImageUrl.startsWith('/Users/') || // ДОБАВЛЯЕМ ПОДДЕРЖКУ ПРЯМЫХ ПУТЕЙ!
      inputImageUrl.startsWith('./') ||
      inputImageUrl.startsWith('../')
    ) {
      // Конвертируем локальный URL в абсолютный путь к файлу
      let filePath = inputImageUrl

      if (inputImageUrl.startsWith('http://localhost:2999/')) {
        filePath = inputImageUrl.replace(
          'http://localhost:2999/',
          '/Users/playra/999-multibots-telegraf/'
        )
      } else if (inputImageUrl.startsWith('file://')) {
        filePath = inputImageUrl.replace('file://', '')
      } else if (inputImageUrl.startsWith('/Users/')) {
        // Уже абсолютный путь - используем как есть
        filePath = inputImageUrl
      } else if (
        inputImageUrl.startsWith('./') ||
        inputImageUrl.startsWith('../')
      ) {
        // Относительный путь - делаем абсолютным
        const path = await import('path')
        filePath = path.resolve(
          '/Users/playra/999-multibots-telegraf',
          inputImageUrl
        )
      }

      console.log(
        '🔄 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Конвертирую локальный URL в файл',
        {
          telegram_id,
          originalUrl: inputImageUrl,
          filePath,
          step: 'CONVERTING_LOCAL_URL',
        }
      )

      // Проверяем существование файла
      const fs = await import('fs')
      if (fs.existsSync(filePath)) {
        // Читаем файл и конвертируем в base64 data URL
        const fileBuffer = fs.readFileSync(filePath)
        const base64Data = fileBuffer.toString('base64')
        const mimeType =
          filePath.endsWith('.jpeg') || filePath.endsWith('.jpg')
            ? 'image/jpeg'
            : 'image/png'
        processedImageUrl = `data:${mimeType};base64,${base64Data}`

        console.log('✅ ДЕТАЛЬНАЯ ДИАГНОСТИКА: Файл конвертирован в base64', {
          telegram_id,
          filePath,
          fileSize: fileBuffer.length,
          mimeType,
          step: 'FILE_CONVERTED_TO_BASE64',
        })
      } else {
        console.error('❌ ДЕТАЛЬНАЯ ДИАГНОСТИКА: Файл не найден', {
          telegram_id,
          filePath,
          step: 'FILE_NOT_FOUND',
        })
        throw new Error(`Файл не найден: ${filePath}`)
      }
    }

    // Подготовка параметров для API
    const inputParams = {
      prompt,
      input_image: processedImageUrl,
      width: 720, // ✅ ИСПРАВЛЕНО: 9:16 формат для Reels (720x1280)
      height: 1280,
      aspect_ratio: '9:16', // Явно указываем формат
    }

    console.log('📋 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Параметры для Replicate', {
      telegram_id,
      modelKey,
      promptLength: prompt.length,
      imageType: processedImageUrl.startsWith('data:') ? 'base64' : 'url',
      imageSize:
        processedImageUrl.length > 100
          ? `${processedImageUrl.length} символов`
          : processedImageUrl,
      width: inputParams.width,
      height: inputParams.height,
      step: 'REPLICATE_PARAMS',
    })

    // Прямой вызов Replicate API
    const output: ApiResponse = (await replicate.run(modelKey as any, {
      input: inputParams,
    })) as ApiResponse

    console.log('🔄 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Replicate API вызван', {
      telegram_id,
      hasOutput: !!output,
      outputType: typeof output,
      step: 'REPLICATE_API_CALLED',
    })

    const result = await processApiResponse(output)

    console.log('📊 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Результат Replicate генерации', {
      telegram_id,
      hasResult: !!result,
      resultType: typeof result,
      isArray: Array.isArray(result),
      resultLength: Array.isArray(result) ? result.length : 'N/A',
      step: 'REPLICATE_RESULT',
    })

    if (!result || (Array.isArray(result) && result.length === 0)) {
      console.error(
        '❌ ДЕТАЛЬНАЯ ДИАГНОСТИКА: Replicate вернул пустой результат',
        {
          telegram_id,
          result,
          step: 'EMPTY_REPLICATE_RESULT',
        }
      )
      return { success: false, error: 'Replicate returned empty result' }
    }

    const imageUrl = Array.isArray(result) ? result[0] : result

    console.log('🎉 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Генерация завершена успешно', {
      telegram_id,
      imageUrl: imageUrl ? imageUrl.substring(0, 100) + '...' : 'null',
      step: 'GENERATION_SUCCESS',
    })

    return { success: true, image_url: imageUrl }
  } catch (error) {
    console.error(
      '💥 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Критическая ошибка в generateFluxKontextForInngest',
      {
        telegram_id,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : 'No stack',
        step: 'CRITICAL_ERROR',
      }
    )

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

export const generateMultiImageFluxKontext = async (params: {
  prompt: string
  imageA: string // Основное изображение (модель)
  imageB: string // Дополнительное изображение (продукт)
  modelType: 'pro' | 'max'
  telegram_id: string
  username: string
  is_ru: boolean
}): Promise<{ success: boolean; image_url?: string; error?: string }> => {
  try {
    const { prompt, imageA, imageB, modelType, telegram_id, username, is_ru } =
      params

    logger.info(
      '🔍 ДЕТАЛЬНАЯ ДИАГНОСТИКА: generateMultiImageFluxKontext вызвана',
      {
        prompt: prompt.substring(0, 100),
        imageA: imageA.substring(0, 50),
        imageB: imageB.substring(0, 50),
        modelType,
        telegram_id,
        username,
      }
    )

    // 🎯 Используем Multi-Image модель FLUX Kontext
    const modelKey = `flux-kontext-apps/multi-image-list`

    logger.info('🤖 Используем Multi-Image FLUX Kontext модель', {
      modelKey,
      telegram_id,
    })

    // 📋 Подготовка параметров для Multi-Image API
    const inputParams = {
      prompt: prompt,
      images: [imageA, imageB], // Массив изображений: [модель, продукт]
      width: 720, // ✅ ИСПРАВЛЕНО: 9:16 формат для Reels (720x1280)
      height: 1280,
      aspect_ratio: '9:16', // Явно указываем формат
      num_outputs: 1,
      guidance_scale: 3.5,
      num_inference_steps: 28,
    }

    logger.info('📤 Отправляем запрос в Multi-Image FLUX Kontext', {
      inputParams: {
        ...inputParams,
        images: inputParams.images.map(img => img.substring(0, 50)),
      },
      telegram_id,
    })

    // 🚀 Генерация через Multi-Image FLUX Kontext
    const output: ApiResponse = (await replicate.run(modelKey as any, {
      input: inputParams,
    })) as ApiResponse

    logger.info('📥 Получен ответ от Multi-Image FLUX Kontext', {
      output: typeof output,
      telegram_id,
    })

    // 🔍 Обработка результата
    const processedImageUrl = await processApiResponse(output)

    logger.info('✅ Multi-Image FLUX Kontext генерация завершена успешно', {
      imageUrl: processedImageUrl.substring(0, 50),
      telegram_id,
    })

    return {
      success: true,
      image_url: processedImageUrl,
    }
  } catch (error) {
    logger.error(
      '💥 ДЕТАЛЬНАЯ ДИАГНОСТИКА: Критическая ошибка в generateMultiImageFluxKontext',
      {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        telegram_id: params.telegram_id,
        modelType: params.modelType,
        promptLength: params.prompt?.length || 0,
      }
    )

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
