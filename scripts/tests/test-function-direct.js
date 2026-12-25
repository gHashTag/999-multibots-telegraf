#!/usr/bin/env node

/**
 * 🧪 ПРЯМОЙ ТЕСТ ФУНКЦИИ REELS
 * Вызывает функцию напрямую без Telegram бота и Inngest
 */

console.log('🧪 ТЕСТИРУЮ ИСПРАВЛЕННУЮ ФУНКЦИЮ REELS НАПРЯМУЮ!')
console.log('')

// Импортируем функцию генерации
async function testReelsFunction() {
  try {
    console.log('📦 Импортирую функцию generateAIReel...')

    const { generateAIReel } = await import(
      './src/scenes/reelsGenerationScene/services/reelsGenerationService.ts'
    )

    console.log('✅ Функция импортирована успешно!')
    console.log('')

    // Тестовые параметры с РЕАЛЬНЫМ ПУТЕМ К ФАЙЛУ
    const testParams = {
      template: {
        id: 'product_advert',
        title_ru: '🛍️ Реклама продукта',
        title_en: '🛍️ Product Advertisement',
        scenes: [],
        totalFrames: 6,
        totalDuration: 30,
      },
      userPrompt: 'ПРЯМОЙ ТЕСТ - роскошный крем COCOAGE',
      avatarPhotoUrl:
        '/Users/playra/999-multibots-telegraf/assets/examples/cocoage/coco01.jpeg', // РЕАЛЬНЫЙ ПУТЬ!
      productImageUrl:
        '/Users/playra/999-multibots-telegraf/assets/examples/cocoage/cream.png', // РЕАЛЬНЫЙ ПУТЬ!
      productName: 'COCOAGE TEST',
      telegram_id: '144022504',
      username: 'playra',
      is_ru: true,
      ctx: null,
    }

    console.log('🎬 Вызываю generateAIReel с параметрами:')
    console.log('- avatarPhotoUrl:', testParams.avatarPhotoUrl)
    console.log('- productImageUrl:', testParams.productImageUrl)
    console.log('- productName:', testParams.productName)
    console.log('')

    const result = await generateAIReel(testParams)

    console.log('🎉 РЕЗУЛЬТАТ:')
    console.log('- success:', result.success)
    console.log('- totalFrames:', result.totalFrames)
    console.log('- error:', result.error || 'Нет ошибок')
    console.log('')

    if (result.success) {
      console.log('✅ ФУНКЦИЯ РАБОТАЕТ! Фотографии должны генерироваться!')
      console.log('📸 Кадры:', result.frames?.length || 0)

      // Показываем детали кадров если есть
      if (result.frames && result.frames.length > 0) {
        console.log('')
        console.log('🎬 ДЕТАЛИ КАДРОВ:')
        result.frames.forEach((frame, index) => {
          console.log(`📸 Кадр ${index + 1}:`)
          console.log(`   - Название: ${frame.title}`)
          console.log(`   - Успех: ${frame.success ? '✅' : '❌'}`)
          if (frame.imageUrl) {
            console.log(`   - URL: ${frame.imageUrl}`)
          }
          if (frame.error) {
            console.log(`   - Ошибка: ${frame.error}`)
          }
        })
      }
    } else {
      console.log('❌ ФУНКЦИЯ НЕ РАБОТАЕТ!')
      console.log('🚨 Ошибка:', result.error)
    }
  } catch (error) {
    console.log('💥 КРИТИЧЕСКАЯ ОШИБКА:')
    console.log(error.message)
    console.log('')
    console.log('📊 Stack trace:')
    console.log(error.stack)
  }
}

// Запускаем тест
testReelsFunction()
