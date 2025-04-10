<<<<<<< HEAD
import axios from 'axios'

import { logger } from '@/utils/logger'
import { Cache } from '@/core/cache'

interface Message {
  role: 'user' | 'assistant'
  content: string
  metadata?: Record<string, any>
}

interface ZepMemory {
  messages: Message[]
}

const ZEP_CONFIG = {
  baseUrl: 'https://api.zep.dev/v1',
  apiKey: process.env.ZEP_API_KEY,
  maxMessages: 100, // Максимальное количество сообщений в памяти
}

export class ZepClient {
  private static instance: ZepClient
  private client: any
=======
import axios, { AxiosInstance } from 'axios'
import { ZEP_CONFIG, ZepMemory } from '@/config/zep'
import { Logger as logger } from '@/utils/logger'
import { Cache } from '@/core/cache'

interface ZepMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: number
}

interface ZepMetrics {
  cacheSize: number
  hitRate: number
  missRate: number
}

export interface IZepClient {
  getMemory(sessionId: string): Promise<ZepMemory | null>
  saveMemory(sessionId: string, memory: ZepMemory): Promise<void>
  addMessage(sessionId: string, role: 'user' | 'assistant', content: string): Promise<void>
  clearMemory(sessionId: string): Promise<void>
  getMetrics(): ZepMetrics
  destroy(): void
}

export class ZepClient implements IZepClient {
  private static instance: ZepClient
  private client: AxiosInstance
>>>>>>> origin/main-with-tests
  private cache: Cache<ZepMemory>

  private constructor() {
    this.client = axios.create({
      baseURL: ZEP_CONFIG.baseUrl,
      headers: {
<<<<<<< HEAD
        Authorization: `Bearer ${ZEP_CONFIG.apiKey}`,
=======
        'Authorization': `Bearer ${ZEP_CONFIG.apiKey}`,
>>>>>>> origin/main-with-tests
        'Content-Type': 'application/json',
      },
    })
    this.cache = new Cache<ZepMemory>()

    logger.info('🚀 ZepClient инициализирован:', {
<<<<<<< HEAD
      description: 'ZepClient initialized with cache',
=======
      description: 'ZepClient initialized with cache'
>>>>>>> origin/main-with-tests
    })
  }

  public static getInstance(): ZepClient {
    if (!ZepClient.instance) {
      ZepClient.instance = new ZepClient()
    }
    return ZepClient.instance
  }

  async getMemory(sessionId: string): Promise<ZepMemory | null> {
    try {
      // Пробуем получить из кэша
      const cachedMemory = this.cache.get(sessionId)
      if (cachedMemory) {
        logger.info('📝 Память получена из кэша:', {
          description: 'Memory retrieved from cache',
<<<<<<< HEAD
          sessionId,
=======
          sessionId
>>>>>>> origin/main-with-tests
        })
        return cachedMemory
      }

      // Если нет в кэше, получаем из API
      const response = await this.client.get(`/memory/${sessionId}`)
      const memory = response.data

      // Сохраняем в кэш
      this.cache.set(sessionId, memory)

      logger.info('📝 Память получена из ZEP:', {
        description: 'Memory retrieved from ZEP',
<<<<<<< HEAD
        sessionId,
=======
        sessionId
>>>>>>> origin/main-with-tests
      })
      return memory
    } catch (error) {
      logger.error('❌ Ошибка при получении памяти:', {
        description: 'Error retrieving memory',
        error: error instanceof Error ? error.message : String(error),
<<<<<<< HEAD
        sessionId,
=======
        sessionId
>>>>>>> origin/main-with-tests
      })
      return null
    }
  }

  async saveMemory(sessionId: string, memory: ZepMemory): Promise<void> {
    try {
      // Сохраняем в API
      await this.client.post(`/memory/${sessionId}`, memory)
<<<<<<< HEAD

=======
      
>>>>>>> origin/main-with-tests
      // Обновляем кэш
      this.cache.set(sessionId, memory)

      logger.info('💾 Память сохранена:', {
        description: 'Memory saved',
<<<<<<< HEAD
        sessionId,
=======
        sessionId
>>>>>>> origin/main-with-tests
      })
    } catch (error) {
      logger.error('❌ Ошибка при сохранении памяти:', {
        description: 'Error saving memory',
        error: error instanceof Error ? error.message : String(error),
<<<<<<< HEAD
        sessionId,
=======
        sessionId
>>>>>>> origin/main-with-tests
      })
    }
  }

<<<<<<< HEAD
  async addMessage(
    sessionId: string,
    role: 'user' | 'assistant',
    content: string
  ): Promise<void> {
    try {
      // Получаем текущую память (сначала из кэша)
      const memory = (await this.getMemory(sessionId)) || { messages: [] }

      // Добавляем новое сообщение
      const message: Message = {
        role,
        content,
        metadata: {
          timestamp: new Date().toISOString(),
        },
      }

      memory.messages.push(message)

      // Ограничиваем количество сообщений
      if (memory.messages.length > ZEP_CONFIG.maxMessages) {
        memory.messages = memory.messages.slice(-ZEP_CONFIG.maxMessages)
=======
  async addMessage(sessionId: string, role: 'user' | 'assistant', content: string): Promise<void> {
    try {
      // Получаем текущую память (сначала из кэша)
      const memory = await this.getMemory(sessionId) || { messages: [] }
      
      // Добавляем новое сообщение
      memory.messages.push({
        role,
        content,
        timestamp: Date.now(),
      })

      // Ограничиваем количество сообщений
      if (memory.messages.length > ZEP_CONFIG.memoryWindow) {
        memory.messages = memory.messages.slice(-ZEP_CONFIG.memoryWindow)
>>>>>>> origin/main-with-tests
      }

      // Сохраняем обновленную память
      await this.saveMemory(sessionId, memory)

      logger.info('📨 Сообщение добавлено в память:', {
        description: 'Message added to memory',
        sessionId,
        role,
<<<<<<< HEAD
        messageCount: memory.messages.length,
=======
        messageCount: memory.messages.length
>>>>>>> origin/main-with-tests
      })
    } catch (error) {
      logger.error('❌ Ошибка при добавлении сообщения:', {
        description: 'Error adding message',
        error: error instanceof Error ? error.message : String(error),
<<<<<<< HEAD
        sessionId,
=======
        sessionId
>>>>>>> origin/main-with-tests
      })
    }
  }

  async clearMemory(sessionId: string): Promise<void> {
    try {
      // Очищаем в API
      await this.client.delete(`/memory/${sessionId}`)
<<<<<<< HEAD

=======
      
>>>>>>> origin/main-with-tests
      // Очищаем кэш
      this.cache.delete(sessionId)

      logger.info('🧹 Память очищена:', {
        description: 'Memory cleared',
<<<<<<< HEAD
        sessionId,
=======
        sessionId
>>>>>>> origin/main-with-tests
      })
    } catch (error) {
      logger.error('❌ Ошибка при очистке памяти:', {
        description: 'Error clearing memory',
        error: error instanceof Error ? error.message : String(error),
<<<<<<< HEAD
        sessionId,
=======
        sessionId
>>>>>>> origin/main-with-tests
      })
    }
  }

<<<<<<< HEAD
  public getMetrics() {
    return this.cache.getMetrics()
=======
  public getMetrics(): ZepMetrics {
    const metrics = this.cache.getMetrics()
    return {
      cacheSize: metrics.size,
      hitRate: metrics.hits / (metrics.hits + metrics.misses),
      missRate: metrics.misses / (metrics.hits + metrics.misses)
    }
>>>>>>> origin/main-with-tests
  }

  public destroy() {
    this.cache.destroy()
  }
<<<<<<< HEAD
}
=======
}
>>>>>>> origin/main-with-tests
