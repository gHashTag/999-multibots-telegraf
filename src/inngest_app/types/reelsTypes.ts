/**
 * 🕉️ AI REELS FRAMEWORK - Types & Interfaces
 *
 * Типы и интерфейсы для системы генерации AI Reels
 * Каждая функция имеет четкие входы и выходы
 */

// ========================================
// 🎯 EVENT TYPES - События для функций
// ========================================

/**
 * Событие для генерации промптов
 */
export interface GeneratePromptsEvent {
  telegram_id: string // ID пользователя в Telegram
  bot_name: string // Имя бота для отправки сообщений
  task_description: string // 🔥 ОСНОВНОЙ ВХОД: описание задачи текстом
  prompts_count?: number // Количество промптов (по умолчанию 6)
  style?: ReelsStyle // Стиль AI Reels
  aspect_ratio?: AspectRatio // Соотношение сторон
  session_id?: string // ID сессии (генерируется автоматически)
}

/**
 * Событие для генерации изображений
 */
export interface GenerateImagesEvent {
  session_id: string // ID сессии для связи с промптами
  telegram_id: string // ID пользователя
  bot_name: string // Имя бота
  prompts: string[] // Массив промптов из предыдущего шага
  image_model?: string // Модель для генерации изображений
}

/**
 * Событие для генерации видео
 */
export interface GenerateVideosEvent {
  session_id: string // ID сессии
  telegram_id: string // ID пользователя
  bot_name: string // Имя бота
  images: ReelsImage[] // Массив изображений из предыдущего шага
  video_model?: string // Модель для генерации видео
  duration_per_frame?: number // Длительность каждого кадра
}

/**
 * Событие для склейки видео
 */
export interface ComposeVideoEvent {
  session_id: string // ID сессии
  telegram_id: string // ID пользователя
  bot_name: string // Имя бота
  videos: ReelsVideo[] // Массив видео из предыдущего шага
  background_music?: string // Путь к фоновой музыке
  final_duration?: number // Общая длительность финального видео
}

// ========================================
// 🎨 DATA TYPES - Структуры данных
// ========================================

/**
 * Стили AI Reels
 */
export type ReelsStyle =
  | 'luxury' // Роскошный стиль
  | 'fitness' // Фитнес/спорт
  | 'cocoage' // COCOAGE бренд
  | 'minimal' // Минималистичный
  | 'dramatic' // Драматичный
  | 'cinematic' // Кинематографический
  | 'fashion' // Модный
  | 'tech' // Технологический

/**
 * Соотношения сторон
 */
export type AspectRatio =
  | '16:9' // Горизонтальное (YouTube)
  | '9:16' // Вертикальное (TikTok, Instagram Stories)
  | '1:1' // Квадратное (Instagram Post)
  | '4:5' // Instagram портрет

/**
 * Модели AI для изображений
 */
export type ImageModel =
  | 'flux-kontext' // FLUX Kontext для консистентных персонажей
  | 'flux-pro' // FLUX Pro
  | 'midjourney' // Midjourney
  | 'stable-diffusion' // Stable Diffusion

/**
 * Модели AI для видео
 */
export type VideoModel =
  | 'seedance-1-pro' // ByteDance Seedance-1-Pro (лучшая)
  | 'runway-gen3' // Runway Gen-3
  | 'kling-v1.6-pro' // Kling v1.6 Pro (для морфинга)
  | 'pika-labs' // Pika Labs
  | 'stable-video' // Stable Video Diffusion

/**
 * Изображение в процессе создания Reels
 */
export interface ReelsImage {
  id: string // Уникальный ID изображения
  prompt: string // Промпт, использованный для генерации
  url: string // URL изображения
  local_path?: string // Локальный путь к файлу
  width: number // Ширина изображения
  height: number // Высота изображения
  model_used: ImageModel // Модель, использованная для генерации
  generation_time: number // Время генерации в секундах
  created_at: Date // Время создания
}

/**
 * Видео в процессе создания Reels
 */
export interface ReelsVideo {
  id: string // Уникальный ID видео
  source_image_id: string // ID исходного изображения
  url: string // URL видео
  local_path?: string // Локальный путь к файлу
  duration: number // Длительность в секундах
  width: number // Ширина видео
  height: number // Высота видео
  fps: number // Кадры в секунду
  file_size: number // Размер файла в байтах
  model_used: VideoModel // Модель, использованная для генерации
  generation_time: number // Время генерации в секундах
  created_at: Date // Время создания
}

// ========================================
// 💾 SESSION & STATE TYPES - Управление состоянием
// ========================================

/**
 * Состояние сессии AI Reels
 */
export interface ReelsSession {
  session_id: string // Уникальный ID сессии
  telegram_id: string // ID пользователя
  bot_name: string // Имя бота
  status: ReelsSessionStatus // Текущий статус сессии

  // Параметры задачи
  task_description: string // Описание задачи
  style: ReelsStyle // Выбранный стиль
  aspect_ratio: AspectRatio // Соотношение сторон
  prompts_count: number // Количество промптов

  // Результаты этапов
  prompts?: string[] // Сгенерированные промпты
  images?: ReelsImage[] // Сгенерированные изображения
  videos?: ReelsVideo[] // Сгенерированные видео
  final_video?: ReelsVideo // Финальное видео

  // Метаданные
  created_at: Date // Время создания сессии
  updated_at: Date // Время последнего обновления
  completed_at?: Date // Время завершения
  error_message?: string // Сообщение об ошибке (если есть)
}

/**
 * Статусы сессии
 */
export type ReelsSessionStatus =
  | 'created' // Сессия создана
  | 'generating_prompts' // Генерируются промпты
  | 'prompts_ready' // Промпты готовы
  | 'generating_images' // Генерируются изображения
  | 'images_ready' // Изображения готовы
  | 'generating_videos' // Генерируются видео
  | 'videos_ready' // Видео готовы
  | 'composing_final' // Создается финальное видео
  | 'completed' // Процесс завершен
  | 'failed' // Произошла ошибка

/**
 * Результат выполнения функции
 */
export interface FunctionResult<T = any> {
  success: boolean // Успешность выполнения
  data?: T // Данные результата
  error?: string // Сообщение об ошибке
  session_id: string // ID сессии
  execution_time: number // Время выполнения в секундах
}

// ========================================
// 🔧 UTILITY TYPES - Вспомогательные типы
// ========================================

/**
 * Конфигурация для генерации промптов
 */
export interface PromptsGenerationConfig {
  style: ReelsStyle
  prompts_count: number
  aspect_ratio: AspectRatio
  include_camera_angles: boolean // Включать ли углы камеры
  include_lighting: boolean // Включать ли описание освещения
  include_transitions: boolean // Включать ли переходы между кадрами
  consistency_character: boolean // Поддерживать ли консистентность персонажа
}

/**
 * Конфигурация для генерации изображений
 */
export interface ImagesGenerationConfig {
  model: ImageModel
  width: number
  height: number
  quality: 'standard' | 'hd' | 'ultra'
  style_strength: number // Сила применения стиля (0-1)
  consistency_strength: number // Сила консистентности персонажа (0-1)
}

/**
 * Конфигурация для генерации видео
 */
export interface VideosGenerationConfig {
  model: VideoModel
  duration_per_frame: number // Длительность каждого кадра
  fps: number // Кадры в секунду
  motion_strength: number // Сила движения (0-1)
  quality: 'standard' | 'hd' | '4k'
}

/**
 * Конфигурация для склейки финального видео
 */
export interface VideoCompositionConfig {
  background_music?: string // Путь к фоновой музыке
  music_volume: number // Громкость музыки (0-1)
  fade_duration: number // Длительность затухания между кадрами
  final_quality: 'standard' | 'hd' | '4k'
  add_branding: boolean // Добавлять ли брендинг
  branding_position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
}

// ========================================
// 📊 ANALYTICS TYPES - Аналитика
// ========================================

/**
 * Статистика выполнения AI Reels
 */
export interface ReelsAnalytics {
  session_id: string
  total_execution_time: number // Общее время выполнения
  prompts_generation_time: number // Время генерации промптов
  images_generation_time: number // Время генерации изображений
  videos_generation_time: number // Время генерации видео
  composition_time: number // Время склейки

  costs: {
    prompts_cost: number // Стоимость генерации промптов
    images_cost: number // Стоимость генерации изображений
    videos_cost: number // Стоимость генерации видео
    total_cost: number // Общая стоимость
  }

  quality_metrics: {
    prompts_quality_score: number // Оценка качества промптов (0-10)
    images_quality_score: number // Оценка качества изображений (0-10)
    videos_quality_score: number // Оценка качества видео (0-10)
    final_quality_score: number // Общая оценка качества (0-10)
  }
}
