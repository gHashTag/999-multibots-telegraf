// Импортируем dotenv для загрузки переменных окружения
require('dotenv').config()
const path = require('path')
const fs = require('fs')
const https = require('https')
const http = require('http')

/**
 * 🕉️ ПРОСТОЙ COCOAGE AI REELS: ПРЯМОЙ ВЫЗОВ REPLICATE API
 *
 * ИСПРАВЛЕНИЕ: Читаем НАСТОЯЩИЕ COCOAGE файлы локально и конвертируем в base64
 */

// Replicate API клиент (простая реализация)
class SimpleReplicate {
  constructor(apiToken) {
    this.apiToken = apiToken
    this.baseUrl = 'https://api.replicate.com/v1'
  }

  async run(model, input) {
    console.log(`🤖 Вызываем Replicate API: ${model}`)
    console.log(
      `📝 Input:`,
      JSON.stringify(
        { ...input, image: input.image ? '[BASE64_DATA]' : input.image },
        null,
        2
      )
    )

    const response = await fetch(`${this.baseUrl}/predictions`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${this.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: model,
        input: input,
      }),
    })

    if (!response.ok) {
      throw new Error(
        `Replicate API error: ${response.status} ${response.statusText}`
      )
    }

    const prediction = await response.json()
    console.log(`🔮 Prediction created: ${prediction.id}`)

    // Ждем завершения
    return await this.waitForCompletion(prediction.id)
  }

  async waitForCompletion(predictionId) {
    console.log(`⏳ Ожидаем завершения prediction: ${predictionId}`)

    while (true) {
      const response = await fetch(
        `${this.baseUrl}/predictions/${predictionId}`,
        {
          headers: {
            Authorization: `Token ${this.apiToken}`,
          },
        }
      )

      const prediction = await response.json()
      console.log(`📊 Статус: ${prediction.status}`)

      if (prediction.status === 'succeeded') {
        console.log(`✅ Prediction завершен успешно!`)
        return prediction.output
      } else if (prediction.status === 'failed') {
        console.log(`❌ Ошибка prediction:`, prediction.error)
        throw new Error(`Prediction failed: ${prediction.error}`)
      } else if (prediction.status === 'canceled') {
        throw new Error('Prediction was canceled')
      }

      // Ждем 3 секунды перед следующей проверкой
      await new Promise(resolve => setTimeout(resolve, 3000))
    }
  }
}

// Функция конвертации изображения в base64
function imageToBase64(filePath) {
  try {
    const imageBuffer = fs.readFileSync(filePath)
    const base64String = imageBuffer.toString('base64')

    // Определяем MIME тип по расширению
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

// Функция скачивания файла
async function downloadFile(url, outputPath) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https:') ? https : http

    protocol
      .get(url, response => {
        if (response.statusCode !== 200) {
          reject(
            new Error(`HTTP ${response.statusCode}: ${response.statusMessage}`)
          )
          return
        }

        const fileStream = fs.createWriteStream(outputPath)
        response.pipe(fileStream)

        fileStream.on('finish', () => {
          fileStream.close()
          resolve(outputPath)
        })

        fileStream.on('error', reject)
      })
      .on('error', reject)
  })
}

async function createCocoageAiVideosSimple() {
  console.log('🚀 ПРОСТОЙ COCOAGE AI REELS: НАСТОЯЩИЕ ФАЙЛЫ → AI-ВИДЕО')
  console.log('============================================================')

  // --- НАСТОЯЩИЕ COCOAGE ассеты ---
  const COCOAGE_DIR =
    '/Users/playra/999-multibots-telegraf/assets/examples/cocoage'

  const COCOAGE_IMAGES = [
    {
      file: 'coco01.jpeg',
      localPath: path.join(COCOAGE_DIR, 'coco01.jpeg'),
      prompt:
        'beautiful COCOAGE beauty product, elegant cosmetics, luxury skincare, cinematic lighting, 4k',
    },
    {
      file: 'coco02.jpeg',
      localPath: path.join(COCOAGE_DIR, 'coco02.jpeg'),
      prompt:
        'COCOAGE cosmetic cream, premium beauty care, sophisticated product shot, cinematic, 4k',
    },
  ]

  // Проверяем и конвертируем НАСТОЯЩИЕ COCOAGE файлы в base64
  const processedImages = []
  for (const img of COCOAGE_IMAGES) {
    if (fs.existsSync(img.localPath)) {
      const stats = fs.statSync(img.localPath)
      const sizeMB = (stats.size / 1024).toFixed(1)
      console.log(`✅ НАСТОЯЩИЙ COCOAGE файл найден: ${img.file} (${sizeMB}KB)`)

      // Конвертируем в base64
      const base64Data = imageToBase64(img.localPath)
      if (base64Data) {
        processedImages.push({
          ...img,
          base64Data: base64Data,
        })
        console.log(
          `🔄 Конвертирован в base64: ${img.file} (${(base64Data.length / 1024).toFixed(1)}KB)`
        )
      } else {
        console.log(`❌ Не удалось конвертировать ${img.file} в base64`)
      }
    } else {
      console.log(`❌ COCOAGE файл не найден: ${img.localPath}`)
      return { success: false, error: `File not found: ${img.file}` }
    }
  }

  if (processedImages.length === 0) {
    console.log('❌ Нет обработанных изображений для создания AI-видео')
    return { success: false, error: 'No processed images' }
  }

  // Инициализируем Replicate API
  const replicate = new SimpleReplicate(process.env.REPLICATE_API_TOKEN)

  // Создаем папку для результатов
  const outputDir = 'temp/cocoage-ai-videos'
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true })
  }

  const generatedVideos = []

  console.log(
    '🎬 Начинаем создание AI-видео из НАСТОЯЩИХ COCOAGE изображений...'
  )

  // Конфигурация модели Seedance-1-Pro (ByteDance)
  const SEEDANCE_MODEL = 'bytedance/seedance-1-pro'

  for (let i = 0; i < processedImages.length; i++) {
    const img = processedImages[i]
    console.log(
      `🎞️ Создаем AI-видео ${i + 1}/${processedImages.length} из НАСТОЯЩЕГО COCOAGE: ${img.file}`
    )

    try {
      // Вызываем Replicate API для создания AI-видео (с base64 данными)
      const output = await replicate.run(SEEDANCE_MODEL, {
        image: img.base64Data, // Используем НАСТОЯЩИЙ COCOAGE файл как base64!
        prompt: img.prompt,
        resolution: '1080p', // ByteDance Seedance поддерживает 480p и 1080p
        duration: 5, // стандартная длительность 5 секунд
        duration: 5, // стандартная длительность 5 секунд
        fps: 24, // стандартная частота кадров
      })

      console.log(
        `🔍 Полный output от Replicate:`,
        JSON.stringify(output, null, 2)
      )

      // Replicate возвращает строку, а не массив!
      let videoUrl
      if (typeof output === 'string') {
        videoUrl = output
      } else if (Array.isArray(output) && output.length > 0) {
        videoUrl = output[0]
      } else {
        console.log(`❌ Неожиданный формат output от Replicate`)
        continue
      }

      console.log(`📹 AI-видео создано: ${videoUrl}`)

      // Проверяем валидность URL
      if (!videoUrl || !videoUrl.startsWith('http')) {
        console.log(`❌ Некорректный URL видео: ${videoUrl}`)
        console.log(`❌ Пропускаем скачивание для ${img.file}`)
        continue
      }

      // Скачиваем видео
      const timestamp = Date.now()
      const outputPath = path.join(
        outputDir,
        `cocoage-${img.file.replace('.jpeg', '')}-${timestamp}.mp4`
      )

      console.log(`📥 Скачиваем AI-видео: ${img.file}`)
      await downloadFile(videoUrl, outputPath)

      const stats = fs.statSync(outputPath)
      const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)

      generatedVideos.push({
        originalFile: img.file,
        videoPath: outputPath,
        videoUrl: videoUrl,
        fileSize: `${sizeMB}MB`,
        prompt: img.prompt,
      })

      console.log(`✅ AI-видео сохранено: ${outputPath} (${sizeMB}MB)`)
    } catch (error) {
      console.error(
        `💥 Ошибка создания AI-видео из ${img.file}:`,
        error.message
      )
    }
  }

  if (generatedVideos.length > 0) {
    console.log('\n🎉 COCOAGE AI-ВИДЕО СОЗДАНЫ!')
    console.log(
      `📊 Успешно: ${generatedVideos.length}/${COCOAGE_IMAGES.length}`
    )

    generatedVideos.forEach((video, index) => {
      console.log(
        `${index + 1}. ${video.originalFile} → ${video.videoPath} (${video.fileSize})`
      )
    })

    return {
      success: true,
      generatedVideos: generatedVideos,
      totalVideos: generatedVideos.length,
    }
  } else {
    console.log('\n❌ НЕ УДАЛОСЬ СОЗДАТЬ AI-ВИДЕО ИЗ COCOAGE ФАЙЛОВ!')
    return {
      success: false,
      error: 'No videos were generated',
    }
  }
}

// Запускаем
createCocoageAiVideosSimple()
  .then(result => {
    if (result.success) {
      console.log('\n🚀 ЗАДАЧА ВЫПОЛНЕНА! COCOAGE AI-ВИДЕО ГОТОВЫ!')
    } else {
      console.log('\n💥 ЗАДАЧА ПРОВАЛЕНА:', result.error)
    }
  })
  .catch(error => {
    console.error('💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
