import { InngestTestEngine } from '@inngest/test'
import { createVoiceAvatarFunction } from '../createVoiceAvatar.inngest'
import { describe, expect, it, jest, beforeEach, afterEach } from '@jest/globals'
import { ModeEnum } from '@/types/modes'

// Мокируем зависимости
jest.mock('@/core/supabase', () => ({
  getUserByTelegramIdString: jest.fn(),
  updateUserLevelPlusOne: jest.fn(),
  supabase: {
    from: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    then: jest.fn(),
  },
}))

jest.mock('@/core/elevenlabs', () => ({
  createVoiceElevenLabs: jest.fn(),
}))

jest.mock('@/core/bot', () => ({
  getBotByName: jest.fn(),
}))

jest.mock('@/price/helpers/modelsCost', () => ({
  calculateModeCost: jest.fn().mockReturnValue({ stars: 100 }),
  ModeEnum: {
    Voice: 'voice',
  },
}))

jest.mock('@/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}))

// Импортируем моки после их определения
import { getUserByTelegramIdString, updateUserLevelPlusOne, supabase } from '@/core/supabase'
import { createVoiceElevenLabs } from '@/core/elevenlabs'
import { getBotByName } from '@/core/bot'
import { calculateModeCost } from '@/price/helpers/modelsCost'
import { inngest } from '@/inngest-functions/clients'

// Мокируем inngest.send
jest.spyOn(inngest, 'send').mockResolvedValue({ success: true })

describe('createVoiceAvatarFunction', () => {
  const testEngine = new InngestTestEngine()
  
  const mockBot = {
    telegram: {
      sendMessage: jest.fn().mockResolvedValue(true),
    }
  }
  
  const defaultEvent = {
    name: 'voice-avatar.requested',
    data: {
      fileUrl: 'https://example.com/audio.mp3',
      telegram_id: '123456789',
      username: 'testuser',
      is_ru: false,
      bot_name: 'test_bot',
    }
  }
  
  beforeEach(() => {
    jest.clearAllMocks()
    
    // Настраиваем стандартные моки
    ;(getUserByTelegramIdString as jest.Mock).mockResolvedValue({
      id: 'user-id',
      telegram_id: '123456789',
      level: 5,
      balance: 1000,
    })
    
    ;(getBotByName as jest.Mock).mockReturnValue({
      success: true,
      bot: mockBot,
    })
    
    ;(createVoiceElevenLabs as jest.Mock).mockResolvedValue('voice-id-123')
    
    ;(supabase.from().update().eq as jest.Mock).mockResolvedValue({
      error: null,
      data: { success: true },
    })
  })
  
  afterEach(() => {
    jest.clearAllMocks()
  })
  
  it('should process voice avatar creation request successfully', async () => {
    const { result } = await testEngine.execute({
      events: [defaultEvent],
      function: createVoiceAvatarFunction
    })
    
    expect(result.success).toBe(true)
    expect(result.voiceId).toBe('voice-id-123')
    
    // Проверяем вызов основных функций
    expect(getUserByTelegramIdString).toHaveBeenCalledWith('123456789')
    expect(createVoiceElevenLabs).toHaveBeenCalledWith({
      name: 'testuser',
      description: 'Voice avatar for testuser',
      fileUrl: 'https://example.com/audio.mp3',
      labels: 'neutral accent',
    })
    expect(supabase.from).toHaveBeenCalledWith('users')
    expect(mockBot.telegram.sendMessage).toHaveBeenCalledWith(
      '123456789',
      '🎤 Voice for avatar successfully created! \nUse the 🎙️ Text to speech in the menu to check'
    )
    expect(inngest.send).toHaveBeenCalledWith(expect.objectContaining({
      name: 'payment/process',
      data: expect.objectContaining({
        telegram_id: '123456789',
        mode: ModeEnum.Voice,
        amount: 100,
      }),
    }))
  })

  it('should upgrade level if user is at level 6', async () => {
    // Настраиваем мок для возврата пользователя с уровнем 6
    ;(getUserByTelegramIdString as jest.Mock).mockResolvedValue({
      id: 'user-id',
      telegram_id: '123456789',
      level: 6,
      balance: 1000,
    })
    
    await testEngine.execute({
      events: [defaultEvent],
      function: createVoiceAvatarFunction
    })
    
    expect(updateUserLevelPlusOne).toHaveBeenCalledWith('123456789', 6)
  })
  
  it('should send Russian messages for Russian users', async () => {
    const russianEvent = {
      ...defaultEvent,
      data: {
        ...defaultEvent.data,
        is_ru: true,
      }
    }
    
    await testEngine.execute({
      events: [russianEvent],
      function: createVoiceAvatarFunction
    })
    
    // Проверяем, что уведомление на русском
    expect(mockBot.telegram.sendMessage).toHaveBeenCalledWith(
      '123456789',
      expect.stringContaining('Голос для аватара успешно создан'),
    )
  })
  
  it('should validate input and throw error for missing fields', async () => {
    // Запрос с отсутствующими обязательными полями
    const invalidEvent = {
      name: 'voice-avatar.requested',
      data: {
        telegram_id: '123456789',
        // Отсутствует fileUrl и другие обязательные поля
      }
    }
    
    await expect(
      testEngine.execute({
        events: [invalidEvent],
        function: createVoiceAvatarFunction
      })
    ).rejects.toThrow('Missing required fields')
  })
  
  it('should throw error if user not found', async () => {
    // Настраиваем мок для возврата null (пользователь не найден)
    ;(getUserByTelegramIdString as jest.Mock).mockResolvedValue(null)
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: createVoiceAvatarFunction
      })
    ).rejects.toThrow('User not found')
  })
  
  it('should handle ElevenLabs API errors', async () => {
    // Настраиваем мок для имитации ошибки API
    ;(createVoiceElevenLabs as jest.Mock).mockRejectedValue(new Error('ElevenLabs API error'))
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: createVoiceAvatarFunction
      })
    ).rejects.toThrow('ElevenLabs API error')
    
    // Проверяем, что отправка события для возврата средств была вызвана
    expect(inngest.send).toHaveBeenCalledWith(expect.objectContaining({
      name: 'payment/process',
      data: expect.objectContaining({
        telegram_id: '123456789',
        type: 'refund',
      }),
    }))
  })
  
  it('should handle null voice ID from ElevenLabs', async () => {
    // Настраиваем мок для возврата null вместо ID голоса
    ;(createVoiceElevenLabs as jest.Mock).mockResolvedValue(null)
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: createVoiceAvatarFunction
      })
    ).rejects.toThrow('Voice ID not received from ElevenLabs API')
    
    // Проверяем, что отправка события для возврата средств была вызвана
    expect(inngest.send).toHaveBeenCalledWith(expect.objectContaining({
      name: 'payment/process',
      data: expect.objectContaining({
        telegram_id: '123456789',
        type: 'refund',
      }),
    }))
  })
  
  it('should handle database errors when saving voice ID', async () => {
    // Настраиваем мок для имитации ошибки базы данных
    ;(supabase.from().update().eq as jest.Mock).mockResolvedValue({
      error: { message: 'Database error' },
    })
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: createVoiceAvatarFunction
      })
    ).rejects.toThrow('Error saving voice ID to database: Database error')
    
    // Проверяем, что отправка события для возврата средств была вызвана
    expect(inngest.send).toHaveBeenCalledWith(expect.objectContaining({
      name: 'payment/process',
      data: expect.objectContaining({
        telegram_id: '123456789',
        type: 'refund',
      }),
    }))
  })
  
  it('should throw error if bot not found', async () => {
    // Настраиваем мок для возврата ошибки (бот не найден)
    ;(getBotByName as jest.Mock).mockReturnValue({
      success: false,
      error: 'Bot not found',
    })
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: createVoiceAvatarFunction
      })
    ).rejects.toThrow('Bot instance not found')
    
    // Проверяем, что отправка события для возврата средств была вызвана
    expect(inngest.send).toHaveBeenCalledWith(expect.objectContaining({
      name: 'payment/process',
      data: expect.objectContaining({
        telegram_id: '123456789',
        type: 'refund',
      }),
    }))
  })
}) 