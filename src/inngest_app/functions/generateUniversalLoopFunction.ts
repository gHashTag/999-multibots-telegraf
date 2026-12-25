import { Inngest } from 'inngest'
import { sendMessageToTelegram } from '../utils/telegramNotifier'
import Replicate from 'replicate'
import { writeFile, mkdir, readFile, unlink } from 'fs/promises'
import path from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

// Создаем локальный экземпляр Inngest (избегаем циклических зависимостей)
const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

interface UniversalLoopInput {
  images: string[] // Массив base64 изображений или путей к файлам
  userId: string
  chatId: string
  musicPath?: string // Опциональная фоновая музыка
  videoDuration?: number // Длительность каждого видео в секундах (по умолчанию 5)
  totalLoops?: number // Количество полных циклов (по умолчанию 1)
}

/**
 * 🔄 Универсальная Inngest функция для создания замкнутых циклов (LOOP)
 *
 * Логика:
 * Video 1: 01.jpeg → 02.jpeg
 * Video 2: 02.jpeg → 03.jpeg
 * Video N: N.jpeg → 01.jpeg (замыкает цикл)
 *
 * Результат: Video 1 → Video 2 → ... → Video N → Video 1 → ∞ LOOP!
 */
export const generateUniversalLoopFunction = inngest.createFunction(
  {
    id: 'generate-universal-loop',
    name: 'Generate Universal Loop',
    retries: 3,
  },
  { event: 'universal-loop/generate' },
  async ({ event, step, logger }) => {
    const {
      images,
      userId,
      chatId,
      musicPath,
      videoDuration = 5,
      totalLoops = 1,
    } = event.data as UniversalLoopInput

    logger.info(
      `🔄 Начинаю создание универсального цикла из ${images.length} изображений`
    )

    // Шаг 1: Подготовка временных директорий
    const tempDir = await step.run('create-temp-directories', async () => {
      const baseDir = path.join(process.cwd(), 'assets', 'temp_universal_loop')
      const imagesDir = path.join(baseDir, 'images')
      const videosDir = path.join(baseDir, 'videos')

      await mkdir(baseDir, { recursive: true })
      await mkdir(imagesDir, { recursive: true })
      await mkdir(videosDir, { recursive: true })

      logger.info(`📁 Создал временные директории: ${baseDir}`)
      return { baseDir, imagesDir, videosDir }
    })

    // Шаг 2: Сохранение изображений
    const imagePaths = await step.run('save-images', async () => {
      const paths: string[] = []

      for (let i = 0; i < images.length; i++) {
        const imagePath = path.join(tempDir.imagesDir, `image_${i + 1}.jpeg`)

        if (images[i].startsWith('data:image/')) {
          // Base64 изображение
          const base64Data = images[i].replace(
            /^data:image\/[a-z]+;base64,/,
            ''
          )
          await writeFile(imagePath, Buffer.from(base64Data, 'base64'))
        } else if (images[i].startsWith('/') || images[i].startsWith('./')) {
          // Локальный файл
          const sourceData = await readFile(images[i])
          await writeFile(imagePath, sourceData)
        } else {
          // Предполагаем, что это уже готовый путь
          paths.push(images[i])
          continue
        }

        paths.push(imagePath)
        logger.info(`💾 Сохранил изображение ${i + 1}: ${imagePath}`)
      }

      return paths
    })

    // Шаг 3: Создание видео переходов
    const videoSegments = await step.run(
      'generate-video-segments',
      async () => {
        const replicate = new Replicate({
          auth: process.env.REPLICATE_API_TOKEN!,
        })

        const segments: string[] = []

        // Создаем переходы для каждой пары изображений
        for (let i = 0; i < imagePaths.length; i++) {
          const currentImage = imagePaths[i]
          const nextImage = imagePaths[(i + 1) % imagePaths.length] // Замыкаем цикл

          logger.info(
            `🎬 Создаю переход ${i + 1}: ${path.basename(currentImage)} → ${path.basename(nextImage)}`
          )

          // Конвертируем изображения в base64 для Replicate
          const currentImageBase64 = await readFile(currentImage, {
            encoding: 'base64',
          })
          const nextImageBase64 = await readFile(nextImage, {
            encoding: 'base64',
          })

          const currentImageData = `data:image/jpeg;base64,${currentImageBase64}`
          const nextImageData = `data:image/jpeg;base64,${nextImageBase64}`

          try {
            const output = await replicate.run('kwaivgi/kling-v1.6-pro', {
              input: {
                prompt: `Smooth morphing transformation from first to second image, cinematic quality, high resolution`,
                start_image: currentImageData,
                end_image: nextImageData,
                duration: videoDuration, // длительность в секундах
                cfg_scale: 0.5,
                prompt_optimizer: true,
              },
            })

            // Получаем URL видео из результата
            let videoUrl: string
            if (Array.isArray(output)) {
              videoUrl = output[0] as string
            } else {
              videoUrl = output as unknown as string
            }

            logger.info(`✅ Получил видео URL: ${videoUrl}`)

            // Скачиваем и сохраняем видео
            const response = await fetch(videoUrl)
            const videoBuffer = await response.arrayBuffer()
            const videoPath = path.join(
              tempDir.videosDir,
              `segment_${i + 1}.mp4`
            )
            await writeFile(videoPath, Buffer.from(videoBuffer))

            segments.push(videoPath)
            logger.info(`💾 Сохранил видео сегмент: ${videoPath}`)
          } catch (error) {
            logger.error(`❌ Ошибка создания видео ${i + 1}: ${error}`)
            throw error
          }
        }

        return segments
      }
    )

    // Шаг 4: Создание списка файлов для склейки
    const concatListPath = await step.run('create-concat-list', async () => {
      const listPath = path.join(tempDir.baseDir, 'concat_list.txt')

      // Повторяем сегменты для создания нужного количества циклов
      const fullSegments: string[] = []
      for (let loop = 0; loop < totalLoops; loop++) {
        fullSegments.push(...videoSegments)
      }

      const content = fullSegments
        .map(segment => `file '${segment}'`)
        .join('\\n')
      await writeFile(listPath, content)

      logger.info(
        `📝 Создал список для склейки: ${fullSegments.length} сегментов`
      )
      return listPath
    })

    // Шаг 5: Склейка видео
    const finalVideoPath = await step.run('concatenate-videos', async () => {
      const outputPath = path.join(tempDir.baseDir, 'final_loop.mp4')

      const ffmpegCommand = `ffmpeg -f concat -safe 0 -i "${concatListPath}" -c copy "${outputPath}"`

      try {
        await execAsync(ffmpegCommand)
        logger.info(`🎬 Успешно склеил видео: ${outputPath}`)
        return outputPath
      } catch (error) {
        logger.error(`❌ Ошибка склейки видео: ${error}`)
        throw error
      }
    })

    // Шаг 6: Добавление музыки (если указана)
    const finalVideoWithMusic = await step.run('add-music', async () => {
      if (!musicPath) {
        logger.info('🎵 Музыка не указана, пропускаю этап')
        return finalVideoPath
      }

      const outputWithMusicPath = path.join(
        tempDir.baseDir,
        'final_loop_with_music.mp4'
      )

      const ffmpegCommand = `ffmpeg -i "${finalVideoPath}" -i "${musicPath}" -c:v copy -c:a aac -map 0:v:0 -map 1:a:0 -shortest "${outputWithMusicPath}"`

      try {
        await execAsync(ffmpegCommand)
        logger.info(`🎵 Успешно добавил музыку: ${outputWithMusicPath}`)
        return outputWithMusicPath
      } catch (error) {
        logger.error(`❌ Ошибка добавления музыки: ${error}`)
        return finalVideoPath // Возвращаем видео без музыки
      }
    })

    // Шаг 7: Отправка пользователю
    await step.run('send-to-user', async () => {
      const fileName = `universal_loop_${Date.now()}.mp4`

      const message = `🔄 **Универсальный цикл готов!**
         
📊 **Статистика:**
• Изображений: ${images.length}
• Видео сегментов: ${videoSegments.length}
• Полных циклов: ${totalLoops}
• Общая длительность: ${videoSegments.length * videoDuration * totalLoops} сек
         
✨ **Результат:** Бесконечный цикл без разрывов!`

      await sendMessageToTelegram({
        bot_name: 'neuroblogger',
        telegram_id: chatId,
        video: finalVideoWithMusic,
        caption: `🔄 Универсальный цикл (${images.length} изображений, ${videoSegments.length} сегментов)`,
        parse_mode: 'Markdown',
      })

      logger.info(`📤 Отправил универсальный цикл пользователю ${userId}`)
    })

    // Шаг 8: Очистка временных файлов
    await step.run('cleanup', async () => {
      try {
        // Удаляем временную директорию
        await execAsync(`rm -rf "${tempDir.baseDir}"`)
        logger.info(`🧹 Очистил временные файлы: ${tempDir.baseDir}`)
      } catch (error) {
        logger.warn(`⚠️ Не удалось очистить временные файлы: ${error}`)
      }
    })

    return {
      success: true,
      message: 'Универсальный цикл успешно создан',
      imagesCount: images.length,
      segmentsCount: videoSegments.length,
      totalLoops,
      finalPath: finalVideoWithMusic,
    }
  }
)
