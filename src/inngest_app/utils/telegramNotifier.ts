import { getBotByName } from '@/core/bot'

interface TelegramMessageOptions {
  bot_name: string
  telegram_id: string
  message?: string
  photo?: string
  video?: string
  caption?: string
  reply_markup?: any
  parse_mode?: 'Markdown' | 'MarkdownV2' | 'HTML'
}

/**
 * 📤 Универсальная функция отправки сообщений в Telegram из Inngest функций
 */
export async function sendMessageToTelegram(
  options: TelegramMessageOptions
): Promise<void> {
  const {
    bot_name,
    telegram_id,
    message,
    photo,
    video,
    caption,
    reply_markup,
    parse_mode = 'Markdown',
  } = options

  try {
    // Получаем нужного бота
    const botResult = getBotByName(bot_name)
    if (!botResult || !botResult.bot) {
      throw new Error(`Bot ${bot_name} not found or error: ${botResult?.error}`)
    }

    const bot = botResult.bot

    console.log('📤 [Telegram] Отправляем сообщение:', {
      bot_name,
      telegram_id,
      has_message: !!message,
      has_photo: !!photo,
      has_video: !!video,
      has_markup: !!reply_markup,
    })

    // Отправляем в зависимости от типа контента
    if (video) {
      // Проверяем, является ли video локальным файлом
      const isLocalFile =
        video.startsWith('/') ||
        video.startsWith('./') ||
        video.startsWith('../')

      if (isLocalFile) {
        await bot.telegram.sendVideo(
          telegram_id,
          { source: video },
          {
            caption,
            reply_markup,
            parse_mode,
          }
        )
      } else {
        await bot.telegram.sendVideo(telegram_id, video, {
          caption,
          reply_markup,
          parse_mode,
        })
      }
    } else if (photo) {
      // Проверяем, является ли photo локальным файлом
      const isLocalFile =
        photo.startsWith('/') ||
        photo.startsWith('./') ||
        photo.startsWith('../')

      if (isLocalFile) {
        await bot.telegram.sendPhoto(
          telegram_id,
          { source: photo },
          {
            caption,
            reply_markup,
            parse_mode,
          }
        )
      } else {
        await bot.telegram.sendPhoto(telegram_id, photo, {
          caption,
          reply_markup,
          parse_mode,
        })
      }
    } else if (message) {
      await bot.telegram.sendMessage(telegram_id, message, {
        reply_markup,
        parse_mode,
      })
    } else {
      throw new Error('No content to send (message, photo, or video)')
    }

    console.log('✅ [Telegram] Сообщение отправлено успешно')
  } catch (error) {
    console.error('❌ [Telegram] Ошибка отправки сообщения:', {
      bot_name,
      telegram_id,
      error: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}
