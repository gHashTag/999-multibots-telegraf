/**
 * 🌀 Тест логики выбора музыки для морфинг-шаблона
 *
 * Проверяем:
 * 1. Правильный путь к COCOAGE музыке
 * 2. Логику выбора музыки для template_id = 'morphing'
 * 3. Отсутствие музыки для других шаблонов
 */

const path = require('path')
const fs = require('fs')

// 🎵 Дефолтная музыка COCOAGE для морфинг-шаблона
const DEFAULT_COCOAGE_MUSIC = path.join(
  process.cwd(),
  'assets/examples/cocoage/daeneilo   - the weeknd   future - low life (slowed).MP3'
)

/**
 * 🎵 Функция выбора музыки (копия логики из combineReelsVideosFunction)
 */
function selectMusicForTemplate(templateId) {
  // Для морфинг-шаблона используем дефолтную COCOAGE музыку
  if (templateId === 'morphing') {
    console.log('🌀 [MORPHING] Используем дефолтную COCOAGE музыку')
    return DEFAULT_COCOAGE_MUSIC
  }

  // Для других шаблонов пока без музыки (можно добавить позже)
  return null
}

/**
 * 🧪 Тестируем логику выбора музыки
 */
async function testMusicSelection() {
  console.log('🎵 === ТЕСТ ЛОГИКИ ВЫБОРА МУЗЫКИ ===\n')

  // Тест 1: Проверяем существование файла музыки
  console.log('📁 Проверяем существование файла музыки...')
  console.log(`Путь: ${DEFAULT_COCOAGE_MUSIC}`)

  if (fs.existsSync(DEFAULT_COCOAGE_MUSIC)) {
    const stats = fs.statSync(DEFAULT_COCOAGE_MUSIC)
    console.log(
      `✅ Файл существует! Размер: ${(stats.size / 1024 / 1024).toFixed(2)} MB`
    )
  } else {
    console.log('❌ Файл музыки не найден!')
    return
  }

  console.log('\n' + '='.repeat(50) + '\n')

  // Тест 2: Проверяем логику для морфинг-шаблона
  console.log('🌀 Тест для template_id = "morphing":')
  const morphingMusic = selectMusicForTemplate('morphing')
  console.log(
    `Результат: ${morphingMusic ? '✅ Музыка выбрана' : '❌ Музыка не выбрана'}`
  )
  console.log(`Путь: ${morphingMusic || 'null'}`)

  console.log('\n' + '-'.repeat(30) + '\n')

  // Тест 3: Проверяем логику для других шаблонов
  const otherTemplates = ['luxury', 'fitness', 'cinematic', 'default']

  for (const template of otherTemplates) {
    console.log(`🎭 Тест для template_id = "${template}":`)
    const music = selectMusicForTemplate(template)
    console.log(
      `Результат: ${music ? '❌ Неожиданно выбрана музыка' : '✅ Музыка не выбрана (ожидаемо)'}`
    )
    console.log(`Путь: ${music || 'null'}`)
    console.log('')
  }

  console.log('='.repeat(50))
  console.log('🎉 ТЕСТ ЗАВЕРШЕН!')
}

// Запускаем тест
testMusicSelection().catch(console.error)
