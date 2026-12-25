/**
 * 🌸 ОТПРАВКА COCOAGE МОРФИНГ ПРОГРЕССИИ КЛИЕНТУ
 *
 * Отправляет 4 связанных морфинг ролика с описанием прогрессии
 */

const fs = require('fs')
const path = require('path')
const { Telegraf } = require('telegraf')

// Конфигурация
const BOT_TOKEN = process.env.BOT_TOKEN_1
const CLIENT_CHAT_ID = 144022504
const OUTPUT_DIR = 'temp/cocoage-morphing-progression'

// Информация о прогрессии
const PROGRESSION_INFO = [
  {
    title: 'Естественная красота → Базовый уход',
    description: '🌱 От натуральной красоты к первому уходу с COCOAGE',
    emoji: '🌸',
  },
  {
    title: 'Базовый уход → Дневной макияж',
    description: '☀️ Переход к легкому дневному образу',
    emoji: '✨',
  },
  {
    title: 'Дневной макияж → Вечерний образ',
    description: '🌅 Трансформация в элегантный вечерний стиль',
    emoji: '💫',
  },
  {
    title: 'Вечерний образ → Роскошный финал',
    description: '👑 Финальное превращение в роскошную богиню',
    emoji: '💎',
  },
]

async function sendCocoageMorphingProgression() {
  try {
    console.log('📤 ОТПРАВКА COCOAGE МОРФИНГ ПРОГРЕССИИ КЛИЕНТУ')
    console.log('='.repeat(55))

    // Проверяем наличие роликов
    if (!fs.existsSync(OUTPUT_DIR)) {
      throw new Error(`Директория с роликами не найдена: ${OUTPUT_DIR}`)
    }

    const videoFiles = fs
      .readdirSync(OUTPUT_DIR)
      .filter(file => file.includes('with_music.mp4'))
      .sort()

    if (videoFiles.length === 0) {
      throw new Error('Не найдено роликов с музыкой для отправки')
    }

    console.log(`🎬 Найдено роликов для отправки: ${videoFiles.length}`)

    // Инициализируем бота
    const bot = new Telegraf(BOT_TOKEN)

    // Отправляем вводное сообщение
    await bot.telegram.sendMessage(
      CLIENT_CHAT_ID,
      `🌸 COCOAGE МОРФИНГ ПРОГРЕССИЯ ГОТОВА!\n\n` +
        `✨ Создана серия из ${videoFiles.length} связанных роликов\n` +
        `🎵 Каждый ролик синхронизирован с музыкой The Weeknd\n` +
        `🔗 Плавная прогрессия: каждый ролик начинается с финала предыдущего\n\n` +
        `📱 Каждый ролик показывает этап косметической трансформации COCOAGE:`
    )

    // Отправляем каждый ролик с описанием
    for (let i = 0; i < videoFiles.length; i++) {
      const videoFile = videoFiles[i]
      const videoPath = path.join(OUTPUT_DIR, videoFile)
      const progression = PROGRESSION_INFO[i]

      if (!fs.existsSync(videoPath)) {
        console.log(`⚠️ Ролик не найден: ${videoPath}`)
        continue
      }

      const stats = fs.statSync(videoPath)
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)

      console.log(`\n📤 Отправляем ролик ${i + 1}/${videoFiles.length}:`)
      console.log(`   📁 ${videoFile}`)
      console.log(`   📊 ${sizeMB}MB`)
      console.log(`   🎯 ${progression.title}`)

      try {
        const videoBuffer = fs.readFileSync(videoPath)

        await bot.telegram.sendVideo(
          CLIENT_CHAT_ID,
          {
            source: videoBuffer,
            filename: `COCOAGE-Morph-${i + 1}-${Date.now()}.mp4`,
          },
          {
            caption:
              `${progression.emoji} COCOAGE МОРФИНГ ${i + 1}/4\n\n` +
              `🎯 ${progression.title}\n` +
              `📝 ${progression.description}\n\n` +
              `⏱️ Длительность: 4 секунды\n` +
              `📊 Размер: ${sizeMB}MB\n` +
              `🎵 Музыка: The Weeknd - Low Life (синхро: ${i * 4}с)\n\n` +
              `✨ Созданы с помощью FFmpeg морфинг технологии`,
            parse_mode: 'HTML',
          }
        )

        console.log(`   ✅ Ролик ${i + 1} отправлен успешно`)

        // Небольшая пауза между отправками
        if (i < videoFiles.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
      } catch (sendError) {
        console.error(
          `   ❌ Ошибка отправки ролика ${i + 1}:`,
          sendError.message
        )
      }
    }

    // Отправляем финальное сообщение
    await bot.telegram.sendMessage(
      CLIENT_CHAT_ID,
      `🎉 COCOAGE МОРФИНГ ПРОГРЕССИЯ ЗАВЕРШЕНА!\n\n` +
        `📊 Отправлено роликов: ${videoFiles.length}\n` +
        `⏱️ Общая длительность: ${videoFiles.length * 4} секунд\n` +
        `🔗 Логика связи: последний кадр каждого ролика = первый кадр следующего\n\n` +
        `💫 Результат: Полная трансформация красоты от естественности до роскоши!\n\n` +
        `🎬 Технологии: FFmpeg морфинг + The Weeknd синхронизация\n` +
        `🌸 Бренд: COCOAGE косметическая линия`
    )

    console.log('\n🎉 ВСЕ РОЛИКИ ОТПРАВЛЕНЫ КЛИЕНТУ!')

    // Подсчет общей статистики
    let totalSize = 0
    videoFiles.forEach(file => {
      const filePath = path.join(OUTPUT_DIR, file)
      if (fs.existsSync(filePath)) {
        totalSize += fs.statSync(filePath).size
      }
    })

    const totalSizeMB = (totalSize / (1024 * 1024)).toFixed(2)
    console.log(`📈 Общий объем отправленных данных: ${totalSizeMB}MB`)

    return {
      success: true,
      videosSent: videoFiles.length,
      totalSize: `${totalSizeMB}MB`,
      outputDir: OUTPUT_DIR,
    }
  } catch (error) {
    console.error('❌ ОШИБКА ОТПРАВКИ COCOAGE РОЛИКОВ:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запуск
console.log('🚀 ОТПРАВКА COCOAGE МОРФИНГ ПРОГРЕССИИ')
console.log('4 связанных ролика косметической трансформации')

sendCocoageMorphingProgression()
  .then(result => {
    if (result.success) {
      console.log('\n✅ ОТПРАВКА ЗАВЕРШЕНА!')
      console.log(`🎬 Роликов отправлено: ${result.videosSent}`)
      console.log(`📊 Общий размер: ${result.totalSize}`)
      console.log(`📁 Исходная папка: ${result.outputDir}`)
    } else {
      console.log(`\n❌ ОШИБКА ОТПРАВКИ: ${result.error}`)
    }
  })
  .catch(error => {
    console.error('\n💥 КРИТИЧЕСКАЯ ОШИБКА ОТПРАВКИ:', error)
  })
