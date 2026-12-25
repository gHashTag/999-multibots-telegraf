import { DirectVideoSender } from './src/scenes/reelsGenerationScene/services/directVideoSender'
import fs from 'fs'
import path from 'path'

/**
 * 📤 ОТПРАВКА ГОТОВОГО МОРФИНГ ВИДЕО
 */
async function sendMorphingVideo() {
  try {
    console.log('📤 ОТПРАВКА МОРФИНГ ВИДЕО В TELEGRAM...')

    const videoPath = path.join(
      process.cwd(),
      'temp',
      'morphing-test',
      'morphing-test-video.mp4'
    )

    console.log(`📁 Путь к видео: ${videoPath}`)

    // Проверяем что файл существует
    if (!fs.existsSync(videoPath)) {
      throw new Error(`Видео файл не найден: ${videoPath}`)
    }

    // Перемещаем видео в temp директорию с правильным именем
    const newVideoPath = path.join(
      process.cwd(),
      'temp',
      `ai-reels-144022504-${Date.now()}.mp4`
    )

    fs.copyFileSync(videoPath, newVideoPath)
    console.log(`📋 Видео скопировано в: ${newVideoPath}`)

    // Создаем экземпляр DirectVideoSender
    const videoSender = new DirectVideoSender()

    // Отправляем видео
    await videoSender.sendLatestVideoToUser('144022504', 'morphing_test')

    console.log('✅ ВИДЕО УСПЕШНО ОТПРАВЛЕНО В TELEGRAM!')
    console.log('🎊 Проверь чат - морфинг релс готов!')
    return true
  } catch (error) {
    console.error('❌ КРИТИЧЕСКАЯ ОШИБКА:', error.message)
    return false
  }
}

// Запускаем отправку
console.log('🚀 ЗАПУСК ОТПРАВКИ МОРФИНГ ВИДЕО')
sendMorphingVideo()
  .then(success => {
    if (success) {
      console.log('\n🎯 МОРФИНГ ВИДЕО ДОСТАВЛЕНО!')
      console.log(
        '💫 Теперь можешь оценить результат и решить о дальнейшем развитии!'
      )
    } else {
      console.log('\n💥 ОШИБКА ДОСТАВКИ!')
    }
  })
  .catch(error => {
    console.error('💥 КРИТИЧЕСКАЯ ОШИБКА:', error)
  })
