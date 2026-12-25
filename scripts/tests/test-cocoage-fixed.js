/**
 * 🎬 Тестовый скрипт для проверки исправленной функции AI Reels
 *
 * Проверяет работу generateReelsFunction с правильными полями
 */

const INNGEST_BASE_URL = 'http://localhost:8288'

async function testFixedReelsFunction() {
  console.log('🎬 Тестирование ИСПРАВЛЕННОЙ COCOAGE AI Reels функции...\n')

  try {
    // 1. Проверяем доступность Inngest
    console.log('📡 Проверяем доступность Inngest...')
    const healthCheck = await fetch(`${INNGEST_BASE_URL}`)

    if (!healthCheck.ok) {
      throw new Error(`Inngest недоступен: ${healthCheck.status}`)
    }
    console.log('✅ Inngest доступен\n')

    // 2. Отправляем ИСПРАВЛЕННОЕ событие с правильными полями
    console.log('📨 Отправляем событие reels/generate с правильными полями...')

    const eventData = {
      name: 'reels/generate', // ✅ Правильное название события
      data: {
        telegram_id: 144022504,
        username: 'neuro_sage',
        bot_name: 'ai_koshey_bot',
        template_id: 'cocoage_beauty',
        user_photo_url:
          'https://api.telegram.org/file/bot6389824290:AAFDrCwCXlW6tXSIvIeSfuHNmHW0hEoUhwo/photos/file_206.jpg',
        additional_prompt:
          'создай элегантную косметическую рекламу с профессиональным макияжем и роскошной эстетикой', // ✅ Правильное поле
        is_ru: true,
        test_mode: true,
        timestamp: Date.now(),
      },
    }

    console.log('📝 Данные события:', JSON.stringify(eventData, null, 2))

    const eventResponse = await fetch(`${INNGEST_BASE_URL}/e/local`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventData),
    })

    if (!eventResponse.ok) {
      const errorText = await eventResponse.text()
      throw new Error(
        `Ошибка отправки события: ${eventResponse.status} - ${errorText}`
      )
    }

    const eventResult = await eventResponse.json()
    console.log('✅ Событие отправлено успешно!')
    console.log('📊 ID события:', eventResult.ids?.[0] || 'unknown')
    console.log('')

    // 3. Ожидаем выполнения и проверяем логи
    console.log('⏳ Ожидаем выполнения функции (30 секунд)...')
    console.log('🔍 Следите за логами в терминале бота...')
    console.log('')
    console.log('🎯 Что должно произойти:')
    console.log('   1. Функция получит событие reels/generate')
    console.log('   2. Проверит баланс и спишет 54 звезды')
    console.log('   3. Отправит уведомление о начале')
    console.log('   4. Сгенерирует 6 кадров')
    console.log('   5. Сохранит кадры в БД')
    console.log('   6. Отправит кадры пользователю')
    console.log('')
    console.log('📱 Проверьте Telegram бота для получения результатов!')
  } catch (error) {
    console.error('❌ Ошибка тестирования:', error.message)
    console.error('🔧 Стек ошибки:', error.stack)
  }
}

// Запуск теста
testFixedReelsFunction()
