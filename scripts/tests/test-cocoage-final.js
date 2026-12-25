const fs = require('fs')
const path = require('path')
const { exec } = require('child_process')
const { promisify } = require('util')
const { Telegraf } = require('telegraf')

// Загружаем переменные окружения
require('dotenv').config()

const execAsync = promisify(exec)

/**
 * 🕉️ ФИНАЛЬНАЯ СКЛЕЙКА COCOAGE AI-ВИДЕО С МУЗЫКОЙ И ОТПРАВКА КЛИЕНТУ
 * Создаем и отправляем финальный COCOAGE ролик
 */

async function createAndSendCocoageFinalVideo() {
  try {
    console.log('🎬 СОЗДАНИЕ И ОТПРАВКА ФИНАЛЬНОГО COCOAGE РОЛИКА!')
    console.log(
      '================================================================'
    )

    // Путь к созданным COCOAGE AI-видео
    const videoDir = 'temp/cocoage-ai-videos'
    const videoFiles = fs
      .readdirSync(videoDir)
      .filter(file => file.endsWith('.mp4'))

    if (videoFiles.length === 0) {
      throw new Error('Не найдено AI-видео для склейки')
    }

    console.log(`📹 Найдено AI-видео для склейки: ${videoFiles.length}`)
    videoFiles.forEach((file, index) => {
      const filePath = path.join(videoDir, file)
      const stats = fs.statSync(filePath)
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)
      console.log(`${index + 1}. ${file} (${sizeMB}MB)`)
    })

    // Путь к COCOAGE музыке
    const cocoageMusic =
      '/Users/playra/999-multibots-telegraf/assets/examples/cocoage/daeneilo   - the weeknd   future - low life (slowed).MP3'

    // Проверяем, что музыка существует
    if (!fs.existsSync(cocoageMusic)) {
      throw new Error(`COCOAGE музыка не найдена: ${cocoageMusic}`)
    }

    const musicStats = fs.statSync(cocoageMusic)
    const musicSizeMB = (musicStats.size / (1024 * 1024)).toFixed(2)
    console.log(`🎵 COCOAGE музыка найдена: ${musicSizeMB}MB`)

    // Создаем временный concat файл для FFmpeg
    const concatFilePath = path.join(videoDir, 'concat_list.txt')
    const concatContent = videoFiles
      .map(file => `file '${path.resolve(videoDir, file)}'`)
      .join('\n')

    fs.writeFileSync(concatFilePath, concatContent)
    console.log(`📝 Создан concat файл: ${videoFiles.length} видео`)

    // Создаем финальный путь
    const timestamp = Date.now()
    const finalVideoPath = `temp/COCOAGE-AI-REELS-FINAL-${timestamp}.mp4`

    // FFmpeg команда для склейки видео с музыкой
    const ffmpegCommand = [
      'ffmpeg',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatFilePath,
      '-i',
      `"${cocoageMusic}"`,
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-shortest',
      '-y',
      finalVideoPath,
    ].join(' ')

    console.log('🔧 Выполняем склейку с музыкой...')
    console.log(`FFmpeg: ${ffmpegCommand.substring(0, 100)}...`)

    const { stdout, stderr } = await execAsync(ffmpegCommand)

    // Проверяем результат
    if (!fs.existsSync(finalVideoPath)) {
      throw new Error('Финальное видео не было создано')
    }

    const finalStats = fs.statSync(finalVideoPath)
    const finalSizeMB = (finalStats.size / (1024 * 1024)).toFixed(2)

    console.log('✅ COCOAGE РОЛИК СОЗДАН!')
    console.log(`📁 Путь: ${finalVideoPath}`)
    console.log(`📊 Размер: ${finalSizeMB}MB`)
    console.log(`🎞️ Исходных видео: ${videoFiles.length}`)

    // Отправляем клиенту в Telegram
    console.log('📤 ОТПРАВЛЯЕМ ФИНАЛЬНЫЙ COCOAGE РОЛИК КЛИЕНТУ...')

    const bot = new Telegraf(process.env.BOT_TOKEN_1)
    const CLIENT_CHAT_ID = 144022504 // ID клиента COCOAGE

    // Читаем видео как Buffer
    const videoBuffer = fs.readFileSync(finalVideoPath)

    // Отправляем видео клиенту
    await bot.telegram.sendVideo(
      CLIENT_CHAT_ID,
      {
        source: videoBuffer,
        filename: `COCOAGE-AI-REELS-${timestamp}.mp4`,
      },
      {
        caption: `🎬 COCOAGE AI REELS ГОТОВ!\n\n✨ Создано с помощью ByteDance Seedance-1-Pro\n🎵 Музыка: The Weeknd - Low Life (slowed)\n📊 Размер: ${finalSizeMB}MB\n🎞️ Длительность: ~${videoFiles.length * 5} секунд\n\n💫 Ваши изображения превращены в кинематографическое AI-видео!`,
      }
    )

    console.log('✅ COCOAGE РОЛИК ОТПРАВЛЕН КЛИЕНТУ!')

    // Очищаем временные файлы
    console.log('🧹 Очищаем временные файлы...')
    fs.unlinkSync(concatFilePath)

    return {
      success: true,
      finalVideoPath: finalVideoPath,
      fileSize: `${finalSizeMB}MB`,
      videoCount: videoFiles.length,
      clientSent: true,
    }
  } catch (error) {
    console.error('❌ ОШИБКА СОЗДАНИЯ/ОТПРАВКИ COCOAGE РОЛИКА:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запускаем
createAndSendCocoageFinalVideo()
  .then(result => {
    if (result.success) {
      console.log('\n🚀 ЗАДАЧА ПОЛНОСТЬЮ ВЫПОЛНЕНА!')
      console.log('🎉 COCOAGE AI REELS СОЗДАН И ДОСТАВЛЕН КЛИЕНТУ!')
      console.log(
        `📊 Статистика: ${result.videoCount} AI-видео, ${result.fileSize}`
      )
    } else {
      console.log('\n💥 ЗАДАЧА ПРОВАЛЕНА:', result.error)
    }
  })
  .catch(error => {
    console.error('💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
