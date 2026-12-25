#!/usr/bin/env node

/**
 * 🌀 Тест пошаговой логики морфинга
 *
 * Проверяет все 3 шага:
 * 1. Генерация промптов → согласование
 * 2. Генерация изображений → согласование
 * 3. Генерация финального видео → отправка
 */

const { Inngest } = require('inngest')

// Inngest клиент для тестирования
const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

// Тестовые данные
const TEST_DATA = {
  telegram_id: 144022504,
  username: 'neuro_sage',
  bot_name: 'ai_koshey_bot',
  template_id: 'morphing',
  user_photo_url:
    'https://api.telegram.org/file/bot6389824290:AAFDrCwCXlW6tXSIvIeSfuHNmHW0hEoUhwo/photos/file_206.jpg',
  additional_prompt:
    'создай сценарий рекламного ролика косметологической медицины',
  is_ru: true,
  morphing_mode: true,
  total_frames: 5,
}

async function testStepwiseMorphing() {
  console.log('🧪 Начинаем тест пошаговой логики морфинга...\n')

  try {
    // ШАГ 1: Тестируем генерацию промптов
    console.log('📝 ШАГ 1: Тестируем генерацию промптов...')
    const promptsEvent = await inngest.send({
      name: 'reels/generate-morphing-prompts',
      data: TEST_DATA,
    })

    console.log('✅ События промптов отправлено:', {
      event_result: promptsEvent,
      name: 'reels/generate-morphing-prompts',
    })

    // Ждем немного перед следующим тестом
    console.log('⏳ Ожидание 5 секунд...\n')
    await new Promise(resolve => setTimeout(resolve, 5000))

    // ШАГ 2: Симулируем согласование промптов и тестируем генерацию изображений
    console.log('🎨 ШАГ 2: Симулируем генерацию изображений...')

    // Генерируем тестовый session_id (как будто промпты уже согласованы)
    const mockSessionId = `${TEST_DATA.telegram_id}_cin_${Date.now()}_test`

    const imagesEvent = await inngest.send({
      name: 'reels/generate-morphing-images',
      data: {
        session_id: mockSessionId,
        telegram_id: TEST_DATA.telegram_id,
        bot_name: TEST_DATA.bot_name,
        user_photo_url: TEST_DATA.user_photo_url,
        is_ru: TEST_DATA.is_ru,
      },
    })

    console.log('✅ События изображений отправлено:', {
      event_result: imagesEvent,
      name: 'reels/generate-morphing-images',
      session_id: mockSessionId,
    })

    // Ждем немного перед следующим тестом
    console.log('⏳ Ожидание 5 секунд...\n')
    await new Promise(resolve => setTimeout(resolve, 5000))

    // ШАГ 3: Симулируем согласование изображений и тестируем генерацию видео
    console.log('🎬 ШАГ 3: Симулируем генерацию финального видео...')

    const videoEvent = await inngest.send({
      name: 'reels/generate-morphing-video',
      data: {
        session_id: mockSessionId,
        telegram_id: TEST_DATA.telegram_id,
        bot_name: TEST_DATA.bot_name,
        is_ru: TEST_DATA.is_ru,
      },
    })

    console.log('✅ События видео отправлено:', {
      event_result: videoEvent,
      name: 'reels/generate-morphing-video',
      session_id: mockSessionId,
    })

    console.log('\n🎉 ВСЕ ТЕСТЫ ЗАВЕРШЕНЫ!')
    console.log('\n📊 РЕЗУЛЬТАТЫ:')
    console.log('✅ Промпты: Событие отправлено')
    console.log('✅ Изображения: Событие отправлено')
    console.log('✅ Видео: Событие отправлено')

    console.log('\n🔍 Проверьте логи Inngest Dashboard: http://localhost:8288')
    console.log(
      '🔍 Проверьте Telegram бота на получение сообщений с кнопками согласования'
    )

    console.log('\n📝 ОЖИДАЕМЫЙ ПРОЦЕСС:')
    console.log('1. Промпты → показать пользователю → ждать согласования')
    console.log('2. Изображения → показать пользователю → ждать согласования')
    console.log('3. Видео → создать → отправить готовое')
  } catch (error) {
    console.error('❌ Ошибка в тесте:', {
      error: error.message,
      stack: error.stack,
    })
    process.exit(1)
  }
}

// Запуск теста
if (require.main === module) {
  testStepwiseMorphing()
    .then(() => {
      console.log('\n✅ Тест завершен успешно!')
      process.exit(0)
    })
    .catch(error => {
      console.error('❌ Фатальная ошибка теста:', error)
      process.exit(1)
    })
}

module.exports = { testStepwiseMorphing }
