const fs = require('fs')
const path = require('path')

// 📱 Отправка готового видео в Telegram
async function sendVideoToTelegram() {
  console.log('📱 === ОТПРАВКА ВИДЕО В TELEGRAM ===')

  const telegram_id = '144022504'

  try {
    // Загружаем переменные окружения
    require('dotenv').config()

    // 1. Найдем существующее видео
    console.log('🔍 1. Поиск существующего видео...')

    const tempDir = path.join(__dirname, 'temp')
    const videoFiles = fs
      .readdirSync(tempDir)
      .filter(file => file.endsWith('.mp4') && file.includes('luxury-reels'))

    if (videoFiles.length === 0) {
      throw new Error('❌ Видеофайлы не найдены в temp/')
    }

    // Берем самый новый файл
    const latestVideo = videoFiles
      .map(file => ({
        name: file,
        path: path.join(tempDir, file),
        stats: fs.statSync(path.join(tempDir, file)),
      }))
      .sort((a, b) => b.stats.mtime - a.stats.mtime)[0]

    console.log(`✅ Найдено видео: ${latestVideo.name}`)
    console.log(`📁 Путь: ${latestVideo.path}`)
    console.log(
      `📊 Размер: ${(latestVideo.stats.size / 1024 / 1024).toFixed(2)} MB`
    )
    console.log(`📅 Создано: ${latestVideo.stats.mtime}`)

    // 2. Проверяем переменные окружения
    console.log('\n🔧 2. Проверка переменных окружения...')

    if (!process.env.AI_KOSHEY_BOT_TOKEN) {
      throw new Error('❌ AI_KOSHEY_BOT_TOKEN не найден в .env')
    }

    console.log('✅ Bot token найден')

    // 3. Отправляем в Telegram
    console.log('\n📤 3. Отправка в Telegram...')

    const { Telegraf } = require('telegraf')
    const bot = new Telegraf(process.env.AI_KOSHEY_BOT_TOKEN)

    // Читаем видео как Buffer
    const videoBuffer = fs.readFileSync(latestVideo.path)
    console.log(
      `📦 Видео загружено в память: ${(videoBuffer.length / 1024 / 1024).toFixed(2)} MB`
    )

    // Отправляем видео
    const startTime = Date.now()

    await bot.telegram.sendVideo(
      telegram_id,
      {
        source: videoBuffer,
        filename: `ai-reels-test-${Date.now()}.mp4`,
      },
      {
        caption: `🎬 AI Рилс - Тестовая отправка!\n\n✨ Файл: ${latestVideo.name}\n📊 Размер: ${(latestVideo.stats.size / 1024 / 1024).toFixed(2)} MB\n🚀 Прямая отправка через Telegram API\n\n💫 Система работает без Inngest!`,
        parse_mode: 'HTML',
      }
    )

    const duration = Date.now() - startTime

    console.log(`✅ Видео успешно отправлено за ${duration}ms!`)

    console.log('\n🎉 === ОТПРАВКА ЗАВЕРШЕНА УСПЕШНО ===')
    console.log(`📱 Telegram ID: ${telegram_id}`)
    console.log(`📁 Отправленный файл: ${latestVideo.name}`)
    console.log(`⏱️ Время отправки: ${duration}ms`)
    console.log(`🚀 Система AI Reels работает!`)
  } catch (error) {
    console.error('\n❌ === ОШИБКА ОТПРАВКИ ===')
    console.error(`💥 ${error.message}`)

    if (error.stack) {
      console.error('📚 Stack trace:')
      console.error(error.stack)
    }

    process.exit(1)
  }
}

// Запускаем отправку
if (require.main === module) {
  sendVideoToTelegram()
}

module.exports = { sendVideoToTelegram }
