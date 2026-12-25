const fs = require('fs').promises
const path = require('path')

/**
 * 🌀 ТЕСТОВЫЙ МОРФИНГ РЕЛС
 * Берем 5 готовых изображений и создаем морфинг видео
 */
async function createTestMorphingReel() {
  try {
    console.log('🌀 ЗАПУСК ТЕСТОВОГО МОРФИНГА!')

    // 1. Находим 5 первых изображений из папки
    const photosDir = 'src/uploads/144022504/flux-kontext-single'
    const files = await fs.readdir(photosDir)
    const imageFiles = files
      .filter(file => file.endsWith('.jpeg') || file.endsWith('.jpg'))
      .slice(0, 5) // Берем первые 5 изображений

    if (imageFiles.length < 5) {
      throw new Error(
        `Найдено только ${imageFiles.length} изображений, нужно минимум 5`
      )
    }

    console.log(`✅ Найдено ${imageFiles.length} изображений для морфинга:`)
    imageFiles.forEach((file, i) => {
      console.log(`  ${i + 1}. ${file}`)
    })

    // 2. Создаем структуру кадров для ImageToVideoComposer
    const frames = imageFiles.map((filename, index) => ({
      frameNumber: index + 1,
      image_url: `file://${path.resolve(photosDir, filename)}`, // Локальный путь как URL
      duration: 3, // 3 секунды на кадр = 15 секунд общей длительности
    }))

    console.log('\n🎬 Структура кадров:')
    frames.forEach(frame => {
      console.log(`  Кадр ${frame.frameNumber}: ${frame.duration}с`)
    })

    // 3. Импортируем ImageToVideoComposer динамически
    console.log('\n🔧 Импортируем ImageToVideoComposer...')
    const { ImageToVideoComposer } = await import(
      './src/scenes/reelsGenerationScene/services/imageToVideoComposer'
    )

    // 4. Создаем видео из кадров
    console.log('\n🎞️ СОЗДАЕМ МОРФИНГ ВИДЕО...')
    const videoResult = await ImageToVideoComposer.createVideoFromImages({
      frames: frames,
      telegram_id: '144022504', // НейроКодер ID
      template_id: 'test_morphing',
      output_resolution: '1080x1920', // Вертикальный формат релсов
      fps: 30,
    })

    if (videoResult.success) {
      console.log('\n🎉 МОРФИНГ ВИДЕО СОЗДАНО!')
      console.log(`📁 Путь: ${videoResult.video_path}`)
      console.log(`📊 Размер: ${videoResult.file_size}`)
      console.log(`⏱️ Длительность: ${videoResult.duration} секунд`)

      // 5. Отправляем видео через DirectVideoSender
      console.log('\n📤 ОТПРАВЛЯЕМ ВИДЕО ЧЕРЕЗ TELEGRAM...')
      const { DirectVideoSender } = await import(
        './src/scenes/reelsGenerationScene/services/directVideoSender'
      )

      const sendResult = await DirectVideoSender.sendVideoToUser(
        '144022504', // НейроКодер ID
        videoResult.video_path,
        '🌀 **Тестовый морфинг релс готов!**\n\n' +
          `🎞️ **Кадров:** ${frames.length}\n` +
          `⏱️ **Длительность:** ${videoResult.duration}с\n` +
          `📊 **Размер:** ${videoResult.file_size}\n` +
          `🎨 **Формат:** 1080x1920 (вертикальный)\n\n` +
          '✨ Это тестовый пример морфинг системы!'
      )

      if (sendResult.success) {
        console.log('✅ Видео успешно отправлено в Telegram!')
      } else {
        console.log('❌ Ошибка отправки в Telegram:', sendResult.error)
      }
    } else {
      console.log('\n❌ ОШИБКА СОЗДАНИЯ ВИДЕО:', videoResult.error)
    }

    return videoResult
  } catch (error) {
    console.error('❌ ОШИБКА МОРФИНГА:', error.message)
    return {
      success: false,
      error: error.message,
    }
  }
}

// Запускаем тест
console.log('🚀 ЗАПУСК ТЕСТОВОГО МОРФИНГА РЕЛСА')
createTestMorphingReel()
  .then(result => {
    if (result.success) {
      console.log('\n🎯 ТЕСТ ЗАВЕРШЕН УСПЕШНО!')
    } else {
      console.log('\n💥 ТЕСТ ЗАВЕРШЕН С ОШИБКОЙ!')
    }
  })
  .catch(error => {
    console.error('💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
