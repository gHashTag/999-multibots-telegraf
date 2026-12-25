-- 🕉️ AI REELS SESSIONS TABLE
-- Таблица для хранения состояния сессий AI Reels Framework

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
CREATE INDEX IF NOT EXISTS idx_ai_reels_sessions_created_at ON ai_reels_sessions(created_at);

-- Комментарии для документации
COMMENT ON TABLE ai_reels_sessions IS 'Сессии AI Reels Framework для управления состоянием';
COMMENT ON COLUMN ai_reels_sessions.session_id IS 'Уникальный ID сессии';
COMMENT ON COLUMN ai_reels_sessions.status IS 'Статус: created, generating_prompts, prompts_ready, generating_images, images_ready, generating_videos, videos_ready, composing_final, completed, failed';
COMMENT ON COLUMN ai_reels_sessions.prompts IS 'Массив сгенерированных промптов в JSON';
COMMENT ON COLUMN ai_reels_sessions.images IS 'Массив сгенерированных изображений в JSON';
COMMENT ON COLUMN ai_reels_sessions.videos IS 'Массив сгенерированных видео в JSON';
COMMENT ON COLUMN ai_reels_sessions.final_video IS 'Финальное видео в JSON'; 