import '@jest/globals'
import { jest } from '@jest/globals'

// Увеличиваем таймаут для всех тестов
jest.setTimeout(30000)

// Очищаем все моки после каждого теста
afterEach(() => {
  jest.clearAllMocks()
}) 