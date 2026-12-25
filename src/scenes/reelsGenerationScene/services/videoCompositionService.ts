import { logger } from '@/utils/logger'
import path from 'path'
import fs from 'fs/promises'

export interface VideoFrame {
  id: number
  video_url: string
  duration: number
  transition_type?: string
}

export interface VideoCompositionParams {
  frames: VideoFrame[]
  audio_file_path: string
  output_path: string
  total_duration?: number
  transitions: boolean
}

export interface VideoCompositionResult {
  success: boolean
  video_url?: string
  duration?: number
  file_size?: string
  error?: string
}

/**
 * 🎬 Сервис для создания финального видео из кадров с музыкой
 */
export class VideoCompositionService {
  private static readonly TRANSITIONS = [
    'fade',
    'dissolve',
    'slide',
    'wipe',
    'zoom',
  ]

  /**
   * 🎵 Создает финальное видео из кадров с музыкой и переходами
   */
  static async createLuxuryReelsVideo(
    params: VideoCompositionParams
  ): Promise<VideoCompositionResult> {
    const { frames, audio_file_path, output_path, transitions = true } = params

    try {
      logger.info('🎬 Starting luxury video composition', {
        frames_count: frames.length,
        audio_file: audio_file_path,
        output_path,
        transitions,
      })

      // Проверяем наличие аудио файла
      const audioExists = await this.checkAudioFile(audio_file_path)
      if (!audioExists) {
        throw new Error(`Audio file not found: ${audio_file_path}`)
      }

      // Получаем длительность аудио
      const audioDuration = await this.getAudioDuration(audio_file_path)
      logger.info('🎵 Audio duration detected', { duration: audioDuration })

      // Создаем временную директорию для обработки
      const tempDir = path.join(process.cwd(), 'temp', 'video-composition')
      await fs.mkdir(tempDir, { recursive: true })

      // Скачиваем все кадры локально (изображения или видео)
      const localFrames = await this.downloadFrames(frames, tempDir)

      // Создаем FFmpeg команду для склейки
      const ffmpegCommand = await this.buildFFmpegCommand({
        frames: localFrames,
        audio_file_path,
        output_path,
        total_duration: audioDuration,
        transitions,
      })

      logger.info('🔧 FFmpeg command prepared', {
        command: ffmpegCommand.substring(0, 200) + '...',
      })

      // Выполняем FFmpeg команду
      const result = await this.executeFFmpeg(ffmpegCommand)

      // Очищаем временные файлы
      await this.cleanupTempFiles(tempDir)

      if (result.success) {
        // Получаем информацию о созданном файле
        const fileStats = await fs.stat(output_path)
        const fileSizeMB = (fileStats.size / (1024 * 1024)).toFixed(2)

        return {
          success: true,
          video_url: output_path,
          duration: audioDuration,
          file_size: `${fileSizeMB}MB`,
        }
      } else {
        throw new Error(result.error || 'FFmpeg execution failed')
      }
    } catch (error) {
      logger.error('❌ Video composition failed', {
        error: error instanceof Error ? error.message : String(error),
      })

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * 🔍 Проверяет существование аудио файла
   */
  private static async checkAudioFile(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath)
      return true
    } catch {
      return false
    }
  }

  /**
   * ⏱️ Получает длительность аудио файла через FFprobe
   */
  private static async getAudioDuration(filePath: string): Promise<number> {
    try {
      const { exec } = await import('child_process')
      const { promisify } = await import('util')
      const execAsync = promisify(exec)

      const command = `ffprobe -v quiet -show_entries format=duration -of csv=p=0 "${filePath}"`
      const { stdout } = await execAsync(command)

      const duration = parseFloat(stdout.trim())
      return isNaN(duration) ? 15 : Math.min(duration, 30) // Максимум 30 секунд
    } catch (error) {
      logger.warn('⚠️ Could not get audio duration, using default', { error })
      return 15 // Fallback на 15 секунд
    }
  }

  /**
   * 📥 Скачивает все кадры локально (изображения или видео)
   */
  private static async downloadFrames(
    frames: VideoFrame[],
    tempDir: string
  ): Promise<
    Array<{
      id: number
      local_path: string
      duration: number
      is_image: boolean
    }>
  > {
    const localFrames = []

    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i]

      // Определяем тип файла по URL
      const isImage = frame.video_url.match(/\.(jpg|jpeg|png|webp)(\?|$)/i)
      const fileExtension = isImage ? '.jpg' : '.mp4'
      const fileName = `frame_${frame.id}${fileExtension}`
      const localPath = path.join(tempDir, fileName)

      try {
        // Скачиваем файл
        const response = await fetch(frame.video_url)
        if (!response.ok) {
          throw new Error(`Failed to download frame ${frame.id}`)
        }

        const buffer = await response.arrayBuffer()
        await fs.writeFile(localPath, Buffer.from(buffer))

        localFrames.push({
          id: frame.id,
          local_path: localPath,
          duration: frame.duration,
          is_image: !!isImage,
        })

        logger.info(`📥 Downloaded frame ${frame.id}`, {
          localPath,
          type: isImage ? 'image' : 'video',
        })
      } catch (error) {
        logger.error(`❌ Failed to download frame ${frame.id}`, { error })
      }
    }

    return localFrames
  }

  /**
   * 🔧 Создает FFmpeg команду для склейки кадров (изображений или видео)
   */
  private static async buildFFmpegCommand(params: {
    frames: Array<{
      id: number
      local_path: string
      duration: number
      is_image: boolean
    }>
    audio_file_path: string
    output_path: string
    total_duration: number
    transitions: boolean
  }): Promise<string> {
    const {
      frames,
      audio_file_path,
      output_path,
      total_duration,
      transitions,
    } = params

    if (frames.length === 0) {
      throw new Error('No frames to process')
    }

    // Базовая команда
    let command = 'ffmpeg -y '

    // Добавляем входные файлы
    frames.forEach(frame => {
      if (frame.is_image) {
        // Для изображений добавляем loop, framerate и duration
        command += `-loop 1 -framerate 24 -t ${frame.duration} -i "${frame.local_path}" `
      } else {
        // Для видео просто добавляем файл
        command += `-i "${frame.local_path}" `
      }
    })

    // Добавляем аудио файл
    command += `-i "${audio_file_path}" `

    // Создаем простую filter_complex для склейки без сложных переходов
    let filterComplex = ''

    // Простая склейка - масштабируем каждый кадр и склеиваем
    filterComplex =
      frames
        .map(
          (_, i) =>
            `[${i}:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280[v${i}]`
        )
        .join(';') + ';'
    filterComplex +=
      frames.map((_, i) => `[v${i}]`).join('') +
      `concat=n=${frames.length}:v=1:a=0[video]`

    // Добавляем filter_complex
    command += `-filter_complex "${filterComplex}" `

    // Мапим видео и аудио
    command += `-map "[video]" -map ${frames.length}:a `

    // Настройки кодирования для 9:16 формата
    command += `-c:v libx264 -preset medium -crf 23 `
    command += `-c:a aac -b:a 128k `
    command += `-r 24 -pix_fmt yuv420p `
    command += `-aspect 9:16 `
    command += `-t ${total_duration} `

    // Выходной файл
    command += `"${output_path}"`

    return command
  }

  /**
   * ⚡ Выполняет FFmpeg команду
   */
  private static async executeFFmpeg(
    command: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { exec } = await import('child_process')
      const { promisify } = await import('util')
      const execAsync = promisify(exec)

      logger.info('🎬 Executing FFmpeg command...')
      const { stdout, stderr } = await execAsync(command, {
        maxBuffer: 1024 * 1024 * 10, // 10MB buffer
      })

      logger.info('✅ FFmpeg completed successfully', {
        stdout: stdout.substring(0, 500),
        stderr: stderr.substring(0, 500),
      })

      return { success: true }
    } catch (error) {
      logger.error('❌ FFmpeg execution failed', {
        error: error instanceof Error ? error.message : String(error),
      })

      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'FFmpeg execution failed',
      }
    }
  }

  /**
   * 🧹 Очищает временные файлы
   */
  private static async cleanupTempFiles(tempDir: string): Promise<void> {
    try {
      await fs.rm(tempDir, { recursive: true, force: true })
      logger.info('🧹 Temporary files cleaned up', { tempDir })
    } catch (error) {
      logger.warn('⚠️ Failed to cleanup temp files', { error, tempDir })
    }
  }
}
