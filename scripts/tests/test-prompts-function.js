#!/usr/bin/env node

/**
 * 🧪 ТЕСТ ФУНКЦИИ ГЕНЕРАЦИИ ПРОМПТОВ
 *
 * Тестирует новую функцию generateReelsPromptsFunction
 * из AI Reels Framework
 */

const { exec } = require('child_process')
const { promisify } = require('util')

// Используем встроенный fetch в Node.js 18+
const fetch = globalThis.fetch || require('node-fetch')

// Конфигурация
const INNGEST_SERVER_URL = 'http://localhost:8288'
const TEST_USER_ID = '144022504' // ID для тестирования
const TEST_BOT_NAME = 'ai_koshey_bot' // Имя бота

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

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

async function checkInngestServer() {
  try {
    log('🔍 Проверяем доступность Inngest сервера...', 'yellow')

    // Простая проверка через curl
    const execAsync = promisify(exec)
    const { stdout, stderr } = await execAsync(
      'curl -s http://localhost:8288/health'
    )

    if (stdout && !stderr) {
      log('✅ Inngest сервер доступен на порту 8288', 'green')
      return true
    } else {
      log('❌ Inngest сервер недоступен', 'red')
      return false
    }
  } catch (error) {
    log('❌ Ошибка подключения к Inngest серверу:', 'red')
    log(`   ${error.message}`, 'red')
    log('💡 Запустите: npm run dev', 'yellow')
    return false
  }
}

async function sendEventToInngest(eventData) {
  try {
    const execAsync = promisify(exec)

    // Формируем curl команду для отправки события (добавляем --silent для отключения прогресса)
    const curlCommand = `curl --silent -X POST -H "Content-Type: application/json" -d '${JSON.stringify(eventData)}' ${INNGEST_SERVER_URL}/e/dev`

    const { stdout, stderr } = await execAsync(curlCommand)

    // Игнорируем stderr если это просто прогресс curl
    if (stderr && !stderr.includes('Total') && !stderr.includes('%')) {
      throw new Error(`Curl error: ${stderr}`)
    }

    if (!stdout) {
      throw new Error('Пустой ответ от сервера')
    }

    return JSON.parse(stdout)
  } catch (error) {
    throw new Error(`Ошибка отправки события: ${error.message}`)
  }
}

async function testPromptsFunction() {
  log('\n🎬 Тестируем функцию генерации промптов...', 'cyan')

  // Разные тестовые сценарии
  const testCases = [
    {
      name: 'COCOAGE Натуральная косметика',
      data: {
        telegram_id: TEST_USER_ID,
        bot_name: TEST_BOT_NAME,
        task_description:
          'Создать AI Reels для натуральной косметики COCOAGE. Показать процесс нанесения крема, естественную красоту, гармонию с природой.',
        style: 'cocoage',
        prompts_count: 6,
        aspect_ratio: '9:16',
      },
    },
    {
      name: 'Luxury Brand',
      data: {
        telegram_id: TEST_USER_ID,
        bot_name: TEST_BOT_NAME,
        task_description:
          'Премиальный продукт класса люкс. Элегантность, роскошь, высокое качество. Целевая аудитория - состоятельные клиенты.',
        style: 'luxury',
        prompts_count: 4,
        aspect_ratio: '9:16',
      },
    },
    {
      name: 'Cinematic Story',
      data: {
        telegram_id: TEST_USER_ID,
        bot_name: TEST_BOT_NAME,
        task_description:
          'Кинематографическая история о достижении цели. Драма, эмоции, вдохновение. Много движения камеры и переходов.',
        style: 'cinematic',
        prompts_count: 8,
        aspect_ratio: '16:9',
      },
    },
  ]

  for (const testCase of testCases) {
    log(`\n📝 Тест: ${testCase.name}`, 'magenta')
    log(`   Стиль: ${testCase.data.style}`, 'blue')
    log(`   Промптов: ${testCase.data.prompts_count}`, 'blue')
    log(
      `   Описание: ${testCase.data.task_description.substring(0, 60)}...`,
      'blue'
    )

    try {
      const eventData = {
        name: 'reels/generate-prompts',
        data: testCase.data,
        user: {
          external_id: TEST_USER_ID,
        },
      }

      log('📤 Отправляем событие в Inngest...', 'yellow')

      const result = await sendEventToInngest(eventData)

      log('✅ Событие отправлено успешно!', 'green')
      log(`   Event ID: ${result.ids?.[0] || 'unknown'}`, 'green')
      log(`🎛️  Просмотр в дашборде: ${INNGEST_SERVER_URL}`, 'cyan')

      // Пауза между тестами
      await new Promise(resolve => setTimeout(resolve, 3000))
    } catch (error) {
      log('❌ Ошибка выполнения теста:', 'red')
      log(`   ${error.message}`, 'red')
    }
  }
}

async function main() {
  log('🕉️ ТЕСТ AI REELS FRAMEWORK - Функция генерации промптов', 'bright')
  log('='.repeat(60), 'blue')

  // Проверяем Inngest сервер
  const serverAvailable = await checkInngestServer()
  if (!serverAvailable) {
    log('\n💡 Ожидаем запуска сервера...', 'yellow')
    log('   Попробуйте запустить: npm run dev', 'yellow')
    process.exit(1)
  }

  // Запускаем тесты
  await testPromptsFunction()

  log('\n🎉 Тестирование завершено!', 'green')
  log('📊 Проверьте результаты в Inngest Dashboard:', 'cyan')
  log(`   ${INNGEST_SERVER_URL}`, 'cyan')
  log('\n💌 Проверьте Telegram для получения промптов!', 'magenta')
}

// Запускаем тест
main().catch(error => {
  log('💥 Критическая ошибка:', 'red')
  log(error.message, 'red')
  process.exit(1)
})
