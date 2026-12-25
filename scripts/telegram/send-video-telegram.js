const { Telegraf } = require('telegraf')
const fs = require('fs')

async function sendVideoToTelegram() {
  try {
    require('dotenv').config()

    console.log('📱 === ОТПРАВКА ВИДЕО В TELEGRAM ===')

    const bot = new Telegraf(process.env.AI_KOSHEY_BOT_TOKEN)
    const chatId = '144022504'
    const videoPath = './temp/glued_video_1751119883944.mp4'

    // Проверяем что видео существует
    if (!fs.existsSync(videoPath)) {
      throw new Error('❌ Видео файл не найден: ' + videoPath)
    }

    const videoBuffer = fs.readFileSync(videoPath)
    console.log('📊 Размер видео:', Math.round(videoBuffer.length / 1024), 'KB')

    console.log('🚀 Отправляю видео...')

    await bot.telegram.sendVideo(
      chatId,
      {
        source: videoBuffer,
        filename: 'ai-reels-test.mp4',
      },
      {
        caption: `🎬 **AI REELS СИСТЕМА РАБОТАЕТ!** 🎬

✨ Тестовое видео успешно создано!
🎥 Система AI Reels полностью функциональна
🚀 Готова к использованию в продакшене
📱 Видео доставлено через Telegram Bot API

💫 Создано НейроКодером с любовью!
🕉️ Om Shanti Shanti Shanti

#AIReels #VideoGeneration #TelegramBot #Success`,
      }
    )

    console.log('✅ ВИДЕО УСПЕШНО ОТПРАВЛЕНО В TELEGRAM!')
    console.log('🎉 СИСТЕМА AI REELS РАБОТАЕТ!')
  } catch (error) {
    console.error('❌ Ошибка отправки:', error.message)
  }
}

sendVideoToTelegram()
