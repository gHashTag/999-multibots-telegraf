/**
 * 🌸 COCOAGE МОРФИНГ ПРОГРЕССИЯ: КОСМЕТИЧЕСКАЯ РЕКЛАМА
 *
 * ЛОГИКА:
 * - Берем coco01.jpeg как РЕФЕРЕНС
 * - Создаем 5 кадров прогрессии макияжа
 * - Создаем 4 связанных ролика:
 *   Ролик 1: Кадр 1 → Кадр 2
 *   Ролик 2: Кадр 2 → Кадр 3
 *   Ролик 3: Кадр 3 → Кадр 4
 *   Ролик 4: Кадр 4 → Кадр 5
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
const OUTPUT_DIR = 'temp/cocoage-morphing-progression'
const TELEGRAM_ID = '144022504'

// Промпты для 5 кадров косметической прогрессии
const MAKEUP_PROGRESSION = [
  {
    id: 'frame_1_natural',
    title: 'Естественная красота',
    prompt:
      'natural beauty, no makeup, clear healthy skin, fresh look, soft lighting, portrait photography',
    description: 'Естественная красота без макияжа',
  },
  {
    id: 'frame_2_base',
    title: 'Базовый уход',
    prompt:
      'light foundation, basic skincare, subtle natural glow, COCOAGE cream application, gentle enhancement',
    description: 'Базовый уход с COCOAGE кремом',
  },
  {
    id: 'frame_3_day',
    title: 'Дневной макияж',
    prompt:
      'day makeup, natural eyeshadow, light mascara, nude lips, COCOAGE products, professional application',
    description: 'Легкий дневной макияж',
  },
  {
    id: 'frame_4_evening',
    title: 'Вечерний образ',
    prompt:
      'evening makeup, smoky eyes, defined cheekbones, glossy lips, COCOAGE cosmetics, dramatic lighting',
    description: 'Вечерний макияж с акцентами',
  },
  {
    id: 'frame_5_luxury',
    title: 'Роскошный финал',
    prompt:
      'luxury glamour makeup, perfect contouring, bold lips, shimmer highlights, COCOAGE premium line, studio lighting',
    description: 'Роскошный финальный образ',
  },
]

/**
 * Конвертация изображения в base64
 */
function imageToBase64(filePath) {
  try {
    const imageBuffer = fs.readFileSync(filePath)
    const base64String = imageBuffer.toString('base64')
    const ext = path.extname(filePath).toLowerCase()
    let mimeType = 'image/jpeg'
    if (ext === '.png') mimeType = 'image/png'
    if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg'
    return `data:${mimeType};base64,${base64String}`
  } catch (error) {
    console.error(`❌ Ошибка конвертации ${filePath} в base64:`, error.message)
    return null
  }
}

/**
 * Простой Replicate API клиент
 */
class SimpleReplicate {
  constructor(apiToken) {
    this.apiToken = apiToken
    this.baseUrl = 'https://api.replicate.com/v1'
  }

  async run(modelId, inputs) {
    const response = await fetch(`${this.baseUrl}/predictions`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${this.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: await this.getLatestVersion(modelId),
        input: inputs,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Replicate API error: ${response.status} ${errorText}`)
    }

    const prediction = await response.json()
    return await this.waitForCompletion(prediction.id)
  }

  async getLatestVersion(modelId) {
    const response = await fetch(`${this.baseUrl}/models/${modelId}`)
    if (!response.ok) {
      throw new Error(`Failed to get model info: ${response.status}`)
    }
    const model = await response.json()
    return model.latest_version.id
  }

  async waitForCompletion(predictionId) {
    while (true) {
      const response = await fetch(
        `${this.baseUrl}/predictions/${predictionId}`,
        {
          headers: { Authorization: `Token ${this.apiToken}` },
        }
      )

      const prediction = await response.json()

      if (prediction.status === 'succeeded') {
        return prediction.output
      } else if (prediction.status === 'failed') {
        throw new Error(`Prediction failed: ${prediction.error}`)
      }

      await new Promise(resolve => setTimeout(resolve, 1000))
    }
  }
}

/**
 * Скачивание файла
 */
async function downloadFile(url, outputPath) {
  const https = url.startsWith('https:') ? require('https') : require('http')
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(outputPath)
    https
      .get(url, response => {
        response.pipe(file)
        file.on('finish', () => {
          file.close()
          resolve()
        })
      })
      .on('error', err => {
        fs.unlink(outputPath, () => {}) // Удаляем частично скачанный файл
        reject(err)
      })
  })
}

/**
 * Создание морфинг видео между двумя кадрами
 */
async function createMorphingVideo(
  fromFrame,
  toFrame,
  outputPath,
  duration = 4
) {
  console.log(
    `🎬 Создаем морфинг видео: ${path.basename(fromFrame)} → ${path.basename(toFrame)}`
  )

  const ffmpegCommand = [
    'ffmpeg',
    `-i "${fromFrame}"`,
    `-i "${toFrame}"`,
    '-filter_complex',
    `"[0:v]scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black[v0];
     [1:v]scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black[v1];
     [v0][v1]blend=all_expr='A*(1-T/PTS/${duration})+B*(T/PTS/${duration})':shortest=1[morphed]"`,
    '-map',
    '"[morphed]"',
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

  console.log(`🔧 FFmpeg команда: ${ffmpegCommand}`)
  await execAsync(ffmpegCommand)

  if (!fs.existsSync(outputPath)) {
    throw new Error(`Морфинг видео не создано: ${outputPath}`)
  }

  const stats = fs.statSync(outputPath)
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)
  console.log(
    `✅ Морфинг видео создано: ${path.basename(outputPath)} (${sizeMB}MB)`
  )
}

/**
 * Добавление музыки к видео
 */
async function addMusicToVideo(
  videoPath,
  musicPath,
  outputPath,
  startTime = 0,
  duration = null
) {
  const cmd = duration
    ? [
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
    : [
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
        '-y',
        `"${outputPath}"`,
      ].join(' ')

  await execAsync(cmd)
}

/**
 * ГЛАВНАЯ ФУНКЦИЯ: Создание COCOAGE морфинг прогрессии
 */
async function createCocoageMorphingProgression() {
  try {
    console.log('🌸 ЗАПУСК COCOAGE МОРФИНГ ПРОГРЕССИИ!')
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

    // ШАГ 1: Генерируем 5 кадров прогрессии макияжа
    console.log('\n🎨 ШАГ 1: Генерация 5 кадров косметической прогрессии')
    console.log('-'.repeat(50))

    const referenceBase64 = imageToBase64(REFERENCE_IMAGE)
    if (!referenceBase64) {
      throw new Error(
        'Не удалось конвертировать референсное изображение в base64'
      )
    }

    const replicate = new SimpleReplicate(process.env.REPLICATE_API_TOKEN)
    const generatedFrames = []

    // Здесь мы пока создаем mock-данные для демонстрации логики
    // В реальной версии здесь будет генерация через AI
    console.log(
      '⚠️  DEMO MODE: Создаем символические кадры для демонстрации логики'
    )

    const framesPaths = []
    for (let i = 0; i < MAKEUP_PROGRESSION.length; i++) {
      const frameData = MAKEUP_PROGRESSION[i]
      const framePath = path.join(
        OUTPUT_DIR,
        `frame_${i + 1}_${frameData.id}.jpeg`
      )

      // Копируем референсное изображение как заглушку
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
    const videoDuration = 4 // секунды на каждый ролик

    for (let i = 0; i < framesPaths.length - 1; i++) {
      const fromFrame = framesPaths[i]
      const toFrame = framesPaths[i + 1]
      const videoPath = path.join(OUTPUT_DIR, `cocoage_morph_${i + 1}.mp4`)

      console.log(
        `\n🎞️ Ролик ${i + 1}/4: ${MAKEUP_PROGRESSION[i].title} → ${MAKEUP_PROGRESSION[i + 1].title}`
      )

      await createMorphingVideo(fromFrame, toFrame, videoPath, videoDuration)
      morphingVideos.push(videoPath)
    }

    // ШАГ 3: Добавляем COCOAGE музыку к каждому ролику
    console.log('\n🎵 ШАГ 3: Добавление COCOAGE музыки к роликам')
    console.log('-'.repeat(50))

    const finalVideos = []

    for (let i = 0; i < morphingVideos.length; i++) {
      const videoPath = morphingVideos[i]
      const videoWithMusicPath = path.join(
        OUTPUT_DIR,
        `cocoage_morph_${i + 1}_with_music.mp4`
      )

      // Рассчитываем стартовое время музыки для синхронизации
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
    console.log('\n🎉 РЕЗУЛЬТАТЫ COCOAGE МОРФИНГ ПРОГРЕССИИ')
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
      '❌ ОШИБКА СОЗДАНИЯ COCOAGE МОРФИНГ ПРОГРЕССИИ:',
      error.message
    )
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запуск
console.log('🚀 COCOAGE МОРФИНГ ПРОГРЕССИЯ: КОСМЕТИЧЕСКАЯ РЕКЛАМА')
console.log('Логика: Кадр1→Кадр2, Кадр2→Кадр3, Кадр3→Кадр4, Кадр4→Кадр5')

createCocoageMorphingProgression()
  .then(result => {
    if (result.success) {
      console.log('\n✅ COCOAGE МОРФИНГ ПРОГРЕССИЯ ЗАВЕРШЕНА!')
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
