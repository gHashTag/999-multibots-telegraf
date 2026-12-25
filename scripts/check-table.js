#!/usr/bin/env node

/**
 * 🕉️ ПРОВЕРКА ТАБЛИЦЫ AI_REELS_SESSIONS
 *
 * Проверяет существование таблицы ai_reels_sessions в Supabase
 */

const { createClient } = require('@supabase/supabase-js')
require('dotenv').config()

async function checkAiReelsSessionsTable() {
  try {
    console.log('🔍 Проверяем таблицу ai_reels_sessions...')

    // Инициализация Supabase
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    // Пробуем сделать запрос к таблице
    const { data, error } = await supabase
      .from('ai_reels_sessions')
      .select('count', { count: 'exact', head: true })

    if (error) {
      if (error.code === 'PGRST106') {
        console.log('❌ Таблица ai_reels_sessions НЕ существует')
        console.log('')
        console.log('📋 Для создания таблицы выполните в Supabase Dashboard:')
        console.log('')
        console.log(`-- 🕉️ AI REELS SESSIONS TABLE
CREATE TABLE IF NOT EXISTS ai_reels_sessions (
  id SERIAL PRIMARY KEY,
  session_id VARCHAR(100) UNIQUE NOT NULL,
  telegram_id BIGINT NOT NULL,
  bot_name VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'created',
  
  -- Параметры задачи
  task_description TEXT NOT NULL,
  style VARCHAR(50) DEFAULT 'cinematic',
  aspect_ratio VARCHAR(10) DEFAULT '9:16',
  prompts_count INTEGER DEFAULT 6,
  
  -- Результаты этапов (JSONB для гибкости)
  prompts JSONB,
  images JSONB,
  videos JSONB,
  final_video JSONB,
  
  -- Метаданные
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT
);

-- Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_ai_reels_sessions_telegram_id ON ai_reels_sessions(telegram_id);
CREATE INDEX IF NOT EXISTS idx_ai_reels_sessions_status ON ai_reels_sessions(status);
CREATE INDEX IF NOT EXISTS idx_ai_reels_sessions_created_at ON ai_reels_sessions(created_at);`)
        console.log('')
      } else {
        console.error('❌ Ошибка проверки таблицы:', error)
      }
      return false
    }

    console.log('✅ Таблица ai_reels_sessions существует!')
    console.log(`📊 Количество записей: ${data?.[0]?.count || 0}`)
    return true
  } catch (error) {
    console.error('💥 Критическая ошибка:', error)
    return false
  }
}

// Запускаем проверку таблицы
checkAiReelsSessionsTable().then(exists => {
  if (exists) {
    console.log('🎉 Все готово для AI Reels Framework!')
  } else {
    console.log('⚠️ Требуется создание таблицы')
  }
})
