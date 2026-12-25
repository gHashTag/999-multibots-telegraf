// Импортируем dotenv для загрузки переменных окружения
require('dotenv').config()
const path = require('path')
const fs = require('fs')
const {
  generateImageToVideo,
} = require('./dist/modules/videoGenerator/generateImageToVideo')
const { logger } = require('./dist/utils/logger')

/**
 * 🕉️ COCOAGE AI REELS: ПРЕВРАЩЕНИЕ НАСТОЯЩИХ COCOAGE ФОТО В AI-ВИДЕО
 *
 * ИСПРАВЛЕНИЕ: Используем НАСТОЯЩИЕ COCOAGE файлы напрямую через наш сервер!
 */

async function createCocoageAiVideos() {
  logger.info('🕉️ Запуск COCOAGE AI Reels: НАСТОЯЩИЕ Фото → AI-Видео')

  // --- Параметры для COCOAGE ---
  const TELEGRAM_ID = '144022504'
  const USERNAME = 'cocoage_client'
  const IS_RU = true
  const BOT_NAME = 'NeuroBloggerBot'
  const MODEL_ID = 'seedance-1-pro'
  const CHAT_ID = 144022504
  const RESOLUTION = '1080p'

  // --- НАСТОЯЩИЕ COCOAGE ассеты ---
  const COCOAGE_DIR =
    '/Users/playra/999-multibots-telegraf/assets/examples/cocoage'
  const SERVER_BASE_URL = 'https://999-multibots-u14194.vm.elestio.app' // Наш сервер!

  const COCOAGE_IMAGES = [
    {
      file: 'coco01.jpeg',
      localPath: path.join(COCOAGE_DIR, 'coco01.jpeg'),
      publicUrl: `${SERVER_BASE_URL}/assets/examples/cocoage/coco01.jpeg`, // Прямой URL через наш сервер!
      prompt:
        'beautiful COCOAGE beauty product, elegant cosmetics, luxury skincare, cinematic lighting, 4k',
    },
    {
      file: 'coco02.jpeg',
      localPath: path.join(COCOAGE_DIR, 'coco02.jpeg'),
      publicUrl: `${SERVER_BASE_URL}/assets/examples/cocoage/coco02.jpeg`, // Прямой URL через наш сервер!
      prompt:
        'COCOAGE cosmetic cream, premium beauty care, sophisticated product shot, cinematic, 4k',
    },
  ]

  logger.info('🔧 COCOAGE конфигурация:', {
    TELEGRAM_ID,
    MODEL_ID,
    COCOAGE_DIR,
    SERVER_BASE_URL,
    images_count: COCOAGE_IMAGES.length,
  })

  // --- Проверяем наличие НАСТОЯЩИХ COCOAGE файлов ---
  for (const img of COCOAGE_IMAGES) {
    if (!fs.existsSync(img.localPath)) {
      throw new Error(`НАСТОЯЩИЙ COCOAGE файл не найден: ${img.localPath}`)
    }
    const stats = fs.statSync(img.localPath)
    logger.info(
      `✅ НАСТОЯЩИЙ COCOAGE файл найден: ${img.file} (${(stats.size / 1024).toFixed(1)}KB)`
    )
    logger.info(`🌐 Публичный URL: ${img.publicUrl}`)
  }

  // --- СОЗДАЕМ AI-ВИДЕО ИЗ НАСТОЯЩИХ COCOAGE ИЗОБРАЖЕНИЙ ---
  logger.info(
    '🎬 Начинаем создание AI-видео из НАСТОЯЩИХ COCOAGE изображений...'
  )

  const generatedVideos = []

  for (let i = 0; i < COCOAGE_IMAGES.length; i++) {
    const img = COCOAGE_IMAGES[i]
    logger.info(
      `🎞️ Создаем AI-видео ${i + 1}/${COCOAGE_IMAGES.length} из НАСТОЯЩЕГО COCOAGE: ${img.file}`
    )

    try {
      // Создаем правильный Telegram контекст
      const mockContext = {
        from: { id: TELEGRAM_ID, username: USERNAME },
        message: { message_id: Date.now() },
        chat: { id: CHAT_ID },
        telegram: { token: process.env.BOT_TOKEN_1 },
        // Добавляем методы для Telegram API
        sendMessage: async (text, extra) => {
          console.log(`📤 [Mock Telegram] Сообщение: ${text}`)
          return { message_id: Date.now() }
        },
        editMessageText: async (text, extra) => {
          console.log(`✏️ [Mock Telegram] Редактируем: ${text}`)
          return { message_id: Date.now() }
        },
        deleteMessage: async messageId => {
          console.log(`🗑️ [Mock Telegram] Удаляем сообщение: ${messageId}`)
          return true
        },
      }

      // Вызываем функцию с правильными параметрами (как в оригинальной сигнатуре)
      const result = await generateImageToVideo(
        TELEGRAM_ID, // telegramId: string
        USERNAME, // username: string
        IS_RU, // isRu: boolean
        BOT_NAME, // botName: string
        MODEL_ID, // modelId: string
        img.publicUrl, // imageUrl: string | null - НАСТОЯЩИЙ COCOAGE URL!
        img.prompt, // prompt: string | null
        false, // isMorphing: boolean
        null, // imageAUrl: string | null
        null, // imageBUrl: string | null
        mockContext.telegram, // telegramInstance: Telegraf<MyContext>['telegram']
        CHAT_ID, // chatId: number
        RESOLUTION // selectedResolution?: string
      )

      if (result && result.success) {
        logger.info(`✅ AI-видео создано из НАСТОЯЩЕГО COCOAGE ${img.file}!`)
        logger.info(`📁 Путь к видео: ${result.videoPath}`)
        logger.info(`💰 Стоимость: ${result.cost} звезд`)

        generatedVideos.push({
          originalImage: img.file,
          videoPath: result.videoPath,
          cost: result.cost,
          publicUrl: img.publicUrl,
        })
      } else {
        logger.error(`❌ Не удалось создать AI-видео из ${img.file}`)
      }
    } catch (error) {
      logger.error(`💥 Ошибка создания AI-видео из ${img.file}:`, error)
    }
  }

  return {
    success: generatedVideos.length > 0,
    generatedVideos: generatedVideos,
    totalCost: generatedVideos.reduce(
      (sum, video) => sum + (video.cost || 0),
      0
    ),
    cocoageFiles: COCOAGE_IMAGES.map(img => ({
      file: img.file,
      exists: fs.existsSync(img.localPath),
      path: img.localPath,
      publicUrl: img.publicUrl,
    })),
  }
}

// Запускаем создание НАСТОЯЩИХ COCOAGE AI-видео
console.log(
  '🚀 COCOAGE AI REELS: НАСТОЯЩИЕ ФАЙЛЫ → AI-ВИДЕО (ЧЕРЕЗ НАШ СЕРВЕР)'
)
console.log('='.repeat(60))

createCocoageAiVideos()
  .then(result => {
    if (result.success) {
      console.log('\n✅ УСПЕХ! COCOAGE AI-ВИДЕО ИЗ НАСТОЯЩИХ ФАЙЛОВ ГОТОВЫ!')
      console.log('🎬 Созданные видео:', result.generatedVideos.length)
      console.log('💰 Общая стоимость:', result.totalCost, 'звезд')
      console.log('📁 COCOAGE файлы через наш сервер:', result.cocoageFiles)

      result.generatedVideos.forEach((video, index) => {
        console.log(`\n🎞️ Видео ${index + 1}:`)
        console.log(`   📸 Из НАСТОЯЩЕГО файла: ${video.originalImage}`)
        console.log(`   📁 Путь к видео: ${video.videoPath}`)
        console.log(`   💰 Стоимость: ${video.cost} звезд`)
      })
    } else {
      console.log('\n❌ ПРОБЛЕМА!')
      console.log('💥 Не удалось создать AI-видео из НАСТОЯЩИХ COCOAGE файлов')
      console.log('📁 COCOAGE файлы:', result.cocoageFiles)
    }
  })
  .catch(error => {
    console.error('\n💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
