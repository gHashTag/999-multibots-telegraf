import { logger } from '@/utils/logger'

export interface TestResult {
  name: string
  success: boolean
  error?: string
  description: string
}

export interface TestCase {
  name: string
  fn: () => Promise<boolean>
  expectedResult: boolean
  description: string
}

export async function runTest(options: {
  name: string
  fn: () => Promise<boolean>
  expectedResult: boolean
  description: string
}): Promise<TestResult> {
  const { name, fn, expectedResult, description } = options
  try {
    const result = await fn()
    const success = result === expectedResult

    return {
      name,
      success,
      description,
      error: success ? undefined : `Ожидалось: ${expectedResult}, получено: ${result}`
    }
  } catch (error) {
    return {
      name,
      success: false,
      description,
      error: error instanceof Error ? error.message : 'Неизвестная ошибка'
    }
  }
} 