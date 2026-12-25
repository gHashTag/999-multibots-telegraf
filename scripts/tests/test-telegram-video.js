// 📱 Тест отправки видео через Telegram интерфейс
async function testTelegramVideo() {
  console.log('📱 === ТЕСТ ОТПРАВКИ ЧЕРЕЗ TELEGRAM ===')

  try {
    // Загружаем переменные окружения
    require('dotenv').config()

    const { Telegraf } = require('telegraf')
    const fs = require('fs')
    const path = require('path')

    // Находим готовое видео
    const tempDir = path.join(__dirname, 'temp')
    const videoFiles = fs
      .readdirSync(tempDir)
      .filter(file => file.endsWith('.mp4') && file.includes('luxury-reels'))

    if (videoFiles.length === 0) {
      throw new Error('❌ Видео файлы не найдены')
    }

    const latestVideo = videoFiles
      .map(file => ({
        name: file,
        path: path.join(tempDir, file),
        stats: fs.statSync(path.join(tempDir, file)),
      }))
      .sort((a, b) => b.stats.mtime - a.stats.mtime)[0]

    console.log(`✅ Найдено видео: ${latestVideo.name}`)

    // Создаем бота
    const bot = new Telegraf(process.env.AI_KOSHEY_BOT_TOKEN)

    // Читаем видео как Buffer
    const videoBuffer = fs.readFileSync(latestVideo.path)

    console.log('📤 Отправляю видео через Telegram...')

    // Отправляем видео
    await bot.telegram.sendVideo(
      '144022504',
      {
        source: videoBuffer,
        filename: `test-video-${Date.now()}.mp4`,
      },
      {
        caption: `🎬 Тест AI Reels\n\n✅ Прямая отправка работает!\n📁 Файл: ${latestVideo.name}\n🚀 Система активна!`,
      }
    )

    console.log('✅ Видео успешно отправлено!')
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  }
}

// Запускаем тест
testTelegramVideo()
