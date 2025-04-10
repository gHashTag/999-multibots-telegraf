import { InngestTestEngine } from '@inngest/test'
import { generateModelTraining } from '../generateModelTraining'
import { describe, expect, it, jest, beforeEach, afterEach } from '@jest/globals'
import { ModeEnum } from '@/types/modes'

// Мокаем зависимости
jest.mock('@/core/replicate', () => ({
  replicate: {
    trainings: {
      create: jest.fn().mockResolvedValue({
        id: 'test-training-id',
        status: 'starting',
        version: '1.0.0',
      }),
      get: jest.fn().mockResolvedValue({
        id: 'test-training-id',
        status: 'succeeded',
        output: {
          version: 'test-version',
          model: 'test-model',
        },
      }),
      cancel: jest.fn().mockResolvedValue(true),
    },
  },
}))

jest.mock('@/core/supabase', () => ({
  createModelTraining: jest.fn().mockResolvedValue({
    id: 'test-db-id',
    replicate_training_id: 'test-training-id',
  }),
  updateLatestModelTraining: jest.fn().mockResolvedValue({
    id: 'test-db-id',
    status: 'success',
  }),
  supabase: {
    from: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    single: jest.fn().mockReturnThis(),
    then: jest.fn(),
  },
  getUserByTelegramIdString: jest.fn().mockResolvedValue({
    id: 'user-id',
    telegram_id: '123456789',
    level: 1,
    balance: 1000,
  }),
  updateUserLevelPlusOne: jest.fn().mockResolvedValue(true),
}))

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

jest.mock('@/price/helpers/modelsCost', () => ({
  calculateModeCost: jest.fn().mockReturnValue({ stars: 100 }),
  ModeEnum: {
    DigitalAvatarBody: 'digital_avatar_body',
  },
}))

jest.mock('@/helpers/inngest/balanceHelpers', () => ({
  BalanceHelper: {
    processPayment: jest.fn().mockResolvedValue({
      success: true,
      newBalance: 900,
    }),
  },
}))

jest.mock('@/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}))

jest.mock('@/config', () => ({
  API_URL: 'https://api.test.com',
  isDev: false,
}))

// Импортируем моки после их определения
import { replicate } from '@/core/replicate'
import { 
  createModelTraining, 
  updateLatestModelTraining, 
  getUserByTelegramIdString 
} from '@/core/supabase'
import { getBotByName } from '@/core/bot'
import { calculateModeCost } from '@/price/helpers/modelsCost'
import { BalanceHelper } from '@/helpers/inngest/balanceHelpers'

describe('generateModelTraining', () => {
  const testEngine = new InngestTestEngine()
  
  const defaultEvent = {
    name: 'model-training/start',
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
  
  beforeEach(() => {
    jest.clearAllMocks()
    
    // Конфигурируем стандартные ответы для моков
    ;(getBotByName as jest.Mock).mockReturnValue({
      success: true,
      bot: {
        telegram: {
          sendMessage: jest.fn().mockResolvedValue(true),
        }
      }
    })
    
    ;(getUserByTelegramIdString as jest.Mock).mockResolvedValue({
      id: 'user-id',
      telegram_id: '123456789',
      level: 1,
      balance: 1000,
    })
    
    ;(calculateModeCost as jest.Mock).mockReturnValue({ stars: 100 })
    
    ;(BalanceHelper.processPayment as jest.Mock).mockResolvedValue({
      success: true,
      newBalance: 900,
    })
    
    // Сбрасываем реплицированный кэш
    jest.isolateModules(() => {
      // Повторно импортируем модуль для сброса его состояния
      require('../generateModelTraining')
    })
  })
  
  afterEach(() => {
    jest.clearAllMocks()
  })
  
  it('should process model training request successfully', async () => {
    const { result } = await testEngine.execute({
      events: [defaultEvent],
      function: generateModelTraining
    })
    
    expect(result.success).toBe(true)
    expect(result.training_id).toBeDefined()
    expect(result.model_name).toBe('Test Model')
    expect(createModelTraining).toHaveBeenCalledWith(
      expect.objectContaining({
        telegram_id: '123456789',
        model_name: 'Test Model',
      })
    )
    expect(replicate.trainings.create).toHaveBeenCalled()
  })
  
  it('should handle Russian user interface', async () => {
    const russianEvent = {
      ...defaultEvent,
      data: {
        ...defaultEvent.data,
        is_ru: true,
      }
    }
    
    const { result } = await testEngine.execute({
      events: [russianEvent],
      function: generateModelTraining
    })
    
    expect(result.success).toBe(true)
    expect(result.is_ru).toBe(true)
    
    // Проверка, что бот отправил сообщение с русским текстом
    const botInstance = (getBotByName as jest.Mock).mock.results[0].value.bot
    expect(botInstance.telegram.sendMessage).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('Начинаем обучение модели'),
      expect.anything()
    )
  })
  
  it('should upgrade user level if they are level 0', async () => {
    // Настраиваем мок для возврата пользователя с уровнем 0
    ;(getUserByTelegramIdString as jest.Mock).mockResolvedValue({
      id: 'user-id',
      telegram_id: '123456789',
      level: 0,
      balance: 1000,
    })
    
    await testEngine.execute({
      events: [defaultEvent],
      function: generateModelTraining
    })
    
    expect(updateUserLevelPlusOne).toHaveBeenCalledWith('123456789', 0)
  })
  
  it('should convert relative URL to full URL', async () => {
    const relativeUrlEvent = {
      ...defaultEvent,
      data: {
        ...defaultEvent.data,
        zipUrl: '/uploads/test.zip',
      }
    }
    
    const { result } = await testEngine.execute({
      events: [relativeUrlEvent],
      function: generateModelTraining
    })
    
    expect(result.success).toBe(true)
    // Проверяем, что URL был преобразован
    expect(replicate.trainings.create).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          input_images: 'https://api.test.com/uploads/test.zip',
        }),
      })
    )
  })
  
  it('should block duplicate training requests', async () => {
    // Первый запрос должен пройти успешно
    await testEngine.execute({
      events: [defaultEvent],
      function: generateModelTraining
    })
    
    // Второй запрос с теми же параметрами должен быть отклонен
    const secondResult = await testEngine.execute({
      events: [defaultEvent],
      function: generateModelTraining
    })
    
    expect(secondResult.result.success).toBe(false)
    expect(secondResult.result.error).toBeDefined()
    expect(secondResult.result.error).toContain('already processing')
  })
  
  it('should handle payment processing error', async () => {
    // Настраиваем мок для возврата ошибки оплаты
    ;(BalanceHelper.processPayment as jest.Mock).mockResolvedValue({
      success: false,
      error: 'Insufficient funds',
    })
    
    const { result } = await testEngine.execute({
      events: [defaultEvent],
      function: generateModelTraining
    })
    
    expect(result.success).toBe(false)
    expect(result.error).toBe('Insufficient funds')
    expect(replicate.trainings.create).not.toHaveBeenCalled()
  })
  
  it('should handle Replicate API errors', async () => {
    // Настраиваем мок для имитации ошибки API
    ;(replicate.trainings.create as jest.Mock).mockRejectedValue(new Error('API error'))
    
    const { result } = await testEngine.execute({
      events: [defaultEvent],
      function: generateModelTraining
    })
    
    expect(result.success).toBe(false)
    expect(result.error).toBeDefined()
    expect(result.error).toContain('API error')
  })
  
  it('should handle invalid zip URL', async () => {
    const emptyUrlEvent = {
      ...defaultEvent,
      data: {
        ...defaultEvent.data,
        zipUrl: '',
      }
    }
    
    await expect(
      testEngine.execute({
        events: [emptyUrlEvent],
        function: generateModelTraining
      })
    ).rejects.toThrow('URL не может быть пустым')
  })
}) 