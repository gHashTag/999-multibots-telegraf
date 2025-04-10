import { InngestTestEngine } from '@inngest/test'
import { modelTrainingV2 } from '../modelTrainingV2'
import { describe, expect, it, jest, beforeEach, afterEach } from '@jest/globals'
import { ModeEnum } from '@/types/modes'

// Мокаем модули
jest.mock('@/core/bot', () => ({
  getBotByName: jest.fn().mockReturnValue({
    success: true,
    bot: {
      telegram: {
        sendMessage: jest.fn().mockResolvedValue(true),
      }
    }
  }),
}))

jest.mock('@/core/supabase', () => ({
  getUserByTelegramId: jest.fn(),
  updateUserLevelPlusOne: jest.fn(),
  getUserBalance: jest.fn(),
  createModelTrainingV2: jest.fn(),
  supabase: {
    from: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    data: null,
    error: null,
  },
}))

jest.mock('@/price/helpers/modelsCost', () => ({
  calculateModeCost: jest.fn().mockReturnValue({ stars: 100 }),
  ModeEnum: {
    DigitalAvatarBodyV2: 'digital_avatar_body_v2',
  },
}))

jest.mock('node-fetch', () => 
  jest.fn().mockImplementation(() => 
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ 
        id: 'test-training-id',
        status: 'pending'
      })
    })
  )
)

jest.mock('axios', () => ({
  get: jest.fn().mockImplementation(() => 
    Promise.resolve({
      data: Buffer.from('test-data'),
    })
  ),
}))

jest.mock('@/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}))

// Импортируем моки после их определения
import { getUserByTelegramId, updateUserLevelPlusOne, getUserBalance, supabase } from '@/core/supabase'
import { calculateModeCost } from '@/price/helpers/modelsCost'
import fetch from 'node-fetch'
import axios from 'axios'

describe('modelTrainingV2', () => {
  const testEngine = new InngestTestEngine()
  
  // Стандартные параметры события
  const defaultEvent = {
    name: 'model-training/v2/requested',
    data: {
      zipUrl: 'https://example.com/test.zip',
      triggerWord: 'test_model',
      modelName: 'Test Model',
      steps: 1000,
      telegram_id: '123456789',
      is_ru: false,
      bot_name: 'test_bot',
    }
  }

  // Настройка окружения перед каждым тестом
  beforeEach(() => {
    jest.clearAllMocks()
    
    // Устанавливаем переменные окружения
    process.env.BFL_API_KEY = 'test-api-key'
    process.env.BFL_WEBHOOK_URL = 'https://example.com/webhook'
    process.env.REPLICATE_USERNAME = 'test-user'
    
    // Настраиваем моки
    ;(getUserByTelegramId as jest.Mock).mockResolvedValue({
      id: 'user-id',
      telegram_id: '123456789',
      level: 1,
      balance: 1000,
    })
    
    ;(getUserBalance as jest.Mock).mockResolvedValue(1000)
    
    ;(supabase.from('trainings').select().eq().eq as jest.Mock).mockResolvedValue({
      data: [],
      error: null,
    })
  })
  
  afterEach(() => {
    jest.clearAllMocks()
    delete process.env.BFL_API_KEY
    delete process.env.BFL_WEBHOOK_URL
    delete process.env.REPLICATE_USERNAME
  })
  
  it('should process model training request successfully', async () => {
    const { result } = await testEngine.execute({
      events: [defaultEvent],
      function: modelTrainingV2
    })
    
    expect(result.success).toBe(true)
    expect(result.training_id).toBeDefined()
    expect(getUserByTelegramId).toHaveBeenCalledWith('123456789')
    expect(getUserBalance).toHaveBeenCalledWith('123456789', 'test_bot')
    expect(calculateModeCost).toHaveBeenCalledWith({
      mode: ModeEnum.DigitalAvatarBodyV2,
      steps: 1000,
    })
  })
  
  it('should upgrade user level if they are level 0', async () => {
    // Настраиваем мок для возврата пользователя с уровнем 0
    ;(getUserByTelegramId as jest.Mock).mockResolvedValue({
      id: 'user-id',
      telegram_id: '123456789',
      level: 0,
      balance: 1000,
    })
    
    await testEngine.execute({
      events: [defaultEvent],
      function: modelTrainingV2
    })
    
    expect(updateUserLevelPlusOne).toHaveBeenCalledWith('123456789', 0)
  })
  
  it('should throw error if user does not exist', async () => {
    // Настраиваем мок для возврата null (пользователь не существует)
    ;(getUserByTelegramId as jest.Mock).mockResolvedValue(null)
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: modelTrainingV2
      })
    ).rejects.toThrow('User with ID 123456789 does not exist.')
  })
  
  it('should throw error if BFL_API_KEY is not set', async () => {
    delete process.env.BFL_API_KEY
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: modelTrainingV2
      })
    ).rejects.toThrow('BFL_API_KEY is not set')
  })
  
  it('should throw error if BFL_WEBHOOK_URL is not set', async () => {
    delete process.env.BFL_WEBHOOK_URL
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: modelTrainingV2
      })
    ).rejects.toThrow('BFL_WEBHOOK_URL is not set')
  })
  
  it('should throw error if REPLICATE_USERNAME is not set', async () => {
    delete process.env.REPLICATE_USERNAME
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: modelTrainingV2
      })
    ).rejects.toThrow('REPLICATE_USERNAME is not set')
  })
  
  it('should throw error if user has too many active trainings', async () => {
    // Настраиваем мок для возврата максимального количества активных тренировок
    ;(supabase.from('trainings').select().eq().eq as jest.Mock).mockResolvedValue({
      data: [
        { id: 'training1', status: 'active' },
        { id: 'training2', status: 'active' },
        { id: 'training3', status: 'active' },
      ],
      error: null,
    })
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: modelTrainingV2
      })
    ).rejects.toThrow('You already have 3 active trainings. Please wait for them to complete.')
  })
  
  it('should handle ZIP encoding errors', async () => {
    // Настраиваем мок для имитации ошибки при кодировании
    ;(axios.get as jest.Mock).mockRejectedValue(new Error('Failed to download ZIP file'))
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: modelTrainingV2
      })
    ).rejects.toThrow('Failed to download ZIP file')
  })
  
  it('should handle BFL API errors', async () => {
    // Настраиваем мок для имитации ошибки API
    ;(fetch as jest.Mock).mockRejectedValue(new Error('BFL API error'))
    
    await expect(
      testEngine.execute({
        events: [defaultEvent],
        function: modelTrainingV2
      })
    ).rejects.toThrow('BFL API error')
  })
  
  it('should use correct Russian error message for too many trainings', async () => {
    // Настраиваем мок для возврата максимального количества активных тренировок
    ;(supabase.from('trainings').select().eq().eq as jest.Mock).mockResolvedValue({
      data: [
        { id: 'training1', status: 'active' },
        { id: 'training2', status: 'active' },
        { id: 'training3', status: 'active' },
      ],
      error: null,
    })
    
    // Используем русский язык
    const russianEvent = {
      ...defaultEvent,
      data: {
        ...defaultEvent.data,
        is_ru: true,
      }
    }
    
    await expect(
      testEngine.execute({
        events: [russianEvent],
        function: modelTrainingV2
      })
    ).rejects.toThrow('У вас уже есть 3 активных тренировок. Пожалуйста, дождитесь их завершения.')
  })
}) 