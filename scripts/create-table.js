#!/usr/bin/env node

/**
 * 🕉️ СОЗДАНИЕ ТАБЛИЦЫ AI_REELS_SESSIONS
 *
 * Создает таблицу для AI Reels Framework в Supabase
 */

const { createClient } = require('@supabase/supabase-js')
require('dotenv').config()

async function createAiReelsSessionsTable() {
  try {
    console.log('🕉️ Создаем таблицу ai_reels_sessions...')

    // Инициализация Supabase
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    // SQL для создания таблицы
    const createTableSQL = `
      -- 🕉️ AI REELS SESSIONS TABLE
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
    `

    // Выполняем SQL
    const { data, error } = await supabase.rpc('exec_sql', {
      sql: createTableSQL,
    })

    if (error) {
      console.error('❌ Ошибка создания таблицы:', error)
      process.exit(1)
    }

    console.log('✅ Таблица ai_reels_sessions создана успешно!')

    // Создаем индексы
    const createIndexesSQL = `
      -- Индексы для быстрого поиска
      CREATE INDEX IF NOT EXISTS idx_ai_reels_sessions_telegram_id ON ai_reels_sessions(telegram_id);
      CREATE INDEX IF NOT EXISTS idx_ai_reels_sessions_status ON ai_reels_sessions(status);
      CREATE INDEX IF NOT EXISTS idx_ai_reels_sessions_created_at ON ai_reels_sessions(created_at);
    `

    const { error: indexError } = await supabase.rpc('exec_sql', {
      sql: createIndexesSQL,
    })

    if (indexError) {
      console.warn('⚠️ Ошибка создания индексов:', indexError)
    } else {
      console.log('✅ Индексы созданы успешно!')
    }

    // Проверяем что таблица создалась
    const { data: tables, error: checkError } = await supabase
      .from('ai_reels_sessions')
      .select('count', { count: 'exact', head: true })

    if (checkError) {
      console.error('❌ Ошибка проверки таблицы:', checkError)
    } else {
      console.log('🎉 Таблица ai_reels_sessions готова к использованию!')
    }
  } catch (error) {
    console.error('💥 Критическая ошибка:', error)
    process.exit(1)
  }
}

// Запускаем создание таблицы
createAiReelsSessionsTable()
