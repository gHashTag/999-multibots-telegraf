const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

// 🎬 Прямое тестирование AI Reels с отправкой в Telegram
async function testDirectReels() {
  console.log('🎬 === ПРЯМОЕ ТЕСТИРОВАНИЕ AI REELS ===')

  const telegram_id = '144022504'
  const template_id = 'product_advert'

  try {
    // 1. Получаем кадры из базы данных
    console.log('📊 1. Получение кадров из базы данных...')

    const { createClient } = require('@supabase/supabase-js')
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    // Ищем кадры для пользователя
    const { data: frames, error } = await supabase
      .from('assets')
      .select('*')
      .eq('telegram_id', telegram_id)
      .eq('type', 'ai_reels_frames')
      .order('created_at', { ascending: false })
      .limit(1)

    if (error) {
      throw new Error(`Database error: ${error.message}`)
    }

    if (!frames || frames.length === 0) {
      throw new Error('❌ Кадры не найдены в базе данных')
    }

    console.log(`✅ Найдено записей в БД: ${frames.length}`)

    // Парсим JSON из поля text
    const frameRecord = frames[0]
    let frameArray

    try {
      frameArray = JSON.parse(frameRecord.text)
    } catch (parseError) {
      throw new Error(`❌ Ошибка парсинга JSON: ${parseError.message}`)
    }

    console.log(`✅ Распарсено кадров: ${frameArray.length}`)

    // Фильтруем валидные кадры
    const validFrames = frameArray.filter(
      frame => frame && frame.image_url && frame.image_url.trim() !== ''
    )

    console.log(`✅ Валидных кадров: ${validFrames.length}`)

    if (validFrames.length < 3) {
      throw new Error(`❌ Недостаточно валидных кадров: ${validFrames.length}`)
    }

    // 2. Скачиваем первые 3 кадра для тестирования
    console.log('📥 2. Скачивание кадров...')

    const tempDir = path.join(__dirname, 'temp', 'reels-test')
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true })
    }

    const downloadedFrames = []

    for (let i = 0; i < Math.min(3, validFrames.length); i++) {
      const frame = validFrames[i]
      const frameFile = path.join(tempDir, `frame_${i + 1}.jpg`)

      try {
        console.log(`📥 Скачиваю кадр ${i + 1}: ${frame.image_url}`)

        // Скачиваем изображение
        const response = await fetch(frame.image_url)
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const buffer = await response.arrayBuffer()
        fs.writeFileSync(frameFile, Buffer.from(buffer))

        downloadedFrames.push({
          path: frameFile,
          duration: frame.duration || 2.5,
          camera_angle: frame.camera_angle || 'medium-shot',
        })

        console.log(`✅ Кадр ${i + 1} скачан: ${frameFile}`)
      } catch (downloadError) {
        console.warn(
          `⚠️ Ошибка скачивания кадра ${i + 1}: ${downloadError.message}`
        )
      }
    }

    if (downloadedFrames.length === 0) {
      throw new Error('❌ Не удалось скачать ни одного кадра')
    }

    console.log(`✅ Успешно скачано кадров: ${downloadedFrames.length}`)

    // 3. Создаем видео из статичных изображений
    console.log('🎬 3. Создание видео из статичных кадров...')

    const outputVideo = path.join(
      tempDir,
      `luxury-reels-${telegram_id}-${Date.now()}.mp4`
    )

    // Создаем список файлов для FFmpeg concat
    const fileList = path.join(tempDir, 'filelist.txt')
    const fileListContent = downloadedFrames
      .map(frame => `file '${path.resolve(frame.path)}'`)
      .join('\n')

    fs.writeFileSync(fileList, fileListContent)

    try {
      // Конвертируем изображения в видео с помощью FFmpeg
      const ffmpegCommand = [
        'ffmpeg',
        '-y', // Перезаписать выходной файл
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        fileList,
        '-vf',
        'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fps=30',
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '23',
        '-pix_fmt',
        'yuv420p',
        '-t',
        '7.5', // 3 кадра × 2.5 секунды
        outputVideo,
      ].join(' ')

      console.log(`🎬 FFmpeg команда: ${ffmpegCommand}`)

      const startTime = Date.now()
      execSync(ffmpegCommand, { stdio: 'inherit' })
      const duration = Date.now() - startTime

      console.log(`✅ Видео создано за ${duration}ms: ${outputVideo}`)
    } catch (ffmpegError) {
      throw new Error(`❌ Ошибка FFmpeg: ${ffmpegError.message}`)
    }

    // 4. Проверяем что файл создался
    if (!fs.existsSync(outputVideo)) {
      throw new Error('❌ Выходной видеофайл не создан')
    }

    const videoStats = fs.statSync(outputVideo)
    console.log(
      `✅ Размер видео: ${(videoStats.size / 1024 / 1024).toFixed(2)} MB`
    )

    // 5. Отправляем в Telegram
    console.log('📱 4. Отправка в Telegram...')

    // Загружаем Telegram bot
    const { Telegraf } = require('telegraf')

    // Определяем бота по telegram_id
    let botToken
    if (telegram_id === '144022504') {
      botToken = process.env.AI_KOSHEY_BOT_TOKEN
    } else {
      botToken = process.env.AI_KOSHEY_BOT_TOKEN // Fallback
    }

    if (!botToken) {
      throw new Error('❌ Bot token не найден')
    }

    const bot = new Telegraf(botToken)

    try {
      // Читаем видео как Buffer
      const videoBuffer = fs.readFileSync(outputVideo)

      // Отправляем видео
      await bot.telegram.sendVideo(
        telegram_id,
        {
          source: videoBuffer,
          filename: `ai-reels-${Date.now()}.mp4`,
        },
        {
          caption: `🎬 AI Рилс готов!\n\n✨ Создано из ${downloadedFrames.length} кадров\n🎭 Шаблон: ${template_id}\n📱 Прямая отправка (без Inngest)\n\n🚀 Система работает!`,
          parse_mode: 'HTML',
        }
      )

      console.log('✅ Видео успешно отправлено в Telegram!')
    } catch (telegramError) {
      throw new Error(`❌ Ошибка отправки в Telegram: ${telegramError.message}`)
    }

    // 6. Очистка временных файлов
    console.log('🧹 5. Очистка временных файлов...')

    try {
      // Удаляем скачанные кадры
      downloadedFrames.forEach(frame => {
        if (fs.existsSync(frame.path)) {
          fs.unlinkSync(frame.path)
        }
      })

      // Удаляем список файлов
      if (fs.existsSync(fileList)) {
        fs.unlinkSync(fileList)
      }

      // Оставляем видео для проверки
      console.log(`📁 Видео сохранено: ${outputVideo}`)
    } catch (cleanupError) {
      console.warn(`⚠️ Ошибка очистки: ${cleanupError.message}`)
    }

    console.log('\n🎉 === ТЕСТИРОВАНИЕ ЗАВЕРШЕНО УСПЕШНО ===')
    console.log(`✅ Видео создано и отправлено в Telegram`)
    console.log(`📁 Файл: ${outputVideo}`)
    console.log(`📊 Кадров обработано: ${downloadedFrames.length}`)
    console.log(`👤 Telegram ID: ${telegram_id}`)
  } catch (error) {
    console.error('\n❌ === ОШИБКА ТЕСТИРОВАНИЯ ===')
    console.error(`💥 ${error.message}`)

    if (error.stack) {
      console.error('📚 Stack trace:')
      console.error(error.stack)
    }

    process.exit(1)
  }
}

// Запускаем тест
if (require.main === module) {
  // Загружаем переменные окружения
  require('dotenv').config()

  console.log('🔧 Переменные окружения:')
  console.log(`SUPABASE_URL: ${process.env.SUPABASE_URL ? '✅' : '❌'}`)
  console.log(
    `SUPABASE_SERVICE_ROLE_KEY: ${process.env.SUPABASE_SERVICE_ROLE_KEY ? '✅' : '❌'}`
  )
  console.log(
    `AI_KOSHEY_BOT_TOKEN: ${process.env.AI_KOSHEY_BOT_TOKEN ? '✅' : '❌'}`
  )

  testDirectReels()
}

module.exports = { testDirectReels }
