const fs = require('fs').promises
const path = require('path')
const { exec } = require('child_process')
const { promisify } = require('util')

const execAsync = promisify(exec)

/**
 * 🎬 ПРОСТАЯ СКЛЕЙКА ЛОКАЛЬНЫХ ФОТО В ВИДЕО
 * Берем 3 первых фото, делаем по 5 секунд каждое, склеиваем!
 */
async function glueLocalPhotosToVideo() {
  try {
    console.log('🎬 СКЛЕИВАЕМ ЛОКАЛЬНЫЕ ФОТО В ВИДЕО!')

    // 1. Ищем локальные фото
    const photosDir = 'src/uploads/144022504/flux-kontext-single'
    const files = await fs.readdir(photosDir)
    const imageFiles = files
      .filter(
        file =>
          file.endsWith('.jpg') ||
          file.endsWith('.jpeg') ||
          file.endsWith('.png')
      )
      .slice(0, 3) // Берем первые 3 фото

    if (imageFiles.length === 0) {
      throw new Error('Нет фото в папке!')
    }

    console.log(`✅ Найдено ${imageFiles.length} фото:`)
    imageFiles.forEach((file, i) => {
      console.log(`  ${i + 1}. ${file}`)
    })

    // 2. Создаем временную папку
    const tempDir = path.join(process.cwd(), 'temp', 'simple-video')
    await fs.mkdir(tempDir, { recursive: true })
    console.log(`📁 Временная папка: ${tempDir}`)

    // 3. Создаем concat файл для FFmpeg
    console.log('🔧 Создаем список для склейки...')
    const concatFile = path.join(tempDir, 'concat_list.txt')

    const concatContent = imageFiles
      .map(file => {
        const fullPath = path.join(process.cwd(), photosDir, file)
        return `file '${fullPath}'\nduration 5` // 5 секунд каждое фото
      })
      .join('\n')

    await fs.writeFile(concatFile, concatContent)
    console.log('✅ Список создан')
    console.log('📝 Содержимое:', concatContent)

    // 4. Склеиваем видео
    const outputPath = path.join(
      process.cwd(),
      'temp',
      `простая-склейка-${Date.now()}.mp4`
    )

    console.log('🎞️ СКЛЕИВАЕМ ВИДЕО...')
    const ffmpegCommand = [
      'ffmpeg',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatFile,
      '-vf',
      'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2',
      '-r',
      '30',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '23',
      '-y',
      outputPath,
    ].join(' ')

    console.log('🔧 Команда FFmpeg:', ffmpegCommand)

    const { stdout, stderr } = await execAsync(ffmpegCommand)

    // 5. Проверяем результат
    const stats = await fs.stat(outputPath)
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2)

    console.log('\n🎉 ВИДЕО СОЗДАНО!')
    console.log(`📁 Путь: ${outputPath}`)
    console.log(`📊 Размер: ${fileSizeMB}MB`)
    console.log(`🎞️ Фото: ${imageFiles.length}`)
    console.log(`⏱️ Длительность: ${imageFiles.length * 5} секунд`)

    // 6. Очищаем временные файлы
    console.log('🧹 Очищаем временные файлы...')
    await fs.rm(tempDir, { recursive: true, force: true })

    return {
      success: true,
      videoPath: outputPath,
      photoCount: imageFiles.length,
      duration: imageFiles.length * 5,
      fileSize: fileSizeMB + 'MB',
    }
  } catch (error) {
    console.error('❌ ОШИБКА СКЛЕЙКИ:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запускаем склейку
console.log('🚀 ПРОСТАЯ СКЛЕЙКА ЛОКАЛЬНЫХ ФОТО')
console.log('='.repeat(50))

glueLocalPhotosToVideo()
  .then(result => {
    if (result.success) {
      console.log('\n✅ УСПЕХ! ВИДЕО ГОТОВО!')
      console.log('🎬 Результат:', result)
    } else {
      console.log('\n❌ НЕУДАЧА!')
      console.log('💥 Ошибка:', result.error)
    }
  })
  .catch(error => {
    console.error('\n💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
