/**
 * 🔄 Тестовый скрипт для Universal Loop Function
 *
 * Создает замкнутый цикл из любого количества изображений:
 * Video 1: 01.jpeg → 02.jpeg
 * Video 2: 02.jpeg → 03.jpeg
 * Video N: N.jpeg → 01.jpeg (замыкает цикл)
 *
 * Результат: Video 1 → Video 2 → Video N → Video 1 → ∞ LOOP!
 */

const path = require('path')

const INNGEST_BASE_URL = 'http://localhost:8288'

async function testUniversalLoop() {
  try {
    console.log('🔄 Тестирую универсальную функцию цикла...')

    // Используем ассеты COCOAGE для тестирования
    const cocoageAssetsPath = path.join(
      __dirname,
      'assets',
      'examples',
      'cocoage'
    )

    const testImages = [
      path.join(cocoageAssetsPath, 'coco01.jpeg'),
      path.join(cocoageAssetsPath, 'coco02.jpeg'),
      path.join(cocoageAssetsPath, '01.png'),
    ]

    const musicPath = path.join(
      cocoageAssetsPath,
      'daeneilo - the weeknd future - low life (slowed).MP3'
    )

    console.log('📸 Тестовые изображения:')
    testImages.forEach((img, index) => {
      console.log(`  ${index + 1}. ${path.basename(img)}`)
    })

    console.log(`🎵 Фоновая музыка: ${path.basename(musicPath)}`)

    // Данные для события
    const eventData = {
      name: 'universal-loop/generate',
      data: {
        images: testImages,
        userId: 'test-user-123',
        chatId: '144022504', // Мой чат ID
        musicPath: musicPath,
        videoDuration: 5, // 5 секунд на каждое видео
        totalLoops: 2, // 2 полных цикла
      },
    }

    console.log('📤 Отправляю событие в Inngest...')

    // Отправляем событие в Inngest
    const response = await fetch(
      `${INNGEST_BASE_URL}/e/999-multibots-telegraf`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventData),
      }
    )

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`HTTP ${response.status}: ${errorText}`)
    }

    const result = await response.json()
    console.log('✅ Событие отправлено успешно!')
    console.log('📊 Результат:', result)

    console.log('\n🔄 Ожидаемый результат:')
    console.log('Video 1: coco01.jpeg → coco02.jpeg')
    console.log('Video 2: coco02.jpeg → 01.png')
    console.log('Video 3: 01.png → coco01.jpeg (замыкает цикл)')
    console.log('Повторяется 2 раза = 6 видео сегментов')
    console.log('Общая длительность: 30 секунд')
    console.log('Результат: Бесконечный цикл с музыкой!')

    console.log('\n🎯 Проверьте выполнение на дашборде:')
    console.log(`   ${INNGEST_BASE_URL}`)
    console.log(
      '\n⏳ Ожидайте создания универсального цикла и доставки клиенту...'
    )

    return result
  } catch (error) {
    console.error('❌ Ошибка тестирования:', error)
    console.error('Детали ошибки:', error.message)
  }
}

// Проверяем доступность Inngest сервера
async function checkInngestServer() {
  try {
    console.log('🔍 Проверяем Inngest сервер на порту 8288...')

    const response = await fetch(INNGEST_BASE_URL)
    if (response.ok) {
      console.log('✅ Inngest сервер доступен')
      return true
    } else {
      console.log('❌ Inngest сервер недоступен:', response.status)
      return false
    }
  } catch (error) {
    console.log('❌ Inngest сервер недоступен:', error.message)
    return false
  }
}

// Основная функция
async function main() {
  console.log('🔄 === UNIVERSAL LOOP FUNCTION TEST ===\n')

  // Проверяем сервер
  const serverAvailable = await checkInngestServer()
  if (!serverAvailable) {
    console.log('\n💡 Запустите Inngest сервер:')
    console.log('   npx inngest-cli@latest dev')
    console.log('   или проверьте, что он запущен на порту 8288')
    process.exit(1)
  }

  // Запускаем тест
  await testUniversalLoop()
}

// Запуск
if (require.main === module) {
  main().catch(error => {
    console.error('💥 Критическая ошибка:', error)
    process.exit(1)
  })
}
