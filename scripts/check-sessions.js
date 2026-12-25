#!/usr/bin/env node

/**
 * 🕉️ ПРОВЕРКА СЕССИЙ AI REELS
 *
 * Проверяет созданные сессии в таблице ai_reels_sessions
 */

const { createClient } = require('@supabase/supabase-js')
require('dotenv').config()

async function checkReelsSessions() {
  try {
    console.log('🔍 Проверяем сессии AI Reels...')

    // Инициализация Supabase
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    // Получаем все сессии
    const { data: sessions, error } = await supabase
      .from('ai_reels_sessions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10)

    if (error) {
      console.error('❌ Ошибка получения сессий:', error)
      return
    }

    if (!sessions || sessions.length === 0) {
      console.log('📭 Сессий пока нет')
      return
    }

    console.log(`✅ Найдено сессий: ${sessions.length}`)
    console.log('')

    sessions.forEach((session, index) => {
      console.log(`📋 Сессия ${index + 1}:`)
      console.log(`   ID: ${session.session_id}`)
      console.log(`   Telegram ID: ${session.telegram_id}`)
      console.log(`   Статус: ${session.status}`)
      console.log(`   Стиль: ${session.style}`)
      console.log(`   Промптов: ${session.prompts_count}`)
      console.log(
        `   Описание: ${session.task_description.substring(0, 50)}...`
      )

      if (session.prompts) {
        const prompts = Array.isArray(session.prompts) ? session.prompts : []
        console.log(`   ✨ Промпты сгенерированы: ${prompts.length}`)
      }

      if (session.error_message) {
        console.log(`   ❌ Ошибка: ${session.error_message}`)
      }

      console.log(
        `   Создано: ${new Date(session.created_at).toLocaleString()}`
      )
      console.log('')
    })
  } catch (error) {
    console.error('💥 Критическая ошибка:', error)
  }
}

// Запускаем проверку сессий
checkReelsSessions()
