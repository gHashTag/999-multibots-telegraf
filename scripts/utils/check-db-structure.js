require('dotenv').config()
const { createClient } = require('@supabase/supabase-js')

const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_KEY
const supabase = createClient(supabaseUrl, supabaseKey)

async function checkDBStructure() {
  console.log('🔍 Проверка структуры базы данных...\n')

  try {
    // Проверим какие таблицы есть
    const { data: tables, error: tablesError } = await supabase
      .from('information_schema.tables')
      .select('table_name')
      .eq('table_schema', 'public')
      .like('table_name', '%reels%')

    if (tablesError) {
      console.log('❌ Ошибка получения таблиц:', tablesError.message)

      // Попробуем другим способом - проверим данные сессии
      const { data: session, error: sessionError } = await supabase
        .from('ai_reels_sessions')
        .select('*')
        .eq('id', 21)
        .single()

      if (sessionError) {
        console.log('❌ Ошибка получения сессии:', sessionError.message)
        return
      }

      console.log('📊 Полные данные сессии:')
      console.log(JSON.stringify(session, null, 2))

      // Проверим что есть в колонках videos и images
      if (session.videos && session.videos.length > 0) {
        console.log('🎬 Найдены видео в сессии:', session.videos.length)
        console.log('📝 Первое видео:', session.videos[0])
      }

      if (session.images && session.images.length > 0) {
        console.log('🖼️ Найдены изображения в сессии:', session.images.length)
        console.log('📝 Первое изображение:', session.images[0])
      }

      return
    }

    console.log('📋 Найденные таблицы с "reels":', tables)
  } catch (error) {
    console.error('❌ Критическая ошибка:', error.message)
  }
}

checkDBStructure()
