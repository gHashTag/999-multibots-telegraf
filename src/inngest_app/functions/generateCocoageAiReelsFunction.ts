import { Inngest } from 'inngest'
import { logger } from '@/utils/logger'
import { MyContext } from '@/interfaces'
import fs from 'fs'
import path from 'path'
import { promisify } from 'util'
import { exec } from 'child_process'

// Создаем локальный экземпляр Inngest для избежания циклических зависимостей
const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

const execAsync = promisify(exec)

/**
 * 🕉️ INNGEST: COCOAGE AI REELS GENERATION
 *
 * Создает AI-видео из настоящих COCOAGE ассетов и отправляет клиенту
 * Основано на успешном опыте test-cocoage-simple.js и test-cocoage-final.js
 */

// Простой Replicate API клиент для Inngest
class ReplicateClient {
  private apiToken: string
  private baseUrl = 'https://api.replicate.com/v1'

  constructor(apiToken: string) {
    this.apiToken = apiToken
  }

  async run(model: string, input: Record<string, any>): Promise<string> {
    logger.info('🤖 Inngest: Вызываем Replicate API', { model })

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
    logger.info('🔮 Inngest: Prediction created', {
      predictionId: prediction.id,
    })

    return await this.waitForCompletion(prediction.id)
  }

  private async waitForCompletion(predictionId: string): Promise<string> {
    logger.info('⏳ Inngest: Ожидаем завершения prediction', { predictionId })

    // eslint-disable-next-line no-constant-condition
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
      logger.info('📊 Inngest: Статус prediction', {
        predictionId,
        status: prediction.status,
      })

      if (prediction.status === 'succeeded') {
        logger.info('✅ Inngest: Prediction завершен успешно', { predictionId })
        return prediction.output
      } else if (prediction.status === 'failed') {
        logger.error('❌ Inngest: Prediction failed', {
          predictionId,
          error: prediction.error,
        })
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
function imageToBase64(filePath: string): string | null {
  try {
    const imageBuffer = fs.readFileSync(filePath)
    const base64String = imageBuffer.toString('base64')

    const ext = path.extname(filePath).toLowerCase()
    let mimeType = 'image/jpeg'
    if (ext === '.png') mimeType = 'image/png'
    if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg'

    return `data:${mimeType};base64,${base64String}`
  } catch (error) {
    logger.error('❌ Inngest: Ошибка конвертации в base64', {
      filePath,
      error: error instanceof Error ? error.message : String(error),
    })
    return null
  }
}

// Функция скачивания файла
async function downloadFile(url: string, outputPath: string): Promise<void> {
  const https = await import('https')
  const http = await import('http')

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
          resolve()
        })

        fileStream.on('error', reject)
      })
      .on('error', reject)
  })
}

export const generateCocoageAiReelsFunction = inngest.createFunction(
  {
    id: 'generate-cocoage-ai-reels',
    name: 'Generate COCOAGE AI Reels',
  },
  { event: 'cocoage/ai-reels.generate' },
  async ({ event, step }) => {
    const { telegramId, chatId, username } = event.data

    logger.info('🕉️ Inngest: Запуск COCOAGE AI Reels Generation', {
      telegramId,
      chatId,
      username,
    })

    // Шаг 1: Подготовка COCOAGE ассетов
    const cocoageAssets = await step.run('prepare-cocoage-assets', async () => {
      logger.info('📁 Inngest: Подготовка COCOAGE ассетов')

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

      const processedImages = []

      for (const img of COCOAGE_IMAGES) {
        if (fs.existsSync(img.localPath)) {
          const stats = fs.statSync(img.localPath)
          const sizeMB = (stats.size / 1024).toFixed(1)
          logger.info('✅ Inngest: COCOAGE файл найден', {
            file: img.file,
            size: `${sizeMB}KB`,
          })

          const base64Data = imageToBase64(img.localPath)
          if (base64Data) {
            processedImages.push({
              ...img,
              base64Data: base64Data,
            })
            logger.info('🔄 Inngest: Конвертирован в base64', {
              file: img.file,
              base64Size: `${(base64Data.length / 1024).toFixed(1)}KB`,
            })
          }
        } else {
          throw new Error(`COCOAGE файл не найден: ${img.localPath}`)
        }
      }

      return processedImages
    })

    // Шаг 2: Создание AI-видео
    const aiVideos = await step.run('create-ai-videos', async () => {
      logger.info('🎬 Inngest: Создание AI-видео из COCOAGE изображений')

      const replicate = new ReplicateClient(process.env.REPLICATE_API_TOKEN!)
      const SEEDANCE_MODEL = 'bytedance/seedance-1-pro'

      const outputDir = `temp/cocoage-ai-videos-${telegramId}`
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true })
      }

      const generatedVideos = []

      for (let i = 0; i < cocoageAssets.length; i++) {
        const img = cocoageAssets[i]
        logger.info('🎞️ Inngest: Создаем AI-видео', {
          index: i + 1,
          total: cocoageAssets.length,
          file: img.file,
        })

        try {
          const output = await replicate.run(SEEDANCE_MODEL, {
            image: img.base64Data,
            prompt: img.prompt,
            resolution: '1080p',
            duration: 5,
            fps: 24,
          })

          let videoUrl: string
          if (typeof output === 'string') {
            videoUrl = output
          } else if (Array.isArray(output) && (output as any[]).length > 0) {
            videoUrl = (output as any[])[0]
          } else {
            throw new Error('Неожиданный формат output от Replicate')
          }

          if (!videoUrl || !videoUrl.startsWith('http')) {
            throw new Error(`Некорректный URL видео: ${videoUrl}`)
          }

          logger.info('📹 Inngest: AI-видео создано', {
            file: img.file,
            videoUrl,
          })

          const timestamp = Date.now()
          const outputPath = path.join(
            outputDir,
            `cocoage-${img.file.replace('.jpeg', '')}-${timestamp}.mp4`
          )

          await downloadFile(videoUrl, outputPath)

          const stats = fs.statSync(outputPath)
          const sizeMB = (stats.size / (1024 * 1024)).toFixed(2)

          generatedVideos.push({
            originalFile: img.file,
            videoPath: outputPath,
            videoUrl: videoUrl,
            fileSize: `${sizeMB}MB`,
          })

          logger.info('✅ Inngest: AI-видео сохранено', {
            file: img.file,
            path: outputPath,
            size: `${sizeMB}MB`,
          })
        } catch (error) {
          logger.error('💥 Inngest: Ошибка создания AI-видео', {
            file: img.file,
            error: error instanceof Error ? error.message : String(error),
          })
          throw error
        }
      }

      return { generatedVideos, outputDir }
    })

    // Шаг 3: Склейка с музыкой
    const finalVideo = await step.run('create-final-video', async () => {
      logger.info('🎵 Inngest: Склейка AI-видео с COCOAGE музыкой')

      const { generatedVideos, outputDir } = aiVideos

      if (generatedVideos.length === 0) {
        throw new Error('Нет AI-видео для склейки')
      }

      const cocoageMusic =
        '/Users/playra/999-multibots-telegraf/assets/examples/cocoage/daeneilo   - the weeknd   future - low life (slowed).MP3'

      if (!fs.existsSync(cocoageMusic)) {
        throw new Error(`COCOAGE музыка не найдена: ${cocoageMusic}`)
      }

      const concatFilePath = path.join(outputDir, 'concat_list.txt')
      const concatContent = generatedVideos
        .map(video => `file '${path.resolve(video.videoPath)}'`)
        .join('\n')

      fs.writeFileSync(concatFilePath, concatContent)

      const timestamp = Date.now()
      const finalVideoPath = `temp/COCOAGE-AI-REELS-INNGEST-${telegramId}-${timestamp}.mp4`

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

      logger.info('🔧 Inngest: Выполняем склейку с музыкой', {
        videosCount: generatedVideos.length,
      })

      await execAsync(ffmpegCommand)

      if (!fs.existsSync(finalVideoPath)) {
        throw new Error('Финальное видео не было создано')
      }

      const finalStats = fs.statSync(finalVideoPath)
      const finalSizeMB = (finalStats.size / (1024 * 1024)).toFixed(2)

      logger.info('✅ Inngest: COCOAGE ролик создан', {
        path: finalVideoPath,
        size: `${finalSizeMB}MB`,
      })

      // Очищаем временные файлы
      fs.unlinkSync(concatFilePath)

      return {
        finalVideoPath,
        fileSize: `${finalSizeMB}MB`,
        videoCount: generatedVideos.length,
      }
    })

    // Шаг 4: Отправка клиенту
    const delivery = await step.run('send-to-client', async () => {
      logger.info('📤 Inngest: Отправка COCOAGE ролика клиенту')

      const { Telegraf } = await import('telegraf')
      const bot = new Telegraf(process.env.BOT_TOKEN_1!)

      const videoBuffer = fs.readFileSync(finalVideo.finalVideoPath)

      await bot.telegram.sendVideo(
        chatId,
        {
          source: videoBuffer,
          filename: `COCOAGE-AI-REELS-${Date.now()}.mp4`,
        },
        {
          caption: `🎬 COCOAGE AI REELS ГОТОВ!\n\n✨ Создано с помощью ByteDance Seedance-1-Pro\n🎵 Музыка: The Weeknd - Low Life (slowed)\n📊 Размер: ${finalVideo.fileSize}\n🎞️ Видео: ${finalVideo.videoCount}\n\n💫 Ваши изображения превращены в кинематографическое AI-видео!`,
        }
      )

      logger.info('✅ Inngest: COCOAGE ролик отправлен клиенту', {
        telegramId,
        chatId,
        fileSize: finalVideo.fileSize,
      })

      return { sent: true, fileSize: finalVideo.fileSize }
    })

    logger.info('🎉 Inngest: COCOAGE AI Reels завершен успешно', {
      telegramId,
      finalVideoSize: finalVideo.fileSize,
      videosCreated: finalVideo.videoCount,
      clientDelivered: delivery.sent,
    })

    return {
      success: true,
      telegramId,
      finalVideoPath: finalVideo.finalVideoPath,
      fileSize: finalVideo.fileSize,
      videosCreated: finalVideo.videoCount,
      clientDelivered: delivery.sent,
    }
  }
)
