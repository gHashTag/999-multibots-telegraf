require('dotenv').config()
const { Bot } = require('grammy')

const bot = new Bot('6389824290:AAFDrCwCXlW6tXSIvIeSfuHNmHW0hEoUhwo')

async function sendSimpleMessage() {
  try {
    console.log('📤 Отправляю сообщение...')

    const result = await bot.api.sendMessage(
      144022504,
      '🎬 AI REELS ГОТОВ К РАБОТЕ!\n\n' +
        '📸 Отправьте мне фото, и я создам для вас красивый AI Reels!\n\n' +
        '✨ Просто загрузите изображение - остальное сделаю сам!'
    )

    console.log('✅ Сообщение отправлено в Telegram!')
    console.log('📋 ID сообщения:', result.message_id)
  } catch (error) {
    console.error('❌ Ошибка отправки:', error.message)
  }
}

sendSimpleMessage()
