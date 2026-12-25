const fs = require('fs')
const path = require('path')
const { Telegraf } = require('telegraf')

// 🔄 COCOAGE COMPLETE LOOP SENDER
console.log('🔄 Отправляю полный COCOAGE Loop...')

async function sendCompleteLoop() {
  try {
    // 🔑 Токен из .env
    require('dotenv').config()
    const botToken = process.env.AI_KOSHEY_BOT_TOKEN
    if (!botToken) {
      throw new Error('AI_KOSHEY_BOT_TOKEN не найден в .env')
    }

    // 📱 Инициализация бота
    const bot = new Telegraf(botToken)
    const telegramId = 144022504 // Твой ID

    // 📂 Путь к готовому склеенному видео
    const videoPath = path.join(
      __dirname,
      'temp',
      'cocoage-loop-system',
      'cocoage_complete_loop.mp4'
    )

    if (!fs.existsSync(videoPath)) {
      throw new Error(`Склеенное видео не найдено: ${videoPath}`)
    }

    // 📊 Информация о файле
    const stats = fs.statSync(videoPath)
    const sizeInMB = (stats.size / (1024 * 1024)).toFixed(2)

    console.log('📹 Найдено склеенное видео:')
    console.log(`   📁 Файл: ${path.basename(videoPath)}`)
    console.log(`   📊 Размер: ${sizeInMB}MB`)

    // 📤 Отправка
    const startTime = Date.now()
    console.log('📤 Отправляю полный COCOAGE Loop...')

    const caption = `🔄 <b>COCOAGE Complete Loop - Замкнутый Цикл</b>

🎬 <b>Что это:</b>
Video 1: coco01.jpeg → coco02.jpeg (Девушка 1 → Девушка 2)
Video 2: coco02.jpeg → coco01.jpeg (Девушка 2 → Девушка 1)

🔄 <b>Результат:</b> Video 1 → Video 2 → Video 1 → ∞ LOOP!

✨ Теперь ты видишь ПОЛНЫЙ замкнутый цикл в одном файле!
🎵 Музыка: The Weeknd - Low Life (slowed)
🤖 AI-анимация: Kling v1.6 Pro (5 сек каждое видео)
📊 Общая длительность: 10 секунд
💎 Бесконечный цикл без разрывов!`

    await bot.telegram.sendVideo(
      telegramId,
      { source: fs.readFileSync(videoPath) },
      {
        caption,
        parse_mode: 'HTML',
      }
    )

    const endTime = Date.now()
    const deliveryTime = endTime - startTime

    console.log('✅ COCOAGE Complete Loop успешно отправлен!')
    console.log(`   ⏱️  Время отправки: ${deliveryTime}ms`)
    console.log(`   📊 Размер: ${sizeInMB}MB`)
    console.log(`   🔄 Теперь ты можешь увидеть ПОЛНЫЙ замкнутый цикл!`)

    return {
      success: true,
      deliveryTime,
      sizeInMB: parseFloat(sizeInMB),
    }
  } catch (error) {
    console.error('❌ Ошибка при отправке Complete Loop:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// 🚀 Запуск отправки
sendCompleteLoop()
  .then(result => {
    if (result.success) {
      console.log('\n🎉 COCOAGE Complete Loop доставлен!')
      console.log(`🔄 Замкнутый цикл готов к просмотру!`)
    } else {
      console.log('\n❌ Отправка не удалась:', result.error)
    }
  })
  .catch(console.error)
