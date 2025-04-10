import { InngestTestEngine } from '@inngest/test'
import { broadcastMessage } from '../broadcastMessage'
import { describe, expect, it, jest, beforeEach, afterEach } from '@jest/globals'

// Мокируем зависимости
jest.mock('@/services/broadcast.service', () => ({
  broadcastService: {
    getBotUsers: jest.fn(),
    getAllBotUsers: jest.fn(),
    sendBroadcastWithImage: jest.fn(),
    sendBroadcastWithVideo: jest.fn(),
  },
}))

jest.mock('@/services/broadcast.class', () => ({
  BroadcastService: jest.fn().mockImplementation(() => ({
    getBotUsers: jest.fn().mockResolvedValue(['123456789', '987654321']),
    getAllBotUsers: jest.fn().mockResolvedValue(['123456789', '987654321']),
    sendBroadcastWithImage: jest.fn().mockResolvedValue({
      success: true,
      successCount: 2,
      errorCount: 0,
      reason: 'Broadcast completed. Sent: 2, Failed: 0',
    }),
    sendBroadcastWithVideo: jest.fn().mockResolvedValue({
      success: true,
      successCount: 2,
      errorCount: 0,
      reason: 'Broadcast completed. Sent: 2, Failed: 0',
    }),
  })),
}))

// Импортируем моки после их создания
import { broadcastService } from '@/services/broadcast.service'
import { BroadcastService } from '@/services/broadcast.class'

describe('broadcastMessage', () => {
  const testEngine = new InngestTestEngine()

  // Мокируем логгер
  jest.mock('@/utils/logger', () => ({
    logger: {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
    },
  }))

  // Установим моки для сервисов перед каждым тестом
  beforeEach(() => {
    jest.clearAllMocks()
    process.env.BOT_TOKEN = 'test-token'

    // Настроим возвращаемые значения для моков
    ;(broadcastService.getBotUsers as jest.Mock).mockResolvedValue(['123456789', '987654321'])
    ;(broadcastService.getAllBotUsers as jest.Mock).mockResolvedValue(['123456789', '987654321'])
    ;(broadcastService.sendBroadcastWithImage as jest.Mock).mockResolvedValue({
      success: true,
      successCount: 2,
      errorCount: 0,
    })
    ;(broadcastService.sendBroadcastWithVideo as jest.Mock).mockResolvedValue({
      success: true,
      successCount: 2,
      errorCount: 0,
    })
  })

  afterEach(() => {
    jest.clearAllMocks()
    delete process.env.BOT_TOKEN
  })

  it('should process a photo broadcast successfully', async () => {
    const { result } = await testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое сообщение',
          textEn: 'Test message',
          imageUrl: 'https://example.com/image.jpg',
          contentType: 'photo',
          bot_name: 'test_bot',
        }
      }],
      function: broadcastMessage
    })

    expect(result.success).toBe(true)
    expect(result.contentType).toBe('photo')
    expect(result.statistics).toBeDefined()
    expect(result.statistics.successCount).toBeGreaterThan(0)
    expect(broadcastService.getBotUsers).toHaveBeenCalledWith('test_bot')
  })

  it('should process a video broadcast successfully', async () => {
    const { result } = await testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое видео',
          textEn: 'Test video',
          videoFileId: 'video123',
          contentType: 'video',
          bot_name: 'test_bot',
        }
      }],
      function: broadcastMessage
    })

    expect(result.success).toBe(true)
    expect(result.contentType).toBe('video')
    expect(result.statistics).toBeDefined()
    expect(result.statistics.successCount).toBeGreaterThan(0)
    expect(broadcastService.getBotUsers).toHaveBeenCalledWith('test_bot')
  })

  it('should handle test mode correctly', async () => {
    const { result } = await testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое сообщение',
          textEn: 'Test message',
          imageUrl: 'https://example.com/image.jpg',
          contentType: 'photo',
          test_mode: true,
          test_telegram_id: '123456789',
        }
      }],
      function: broadcastMessage
    })

    expect(result.success).toBe(true)
    expect(result.test_mode).toBe(true)
    expect(result.statistics).toBeDefined()
    expect(result.statistics.successCount).toBeGreaterThan(0)
    // В тестовом режиме должен использоваться только один пользователь
    expect(result.statistics.totalUsers).toBe(1)
  })

  it('should broadcast to all users when no bot_name specified', async () => {
    const { result } = await testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Всем пользователям',
          textEn: 'To all users',
          imageUrl: 'https://example.com/image.jpg',
          contentType: 'photo',
        }
      }],
      function: broadcastMessage
    })

    expect(result.success).toBe(true)
    expect(result.bot_name).toBe('all')
    expect(broadcastService.getAllBotUsers).toHaveBeenCalled()
  })

  it('should validate input and throw error for missing text', async () => {
    await expect(testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          // Missing textRu
          textEn: 'Test message',
          imageUrl: 'https://example.com/image.jpg',
        }
      }],
      function: broadcastMessage
    })).rejects.toThrow('Текст сообщения отсутствует на одном из языков')
  })

  it('should validate input and throw error for missing image in photo broadcast', async () => {
    await expect(testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое сообщение',
          textEn: 'Test message',
          contentType: 'photo',
          // Missing imageUrl
        }
      }],
      function: broadcastMessage
    })).rejects.toThrow('URL изображения отсутствует для фото-рассылки')
  })

  it('should validate input and throw error for missing video in video broadcast', async () => {
    await expect(testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое видео',
          textEn: 'Test video',
          contentType: 'video',
          // Missing videoFileId
        }
      }],
      function: broadcastMessage
    })).rejects.toThrow('ID видео отсутствует для видео-рассылки')
  })

  it('should handle errors during broadcast execution', async () => {
    // Настроим мок для имитации ошибки
    (broadcastService.getBotUsers as jest.Mock).mockRejectedValue(new Error('Database error'))

    await expect(testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое сообщение',
          textEn: 'Test message',
          imageUrl: 'https://example.com/image.jpg',
          contentType: 'photo',
        }
      }],
      function: broadcastMessage
    })).rejects.toThrow('Database error')
  })

  it('should handle empty user list', async () => {
    // Настроим мок для возврата пустого списка пользователей
    (broadcastService.getBotUsers as jest.Mock).mockResolvedValue([])
    ;(broadcastService.getAllBotUsers as jest.Mock).mockResolvedValue([])

    await expect(testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое сообщение',
          textEn: 'Test message',
          imageUrl: 'https://example.com/image.jpg',
          contentType: 'photo',
          bot_name: 'test_bot',
        }
      }],
      function: broadcastMessage
    })).rejects.toThrow('Нет пользователей для рассылки')
  })

  it('should check permissions for sender', async () => {
    const mockBroadcastService = {
      getBotUsers: jest.fn().mockResolvedValue(['123456789']),
    }
    
    // Заменим реализацию конструктора для одного конкретного теста
    (BroadcastService as jest.Mock).mockImplementationOnce(() => mockBroadcastService)

    const { result } = await testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое сообщение',
          textEn: 'Test message',
          imageUrl: 'https://example.com/image.jpg',
          contentType: 'photo',
          bot_name: 'test_bot',
          sender_telegram_id: '123456789',
        }
      }],
      function: broadcastMessage
    })

    expect(result.success).toBe(true)
    expect(result.sender).toBe('123456789')
    expect(mockBroadcastService.getBotUsers).toHaveBeenCalled()
  })

  it('should deny broadcast for unauthorized sender', async () => {
    const mockBroadcastService = {
      getBotUsers: jest.fn().mockResolvedValue(['111111']), // Другой пользователь
    }
    
    // Заменим реализацию конструктора для одного конкретного теста
    (BroadcastService as jest.Mock).mockImplementationOnce(() => mockBroadcastService)

    await expect(testEngine.execute({
      events: [{
        name: 'broadcast/send-message',
        data: {
          textRu: 'Тестовое сообщение',
          textEn: 'Test message',
          imageUrl: 'https://example.com/image.jpg',
          contentType: 'photo',
          bot_name: 'test_bot',
          sender_telegram_id: '123456789', // Не совпадает с авторизованным пользователем
        }
      }],
      function: broadcastMessage
    })).rejects.toThrow('Нет прав для выполнения рассылки')
  })
}) 