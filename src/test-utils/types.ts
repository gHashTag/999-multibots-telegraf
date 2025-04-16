import { ModeEnum } from '@/interfaces/modes'
import { TransactionType } from '@/interfaces/payments.interface'

/**
 * Интерфейс результата выполнения теста
 */
export interface TestResult {
  eventId: string
  eventName: string
  status: TestStatus
  startTime: Date
  endTime: Date | null
  error: string | null
  output: any
}

/**
 * Типы для тестовых моков
 */
export interface MockFunction<T = unknown, R = unknown> {
  (...args: T[]): R
  mock: {
    calls: T[][]
    results: R[]
    instances: unknown[]
  }
}

/**
 * Функция тестирования
 */
export type TestFunction = () => Promise<TestResult>

/**
 * Параметры запуска тестов
 */
export interface TestRunOptions {
  /** Категория тестов для запуска */
  category?: string

  /** Обнаружить и запустить все доступные тесты */
  discover?: boolean

  /** Запустить тесты в параллельном режиме */
  parallel?: boolean

  /** Таймаут выполнения теста в миллисекундах */
  timeout?: number
}

/**
 * Результаты выполнения группы тестов
 */
export interface TestRunResults {
  /** Общее количество тестов */
  total: number

  /** Количество успешных тестов */
  passed: number

  /** Количество неуспешных тестов */
  failed: number

  /** Полные результаты тестов */
  results: TestResult[]

  /** Время выполнения в миллисекундах */
  duration: number
}

/**
 * Интерфейс для события платежа
 */
export interface PaymentProcessEvent extends TestEvent {
  name: 'payment/process'
  data: {
    /** Telegram ID пользователя */
    telegram_id: string
    /** Сумма платежа (всегда положительное число) */
    amount: number
    /** Количество звезд (всегда положительное число, если указано) */
    stars?: number
    /** Тип транзакции */
    type: TransactionType
    /** Описание транзакции */
    description: string
    /** Имя бота */
    bot_name: string
    /** Тип сервиса из ModeEnum */
    service_type?: ModeEnum
  }
}

/**
 * Статус выполнения теста
 */
export type TestStatus = 'pending' | 'completed' | 'failed' | 'skipped'

/**
 * Тестовое событие
 */
export interface TestEvent {
  id: string
  name: string
  data: any
  status?: TestStatus
  error?: string | null
  timestamp?: Date
}

/**
 * Конфигурация тестового окружения
 */
export interface TestConfig {
  /** Тестовые суммы */
  amounts: {
    small: number
    medium: number
    large: number
  }

  /** Конвертация в звезды */
  starConversion: {
    rate: number
  }

  /** Тестовые сервисы */
  services: ModeEnum[]

  /** Тестовые статусы */
  statuses: string[]

  /** Тестовые методы оплаты */
  paymentMethods: string[]

  /** Типы транзакций */
  transactionTypes: TransactionType[]

  /** Тестовый пользователь */
  testUser: {
    initialBalance: number
    language: string
    botName: string
  }

  /** Настройки уведомлений */
  notifications: {
    adminChannelId: string
    templates: {
      ru: {
        success: string
        failed: string
      }
      en: {
        success: string
        failed: string
      }
    }
  }
}

export interface TestState {
  events: TestEvent[]
  lastEventId: number
}

export interface InngestTestEngine {
  clearEvents(): Promise<void>
  registerHandler(eventName: string, handler: Function): void
  sendEvent(event: TestEvent): Promise<TestResult>
  getEvents(): TestEvent[]
  getResults(): TestResult[]
  getResultById(eventId: string): TestResult | undefined
  getResultsByEventName(eventName: string): TestResult[]
  getEventById(id: string): TestEvent | undefined
  getEventsByName(name: string): TestEvent[]
  waitForEvent(eventName: string, options?: WaitOptions): Promise<TestEvent | null>
  waitForCompletion(eventId: string, options?: WaitOptions): Promise<TestResult | null>
}

export interface TestOptions {
  timeout?: number
  retries?: number
  parallel?: boolean
}

/**
 * Опции для тестового движка
 */
export interface TestEngineOptions {
  maxWaitTime?: number
  eventBufferSize?: number
  debug?: boolean
}

/**
 * Контекст выполнения теста
 */
export interface TestContext {
  step: {
    run: <T>(name: string, fn: () => Promise<T>) => Promise<T>
    sleep: (name: string, duration: string) => Promise<null>
    sendEvent: (eventName: string, data: any) => Promise<{ id: string }>
  }
  event: TestEvent
}

/**
 * Результат выполнения шага
 */
export interface StepResult<T = any> {
  name: string
  status: TestStatus
  startTime: Date
  endTime: Date | null
  error?: string | null
  output?: T
}

/**
 * Опции для ожидания событий
 */
export interface WaitOptions {
  timeout?: number
  interval?: number
  condition?: (event: TestEvent) => boolean
}
