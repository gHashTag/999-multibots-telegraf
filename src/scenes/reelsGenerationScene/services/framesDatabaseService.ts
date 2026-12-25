import { supabase } from '@/core/supabase'
import { logger } from '@/utils/logger'
import { ImageFrame } from './imageToVideoComposer'

export interface DatabaseFrameRecord {
  id: number
  telegram_id: string
  type: string
  text: string // JSON string with frames
  template_id?: string
  created_at: string
}

export interface ParsedFrameData {
  image_url: string
  duration: number
  camera_angle?: string
  lighting?: string
  mood?: string
  prompt?: string
  frameNumber?: number
}

/**
 * 🗄️ Сервис для работы с кадрами из базы данных
 */
export class FramesDatabaseService {
  /**
   * 📊 Получает последние кадры пользователя из базы данных
   */
  static async getLatestFrames(telegram_id: string): Promise<{
    success: boolean
    frames: ImageFrame[]
    template_id?: string
    error?: string
  }> {
    try {
      logger.info('🔍 Fetching latest frames from database', { telegram_id })

      const { data, error } = await supabase
        .from('assets')
        .select('*')
        .eq('telegram_id', telegram_id)
        .eq('type', 'ai_reels_frames')
        .order('created_at', { ascending: false })
        .limit(1)

      if (error) {
        throw new Error(`Database error: ${error.message}`)
      }

      if (!data || data.length === 0) {
        return {
          success: false,
          frames: [],
          error: 'No frames found in database',
        }
      }

      const latestRecord = data[0] as DatabaseFrameRecord
      logger.info('📋 Found latest frame record', {
        id: latestRecord.id,
        created_at: latestRecord.created_at,
        template_id: latestRecord.template_id,
      })

      // Парсим JSON с кадрами
      const parsedFrames = this.parseFramesFromRecord(latestRecord)

      return {
        success: true,
        frames: parsedFrames,
        template_id: latestRecord.template_id,
      }
    } catch (error) {
      logger.error('❌ Failed to get frames from database', {
        telegram_id,
        error: error instanceof Error ? error.message : String(error),
      })

      return {
        success: false,
        frames: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * 📊 Получает кадры по конкретному ID записи
   */
  static async getFramesById(recordId: number): Promise<{
    success: boolean
    frames: ImageFrame[]
    template_id?: string
    error?: string
  }> {
    try {
      logger.info('🔍 Fetching frames by record ID', { recordId })

      const { data, error } = await supabase
        .from('assets')
        .select('*')
        .eq('id', recordId)
        .eq('type', 'ai_reels_frames')
        .single()

      if (error) {
        throw new Error(`Database error: ${error.message}`)
      }

      if (!data) {
        return {
          success: false,
          frames: [],
          error: 'Frame record not found',
        }
      }

      const record = data as DatabaseFrameRecord
      logger.info('📋 Found frame record', {
        id: record.id,
        telegram_id: record.telegram_id,
        created_at: record.created_at,
        template_id: record.template_id,
      })

      // Парсим JSON с кадрами
      const parsedFrames = this.parseFramesFromRecord(record)

      return {
        success: true,
        frames: parsedFrames,
        template_id: record.template_id,
      }
    } catch (error) {
      logger.error('❌ Failed to get frames by ID', {
        recordId,
        error: error instanceof Error ? error.message : String(error),
      })

      return {
        success: false,
        frames: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * 🔧 Парсит JSON с кадрами из записи базы данных
   */
  private static parseFramesFromRecord(
    record: DatabaseFrameRecord
  ): ImageFrame[] {
    try {
      const framesData: ParsedFrameData[] = JSON.parse(record.text)

      if (!Array.isArray(framesData)) {
        throw new Error('Frames data is not an array')
      }

      logger.info('📊 Parsing frames from record', {
        record_id: record.id,
        frames_count: framesData.length,
      })

      const imageFrames: ImageFrame[] = framesData
        .filter(frame => frame.image_url) // Только кадры с URL изображения
        .map((frame, index) => ({
          frameNumber: frame.frameNumber || index + 1,
          image_url: frame.image_url,
          duration: frame.duration || 2.5, // Дефолтная длительность 2.5 секунды
          cameraAngle: frame.camera_angle || 'medium_shot',
          lighting: frame.lighting || 'natural_light',
          mood: frame.mood || 'neutral',
          prompt: frame.prompt || '',
        }))

      logger.info('✅ Successfully parsed frames', {
        total_frames: imageFrames.length,
        first_frame_url: imageFrames[0]?.image_url?.substring(0, 50) + '...',
      })

      return imageFrames
    } catch (error) {
      logger.error('❌ Failed to parse frames JSON', {
        record_id: record.id,
        error: error instanceof Error ? error.message : String(error),
      })
      return []
    }
  }

  /**
   * 📋 Получает список всех записей с кадрами для пользователя
   */
  static async getUserFrameRecords(telegram_id: string): Promise<{
    success: boolean
    records: Array<{
      id: number
      template_id?: string
      created_at: string
      frames_count: number
    }>
    error?: string
  }> {
    try {
      logger.info('📋 Fetching user frame records', { telegram_id })

      const { data, error } = await supabase
        .from('assets')
        .select('id, template_id, created_at, text')
        .eq('telegram_id', telegram_id)
        .eq('type', 'ai_reels_frames')
        .order('created_at', { ascending: false })

      if (error) {
        throw new Error(`Database error: ${error.message}`)
      }

      const records = (data || []).map(record => {
        let framesCount = 0
        try {
          const framesData = JSON.parse(record.text)
          framesCount = Array.isArray(framesData) ? framesData.length : 0
        } catch {
          framesCount = 0
        }

        return {
          id: record.id,
          template_id: record.template_id,
          created_at: record.created_at,
          frames_count: framesCount,
        }
      })

      logger.info('📊 Found user frame records', {
        telegram_id,
        records_count: records.length,
      })

      return {
        success: true,
        records,
      }
    } catch (error) {
      logger.error('❌ Failed to get user frame records', {
        telegram_id,
        error: error instanceof Error ? error.message : String(error),
      })

      return {
        success: false,
        records: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }
}
