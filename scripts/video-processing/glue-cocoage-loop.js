const fs = require('fs')
const path = require('path')
const { exec } = require('child_process')
const { promisify } = require('util')

const execAsync = promisify(exec)

// 🔄 COCOAGE LOOP GLUE - Склейка замкнутого цикла
console.log('🔄 Начинаю склейку COCOAGE Loop System...')

async function glueCocoageLoop() {
  try {
    // 📂 Пути к готовым видео
    const tempDir = path.join(__dirname, 'temp', 'cocoage-loop-system')
    const video1Path = path.join(tempDir, 'loop_1_with_music.mp4')
    const video2Path = path.join(tempDir, 'loop_2_with_music.mp4')
    const outputPath = path.join(tempDir, 'cocoage_complete_loop.mp4')

    // ✅ Проверяем наличие готовых видео
    if (!fs.existsSync(video1Path)) {
      throw new Error(`Видео 1 не найдено: ${video1Path}`)
    }
    if (!fs.existsSync(video2Path)) {
      throw new Error(`Видео 2 не найдено: ${video2Path}`)
    }

    console.log('📹 Найдены готовые видео:')
    console.log(`   Video 1: ${path.basename(video1Path)} (coco01→coco02)`)
    console.log(`   Video 2: ${path.basename(video2Path)} (coco02→coco01)`)

    // 📝 Создаем временный список для FFmpeg concat
    const concatListPath = path.join(tempDir, 'concat_list.txt')
    const concatContent = [
      `file '${path.resolve(video1Path)}'`,
      `file '${path.resolve(video2Path)}'`,
    ].join('\n')

    fs.writeFileSync(concatListPath, concatContent)
    console.log('📝 Создан concat список для FFmpeg')

    // 🔧 Склеиваем видео через FFmpeg
    console.log('🔧 Склеиваю видео в один LOOP файл...')
    const startTime = Date.now()

    const ffmpegCommand = [
      'ffmpeg',
      '-f',
      'concat',
      '-safe',
      '0',
      `-i "${concatListPath}"`,
      '-c',
      'copy', // Копируем потоки без перекодирования
      '-y',
      `"${outputPath}"`,
    ].join(' ')

    console.log(`   Команда: ${ffmpegCommand}`)
    await execAsync(ffmpegCommand)

    const endTime = Date.now()
    const processingTime = endTime - startTime

    // 📊 Проверяем результат
    if (fs.existsSync(outputPath)) {
      const stats = fs.statSync(outputPath)
      const sizeInMB = (stats.size / (1024 * 1024)).toFixed(2)

      console.log('✅ COCOAGE Complete Loop успешно создан!')
      console.log(`   📁 Файл: ${path.basename(outputPath)}`)
      console.log(`   📊 Размер: ${sizeInMB}MB`)
      console.log(`   ⏱️  Время склейки: ${processingTime}ms`)
      console.log(
        `   🔄 Логика: Video1(coco01→coco02) + Video2(coco02→coco01) = ПОЛНЫЙ LOOP!`
      )

      // 🧹 Убираем временный файл
      fs.unlinkSync(concatListPath)

      return {
        success: true,
        outputPath,
        sizeInMB: parseFloat(sizeInMB),
        processingTime,
      }
    } else {
      throw new Error('Склеенное видео не было создано')
    }
  } catch (error) {
    console.error('❌ Ошибка при склейке COCOAGE Loop:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// 🚀 Запуск склейки
glueCocoageLoop()
  .then(result => {
    if (result.success) {
      console.log('\n🎉 COCOAGE Complete Loop готов к просмотру!')
      console.log(
        `📹 Теперь ты можешь увидеть полный замкнутый цикл в одном файле`
      )
    } else {
      console.log('\n❌ Склейка не удалась:', result.error)
    }
  })
  .catch(console.error)
