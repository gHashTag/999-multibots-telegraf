import { MyContext } from '@/interfaces'
import { Telegram } from 'telegraf'
import type { Message, Update, UserFromGetMe } from 'telegraf/typings/core/types/typegram'

/**
 * Мок-объект телеграм-бота для тестирования Inngest функций
 */
export class MockTelegram implements Partial<Telegram> {
  token = 'mock-token'
  sentMessages: Array<{
    chatId: string | number
    text: string
    options?: any
  }> = []

  async getMe(): Promise<UserFromGetMe> {
    return {
      id: 123456789,
      is_bot: true,
      first_name: 'MockBot',
      username: 'mock_bot',
      can_join_groups: true,
      can_read_all_group_messages: true,
      supports_inline_queries: false,
    }
  }

  async sendMessage(
    chatId: string | number,
    text: string,
    options?: any
  ): Promise<Message.TextMessage> {
    console.log('🤖 Мок-бот отправляет сообщение:', {
      description: 'Mock bot sending message',
      chatId,
      text,
      options,
    })
    this.sentMessages.push({ chatId, text, options })
    return {
      message_id: Date.now(),
      date: Math.floor(Date.now() / 1000),
      chat: {
        id: Number(chatId),
        type: 'private',
        first_name: 'Test User',
      },
      text,
      from: {
        id: 123456789,
        is_bot: true,
        first_name: 'MockBot',
      },
    }
  }

  async sendPhoto(
    chatId: string | number,
    photo: any,
    options?: any
  ): Promise<Message.PhotoMessage> {
    console.log('🤖 Мок-бот отправляет фото:', {
      description: 'Mock bot sending photo',
      chatId,
      photoType: typeof photo,
      options,
    })
    return {
      message_id: Date.now(),
      date: Math.floor(Date.now() / 1000),
      chat: {
        id: Number(chatId),
        type: 'private',
        first_name: 'Test User',
      },
      photo: [{
        file_id: 'test_file_id',
        file_unique_id: 'test_unique_id',
        width: 100,
        height: 100,
        file_size: 1000,
      }],
      from: {
        id: 123456789,
        is_bot: true,
        first_name: 'MockBot',
      },
    }
  }

  async deleteMessage(
    chatId: string | number,
    messageId: number
  ): Promise<boolean> {
    console.log('🤖 Мок-бот удаляет сообщение:', {
      description: 'Mock bot deleting message',
      chatId,
      messageId,
    })
    return true
  }

  // Добавляем заглушки для остальных методов Telegram API
  async getFile(): Promise<any> {
    return { file_id: 'test_file_id' }
  }

  async getFileLink(): Promise<string> {
    return 'https://example.com/test_file.jpg'
  }

  async getUpdates(): Promise<Update[]> {
    return []
  }
}

/**
 * Мок-класс Telegraf для тестирования
 */
export class MockTelegraf<T extends MyContext> {
  telegram: MockTelegram

  constructor(token?: string) {
    this.telegram = new MockTelegram()
    if (token) {
      this.telegram.token = token
    }
  }

  // Добавляем методы для имитации API Telegraf
  launch(): Promise<void> {
    console.log('🚀 Мок-бот запущен', { description: 'Mock bot launched' })
    return Promise.resolve()
  }

  stop(): Promise<void> {
    console.log('🛑 Мок-бот остановлен', { description: 'Mock bot stopped' })
    return Promise.resolve()
  }
}

/**
 * Создает мок-бот для тестирования
 */
export function createMockBot(token?: string): MockTelegraf<MyContext> {
  return new MockTelegraf<MyContext>(token)
}
