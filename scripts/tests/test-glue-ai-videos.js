const fs = require('fs').promises
const path = require('path')
const { exec } = require('child_process')
const { promisify } = require('util')

const execAsync = promisify(exec)

/**
 * 🕉️ СКЛЕЙКА ДВУХ AI-ВИДЕО В ОДИН РОЛИК
 * Берем два готовых AI-видео и склеиваем их в финальный ролик
 */
async function glueAiVideos() {
  try {
    console.log('🎬 СКЛЕЙКА ДВУХ AI-ВИДЕО В ОДИН РОЛИК!')

    // Пути к двум готовым AI-видео
    const video1Path =
      'uploads/144022504/image-to-video/1751178497925_tmp8531_md8.mp4'
    const video2Path =
      'uploads/144022504/image-to-video/1751178789773_tmpgne4zxoo.mp4'

    // Проверяем, что файлы существуют
    try {
      await fs.access(video1Path)
      await fs.access(video2Path)
      console.log('✅ Оба AI-видео найдены')
    } catch (error) {
      throw new Error('Один или оба AI-видео файла не найдены!')
    }

    // Получаем размеры файлов
    const stats1 = await fs.stat(video1Path)
    const stats2 = await fs.stat(video2Path)
    const size1MB = (stats1.size / (1024 * 1024)).toFixed(2)
    const size2MB = (stats2.size / (1024 * 1024)).toFixed(2)

    console.log(`📊 Видео 1: ${size1MB}MB`)
    console.log(`📊 Видео 2: ${size2MB}MB`)

    // Создаем временную папку
    const tempDir = path.join(process.cwd(), 'temp', 'ai-video-glue')
    await fs.mkdir(tempDir, { recursive: true })
    console.log(`📁 Временная папка: ${tempDir}`)

    // Создаем concat файл для FFmpeg
    console.log('🔧 Создаем список для склейки AI-видео...')
    const concatFile = path.join(tempDir, 'ai_videos_concat.txt')

    const concatContent = [
      `file '${path.resolve(video1Path)}'`,
      `file '${path.resolve(video2Path)}'`,
    ].join('\n')

    await fs.writeFile(concatFile, concatContent)
    console.log('✅ Список AI-видео создан')
    console.log('📝 Содержимое:', concatContent)

    // Склеиваем AI-видео
    const finalVideoPath = path.join(
      process.cwd(),
      'temp',
      `ai-reels-финал-${Date.now()}.mp4`
    )

    console.log('\n🎬 СКЛЕИВАЕМ AI-ВИДЕО...')
    const concatCommand = `ffmpeg -f concat -safe 0 -i "${concatFile}" -c copy -y "${finalVideoPath}"`

    console.log(`🔧 Команда склейки: ${concatCommand}`)

    const { stdout, stderr } = await execAsync(concatCommand)

    // Проверяем финальный результат
    const finalStats = await fs.stat(finalVideoPath)
    const finalSizeMB = (finalStats.size / (1024 * 1024)).toFixed(2)

    console.log('\n🎉 ФИНАЛЬНЫЙ AI-РОЛИК СОЗДАН!')
    console.log(`📁 Путь: ${finalVideoPath}`)
    console.log(`📊 Размер: ${finalSizeMB}MB`)
    console.log(`🎞️ AI-видео частей: 2`)
    console.log(`⏱️ Примерная длительность: ~10 секунд`)

    // Очищаем временные файлы
    console.log('\n🧹 Очищаем временные файлы...')
    await fs.rm(tempDir, { recursive: true, force: true })

    return {
      success: true,
      finalVideoPath: finalVideoPath,
      videoCount: 2,
      fileSize: finalSizeMB + 'MB',
    }
  } catch (error) {
    console.error('❌ ОШИБКА СКЛЕЙКИ AI-ВИДЕО:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запускаем склейку AI-видео
console.log('🚀 СКЛЕЙКА AI-ВИДЕО В ФИНАЛЬНЫЙ РОЛИК')
console.log('='.repeat(50))

glueAiVideos()
  .then(result => {
    if (result.success) {
      console.log('\n✅ УСПЕХ! AI-РОЛИК ГОТОВ!')
      console.log('🎬 Результат:', result)
    } else {
      console.log('\n❌ НЕУДАЧА!')
      console.log('💥 Ошибка:', result.error)
    }
  })
  .catch(error => {
    console.error('\n💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
