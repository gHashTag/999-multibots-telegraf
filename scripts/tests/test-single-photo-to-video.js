// Импортируем dotenv для загрузки переменных окружения
require('dotenv').config()
const path = require('path')
const fs = require('fs')
const {
  generateImageToVideo,
} = require('./dist/modules/videoGenerator/generateImageToVideo')
const { logger } = require('./dist/utils/logger')
const { Telegraf } = require('telegraf')

/**
 * 🕉️ ТЕСТОВЫЙ СКРИПТ: ОДНО ФОТО → ОДНО ВИДЕО
 *
 * Цель: Проверить основную функцию `generateImageToVideo` с локальным файлом.
 * Модель: Используем 'seedance-1-pro', как ты и просил, Гуру.
 */
async function testPhotoToVideoConversion() {
  logger.info('🕉️ Запуск теста: Одно фото → Одно видео')

  // --- Параметры для теста ---
  const TELEGRAM_ID = '144022504'
  const USERNAME = 'testuser'
  const IS_RU = true
  const BOT_NAME = 'NeuroBloggerBot' // Укажи имя бота, если оно нужно для логики
  const MODEL_ID = 'seedance-1-pro'
  const PROMPT = 'a beautiful girl is dancing, cinematic, 4k, high detail'
  const CHAT_ID = 144022504
  const RESOLUTION = '1080p' // Разрешение для Seedance

  // --- Подготовка локального файла ---
  // Нам нужно загрузить фото и предоставить URL, доступный для Replicate.
  // В реальном сценарии это делается через загрузку на хостинг (например, Supabase Storage).
  // Для теста мы можем использовать публичный URL или настроить локальный туннель (ngrok).
  // Пока что, для простоты, используем уже существующий публичный URL для теста.
  const IMAGE_URL =
    'https://yuukfqcsdhkyxegfwlcb.supabase.co/storage/v1/object/public/landingpage/avatars/neuro_blogger_bot/flux_pro.jpeg'

  logger.info('🔧 Конфигурация теста:', {
    TELEGRAM_ID,
    MODEL_ID,
    PROMPT,
    IMAGE_URL,
  })

  // --- Мок Telegraf для отправки сообщений ---
  // В реальности `generateImageToVideo` ожидает инстанс `ctx.telegram`.
  // Мы создадим простой мок, который будет просто логировать вызовы.
  const mockTelegram = {
    sendMessage: async (chatId, text, extra) => {
      logger.info(
        `[MOCK TELEGRAM] sendMessage to ${chatId}: ${text}`,
        extra || ''
      )
    },
    sendVideo: async (chatId, video, extra) => {
      logger.info(`[MOCK TELEGRAM] sendVideo to ${chatId}`, { video, ...extra })
      // В реальном тесте здесь можно было бы сохранить видео локально
      if (video.source) {
        const finalPath = path.join(
          process.cwd(),
          'temp',
          `test_output_${Date.now()}.mp4`
        )
        fs.writeFileSync(finalPath, video.source)
        logger.info(`✅ Финальное видео сохранено в: ${finalPath}`)
      }
    },
  }

  try {
    logger.info('🚀 Вызов generateImageToVideo...')

    // Вызываем нашу главную функцию
    await generateImageToVideo(
      TELEGRAM_ID,
      USERNAME,
      IS_RU,
      BOT_NAME,
      MODEL_ID,
      IMAGE_URL,
      PROMPT,
      false, // isMorphing
      null, // imageAUrl
      null, // imageBUrl
      mockTelegram,
      CHAT_ID,
      RESOLUTION
    )

    logger.info(
      '✅ Тест успешно завершен. Проверь логи и папку temp на наличие видео.'
    )
  } catch (error) {
    logger.error('❌ Тест провалился с ошибкой:', {
      message: error.message,
      stack: error.stack,
    })
  }
}

testPhotoToVideoConversion()
