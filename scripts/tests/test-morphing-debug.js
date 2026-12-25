/**
 * 🌀 Тестовый скрипт для отладки МОРФИНГ функции
 *
 * Отправляет событие 'reels/generate-morphing' напрямую в Inngest
 * и отслеживает выполнение для диагностики проблемы
 */

const INNGEST_BASE_URL = 'http://localhost:8288'

async function testMorphingFunction() {
  console.log('🌀 Тестирование МОРФИНГ функции...\n')

  try {
    // 1. Проверяем доступность Inngest
    console.log('📡 Проверяем доступность Inngest...')
    const healthCheck = await fetch(`${INNGEST_BASE_URL}/dev`)

    if (!healthCheck.ok) {
      throw new Error(`Inngest недоступен: ${healthCheck.status}`)
    }
    console.log('✅ Inngest доступен\n')

    // 2. Проверяем список функций
    console.log('📋 Проверяем зарегистрированные функции...')
    const functionsResponse = await fetch(`${INNGEST_BASE_URL}/dev`)
    const functionsData = await functionsResponse.text()

    if (functionsData.includes('generate-reels-morphing')) {
      console.log('✅ Функция generate-reels-morphing найдена')
    } else {
      console.log('❌ Функция generate-reels-morphing НЕ найдена')
      console.log(
        '📝 Доступные функции в ответе:',
        functionsData.substring(0, 500)
      )
    }
    console.log('')

    // 3. Отправляем тестовое событие морфинга
    console.log('🚀 Отправляем событие морфинга...')

    const morphingEvent = {
      name: 'reels/generate-morphing',
      data: {
        telegram_id: 144022504,
        username: 'playra',
        bot_name: 'neuroblogger_bot',
        template_id: 'morphing',
        user_photo_url: 'https://example.com/test-photo.jpg',
        additional_prompt: 'elegant makeup transformation, professional beauty',
        is_ru: true,
        morphing_mode: true,
        total_frames: 5,
        test_mode: true, // Флаг для тестирования
        timestamp: Date.now(),
      },
    }

    console.log('📝 Данные события:', JSON.stringify(morphingEvent, null, 2))

    const eventResponse = await fetch(
      `${INNGEST_BASE_URL}/e/999-multibots-telegraf`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(morphingEvent),
      }
    )

    if (!eventResponse.ok) {
      const errorText = await eventResponse.text()
      throw new Error(
        `Ошибка отправки события: ${eventResponse.status} - ${errorText}`
      )
    }

    const eventResult = await eventResponse.json()
    console.log('✅ Событие отправлено успешно!')
    console.log('📋 Результат:', JSON.stringify(eventResult, null, 2))

    // 4. Мониторинг выполнения
    console.log('\n⏳ Мониторинг выполнения (30 секунд)...')
    console.log('💡 Проверьте дашборд Inngest: http://localhost:8288')
    console.log('💡 Проверьте логи бота: tail -f node-app.log')

    // Ждем 30 секунд для анализа
    await new Promise(resolve => setTimeout(resolve, 30000))

    console.log('\n🏁 Тестирование завершено!')
    console.log('🔍 Проверьте логи и дашборд для диагностики')
  } catch (error) {
    console.error('\n❌ Ошибка тестирования:', error.message)

    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 Решение: Запустите Inngest Dev Server:')
      console.log('   cd /Users/playra/999-multibots-telegraf')
      console.log('   pnpm inngest:dev')
    }
  }
}

// Запускаем тест
testMorphingFunction().catch(console.error)
