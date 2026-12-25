import { vi } from 'vitest'
import dotenv from 'dotenv'

// Загружаем переменные окружения для тестов
dotenv.config({ path: '.env.test' })

// Глобальные моки
global.console = {
  ...console,
  log: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
}

// Мокаем модули, которые могут быть проблемными в тестах
vi.mock('@/utils/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
  inngestLogger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}))

// Установка таймаута для тестов
vi.setConfig({ testTimeout: 30000 })
