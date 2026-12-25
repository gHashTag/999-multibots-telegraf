const fs = require('fs').promises
const path = require('path')
const { exec } = require('child_process')
const { promisify } = require('util')

const execAsync = promisify(exec)

/**
 * 🌀 ПРОСТОЙ МОРФИНГ РЕЛС
 * Создаем видео из 5 изображений напрямую через FFmpeg
 */
async function createMorphingVideo() {
  try {
    console.log('🌀 СОЗДАНИЕ МОРФИНГ ВИДЕО...')

    // 1. Находим изображения
    const photosDir = 'src/uploads/144022504/flux-kontext-single'
    const files = await fs.readdir(photosDir)
    const imageFiles = files
      .filter(file => file.endsWith('.jpeg') || file.endsWith('.jpg'))
      .slice(0, 5)

    console.log(`✅ Найдено ${imageFiles.length} изображений:`)
    imageFiles.forEach((file, i) => {
      console.log(`  ${i + 1}. ${file}`)
    })

    // 2. Создаем временную директорию
    const tempDir = path.join(process.cwd(), 'temp', 'morphing-test')
    await fs.mkdir(tempDir, { recursive: true })

    // 3. Копируем изображения с правильными именами
    console.log('\n📁 Подготавливаем кадры...')
    for (let i = 0; i < imageFiles.length; i++) {
      const originalPath = path.join(photosDir, imageFiles[i])
      const newPath = path.join(
        tempDir,
        `frame_${String(i + 1).padStart(3, '0')}.jpg`
      )

      await fs.copyFile(originalPath, newPath)
      console.log(`  ✅ Кадр ${i + 1}: ${newPath}`)
    }

    // 4. Создаем concat файл для FFmpeg
    const concatContent =
      imageFiles
        .map((_, i) => {
          const filename = `frame_${String(i + 1).padStart(3, '0')}.jpg`
          return `file '${filename}'\nduration 3.0` // 3 секунды на кадр
        })
        .join('\n') + "\nfile 'frame_005.jpg'" // Последний кадр для завершения

    const concatFilePath = path.join(tempDir, 'concat_list.txt')
    await fs.writeFile(concatFilePath, concatContent)
    console.log('\n📋 Создан concat файл для FFmpeg')

    // 5. Создаем выходной видео файл
    const outputPath = path.join(tempDir, 'morphing-test-video.mp4')

    console.log('\n🎞️ СОЗДАЕМ ВИДЕО ЧЕРЕЗ FFMPEG...')
    console.log(`Выходной файл: ${outputPath}`)

    // FFmpeg команда для создания видео из кадров
    const ffmpegCommand = [
      'ffmpeg',
      '-f concat',
      '-safe 0',
      `-i "${concatFilePath}"`,
      '-vf "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black"', // Вертикальный формат с черными полосами
      '-c:v libx264',
      '-pix_fmt yuv420p',
      '-r 30', // 30 FPS
      '-y', // Перезаписать файл
      `"${outputPath}"`,
    ].join(' ')

    console.log(`Команда FFmpeg: ${ffmpegCommand}`)

    // Выполняем FFmpeg
    const { stdout, stderr } = await execAsync(ffmpegCommand, {
      cwd: tempDir,
      timeout: 60000, // 60 секунд таймаут
    })

    if (stderr) {
      console.log('FFmpeg stderr:', stderr)
    }

    // 6. Проверяем результат
    const fileExists = await fs
      .access(outputPath)
      .then(() => true)
      .catch(() => false)

    if (fileExists) {
      const fileStats = await fs.stat(outputPath)
      const fileSizeMB = (fileStats.size / (1024 * 1024)).toFixed(2)

      console.log('\n🎉 ВИДЕО СОЗДАНО УСПЕШНО!')
      console.log(`📁 Путь: ${outputPath}`)
      console.log(`📊 Размер: ${fileSizeMB}MB`)
      console.log(`⏱️ Длительность: ~15 секунд`)

      // 7. Отправляем видео через Telegram Bot API
      console.log('\n📤 ОТПРАВЛЯЕМ ВИДЕО В TELEGRAM...')
      await sendVideoToTelegram(outputPath, fileSizeMB)

      return {
        success: true,
        path: outputPath,
        size: fileSizeMB,
      }
    } else {
      throw new Error('Видео файл не был создан')
    }
  } catch (error) {
    console.error('❌ ОШИБКА:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

/**
 * 📤 Отправляем видео в Telegram через Bot API
 */
async function sendVideoToTelegram(videoPath, fileSize) {
  try {
    const FormData = require('form-data')
    const fetch = require('node-fetch')

    // Telegram Bot Token из environment
    const botToken = process.env.TELEGRAM_BOT_TOKEN
    if (!botToken) {
      console.log('⚠️ TELEGRAM_BOT_TOKEN не найден в окружении')
      return false
    }

    const form = new FormData()
    form.append('chat_id', '144022504') // НейроКодер ID
    form.append('video', await fs.readFile(videoPath), {
      filename: 'morphing-test.mp4',
      contentType: 'video/mp4',
    })
    form.append(
      'caption',
      '🌀 **Тестовый морфинг релс готов!**\n\n' +
        `🎞️ **Кадров:** 5\n` +
        `⏱️ **Длительность:** ~15 секунд\n` +
        `📊 **Размер:** ${fileSize}MB\n` +
        `🎨 **Формат:** 1080x1920 (вертикальный)\n\n` +
        '✨ Это тестовый пример морфинг системы!'
    )
    form.append('parse_mode', 'Markdown')

    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendVideo`,
      {
        method: 'POST',
        body: form,
      }
    )

    const result = await response.json()

    if (result.ok) {
      console.log('✅ Видео успешно отправлено в Telegram!')
      return true
    } else {
      console.log('❌ Ошибка отправки в Telegram:', result.description)
      return false
    }
  } catch (error) {
    console.error('❌ Ошибка отправки в Telegram:', error.message)
    return false
  }
}

// Проверяем наличие FFmpeg
async function checkFFmpeg() {
  try {
    const { stdout } = await execAsync('ffmpeg -version')
    console.log('✅ FFmpeg доступен')
    return true
  } catch (error) {
    console.log('❌ FFmpeg не найден. Установите FFmpeg для создания видео.')
    return false
  }
}

// Запускаем тест
console.log('🚀 ЗАПУСК СОЗДАНИЯ МОРФИНГ ВИДЕО')

checkFFmpeg()
  .then(hasFFmpeg => {
    if (hasFFmpeg) {
      return createMorphingVideo()
    } else {
      throw new Error('FFmpeg не доступен')
    }
  })
  .then(result => {
    if (result.success) {
      console.log('\n🎯 ВИДЕО СОЗДАНО И ОТПРАВЛЕНО!')
    } else {
      console.log('\n💥 ОШИБКА СОЗДАНИЯ ВИДЕО!')
    }
  })
  .catch(error => {
    console.error('💥 КРИТИЧЕСКАЯ ОШИБКА:', error.message)
  })
