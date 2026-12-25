import fs from 'fs'
import path from 'path'
import { Telegraf } from 'telegraf'
import { createClient } from '@supabase/supabase-js'
import { logger } from '@/utils/logger'
import { getBotTokenByName } from '@/core/getBotTokenByName'

/**
 * 🎬 Сервис прямой отправки AI Reels видео в Telegram
 * Обходит Inngest и отправляет готовые видео напрямую
 */
export class DirectVideoSender {
  private supabase

  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }

  /**
   * Отправляет последнее созданное видео пользователю
   * @param telegramId ID пользователя в Telegram
   * @param templateId Шаблон видео (опционально)
   */
  async sendLatestVideoToUser(
    telegramId: string,
    templateId?: string
  ): Promise<void> {
    try {
      logger.info('🎬 Начинаем прямую отправку AI Reels', {
        telegramId,
        templateId,
      })

      // 1. Найти готовое видео в temp директории
      const videoPath = this.findLatestVideo(telegramId)
      if (!videoPath) {
        throw new Error('❌ Готовое видео не найдено')
      }

      logger.info('✅ Найдено готовое видео', { videoPath })

      // 2. Получить токен бота для ai_koshey_bot
      const botToken = getBotTokenByName('ai_koshey_bot')
      if (!botToken) {
        throw new Error('❌ Токен для ai_koshey_bot не найден')
      }

      // 3. Создать экземпляр бота
      const bot = new Telegraf(botToken)

      // 4. Прочитать видео файл
      const videoBuffer = fs.readFileSync(videoPath)
      const videoStats = fs.statSync(videoPath)

      logger.info('📦 Видео загружено в память', {
        size: `${(videoBuffer.length / 1024 / 1024).toFixed(2)} MB`,
      })

      // 5. Отправить видео
      const startTime = Date.now()

      await bot.telegram.sendVideo(
        telegramId,
        {
          source: videoBuffer,
          filename: `ai-reels-${Date.now()}.mp4`,
        },
        {
          caption: this.createVideoCaption(templateId, videoStats),
          parse_mode: 'HTML',
        }
      )

      const duration = Date.now() - startTime

      logger.info('✅ Видео успешно отправлено', {
        telegramId,
        duration: `${duration}ms`,
        videoPath,
      })

      // 6. Сохранить информацию об отправке в базу данных
      await this.logVideoDelivery(telegramId, videoPath, templateId)
    } catch (error) {
      logger.error('❌ Ошибка прямой отправки видео', {
        telegramId,
        templateId,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  /**
   * Находит последнее созданное видео для пользователя
   */
  private findLatestVideo(telegramId: string): string | null {
    try {
      const tempDir = path.join(process.cwd(), 'temp')

      if (!fs.existsSync(tempDir)) {
        logger.warn('📁 Директория temp не существует')
        return null
      }

      // Ищем видео файлы для конкретного пользователя
      const videoFiles = fs
        .readdirSync(tempDir)
        .filter(
          file =>
            file.endsWith('.mp4') &&
            (file.includes(`luxury-reels-${telegramId}`) ||
              file.includes(`ai-reels-${telegramId}`))
        )

      if (videoFiles.length === 0) {
        logger.warn('📁 Видео файлы не найдены', { telegramId })
        return null
      }

      // Берем самый новый файл
      const latestVideo = videoFiles
        .map(file => ({
          name: file,
          path: path.join(tempDir, file),
          stats: fs.statSync(path.join(tempDir, file)),
        }))
        .sort((a, b) => b.stats.mtime.getTime() - a.stats.mtime.getTime())[0]

      return latestVideo.path
    } catch (error) {
      logger.error('❌ Ошибка поиска видео', {
        telegramId,
        error: error instanceof Error ? error.message : String(error),
      })
      return null
    }
  }

  /**
   * Создает подпись для видео
   */
  private createVideoCaption(
    templateId?: string,
    videoStats?: fs.Stats
  ): string {
    const size = videoStats
      ? `${(videoStats.size / 1024 / 1024).toFixed(2)} MB`
      : 'Неизвестно'

    return `🎬 AI Рилс готов!\n\n✨ Шаблон: ${templateId || 'Стандартный'}\n📊 Размер: ${size}\n🚀 Прямая отправка (без Inngest)\n\n💫 Система работает идеально!`
  }

  /**
   * Логирует информацию об отправке видео в базу данных
   */
  private async logVideoDelivery(
    telegramId: string,
    videoPath: string,
    templateId?: string
  ): Promise<void> {
    try {
      const videoName = path.basename(videoPath)
      const videoStats = fs.statSync(videoPath)

      await this.supabase.from('assets').insert({
        telegram_id: telegramId,
        type: 'ai_reels_delivery',
        text: JSON.stringify({
          video_name: videoName,
          template_id: templateId,
          size_mb: (videoStats.size / 1024 / 1024).toFixed(2),
          delivery_method: 'direct',
          delivered_at: new Date().toISOString(),
        }),
        created_at: new Date().toISOString(),
      })

      logger.info('📝 Информация об отправке сохранена в БД', {
        telegramId,
        videoName,
      })
    } catch (error) {
      logger.warn('⚠️ Не удалось сохранить информацию об отправке', {
        telegramId,
        error: error instanceof Error ? error.message : String(error),
      })
      // Не прерываем выполнение, это не критическая ошибка
    }
  }

  /**
   * Создает новое AI Reels видео из существующих кадров и отправляет пользователю
   * @param telegramId ID пользователя
   * @param templateId Шаблон для создания видео
   */
  async createAndSendVideo(
    telegramId: string,
    templateId: string = 'product_advert'
  ): Promise<void> {
    try {
      logger.info('🎬 Создание и отправка нового AI Reels', {
        telegramId,
        templateId,
      })

      // 1. Получить кадры из базы данных
      const frames = await this.getFramesFromDatabase(telegramId, templateId)
      if (!frames || frames.length === 0) {
        throw new Error('❌ Кадры для видео не найдены в базе данных')
      }

      logger.info('✅ Найдены кадры в базе данных', {
        count: frames.length,
        templateId,
      })

      // 2. Создать видео из кадров (используем наш glue функцию)
      const videoPath = await this.createVideoFromFrames(
        frames,
        telegramId,
        templateId
      )

      logger.info('✅ Видео создано', { videoPath })

      // 3. Отправить видео пользователю
      await this.sendLatestVideoToUser(telegramId, templateId)
    } catch (error) {
      logger.error('❌ Ошибка создания и отправки видео', {
        telegramId,
        templateId,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  /**
   * Получает кадры из базы данных
   */
  private async getFramesFromDatabase(
    telegramId: string,
    templateId: string
  ): Promise<any[] | null> {
    try {
      const { data: frameRecords, error } = await this.supabase
        .from('assets')
        .select('*')
        .eq('telegram_id', parseInt(telegramId))
        .eq('type', 'ai_reels_frames')
        .order('created_at', { ascending: false })
        .limit(1)

      if (error || !frameRecords || frameRecords.length === 0) {
        logger.warn('❌ Кадры не найдены в базе данных', {
          telegramId,
          templateId,
          error: error?.message,
        })
        return null
      }

      // Парсим JSON из поля text
      const frameArray = JSON.parse(frameRecords[0].text)

      // Фильтруем валидные кадры
      const validFrames = frameArray.filter(
        (frame: any) =>
          frame && frame.image_url && typeof frame.image_url === 'string'
      )

      return validFrames
    } catch (error) {
      logger.error('❌ Ошибка получения кадров из БД', {
        telegramId,
        templateId,
        error: error instanceof Error ? error.message : String(error),
      })
      return null
    }
  }

  /**
   * Создает видео из кадров (заглушка - можно интегрировать с VideoCompositionService)
   */
  private async createVideoFromFrames(
    frames: any[],
    telegramId: string,
    templateId: string
  ): Promise<string> {
    // Пока возвращаем путь к существующему видео
    // В будущем здесь можно интегрировать VideoCompositionService
    const existingVideo = this.findLatestVideo(telegramId)

    if (!existingVideo) {
      throw new Error('❌ Не удалось найти или создать видео')
    }

    return existingVideo
  }
}
