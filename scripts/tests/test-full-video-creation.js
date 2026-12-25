const { inngest } = require('./dist/inngest_app/client')

// 🎬 Полный тест создания AI Reels через Inngest
async function testFullVideoCreation() {
  console.log('🎬 === ПОЛНЫЙ ТЕСТ AI REELS ЧЕРЕЗ INNGEST ===')

  const telegram_id = 144022504
  const template_id = 'product_advert'

  try {
    // Загружаем переменные окружения
    require('dotenv').config()

    console.log('🔧 Переменные окружения:')
    console.log(`SUPABASE_URL: ${process.env.SUPABASE_URL ? '✅' : '❌'}`)
    console.log(
      `SUPABASE_SERVICE_ROLE_KEY: ${process.env.SUPABASE_SERVICE_ROLE_KEY ? '✅' : '❌'}`
    )
    console.log(
      `AI_KOSHEY_BOT_TOKEN: ${process.env.AI_KOSHEY_BOT_TOKEN ? '✅' : '❌'}`
    )

    console.log('\n🚀 1. Отправка события в Inngest...')

    // Отправляем событие для создания видео из кадров
    const eventResult = await inngest.send({
      name: 'video/create-from-frames',
      data: {
        telegram_id,
        username: 'playra_admin',
        bot_name: 'ai_koshey_bot',
        template_id,
        additional_prompt:
          'тест создания видео из статичных кадров через Inngest',
        is_ru: true,
      },
    })

    console.log('✅ Событие отправлено в Inngest:', eventResult)

    console.log('\n⏳ 2. Ожидание обработки...')
    console.log('📊 Проверьте логи Inngest для отслеживания прогресса')
    console.log('📱 Видео должно прийти в Telegram через 1-2 минуты')

    console.log('\n🎉 === ТЕСТ ЗАПУЩЕН УСПЕШНО ===')
    console.log(`📱 Telegram ID: ${telegram_id}`)
    console.log(`🎭 Шаблон: ${template_id}`)
    console.log(`🚀 Система Inngest активна!`)
  } catch (error) {
    console.error('\n❌ === ОШИБКА ТЕСТА ===')
    console.error(`💥 ${error.message}`)

    if (error.stack) {
      console.error('📚 Stack trace:')
      console.error(error.stack)
    }

    process.exit(1)
  }
}

// Запускаем тест
if (require.main === module) {
  testFullVideoCreation()
}

module.exports = { testFullVideoCreation }
