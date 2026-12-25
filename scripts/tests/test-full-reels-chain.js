#!/usr/bin/env node

/**
 * 🕉️ ТЕСТ ПОЛНОЙ ЦЕПОЧКИ AI REELS FRAMEWORK
 *
 * Тестирует всю цепочку: промпты → изображения → видео → финальное видео
 */

const { Inngest } = require('inngest')

// Цвета для консоли
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
}

const inngest = new Inngest({
  name: '999-multibots-telegraf-test',
  id: 'test-client',
})

async function testFullReelsChain() {
  console.log(
    `${colors.cyan}🕉️ ТЕСТ ПОЛНОЙ ЦЕПОЧКИ AI REELS FRAMEWORK${colors.reset}\n`
  )

  // Проверяем доступность Inngest сервера
  try {
    console.log(`${colors.yellow}🔍 Проверяем Inngest сервер...${colors.reset}`)
    const response = await fetch('http://localhost:8288/health')
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    console.log(`${colors.green}✅ Inngest сервер доступен${colors.reset}\n`)
  } catch (error) {
    console.error(
      `${colors.red}❌ Inngest сервер недоступен: ${error.message}${colors.reset}`
    )
    console.log(`${colors.yellow}💡 Запустите: pnpm dev${colors.reset}`)
    process.exit(1)
  }

  // Тестовые сценарии
  const testScenarios = [
    {
      name: 'COCOAGE Luxury Reels',
      data: {
        telegram_id: '144022504',
        bot_name: 'ai_koshey_bot',
        task_description:
          'Создать роскошный AI Reels для COCOAGE крема с натуральными ингредиентами',
        style: 'luxury',
        prompts_count: 4,
        aspect_ratio: '9:16',
      },
    },
    {
      name: 'Cinematic Fashion Reels',
      data: {
        telegram_id: '144022504',
        bot_name: 'ai_koshey_bot',
        task_description:
          'Создать кинематографический AI Reels для модного бренда',
        style: 'cinematic',
        prompts_count: 6,
        aspect_ratio: '9:16',
      },
    },
  ]

  for (const scenario of testScenarios) {
    console.log(
      `${colors.magenta}🎬 Тестируем: ${scenario.name}${colors.reset}`
    )

    try {
      // Отправляем событие для запуска цепочки
      const eventId = await inngest.send({
        name: 'reels/generate-prompts',
        data: scenario.data,
      })

      console.log(
        `${colors.green}✅ Событие отправлено: ${eventId}${colors.reset}`
      )
      console.log(`${colors.blue}📊 Параметры:${colors.reset}`)
      console.log(`   • Стиль: ${scenario.data.style}`)
      console.log(`   • Кадров: ${scenario.data.prompts_count}`)
      console.log(`   • Формат: ${scenario.data.aspect_ratio}`)
      console.log(
        `   • Описание: ${scenario.data.task_description.substring(0, 50)}...`
      )
    } catch (error) {
      console.error(
        `${colors.red}❌ Ошибка отправки события: ${error.message}${colors.reset}`
      )
    }

    console.log('') // Пустая строка
  }

  console.log(`${colors.cyan}🔄 ЦЕПОЧКА ФУНКЦИЙ:${colors.reset}`)
  console.log(
    `${colors.yellow}1️⃣ generateReelsPromptsFunction${colors.reset} - Генерация промптов`
  )
  console.log(
    `${colors.yellow}2️⃣ generateReelsImagesFunction${colors.reset} - Генерация изображений`
  )
  console.log(
    `${colors.yellow}3️⃣ generateReelsVideosFunction${colors.reset} - Генерация видео`
  )
  console.log(
    `${colors.yellow}4️⃣ combineReelsVideosFunction${colors.reset} - Склейка финального видео`
  )

  console.log(`\n${colors.green}✅ Тесты отправлены!${colors.reset}`)
  console.log(`${colors.blue}📊 Мониторинг:${colors.reset}`)
  console.log(`   • Inngest Dashboard: http://localhost:8288`)
  console.log(`   • Telegram: Проверьте сообщения от бота`)
  console.log(`   • Логи: Смотрите консоль сервера`)

  console.log(
    `\n${colors.cyan}🕉️ Ом Шанти! Пусть AI Reels Framework принесет радость! 🎬✨${colors.reset}`
  )
}

// Запускаем тест
testFullReelsChain().catch(console.error)
