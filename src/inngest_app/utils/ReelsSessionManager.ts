/**
 * 🕉️ AI REELS SESSION MANAGER
 *
 * Управление состоянием сессий AI Reels
 * Сохранение и загрузка данных из Supabase
 */

import { supabase } from '../../core/supabase'
import type {
  ReelsSession,
  ReelsSessionStatus,
  ReelsStyle,
  AspectRatio,
  ReelsImage,
  ReelsVideo,
  FunctionResult,
} from '../types/reelsTypes'

/**
 * Класс для управления сессиями AI Reels
 */
export class ReelsSessionManager {
  /**
   * Создать новую сессию AI Reels
   */
  static async createSession(params: {
    telegram_id: string
    bot_name: string
    task_description: string
    style?: ReelsStyle
    aspect_ratio?: AspectRatio
    prompts_count?: number
  }): Promise<FunctionResult<ReelsSession>> {
    const startTime = Date.now()

    try {
      // Генерируем уникальный session_id
      const session_id = this.generateSessionId(
        params.telegram_id,
        params.style
      )

      // Создаем объект сессии
      const session: ReelsSession = {
        session_id,
        telegram_id: params.telegram_id,
        bot_name: params.bot_name,
        status: 'created',
        task_description: params.task_description,
        style: params.style || 'cinematic',
        aspect_ratio: params.aspect_ratio || '9:16',
        prompts_count: params.prompts_count || 6,
        created_at: new Date(),
        updated_at: new Date(),
      }

      // Сохраняем в Supabase
      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .insert([session])
        .select()
        .single()

      if (error) {
        throw new Error(`Ошибка создания сессии: ${error.message}`)
      }

      return {
        success: true,
        data: data as ReelsSession,
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Неизвестная ошибка',
        session_id: '',
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }

  /**
   * Загрузить сессию по ID
   */
  static async getSession(
    session_id: string
  ): Promise<FunctionResult<ReelsSession>> {
    const startTime = Date.now()

    try {
      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .select('*')
        .eq('session_id', session_id)
        .single()

      if (error) {
        throw new Error(`Сессия не найдена: ${error.message}`)
      }

      return {
        success: true,
        data: data as ReelsSession,
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Сессия не найдена',
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }

  /**
   * Обновить статус сессии
   */
  static async updateSessionStatus(
    session_id: string,
    status: ReelsSessionStatus,
    error_message?: string
  ): Promise<FunctionResult<ReelsSession>> {
    const startTime = Date.now()

    try {
      const updateData: any = {
        status,
        updated_at: new Date(),
      }

      if (error_message) {
        updateData.error_message = error_message
      }

      if (status === 'completed') {
        updateData.completed_at = new Date()
      }

      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .update(updateData)
        .eq('session_id', session_id)
        .select()
        .single()

      if (error) {
        throw new Error(`Ошибка обновления статуса: ${error.message}`)
      }

      return {
        success: true,
        data: data as ReelsSession,
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Ошибка обновления статуса',
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }

  /**
   * Сохранить промпты в сессии
   */
  static async savePrompts(
    session_id: string,
    prompts: string[]
  ): Promise<FunctionResult<ReelsSession>> {
    const startTime = Date.now()

    try {
      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .update({
          prompts,
          status: 'prompts_ready',
          updated_at: new Date(),
        })
        .eq('session_id', session_id)
        .select()
        .single()

      if (error) {
        throw new Error(`Ошибка сохранения промптов: ${error.message}`)
      }

      return {
        success: true,
        data: data as ReelsSession,
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Ошибка сохранения промптов',
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }

  /**
   * Сохранить изображения в сессии
   */
  static async saveImages(
    session_id: string,
    images: ReelsImage[]
  ): Promise<FunctionResult<ReelsSession>> {
    const startTime = Date.now()

    try {
      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .update({
          images,
          status: 'images_ready',
          updated_at: new Date(),
        })
        .eq('session_id', session_id)
        .select()
        .single()

      if (error) {
        throw new Error(`Ошибка сохранения изображений: ${error.message}`)
      }

      return {
        success: true,
        data: data as ReelsSession,
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Ошибка сохранения изображений',
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }

  /**
   * Сохранить видео в сессии
   */
  static async saveVideos(
    session_id: string,
    videos: ReelsVideo[]
  ): Promise<FunctionResult<ReelsSession>> {
    const startTime = Date.now()

    try {
      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .update({
          videos,
          status: 'videos_ready',
          updated_at: new Date(),
        })
        .eq('session_id', session_id)
        .select()
        .single()

      if (error) {
        throw new Error(`Ошибка сохранения видео: ${error.message}`)
      }

      return {
        success: true,
        data: data as ReelsSession,
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Ошибка сохранения видео',
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }

  /**
   * Сохранить финальное видео в сессии
   */
  static async saveFinalVideo(
    session_id: string,
    final_video: ReelsVideo
  ): Promise<FunctionResult<ReelsSession>> {
    const startTime = Date.now()

    try {
      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .update({
          final_video,
          status: 'completed',
          completed_at: new Date(),
          updated_at: new Date(),
        })
        .eq('session_id', session_id)
        .select()
        .single()

      if (error) {
        throw new Error(`Ошибка сохранения финального видео: ${error.message}`)
      }

      return {
        success: true,
        data: data as ReelsSession,
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Ошибка сохранения финального видео',
        session_id,
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }

  /**
   * Получить все сессии пользователя
   */
  static async getUserSessions(
    telegram_id: string
  ): Promise<FunctionResult<ReelsSession[]>> {
    const startTime = Date.now()

    try {
      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .select('*')
        .eq('telegram_id', telegram_id)
        .order('created_at', { ascending: false })

      if (error) {
        throw new Error(`Ошибка загрузки сессий: ${error.message}`)
      }

      return {
        success: true,
        data: data as ReelsSession[],
        session_id: '',
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Ошибка загрузки сессий',
        session_id: '',
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }

  /**
   * Генерировать уникальный ID сессии
   */
  private static generateSessionId(
    telegram_id: string,
    style?: ReelsStyle
  ): string {
    const timestamp = Date.now()
    const random = Math.random().toString(36).substring(2, 8)
    const stylePrefix = style ? style.substring(0, 3) : 'cin'

    return `${telegram_id}_${stylePrefix}_${timestamp}_${random}`
  }

  /**
   * Очистить старые сессии (старше 7 дней)
   */
  static async cleanupOldSessions(): Promise<FunctionResult<number>> {
    const startTime = Date.now()

    try {
      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

      const { data, error } = await supabase
        .from('ai_reels_sessions')
        .delete()
        .lt('created_at', sevenDaysAgo.toISOString())
        .select('session_id')

      if (error) {
        throw new Error(`Ошибка очистки сессий: ${error.message}`)
      }

      const deletedCount = data ? data.length : 0

      return {
        success: true,
        data: deletedCount,
        session_id: '',
        execution_time: (Date.now() - startTime) / 1000,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Ошибка очистки сессий',
        session_id: '',
        execution_time: (Date.now() - startTime) / 1000,
      }
    }
  }
}
