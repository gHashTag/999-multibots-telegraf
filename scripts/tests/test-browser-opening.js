#!/usr/bin/env node

/**
 * 🌐 ТЕСТ АВТОМАТИЧЕСКОГО ОТКРЫТИЯ БРАУЗЕРА
 * 
 * Проверяет разные методы открытия браузера для максимальной надёжности
 */

const fs = require('fs/promises')
const path = require('path')

async function testBrowserOpening() {
  console.log('🌐 Тестируем автоматическое открытие браузера...\n')
  
  // Создаем простую HTML страницу для теста
  const testHtml = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎉 Тест успешен!</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            margin: 0;
            padding: 50px;
            text-align: center;
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
        }
        h1 {
            font-size: 4em;
            margin-bottom: 30px;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .success-message {
            font-size: 1.5em;
            background: rgba(255,255,255,0.1);
            padding: 30px;
            border-radius: 20px;
            backdrop-filter: blur(10px);
            max-width: 600px;
        }
        .emoji {
            font-size: 3em;
            margin: 20px 0;
        }
    </style>
</head>
<body>
    <h1>🎉 Браузер открылся успешно!</h1>
    <div class="success-message">
        <div class="emoji">🌐✅</div>
        <p><strong>Автоматическое открытие браузера работает!</strong></p>
        <p>Теперь все скрипты будут автоматически открывать результаты в браузере.</p>
        <p>Вы можете закрыть эту вкладку.</p>
    </div>
</body>
</html>`

  // Создаем временную директорию
  const tempDir = path.join(process.cwd(), 'temp-browser-test')
  await fs.mkdir(tempDir, { recursive: true })
  
  const htmlPath = path.join(tempDir, 'browser_test.html')
  await fs.writeFile(htmlPath, testHtml)
  
  console.log(`📄 Создан тестовый HTML: ${htmlPath}`)
  console.log(`🌐 Открываем браузер: ${htmlPath}\n`)
  
  // Улучшенный метод открытия браузера
  const { exec } = require('child_process')
  
  // Метод 1: Стандартный open
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Метод 1 не сработал, пробуем Chrome...')
      // Метод 2: Принудительно через Chrome
      exec(`open -a "Google Chrome" "${htmlPath}"`, (error2) => {
        if (error2) {
          console.log('🔄 Chrome не сработал, пробуем Safari...')
          // Метод 3: Safari как fallback
          exec(`open -a Safari "${htmlPath}"`, (error3) => {
            if (error3) {
              console.log('❌ Автоматическое открытие не удалось.')
              console.log('📋 Скопируйте и откройте вручную:')
              console.log(`   ${htmlPath}`)
            } else {
              console.log('✅ Открыто в Safari!')
            }
          })
        } else {
          console.log('✅ Открыто в Chrome!')
        }
      })
    } else {
      console.log('✅ Браузер открыт успешно (системный по умолчанию)!')
    }
  })
  
  // Ожидание и очистка
  setTimeout(async () => {
    console.log('\n🧹 Очищаем временные файлы...')
    try {
      await fs.rm(tempDir, { recursive: true, force: true })
      console.log('✅ Временные файлы удалены')
    } catch (err) {
      console.log('⚠️ Не удалось удалить временные файлы')
    }
    
    console.log('\n🎉 Тест автоматического открытия браузера завершён!')
    process.exit(0)
  }, 5000)
}

// Запуск теста
testBrowserOpening()
  .catch(error => {
    console.error('💥 Ошибка теста:', error)
    process.exit(1)
  })
