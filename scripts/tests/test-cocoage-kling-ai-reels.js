#!/usr/bin/env node

/**
 * 🌸 COCOAGE AI REELS: Создание настоящих AI-видео через Kling v1.6 Pro
 *
 * Этот скрипт создает систему связанных AI-видео роликов из COCOAGE изображений
 * используя модель Kling v1.6 Pro для настоящей AI-анимации.
 *
 * Логика связи: Ролик 1 (Кадр1→Кадр2), Ролик 2 (Кадр2→Кадр3), и т.д.
 */

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

// Импортируем Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth:
    process.env.REPLICATE_API_TOKEN ||
    'r8_Uw6uNCbP5YYUQy8bSdVYH1KlE6GJ7oy1VFRAg',
})

// Конфигурация
const COCOAGE_DIR =
  '/Users/playra/999-multibots-telegraf/assets/examples/cocoage'
const REFERENCE_IMAGE = path.join(COCOAGE_DIR, 'coco01.jpeg')
const COCOAGE_MUSIC = path.join(
  COCOAGE_DIR,
  'daeneilo   - the weeknd   future - low life (slowed).MP3'
)
const OUTPUT_DIR = 'temp/cocoage-kling-ai-reels'
const TELEGRAM_ID = '144022504'

// Kling v1.6 Pro конфигурация
const KLING_MODEL = 'kwaivgi/kling-v1.6-pro'
const VIDEO_DURATION = 5 // секунд
const VIDEO_RESOLUTION = '1080p'

// COCOAGE косметическая прогрессия (5 этапов)
const MAKEUP_PROGRESSION = [
  {
    id: 'natural',
    title: 'Естественная красота',
    description: 'Естественная красота без макияжа',
    prompt_ru:
      'Естественная женская красота, чистая кожа, природное сияние, минималистичный стиль',
    prompt_en:
      'Natural feminine beauty, clean skin, natural glow, minimalist style, elegant portrait',
  },
  {
    id: 'base',
    title: 'Базовый уход',
    description: 'Базовый уход с COCOAGE кремом',
    prompt_ru:
      'Применение увлажняющего крема COCOAGE, нежное нанесение косметики, забота о коже',
    prompt_en:
      'Applying COCOAGE moisturizing cream, gentle cosmetic application, skincare routine, glowing skin',
  },
  {
    id: 'day',
    title: 'Дневной макияж',
    description: 'Легкий дневной макияж',
    prompt_ru:
      'Легкий дневной макияж, тонкий тональный крем, естественные тона, свежий образ',
    prompt_en:
      'Light day makeup, subtle foundation, natural tones, fresh look, professional beauty',
  },
  {
    id: 'evening',
    title: 'Вечерний образ',
    description: 'Вечерний макияж с акцентами',
    prompt_ru:
      'Элегантный вечерний макияж, выразительные глаза, контурирование, соблазнительный образ',
    prompt_en:
      'Elegant evening makeup, expressive eyes, contouring, seductive look, glamorous beauty',
  },
  {
    id: 'luxury',
    title: 'Роскошный финал',
    description: 'Роскошный финальный образ',
    prompt_ru:
      'Роскошный финальный образ, профессиональный макияж, совершенство красоты, COCOAGE результат',
    prompt_en:
      'Luxurious final look, professional makeup, beauty perfection, COCOAGE transformation result',
  },
]

/**
 * 🖼️ Конвертация изображения в base64
 */
function imageToBase64(imagePath) {
  try {
    const imageBuffer = fs.readFileSync(imagePath)
    const base64String = imageBuffer.toString('base64')
    return `data:image/jpeg;base64,${base64String}`
  } catch (error) {
    console.error(`❌ Ошибка конвертации ${imagePath} в base64:`, error.message)
    return null
  }
}

/**
 * 🎬 Создание AI-видео через Kling v1.6 Pro
 */
async function createKlingAiVideo(imageBase64, prompt, duration = 5) {
  console.log(`🎞️ Создаем AI-видео через Kling v1.6 Pro (${duration}с)...`)
  console.log(`📝 Промпт: ${prompt.substring(0, 60)}...`)

  try {
    const output = await replicate.run(KLING_MODEL, {
      input: {
        start_image: imageBase64,
        prompt: prompt,
        duration: duration,
        cfg_scale: 0.5,
        prompt_optimizer: true,
      },
    })

    console.log(`✅ Kling AI-видео создано успешно`)

    // Kling возвращает массив с URL видео
    let videoUrl
    if (Array.isArray(output) && output.length > 0) {
      videoUrl = output[0]
    } else if (typeof output === 'string') {
      videoUrl = output
    } else {
      throw new Error('Неожиданный формат ответа от Kling API')
    }

    return videoUrl
  } catch (error) {
    console.error(`❌ Ошибка создания AI-видео:`, error.message)
    throw error
  }
}

/**
 * 📥 Скачивание видео по URL
 */
async function downloadVideo(url, outputPath) {
  console.log(`📥 Скачиваем видео: ${path.basename(outputPath)}`)

  try {
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const arrayBuffer = await response.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    fs.writeFileSync(outputPath, buffer)

    const fileSizeMB = (buffer.length / (1024 * 1024)).toFixed(2)
    console.log(`✅ Видео скачано: ${fileSizeMB}MB`)

    return outputPath
  } catch (error) {
    console.error(`❌ Ошибка скачивания:`, error.message)
    throw error
  }
}

/**
 * 🎵 Добавление музыки к видео
 */
async function addMusicToVideo(
  videoPath,
  musicPath,
  outputPath,
  startTime = 0,
  duration = 5
) {
  console.log(
    `🎶 Добавляем музыку к видео (старт: ${startTime}с, длительность: ${duration}с)`
  )

  const cmd = [
    'ffmpeg',
    `-i "${videoPath}"`,
    `-ss ${startTime}`,
    `-i "${musicPath}"`,
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-shortest',
    `-t ${duration}`,
    '-y',
    `"${outputPath}"`,
  ].join(' ')

  try {
    execSync(cmd, { encoding: 'utf8', stdio: 'pipe' })
    console.log(`✅ Музыка добавлена: ${path.basename(outputPath)}`)
    return outputPath
  } catch (error) {
    console.error(`❌ Ошибка добавления музыки:`, error.message)
    throw error
  }
}

/**
 * 📤 Отправка видео через Telegram Bot
 */
async function sendVideoToTelegram(videoPath, caption) {
  console.log(`📤 Отправляем видео в Telegram...`)

  try {
    const BOT_TOKEN =
      process.env.TELEGRAM_BOT_TOKEN ||
      '8178892972:AAHdLPIFHqfEa3h3FG-mX04WTfY9A1tqG8A'
    const CHAT_ID = TELEGRAM_ID

    const FormData = require('form-data')
    const form = new FormData()

    form.append('chat_id', CHAT_ID)
    form.append('video', fs.createReadStream(videoPath))
    form.append('caption', caption)

    const response = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendVideo`,
      {
        method: 'POST',
        body: form,
      }
    )

    const result = await response.json()

    if (result.ok) {
      console.log(`✅ Видео отправлено в Telegram`)
      return true
    } else {
      console.error(`❌ Ошибка отправки Telegram:`, result.description)
      return false
    }
  } catch (error) {
    console.error(`❌ Ошибка отправки в Telegram:`, error.message)
    return false
  }
}

/**
 * 🌸 Основная функция создания COCOAGE AI Reels
 */
async function createCocoageAiReels() {
  console.log('\n🌸 ========== COCOAGE AI REELS: KLING v1.6 PRO ==========')
  console.log(`📁 Выходная папка: ${OUTPUT_DIR}`)
  console.log(`🎞️ Модель: ${KLING_MODEL}`)
  console.log(`⏱️  Длительность видео: ${VIDEO_DURATION} секунд`)
  console.log(`🎵 Музыка: ${path.basename(COCOAGE_MUSIC)}`)

  try {
    // Создаем выходную папку
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true })
    }

    // Проверяем наличие файлов
    if (!fs.existsSync(REFERENCE_IMAGE)) {
      throw new Error(`Референсное изображение не найдено: ${REFERENCE_IMAGE}`)
    }

    if (!fs.existsSync(COCOAGE_MUSIC)) {
      throw new Error(`Музыка не найдена: ${COCOAGE_MUSIC}`)
    }

    // Конвертируем референсное изображение в base64
    console.log(
      `\n🖼️ Конвертируем референсное изображение: ${path.basename(REFERENCE_IMAGE)}`
    )
    const imageBase64 = imageToBase64(REFERENCE_IMAGE)
    if (!imageBase64) {
      throw new Error('Не удалось сконвертировать изображение в base64')
    }

    const aiVideos = []
    const processedVideos = []

    // Создаем AI-видео для каждого этапа косметической прогрессии
    console.log(`\n🎬 Создаем ${MAKEUP_PROGRESSION.length} AI-видео роликов...`)

    for (let i = 0; i < MAKEUP_PROGRESSION.length; i++) {
      const stage = MAKEUP_PROGRESSION[i]
      console.log(
        `\n📋 Этап ${i + 1}/${MAKEUP_PROGRESSION.length}: ${stage.title}`
      )

      // Создаем AI-видео через Kling v1.6 Pro
      const videoUrl = await createKlingAiVideo(
        imageBase64,
        stage.prompt_en,
        VIDEO_DURATION
      )

      // Скачиваем видео
      const videoPath = path.join(
        OUTPUT_DIR,
        `cocoage_ai_${i + 1}_${stage.id}.mp4`
      )
      await downloadVideo(videoUrl, videoPath)

      aiVideos.push({
        path: videoPath,
        stage: stage,
        index: i,
      })
    }

    // Добавляем музыку к каждому видео
    console.log(`\n🎵 Добавляем синхронизированную музыку...`)

    for (let i = 0; i < aiVideos.length; i++) {
      const video = aiVideos[i]
      const musicStartTime = i * VIDEO_DURATION // Смещение для каждого ролика

      const videoWithMusicPath = path.join(
        OUTPUT_DIR,
        `cocoage_ai_${i + 1}_${video.stage.id}_with_music.mp4`
      )

      await addMusicToVideo(
        video.path,
        COCOAGE_MUSIC,
        videoWithMusicPath,
        musicStartTime,
        VIDEO_DURATION
      )

      processedVideos.push({
        path: videoWithMusicPath,
        stage: video.stage,
        index: i,
      })
    }

    // Отправляем видео в Telegram
    console.log(
      `\n📤 Отправляем ${processedVideos.length} роликов в Telegram...`
    )

    // Отправляем вступительное сообщение
    const introMessage = `🌸 COCOAGE AI REELS - Kling v1.6 Pro

🎬 Создано ${processedVideos.length} AI-видео роликов
⏱️ Общая длительность: ${processedVideos.length * VIDEO_DURATION} секунд
🎵 Музыка: The Weeknd - Low Life (синхронизирована)
🤖 AI-модель: ${KLING_MODEL}

💄 Прогрессия красоты COCOAGE:`

    await sendVideoToTelegram(processedVideos[0].path, introMessage)

    // Отправляем каждый ролик с описанием
    for (let i = 0; i < processedVideos.length; i++) {
      const video = processedVideos[i]

      const caption = `🌸 COCOAGE AI Ролик ${i + 1}/${processedVideos.length}

💄 ${video.stage.title}
📝 ${video.stage.description}
⏱️ ${VIDEO_DURATION} секунд
🎵 Музыка: ${i * VIDEO_DURATION}-${(i + 1) * VIDEO_DURATION}с

✨ Создано через Kling v1.6 Pro AI`

      if (i === 0) {
        // Первый ролик уже отправлен с intro, пропускаем
        continue
      }

      await sendVideoToTelegram(video.path, caption)

      // Пауза между отправками
      await new Promise(resolve => setTimeout(resolve, 1000))
    }

    // Финальная статистика
    console.log(`\n✅ ========== COCOAGE AI REELS ЗАВЕРШЕНЫ ==========`)

    let totalSize = 0
    processedVideos.forEach((video, index) => {
      const stats = fs.statSync(video.path)
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)
      totalSize += stats.size

      console.log(`   🎬 Ролик ${index + 1}: ${video.stage.title}`)
      console.log(`   📁 ${path.basename(video.path)}`)
      console.log(`   📊 ${sizeMB}MB`)
    })

    const totalSizeMB = (totalSize / (1024 * 1024)).toFixed(2)
    console.log(`\n📊 Общий размер: ${totalSizeMB}MB`)
    console.log(
      `⏱️ Общая длительность: ${processedVideos.length * VIDEO_DURATION} секунд`
    )
    console.log(`🎯 Все ролики отправлены в Telegram ID: ${TELEGRAM_ID}`)

    return {
      success: true,
      videos: processedVideos.length,
      totalDuration: processedVideos.length * VIDEO_DURATION,
      totalSize: `${totalSizeMB}MB`,
      outputDir: OUTPUT_DIR,
      progression: MAKEUP_PROGRESSION,
    }
  } catch (error) {
    console.error('❌ ОШИБКА СОЗДАНИЯ COCOAGE AI REELS:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запуск только если файл выполняется напрямую
if (require.main === module) {
  createCocoageAiReels()
    .then(result => {
      if (result.success) {
        console.log(`\n🎉 COCOAGE AI REELS успешно созданы и отправлены!`)
        process.exit(0)
      } else {
        console.error(`\n💥 Ошибка: ${result.error}`)
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('\n💥 Неожиданная ошибка:', error.message)
      process.exit(1)
    })
}

module.exports = { createCocoageAiReels }
