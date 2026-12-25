#!/usr/bin/env node

/**
 * 🌀 Реальный тест морфинг системы через Telegram
 *
 * Тестирует полную пошаговую логику с реальным ботом:
 * 1. Отправка запроса морфинга через сцену
 * 2. Согласование промптов через кнопки
 * 3. Согласование изображений через кнопки
 * 4. Получение готового видео
 */

const { getBotByName } = require('./dist/core/bot')

// Тестовые данные для реального тестирования
const TEST_USER = {
  telegram_id: 144022504, // НейроКодер
  username: 'neuro_sage',
  language_code: 'ru',
}

const BOT_NAME = 'ai_koshey_bot'

async function testRealMorphing() {
  console.log('🧪 Запускаем РЕАЛЬНЫЙ тест морфинга через Telegram...\n')

  try {
    // Получаем бота
    const botResult = getBotByName(BOT_NAME)
    if (!botResult || !botResult.bot) {
      throw new Error(`Не удалось найти бота ${BOT_NAME}: ${botResult?.error}`)
    }

    const bot = botResult.bot

    console.log('✅ Бот найден:', BOT_NAME)

    // ШАГ 1: Отправляем сообщение о запуске морфинга
    console.log('\n📝 ШАГ 1: Отправляем сообщение о запуске морфинга...')

    const promptMessage = `🌀 **ТЕСТ МОРФИНГ СИСТЕМЫ**\n\n🎭 Запускаю пошаговый тест новой логики морфинга:\n\n**Ожидаемые шаги:**\n1️⃣ Генерация 5 промптов → согласование\n2️⃣ Генерация 5 изображений → согласование\n3️⃣ Создание финального видео → доставка\n\n⏱️ Время теста: ~5-7 минут\n🎬 Результат: Готовое морфинг-видео\n\n🚀 Начинаем тест!`

    await bot.telegram.sendMessage(TEST_USER.telegram_id, promptMessage, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: '🌀 Запустить МОРФИНГ тест',
              callback_data: 'test_morphing_start',
            },
          ],
          [
            {
              text: '🎬 Перейти к AI Релсам',
              callback_data: 'go_reels_scene',
            },
          ],
          [
            {
              text: '🏠 Главное меню',
              callback_data: 'go_main_menu',
            },
          ],
        ],
      },
    })

    console.log('✅ Сообщение отправлено в Telegram')

    console.log('\n🎉 РЕАЛЬНЫЙ ТЕСТ ОТПРАВЛЕН!')
    console.log('\n📱 Теперь выполните действия в Telegram:')
    console.log('1. Откройте чат с ботом')
    console.log('2. Нажмите "🎬 Перейти к AI Релсам"')
    console.log('3. Выберите "🌀 Морфинг" шаблон')
    console.log('4. Проверьте пошаговое согласование')
  } catch (error) {
    console.error('❌ Ошибка в реальном тесте:', {
      error: error.message,
      stack: error.stack,
    })
    process.exit(1)
  }
}

// Запуск реального теста
if (require.main === module) {
  testRealMorphing()
    .then(() => {
      console.log('\n✅ Реальный тест настроен успешно!')
      process.exit(0)
    })
    .catch(error => {
      console.error('❌ Фатальная ошибка реального теста:', error)
      process.exit(1)
    })
}
