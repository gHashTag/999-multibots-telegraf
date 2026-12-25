/**
 * 🕉️ Тест COCOAGE AI Reels через Inngest
 *
 * Запускает новую Inngest функцию generateCocoageAiReelsFunction
 * Основано на успешном опыте прямых скриптов
 */

const INNGEST_BASE_URL = 'http://localhost:8288'

async function testCocoageInngest() {
  console.log('🕉️ Запуск COCOAGE AI Reels через Inngest...')

  try {
    // Данные для события
    const eventData = {
      name: 'cocoage/ai-reels.generate',
      data: {
        telegramId: '144022504',
        chatId: '144022504',
        username: 'playra',
        timestamp: Date.now(),
      },
    }

    console.log('📡 Отправляем событие в Inngest:', eventData)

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
    console.log('✅ Событие отправлено в Inngest:', result)

    console.log('\n🎯 Проверьте выполнение на дашборде:')
    console.log(`   ${INNGEST_BASE_URL}`)
    console.log('\n⏳ Ожидайте создания AI-видео и доставки клиенту...')

    return result
  } catch (error) {
    console.error('💥 Ошибка запуска COCOAGE Inngest:', error.message)
    throw error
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
  console.log('🕉️ === COCOAGE AI REELS INNGEST TEST ===\n')

  // Проверяем сервер
  const serverAvailable = await checkInngestServer()
  if (!serverAvailable) {
    console.log('\n💡 Запустите Inngest сервер:')
    console.log('   npx inngest-cli@latest dev')
    console.log('   или проверьте, что он запущен на порту 8288')
    process.exit(1)
  }

  // Запускаем тест
  await testCocoageInngest()
}

// Запуск
if (require.main === module) {
  main().catch(error => {
    console.error('💥 Критическая ошибка:', error)
    process.exit(1)
  })
}

module.exports = { testCocoageInngest, checkInngestServer }
