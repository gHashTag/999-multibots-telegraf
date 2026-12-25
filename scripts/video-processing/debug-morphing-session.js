require('dotenv').config()
const { createClient } = require('@supabase/supabase-js')

// Конфигурация Supabase
const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ SUPABASE_URL или SUPABASE_KEY не настроены!')
  console.log(
    '📋 Доступные переменные:',
    Object.keys(process.env).filter(k => k.includes('SUPABASE'))
  )
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function debugMorphingSession() {
  console.log('🔍 Debug: Проверка состояния морфинг сессий...\n')

  try {
    // 1. Получаем последние сессии для тестового пользователя
    const { data: sessions, error } = await supabase
      .from('ai_reels_sessions')
      .select('*')
      .eq('telegram_id', '144022504')
      .order('created_at', { ascending: false })
      .limit(5)

    if (error) {
      console.error('❌ Ошибка получения сессий:', error.message)
      return
    }

    console.log(
      `📋 Найдено ${sessions.length} сессий для пользователя 144022504:\n`
    )

    sessions.forEach((session, index) => {
      console.log(`📁 Сессия ${index + 1}:`)
      console.log(`   ID: ${session.session_id}`)
      console.log(`   Статус: ${session.status}`)
      console.log(`   Создана: ${session.created_at}`)
      console.log(`   Описание: ${session.task_description}`)
      console.log(
        `   Промпты: ${session.prompts ? session.prompts.length : 'НЕТ'} шт.`
      )

      if (session.prompts && session.prompts.length > 0) {
        console.log(`   📝 Промпты найдены:`)
        session.prompts.forEach((prompt, i) => {
          console.log(`      ${i + 1}. ${prompt.substring(0, 100)}...`)
        })
      } else {
        console.log(`   ❌ Промпты НЕ найдены!`)
      }

      console.log(
        `   Изображения: ${session.images ? session.images.length : 'НЕТ'} шт.`
      )
      console.log(
        `   Видео: ${session.videos ? session.videos.length : 'НЕТ'} шт.`
      )
      console.log(`   Обновлена: ${session.updated_at}`)
      console.log('')
    })

    // 2. Проверяем последнюю морфинг сессию
    const morphingSessions = sessions.filter(
      s =>
        s.task_description &&
        s.task_description.includes('Morphing transformation')
    )

    if (morphingSessions.length > 0) {
      const latestMorphing = morphingSessions[0]
      console.log('🌀 Последняя морфинг сессия:')
      console.log(`   ID: ${latestMorphing.session_id}`)
      console.log(`   Статус: ${latestMorphing.status}`)
      console.log(`   Промпты: ${latestMorphing.prompts ? 'ЕСТЬ' : 'НЕТ'}`)

      if (latestMorphing.prompts) {
        console.log(`\n📝 Содержимое промптов:`)
        latestMorphing.prompts.forEach((prompt, i) => {
          console.log(`${i + 1}. ${prompt}`)
        })
      }
    } else {
      console.log('⚠️ Морфинг сессии не найдены')
    }

    // 3. Рекомендации по исправлению
    console.log('\n🔧 Диагностика:')

    const hasPromptsSession = sessions.find(
      s => s.prompts && s.prompts.length > 0
    )
    if (hasPromptsSession) {
      console.log(
        '✅ Сессии с промптами найдены - проблема в передаче между функциями'
      )
      console.log(
        '💡 Решение: Нужно исправить логику в generateReelsImagesFunction'
      )
    } else {
      console.log('❌ Сессии БЕЗ промптов - проблема в savePrompts()')
      console.log(
        '💡 Решение: Нужно исправить логику в generateReelsMorphingFunction'
      )
    }
  } catch (error) {
    console.error('❌ Ошибка debug:', error)
  }
}

// Запускаем debug
debugMorphingSession()
