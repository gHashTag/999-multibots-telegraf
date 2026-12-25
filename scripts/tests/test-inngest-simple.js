/**
 * 🧪 Простой тест Inngest функций
 *
 * Проверяет базовое выполнение простейшей функции
 */

const INNGEST_BASE_URL = 'http://localhost:8288'

async function testBasicInngest() {
  console.log('🧪 Тестирование базового Inngest выполнения...\n')

  try {
    // 1. Проверяем Inngest сервер
    console.log('📡 Проверяем Inngest сервер...')
    const healthCheck = await fetch(`${INNGEST_BASE_URL}`)

    if (!healthCheck.ok) {
      throw new Error(`Inngest недоступен: ${healthCheck.status}`)
    }
    console.log('✅ Inngest сервер работает\n')

    // 2. Отправляем простое hello событие
    console.log('📨 Отправляем простое test/hello событие...')

    const eventData = {
      name: 'test/hello',
      data: {
        message: 'Hello from test!',
        timestamp: Date.now(),
      },
    }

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
    console.log('✅ Hello событие отправлено!')
    console.log('📊 Event ID:', eventResult.ids?.[0] || 'unknown')
    console.log('')

    // 3. Ждем и отправляем AI Reels событие
    console.log('⏳ Ждем 3 секунды...')
    await new Promise(resolve => setTimeout(resolve, 3000))

    console.log('📨 Отправляем AI Reels событие...')

    const reelsEventData = {
      name: 'reels/generate',
      data: {
        telegram_id: 144022504,
        username: 'neuro_sage',
        bot_name: 'ai_koshey_bot',
        template_id: 'cocoage_beauty',
        user_photo_url:
          'https://api.telegram.org/file/bot6389824290:AAFDrCwCXlW6tXSIvIeSfuHNmHW0hEoUhwo/photos/file_206.jpg',
        additional_prompt:
          'создай элегантную косметическую рекламу с профессиональным макияжем и роскошной эстетикой',
        is_ru: true,
        test_mode: true,
        timestamp: Date.now(),
      },
    }

    const reelsResponse = await fetch(`${INNGEST_BASE_URL}/e/local`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(reelsEventData),
    })

    if (!reelsResponse.ok) {
      const errorText = await reelsResponse.text()
      throw new Error(
        `Ошибка отправки AI Reels события: ${reelsResponse.status} - ${errorText}`
      )
    }

    const reelsResult = await reelsResponse.json()
    console.log('✅ AI Reels событие отправлено!')
    console.log('📊 Event ID:', reelsResult.ids?.[0] || 'unknown')
    console.log('')

    console.log('🔍 Теперь проверьте:')
    console.log('   1. Логи бота (должны появиться сообщения в Telegram)')
    console.log('   2. Inngest дашборд: http://localhost:8288')
    console.log('   3. Логи Inngest в терминале')
    console.log('')
    console.log('📱 Если функция работает, вы получите:')
    console.log('   • Уведомление о начале генерации')
    console.log('   • 6 кадров COCOAGE Beauty')
    console.log('   • Сообщение с кнопкой создания видео')
  } catch (error) {
    console.error('❌ Ошибка тестирования:', error.message)
    console.error('🔧 Стек ошибки:', error.stack)
  }
}

// Запуск теста
testBasicInngest()
