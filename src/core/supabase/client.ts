import { createClient } from '@supabase/supabase-js'
import { logger } from '../../utils/logger'

// Проверяем наличие необходимых переменных окружения
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY) {
  logger.error({
    message: '❌ Missing Supabase environment variables',
    SUPABASE_URL: !!process.env.SUPABASE_URL,
    SUPABASE_KEY: !!process.env.SUPABASE_KEY
  })
  throw new Error('Missing required Supabase environment variables')
}

// Создаем и экспортируем клиент Supabase
export const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY,
  {
    auth: {
      persistSession: false
    }
  }
)

logger.info({
  message: '🔌 Supabase client initialized',
  url: process.env.SUPABASE_URL
})
