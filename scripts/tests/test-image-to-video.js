const { createClient } = require('@supabase/supabase-js')
const fs = require('fs').promises
const path = require('path')
const { exec } = require('child_process')
const { promisify } = require('util')

const execAsync = promisify(exec)

// Инициализация Supabase
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

/**
 * 🎬 ПРОСТАЯ СКЛЕЙКА ФОТО В ВИДЕО
 * Берем фото из базы, скачиваем, склеиваем FFmpeg
 */
async function createVideoFromDatabasePhotos() {
  try {
    console.log('🎬 НАЧИНАЕМ СКЛЕЙКУ ФОТО В ВИДЕО!')

    // 1. Получаем фото из базы данных
    console.log('📊 Получаем фото из базы...')
    const { data, error } = await supabase
      .from('assets')
      .select('*')
      .eq('telegram_id', '144022504')
      .eq('type', 'ai_reels_frames')
      .order('created_at', { ascending: false })
      .limit(1)

    if (error || !data || data.length === 0) {
      throw new Error('Нет фото в базе данных!')
    }

    // 2. Парсим JSON с фото
    const frameRecord = data[0]
    const frames = JSON.parse(frameRecord.text)

    console.log(`✅ Найдено ${frames.length} фото для склейки`)
    frames.forEach((frame, i) => {
      console.log(`  ${i + 1}. ${frame.image_url?.substring(0, 50)}...`)
    })

    // 3. Создаем временную папку
    const tempDir = path.join(process.cwd(), 'temp', 'video-test')
    await fs.mkdir(tempDir, { recursive: true })
    console.log(`📁 Создана временная папка: ${tempDir}`)

    // 4. Скачиваем все фото
    console.log('📥 Скачиваем фото...')
    const localImages = []

    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i]
      const fileName = `frame_${String(i + 1).padStart(3, '0')}.jpg`
      const localPath = path.join(tempDir, fileName)

      try {
        console.log(`  📥 Скачиваем кадр ${i + 1}...`)
        const response = await fetch(frame.image_url)

        if (!response.ok) {
          console.log(`  ❌ Кадр ${i + 1} недоступен (${response.status})`)
          continue
        }

        const buffer = await response.arrayBuffer()
        await fs.writeFile(localPath, Buffer.from(buffer))

        localImages.push({
          index: i + 1,
          path: localPath,
          duration: 5, // 5 секунд каждое фото
        })

        console.log(`  ✅ Кадр ${i + 1} скачан`)
      } catch (error) {
        console.log(`  ❌ Ошибка скачивания кадра ${i + 1}:`, error.message)
      }
    }

    if (localImages.length === 0) {
      throw new Error('Ни одно фото не удалось скачать!')
    }

    console.log(`✅ Скачано ${localImages.length} фото`)

    // 5. Создаем concat файл для FFmpeg
    console.log('🔧 Создаем список для склейки...')
    const concatFile = path.join(tempDir, 'concat_list.txt')
    const concatContent = localImages
      .map(img => `file '${img.path}'\nduration ${img.duration}`)
      .join('\n')

    await fs.writeFile(concatFile, concatContent)
    console.log('✅ Список создан')

    // 6. Склеиваем видео с помощью FFmpeg
    const outputPath = path.join(
      process.cwd(),
      'temp',
      `ai-reels-склейка-${Date.now()}.mp4`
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

    console.log('🔧 Команда FFmpeg:', ffmpegCommand.substring(0, 100) + '...')

    const { stdout, stderr } = await execAsync(ffmpegCommand)

    // 7. Проверяем результат
    const stats = await fs.stat(outputPath)
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2)

    console.log('\n🎉 ВИДЕО СОЗДАНО!')
    console.log(`📁 Путь: ${outputPath}`)
    console.log(`📊 Размер: ${fileSizeMB}MB`)
    console.log(`🎞️ Кадров: ${localImages.length}`)
    console.log(`⏱️ Длительность: ${localImages.length * 5} секунд`)

    // 8. Очищаем временные файлы
    console.log('🧹 Очищаем временные файлы...')
    await fs.rm(tempDir, { recursive: true, force: true })

    return {
      success: true,
      videoPath: outputPath,
      frameCount: localImages.length,
      duration: localImages.length * 5,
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
console.log('🚀 ЗАПУСК СКЛЕЙКИ ФОТО В ВИДЕО')
console.log('='.repeat(50))

createVideoFromDatabasePhotos()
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
