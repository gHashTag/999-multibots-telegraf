#!/usr/bin/env node

/**
 * 🔄 COCOAGE LOOP SYSTEM: Создание замкнутого цикла AI-видео
 *
 * Логика:
 * Video 1: coco01.jpeg → coco02.jpeg (Девушка 1 → Девушка 2)
 * Video 2: coco02.jpeg → coco01.jpeg (Девушка 2 → Девушка 1)
 *
 * Результат: Бесконечный loop без разрывов! 🌟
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
const OUTPUT_DIR = 'temp/cocoage-loop-system'
const COCOAGE_MUSIC = path.join(
  COCOAGE_DIR,
  'daeneilo   - the weeknd   future - low life (slowed).MP3'
)

// COCOAGE изображения для LOOP
const COCO_01 = path.join(COCOAGE_DIR, 'coco01.jpeg')
const COCO_02 = path.join(COCOAGE_DIR, 'coco02.jpeg')

// Создаем директорию для вывода
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })
}

// Функция для конвертации изображения в base64
function imageToBase64(imagePath) {
  const imageBuffer = fs.readFileSync(imagePath)
  const mimeType =
    path.extname(imagePath) === '.png' ? 'image/png' : 'image/jpeg'
  return `data:${mimeType};base64,${imageBuffer.toString('base64')}`
}

// Функция для создания AI-видео через Kling v1.6 Pro
async function createKlingVideo(startImage, endImage, outputPath, description) {
  console.log(`🎬 Создаю AI-видео: ${description}`)

  try {
    const prediction = await replicate.run('kwaivgi/kling-v1.6-pro', {
      input: {
        prompt: `Beautiful woman transformation, smooth transition, elegant makeup evolution, professional commercial style`,
        start_image: startImage,
        end_image: endImage,
        duration: 5, // 5 секунд
        prompt_optimizer: true,
        cfg_scale: 0.5,
      },
    })

    if (prediction && typeof prediction === 'string') {
      // Скачиваем видео
      console.log(`📥 Скачиваю видео: ${prediction}`)
      const response = await fetch(prediction)
      const buffer = await response.arrayBuffer()

      fs.writeFileSync(outputPath, Buffer.from(buffer))
      console.log(`✅ Видео сохранено: ${outputPath}`)
      return true
    } else {
      console.error('❌ Неожиданный формат ответа от Replicate:', prediction)
      return false
    }
  } catch (error) {
    console.error(`❌ Ошибка создания видео:`, error)
    return false
  }
}

// Функция для добавления музыки к видео
async function addMusicToVideo(
  videoPath,
  musicPath,
  outputPath,
  startTime = 0,
  duration = 5
) {
  const command = [
    'ffmpeg',
    '-i',
    `"${videoPath}"`,
    '-i',
    `"${musicPath}"`,
    '-filter_complex',
    `"[1:a]atrim=start=${startTime}:duration=${duration},asetpts=PTS-STARTPTS,volume=0.7[audio];[0:v]scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black[video]"`,
    '-map',
    '"[video]"',
    '-map',
    '"[audio]"',
    '-c:v',
    'libx264',
    '-c:a',
    'aac',
    '-shortest',
    '-y',
    `"${outputPath}"`,
  ].join(' ')

  console.log(`🎵 Добавляю музыку к видео...`)
  execSync(command, { stdio: 'inherit' })
  console.log(`✅ Музыка добавлена: ${outputPath}`)
}

// Основная функция
async function createCocoageLoopSystem() {
  console.log('🔄 COCOAGE LOOP SYSTEM - Создание замкнутого цикла!')
  console.log('════════════════════════════════════════════════')

  try {
    // Конвертируем изображения в base64
    console.log('📸 Конвертирую COCOAGE изображения в base64...')
    const coco01Base64 = imageToBase64(COCO_01)
    const coco02Base64 = imageToBase64(COCO_02)

    // Массив видео для создания
    const loopVideos = [
      {
        id: 'loop_1',
        title: 'Loop Video 1',
        description: 'coco01.jpeg → coco02.jpeg (Девушка 1 → Девушка 2)',
        startImage: coco01Base64,
        endImage: coco02Base64,
        musicStart: 0,
      },
      {
        id: 'loop_2',
        title: 'Loop Video 2',
        description: 'coco02.jpeg → coco01.jpeg (Девушка 2 → Девушка 1)',
        startImage: coco02Base64,
        endImage: coco01Base64,
        musicStart: 5,
      },
    ]

    // Создаем каждое видео
    for (let i = 0; i < loopVideos.length; i++) {
      const video = loopVideos[i]
      const videoPath = path.join(OUTPUT_DIR, `${video.id}.mp4`)
      const videoWithMusicPath = path.join(
        OUTPUT_DIR,
        `${video.id}_with_music.mp4`
      )

      console.log(`\n🎬 ${i + 1}/${loopVideos.length}: ${video.title}`)
      console.log(`📝 ${video.description}`)

      // Создаем AI-видео
      const success = await createKlingVideo(
        video.startImage,
        video.endImage,
        videoPath,
        video.description
      )

      if (success) {
        // Добавляем музыку
        await addMusicToVideo(
          videoPath,
          COCOAGE_MUSIC,
          videoWithMusicPath,
          video.musicStart,
          5
        )

        // Получаем размер файла
        const stats = fs.statSync(videoWithMusicPath)
        const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2)

        console.log(`✅ ${video.title} создано! Размер: ${fileSizeMB}MB`)
      } else {
        console.error(`❌ Ошибка создания ${video.title}`)
      }
    }

    // Показываем результаты
    console.log('\n🎉 COCOAGE LOOP SYSTEM создан!')
    console.log('════════════════════════════════════════════════')

    const files = fs.readdirSync(OUTPUT_DIR)
    let totalSize = 0

    files.forEach(file => {
      const filePath = path.join(OUTPUT_DIR, file)
      const stats = fs.statSync(filePath)
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)
      totalSize += stats.size
      console.log(`📁 ${file} - ${sizeMB}MB`)
    })

    const totalSizeMB = (totalSize / (1024 * 1024)).toFixed(2)
    console.log(`\n💎 Общий размер: ${totalSizeMB}MB`)
    console.log(`🔄 LOOP логика: Video 1 → Video 2 → Video 1 → ∞`)
  } catch (error) {
    console.error('❌ Ошибка в createCocoageLoopSystem:', error)
  }
}

// Запускаем создание
createCocoageLoopSystem()
