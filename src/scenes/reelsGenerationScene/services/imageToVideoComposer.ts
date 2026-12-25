import { logger } from '@/utils/logger'
import path from 'path'
import fs from 'fs/promises'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export interface ImageFrame {
  frameNumber: number
  image_url: string
  duration: number
  cameraAngle: string
  lighting: string
  mood: string
  prompt: string
}

export interface ImageToVideoParams {
  frames: ImageFrame[]
  telegram_id: string
  template_id: string
  audio_file?: string
  output_resolution?: '1080x1920' | '1920x1080'
  fps?: number
}

export interface ImageToVideoResult {
  success: boolean
  video_path?: string
  duration?: number
  file_size?: string
  error?: string
}

/**
 * 🎬 Сервис для создания видео из статических изображений
 * ЭТО НАША ИСТИННАЯ ЦЕЛЬ - превратить статические кадры в видео!
 */
export class ImageToVideoComposer {
  /**
   * 🎞️ Создает видео из массива статических изображений
   */
  static async createVideoFromImages(
    params: ImageToVideoParams
  ): Promise<ImageToVideoResult> {
    const {
      frames,
      telegram_id,
      template_id,
      audio_file,
      output_resolution = '1080x1920',
      fps = 30,
    } = params

    try {
      logger.info('🎬 Starting image-to-video composition', {
        frames_count: frames.length,
        telegram_id,
        template_id,
        output_resolution,
      })

      // Создаем временную директорию
      const tempDir = path.join(
        process.cwd(),
        'temp',
        'video-composition',
        `${telegram_id}-${Date.now()}`
      )
      await fs.mkdir(tempDir, { recursive: true })

      // Скачиваем все изображения локально
      const localImages = await this.downloadImages(frames, tempDir)

      if (localImages.length === 0) {
        throw new Error('No images were downloaded successfully')
      }

      // Создаем выходной путь
      const outputPath = path.join(
        process.cwd(),
        'temp',
        `ai-reels-${telegram_id}-${Date.now()}.mp4`
      )

      // Создаем видео из изображений
      const videoResult = await this.createVideoWithFFmpeg({
        images: localImages,
        outputPath,
        resolution: output_resolution,
        fps,
        audioFile: audio_file,
      })

      // Очищаем временные файлы
      await this.cleanupTempFiles(tempDir)

      if (videoResult.success) {
        // Получаем информацию о файле
        const fileStats = await fs.stat(outputPath)
        const fileSizeMB = (fileStats.size / (1024 * 1024)).toFixed(2)

        // Вычисляем общую длительность
        const totalDuration = frames.reduce(
          (sum, frame) => sum + frame.duration,
          0
        )

        return {
          success: true,
          video_path: outputPath,
          duration: totalDuration,
          file_size: `${fileSizeMB}MB`,
        }
      } else {
        throw new Error(videoResult.error || 'Video creation failed')
      }
    } catch (error) {
      logger.error('❌ Image-to-video composition failed', {
        error: error instanceof Error ? error.message : String(error),
        telegram_id,
        template_id,
      })

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * 📥 Скачивает все изображения локально
   */
  private static async downloadImages(
    frames: ImageFrame[],
    tempDir: string
  ): Promise<
    Array<{
      frameNumber: number
      localPath: string
      duration: number
    }>
  > {
    const localImages = []

    for (const frame of frames) {
      const fileName = `frame_${frame.frameNumber.toString().padStart(3, '0')}.jpg`
      const localPath = path.join(tempDir, fileName)

      try {
        logger.info(`📥 Downloading frame ${frame.frameNumber}`, {
          url: frame.image_url.substring(0, 50) + '...',
        })

        const response = await fetch(frame.image_url)
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }

        const buffer = await response.arrayBuffer()
        await fs.writeFile(localPath, Buffer.from(buffer))

        localImages.push({
          frameNumber: frame.frameNumber,
          localPath,
          duration: frame.duration,
        })

        logger.info(`✅ Downloaded frame ${frame.frameNumber}`)
      } catch (error) {
        logger.error(`❌ Failed to download frame ${frame.frameNumber}`, {
          error: error instanceof Error ? error.message : String(error),
          url: frame.image_url,
        })
      }
    }

    return localImages.sort((a, b) => a.frameNumber - b.frameNumber)
  }

  /**
   * 🎞️ Создает видео из изображений с помощью FFmpeg
   */
  private static async createVideoWithFFmpeg(params: {
    images: Array<{ frameNumber: number; localPath: string; duration: number }>
    outputPath: string
    resolution: string
    fps: number
    audioFile?: string
  }): Promise<{ success: boolean; error?: string }> {
    const { images, outputPath, resolution, fps, audioFile } = params

    try {
      // Создаем concat файл для FFmpeg
      const concatFilePath = path.join(
        path.dirname(images[0].localPath),
        'concat_list.txt'
      )
      const concatContent = images
        .map(img => `file '${img.localPath}'\nduration ${img.duration}`)
        .join('\n')

      await fs.writeFile(concatFilePath, concatContent)

      // Базовая команда FFmpeg для создания видео из изображений
      const command = [
        'ffmpeg',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        concatFilePath,
        '-vf',
        `scale=${resolution}:force_original_aspect_ratio=decrease,pad=${resolution}:(ow-iw)/2:(oh-ih)/2`,
        '-r',
        fps.toString(),
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '23',
      ]

      // Добавляем аудио если есть
      if (audioFile && (await this.fileExists(audioFile))) {
        command.push('-i', audioFile, '-c:a', 'aac', '-shortest')
      }

      command.push('-y', outputPath)

      const ffmpegCommand = command.join(' ')
      logger.info('🔧 Executing FFmpeg command', {
        command: ffmpegCommand.substring(0, 200) + '...',
      })

      const { stdout, stderr } = await execAsync(ffmpegCommand)

      logger.info('✅ FFmpeg completed successfully', {
        stdout: stdout.substring(0, 200),
        stderr: stderr.substring(0, 200),
      })

      return { success: true }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      logger.error('❌ FFmpeg execution failed', { error: errorMessage })
      return { success: false, error: errorMessage }
    }
  }

  /**
   * 🗂️ Проверяет существование файла
   */
  private static async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath)
      return true
    } catch {
      return false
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
      logger.warn('⚠️ Failed to cleanup temporary files', {
        tempDir,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}
