/**
 * 🌸 COCOAGE МОРФИНГ ПРОГРЕССИЯ: УПРОЩЕННАЯ ВЕРСИЯ
 *
 * Использует простую склейку вместо сложного блендинга
 * Логика остается той же: каждый следующий ролик начинается с последнего кадра предыдущего
 */

const fs = require('fs')
const path = require('path')
const { exec } = require('child_process')
const { promisify } = require('util')

const execAsync = promisify(exec)

// Конфигурация
const COCOAGE_DIR =
  '/Users/playra/999-multibots-telegraf/assets/examples/cocoage'
const REFERENCE_IMAGE = path.join(COCOAGE_DIR, 'coco01.jpeg')
const COCOAGE_MUSIC = path.join(
  COCOAGE_DIR,
  'daeneilo   - the weeknd   future - low life (slowed).MP3'
)
const OUTPUT_DIR = 'temp/cocoage-morphing-simple'
const TELEGRAM_ID = '144022504'

// Промпты для 5 кадров косметической прогрессии
const MAKEUP_PROGRESSION = [
  {
    id: 'natural',
    title: 'Естественная красота',
    description: 'Естественная красота без макияжа',
  },
  {
    id: 'base',
    title: 'Базовый уход',
    description: 'Базовый уход с COCOAGE кремом',
  },
  {
    id: 'day',
    title: 'Дневной макияж',
    description: 'Легкий дневной макияж',
  },
  {
    id: 'evening',
    title: 'Вечерний образ',
    description: 'Вечерний макияж с акцентами',
  },
  {
    id: 'luxury',
    title: 'Роскошный финал',
    description: 'Роскошный финальный образ',
  },
]

/**
 * Создание простого морфинг видео (crossfade между кадрами)
 */
async function createSimpleMorphingVideo(
  fromFrame,
  toFrame,
  outputPath,
  duration = 4
) {
  console.log(
    `🎬 Создаем морфинг: ${path.basename(fromFrame)} → ${path.basename(toFrame)}`
  )

  // Создаем временный файл со списком кадров
  const tempDir = path.dirname(outputPath)
  const listFile = path.join(tempDir, `list_${Date.now()}.txt`)

  // Каждый кадр показываем половину времени с перекрытием
  const frameDuration = duration / 2

  const listContent = [
    `file '${path.resolve(fromFrame)}'`,
    `duration ${frameDuration}`,
    `file '${path.resolve(toFrame)}'`,
    `duration ${frameDuration}`,
    `file '${path.resolve(toFrame)}'`, // Финальный кадр
  ].join('\n')

  fs.writeFileSync(listFile, listContent)

  const ffmpegCommand = [
    'ffmpeg',
    '-f',
    'concat',
    '-safe',
    '0',
    `-i "${listFile}"`,
    '-vf',
    '"scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black"',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-r',
    '30',
    '-t',
    duration.toString(),
    '-y',
    `"${outputPath}"`,
  ].join(' ')

  console.log(`🔧 FFmpeg: ${ffmpegCommand}`)
  await execAsync(ffmpegCommand)

  // Удаляем временный файл
  fs.unlinkSync(listFile)

  if (!fs.existsSync(outputPath)) {
    throw new Error(`Морфинг видео не создано: ${outputPath}`)
  }

  const stats = fs.statSync(outputPath)
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)
  console.log(`✅ Морфинг видео создано: ${sizeMB}MB`)
}

/**
 * Добавление музыки к видео
 */
async function addMusicToVideo(
  videoPath,
  musicPath,
  outputPath,
  startTime = 0,
  duration = 4
) {
  const cmd = [
    'ffmpeg',
    `-ss ${startTime}`,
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

  await execAsync(cmd)
}

/**
 * ГЛАВНАЯ ФУНКЦИЯ: Создание упрощенной COCOAGE морфинг прогрессии
 */
async function createSimpleCocoageMorphing() {
  try {
    console.log('🌸 ЗАПУСК УПРОЩЕННОЙ COCOAGE МОРФИНГ ПРОГРЕССИИ!')
    console.log('='.repeat(60))

    // Проверяем исходные файлы
    if (!fs.existsSync(REFERENCE_IMAGE)) {
      throw new Error(`Референсное изображение не найдено: ${REFERENCE_IMAGE}`)
    }

    if (!fs.existsSync(COCOAGE_MUSIC)) {
      throw new Error(`COCOAGE музыка не найдена: ${COCOAGE_MUSIC}`)
    }

    console.log(`📸 Референсное изображение: ${path.basename(REFERENCE_IMAGE)}`)
    console.log(`🎵 COCOAGE музыка: ${path.basename(COCOAGE_MUSIC)}`)

    // Создаем выходную директорию
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true })
    }

    console.log(`📁 Выходная директория: ${OUTPUT_DIR}`)

    // ШАГ 1: Создаем 5 кадров (пока используем референсное изображение)
    console.log('\n🎨 ШАГ 1: Подготовка 5 кадров косметической прогрессии')
    console.log('-'.repeat(50))

    const framesPaths = []
    for (let i = 0; i < MAKEUP_PROGRESSION.length; i++) {
      const frameData = MAKEUP_PROGRESSION[i]
      const framePath = path.join(
        OUTPUT_DIR,
        `frame_${i + 1}_${frameData.id}.jpeg`
      )

      // Копируем референсное изображение
      fs.copyFileSync(REFERENCE_IMAGE, framePath)
      framesPaths.push(framePath)

      console.log(
        `✅ Кадр ${i + 1}: ${frameData.title} → ${path.basename(framePath)}`
      )
    }

    // ШАГ 2: Создаем 4 морфинг ролика
    console.log('\n🎬 ШАГ 2: Создание 4 связанных морфинг роликов')
    console.log('-'.repeat(50))

    const morphingVideos = []
    const videoDuration = 4 // секунды

    for (let i = 0; i < framesPaths.length - 1; i++) {
      const fromFrame = framesPaths[i]
      const toFrame = framesPaths[i + 1]
      const videoPath = path.join(OUTPUT_DIR, `cocoage_morph_${i + 1}.mp4`)

      console.log(
        `\n🎞️ Ролик ${i + 1}/4: ${MAKEUP_PROGRESSION[i].title} → ${MAKEUP_PROGRESSION[i + 1].title}`
      )

      await createSimpleMorphingVideo(
        fromFrame,
        toFrame,
        videoPath,
        videoDuration
      )
      morphingVideos.push(videoPath)
    }

    // ШАГ 3: Добавляем COCOAGE музыку
    console.log('\n🎵 ШАГ 3: Добавление COCOAGE музыки к роликам')
    console.log('-'.repeat(50))

    const finalVideos = []

    for (let i = 0; i < morphingVideos.length; i++) {
      const videoPath = morphingVideos[i]
      const videoWithMusicPath = path.join(
        OUTPUT_DIR,
        `cocoage_morph_${i + 1}_with_music.mp4`
      )

      // Синхронизируем музыку
      const musicStartTime = i * videoDuration

      console.log(
        `🎶 Добавляем музыку к ролику ${i + 1} (старт: ${musicStartTime}с)`
      )

      await addMusicToVideo(
        videoPath,
        COCOAGE_MUSIC,
        videoWithMusicPath,
        musicStartTime,
        videoDuration
      )

      finalVideos.push(videoWithMusicPath)

      const stats = fs.statSync(videoWithMusicPath)
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)
      console.log(`✅ Ролик ${i + 1} с музыкой готов: ${sizeMB}MB`)
    }

    // ШАГ 4: Результаты
    console.log('\n🎉 РЕЗУЛЬТАТЫ УПРОЩЕННОЙ COCOAGE МОРФИНГ ПРОГРЕССИИ')
    console.log('='.repeat(60))

    console.log(`📊 Создано кадров: ${framesPaths.length}`)
    console.log(`🎬 Создано роликов: ${finalVideos.length}`)
    console.log(
      `⏱️  Общая длительность: ${finalVideos.length * videoDuration} секунд`
    )

    let totalSize = 0
    finalVideos.forEach((video, index) => {
      const stats = fs.statSync(video)
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)
      totalSize += stats.size

      console.log(`\n🎞️ Ролик ${index + 1}:`)
      console.log(`   📁 ${path.basename(video)}`)
      console.log(`   📊 ${sizeMB}MB`)
      console.log(
        `   🎯 ${MAKEUP_PROGRESSION[index].title} → ${MAKEUP_PROGRESSION[index + 1].title}`
      )
    })

    const totalSizeMB = (totalSize / (1024 * 1024)).toFixed(2)
    console.log(`\n📈 Общий размер всех роликов: ${totalSizeMB}MB`)

    return {
      success: true,
      frames: framesPaths,
      videos: finalVideos,
      outputDir: OUTPUT_DIR,
      totalSize: `${totalSizeMB}MB`,
      progression: MAKEUP_PROGRESSION,
    }
  } catch (error) {
    console.error(
      '❌ ОШИБКА СОЗДАНИЯ УПРОЩЕННОЙ COCOAGE МОРФИНГ ПРОГРЕССИИ:',
      error.message
    )
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запуск
console.log('🚀 COCOAGE УПРОЩЕННАЯ МОРФИНГ ПРОГРЕССИЯ')
console.log('Логика: Кадр1→Кадр2, Кадр2→Кадр3, Кадр3→Кадр4, Кадр4→Кадр5')

createSimpleCocoageMorphing()
  .then(result => {
    if (result.success) {
      console.log('\n✅ УПРОЩЕННАЯ COCOAGE МОРФИНГ ПРОГРЕССИЯ ЗАВЕРШЕНА!')
      console.log(`📁 Все файлы в: ${result.outputDir}`)
      console.log(`🎬 Роликов создано: ${result.videos.length}`)
      console.log(`📊 Общий размер: ${result.totalSize}`)

      console.log('\n🎯 СЛЕДУЮЩИЙ ШАГ: Отправка роликов клиенту...')
    } else {
      console.log(`\n❌ ПРОВАЛ: ${result.error}`)
    }
  })
  .catch(error => {
    console.error('\n💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
