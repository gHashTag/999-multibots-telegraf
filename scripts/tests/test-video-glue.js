// Универсальная функция для склейки видео файлов
const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

/**
 * 🎬 Универсальная функция склейки видео
 * @param {Array<string>} videoPaths - Массив путей к видео файлам
 * @param {string} outputPath - Путь для выходного файла
 * @param {Object} options - Опции
 * @returns {Promise<Object>} Результат склейки
 */
async function glueVideos(videoPaths, outputPath, options = {}) {
  console.log('🎬 Начинаю склейку видео...')

  try {
    // Проверяем входные параметры
    if (!Array.isArray(videoPaths) || videoPaths.length === 0) {
      throw new Error('Нужно передать массив путей к видео файлам')
    }

    if (videoPaths.length === 1) {
      console.log('⚠️ Передан только один файл, копирую его...')
      fs.copyFileSync(videoPaths[0], outputPath)
      return {
        success: true,
        output_path: outputPath,
        input_count: 1,
        message: 'Файл скопирован (только один входной файл)',
      }
    }

    console.log('📋 Параметры склейки:', {
      input_files: videoPaths.length,
      output_path: outputPath,
      files: videoPaths.map(p => path.basename(p)),
    })

    // Проверяем что все файлы существуют
    for (const videoPath of videoPaths) {
      if (!fs.existsSync(videoPath)) {
        throw new Error(`Файл не найден: ${videoPath}`)
      }
    }

    // Создаем директорию для выходного файла если не существует
    const outputDir = path.dirname(outputPath)
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
    }

    // Создаем временный файл со списком видео для FFmpeg
    const tempListFile = path.join(outputDir, `video_list_${Date.now()}.txt`)
    const listContent = videoPaths
      .map(videoPath => `file '${path.resolve(videoPath)}'`)
      .join('\n')

    fs.writeFileSync(tempListFile, listContent)
    console.log('📝 Создан список файлов:', tempListFile)

    // Команда FFmpeg для склейки
    const ffmpegCommand = [
      'ffmpeg',
      '-y', // Перезаписывать выходной файл
      '-f',
      'concat', // Формат concat
      '-safe',
      '0', // Разрешить абсолютные пути
      '-i',
      `"${tempListFile}"`, // Входной список файлов
      '-c',
      'copy', // Копировать потоки без перекодирования (быстро)
      `"${outputPath}"`, // Выходной файл
    ].join(' ')

    console.log('🔧 Выполняю команду FFmpeg:', ffmpegCommand)

    // Выполняем команду
    const startTime = Date.now()
    const result = execSync(ffmpegCommand, {
      encoding: 'utf8',
      stdio: 'pipe',
    })

    const duration = Date.now() - startTime

    // Удаляем временный файл
    fs.unlinkSync(tempListFile)

    // Проверяем что выходной файл создан
    if (!fs.existsSync(outputPath)) {
      throw new Error('Выходной файл не был создан')
    }

    // Получаем информацию о файле
    const stats = fs.statSync(outputPath)
    const fileSizeMB = (stats.size / 1024 / 1024).toFixed(2)

    console.log('✅ Склейка завершена успешно!', {
      output_path: outputPath,
      file_size: `${fileSizeMB} MB`,
      duration: `${duration}ms`,
      input_files: videoPaths.length,
    })

    return {
      success: true,
      output_path: outputPath,
      file_size: `${fileSizeMB} MB`,
      duration_ms: duration,
      input_count: videoPaths.length,
      message: 'Видео склеены успешно',
    }
  } catch (error) {
    console.error('❌ Ошибка склейки видео:', error.message)

    return {
      success: false,
      error: error.message,
      input_count: videoPaths?.length || 0,
      message: 'Ошибка при склейке видео',
    }
  }
}

// Тестовая функция
async function testVideoGlue() {
  console.log('🧪 Тестирую функцию склейки видео...')

  // Пример использования - создаем тестовые видео файлы
  const testDir = './temp'
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true })
  }

  // Создаем 3 коротких тестовых видео (по 2 секунды каждое)
  const testVideos = []

  for (let i = 1; i <= 3; i++) {
    const testVideoPath = path.join(testDir, `test_video_${i}.mp4`)

    // Создаем простое тестовое видео с цветным фоном
    const createVideoCommand = [
      'ffmpeg',
      '-y',
      '-f',
      'lavfi',
      '-i',
      `color=c=${['red', 'green', 'blue'][i - 1]}:size=720x1280:duration=2`,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      `"${testVideoPath}"`,
    ].join(' ')

    console.log(`🎨 Создаю тестовое видео ${i}...`)
    execSync(createVideoCommand, { stdio: 'pipe' })

    testVideos.push(testVideoPath)
  }

  // Склеиваем тестовые видео
  const outputPath = path.join(testDir, `glued_video_${Date.now()}.mp4`)

  const result = await glueVideos(testVideos, outputPath)

  console.log('🎯 Результат теста:', result)

  // Удаляем тестовые файлы
  testVideos.forEach(videoPath => {
    if (fs.existsSync(videoPath)) {
      fs.unlinkSync(videoPath)
    }
  })

  return result
}

// Экспортируем функцию
module.exports = {
  glueVideos,
  testVideoGlue,
}

// Если файл запущен напрямую - выполняем тест
if (require.main === module) {
  testVideoGlue()
    .then(result => {
      console.log('✅ Тест завершен:', result.success ? 'УСПЕШНО' : 'С ОШИБКОЙ')
    })
    .catch(error => {
      console.error('❌ Ошибка теста:', error.message)
    })
}
