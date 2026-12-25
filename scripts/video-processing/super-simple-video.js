const fs = require('fs').promises
const path = require('path')
const { exec } = require('child_process')
const { promisify } = require('util')

const execAsync = promisify(exec)

/**
 * 🎬 СУПЕР ПРОСТОЕ ПРЕВРАЩЕНИЕ ФОТО В ВИДЕО
 * Без сложных фильтров - только базовое
 */
async function superSimplePhotoToVideo() {
  try {
    console.log('🎬 СУПЕР ПРОСТОЕ ФОТО → ВИДЕО!')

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

    console.log(`✅ Найдено ${imageFiles.length} фото:`)
    imageFiles.forEach((file, i) => {
      console.log(`  ${i + 1}. ${file}`)
    })

    // 2. Создаем временную папку для видео
    const tempDir = path.join(process.cwd(), 'temp', 'super-simple')
    await fs.mkdir(tempDir, { recursive: true })
    console.log(`📁 Временная папка: ${tempDir}`)

    // 3. Превращаем каждое фото в видео СУПЕР ПРОСТО
    console.log('\n🎞️ ПРЕВРАЩАЕМ ФОТО В ВИДЕО (СУПЕР ПРОСТО)...')
    const videoFiles = []

    for (let i = 0; i < imageFiles.length; i++) {
      const photoFile = imageFiles[i]
      const photoPath = path.join(process.cwd(), photosDir, photoFile)
      const videoPath = path.join(tempDir, `video_${i + 1}.mp4`)

      console.log(`\n📸 Обрабатываем фото ${i + 1}: ${photoFile}`)

      // СУПЕР ПРОСТАЯ команда FFmpeg
      const command = `ffmpeg -loop 1 -i "${photoPath}" -t 5 -r 30 -pix_fmt yuv420p -c:v libx264 -preset fast -crf 23 -y "${videoPath}"`

      console.log(`🔧 FFmpeg команда: ${command.substring(0, 100)}...`)

      try {
        const { stdout, stderr } = await execAsync(command)

        // Проверяем, что видео создалось
        const stats = await fs.stat(videoPath)
        const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2)

        console.log(`✅ Видео ${i + 1} создано: ${fileSizeMB}MB`)
        videoFiles.push(videoPath)
      } catch (error) {
        console.log(`❌ Ошибка создания видео ${i + 1}:`, error.message)
      }
    }

    if (videoFiles.length === 0) {
      throw new Error('Ни одно видео не удалось создать!')
    }

    console.log(`\n✅ Создано ${videoFiles.length} видео файлов`)

    // 4. Создаем concat файл для склейки видео
    console.log('\n🔧 Создаем список для склейки видео...')
    const concatFile = path.join(tempDir, 'video_concat_list.txt')

    const concatContent = videoFiles
      .map(videoPath => `file '${videoPath}'`)
      .join('\n')

    await fs.writeFile(concatFile, concatContent)
    console.log('✅ Список видео создан')

    // 5. Склеиваем все видео в один ролик
    const finalVideoPath = path.join(
      process.cwd(),
      'temp',
      `супер-простой-ролик-${Date.now()}.mp4`
    )

    console.log('\n🎬 СКЛЕИВАЕМ ВСЕ ВИДЕО В ОДИН РОЛИК...')
    const concatCommand = `ffmpeg -f concat -safe 0 -i "${concatFile}" -c copy -y "${finalVideoPath}"`

    console.log(`🔧 Команда склейки: ${concatCommand}`)

    const { stdout, stderr } = await execAsync(concatCommand)

    // 6. Проверяем финальный результат
    const finalStats = await fs.stat(finalVideoPath)
    const finalSizeMB = (finalStats.size / (1024 * 1024)).toFixed(2)

    console.log('\n🎉 СУПЕР ПРОСТОЙ РОЛИК СОЗДАН!')
    console.log(`📁 Путь: ${finalVideoPath}`)
    console.log(`📊 Размер: ${finalSizeMB}MB`)
    console.log(`🎞️ Видео частей: ${videoFiles.length}`)
    console.log(`⏱️ Общая длительность: ${videoFiles.length * 5} секунд`)

    // 7. Очищаем временные файлы
    console.log('\n🧹 Очищаем временные файлы...')
    await fs.rm(tempDir, { recursive: true, force: true })

    return {
      success: true,
      finalVideoPath: finalVideoPath,
      videoCount: videoFiles.length,
      totalDuration: videoFiles.length * 5,
      fileSize: finalSizeMB + 'MB',
    }
  } catch (error) {
    console.error('❌ ОШИБКА СОЗДАНИЯ РОЛИКА:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запускаем создание ролика
console.log('🚀 СУПЕР ПРОСТОЕ ФОТО → ВИДЕО → СКЛЕЙКА')
console.log('='.repeat(50))

superSimplePhotoToVideo()
  .then(result => {
    if (result.success) {
      console.log('\n✅ УСПЕХ! СУПЕР ПРОСТОЙ РОЛИК ГОТОВ!')
      console.log('🎬 Результат:', result)
    } else {
      console.log('\n❌ НЕУДАЧА!')
      console.log('💥 Ошибка:', result.error)
    }
  })
  .catch(error => {
    console.error('\n💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
