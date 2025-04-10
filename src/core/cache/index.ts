<<<<<<< HEAD
import { Logger as logger } from '@/utils/logger'
=======
import { logger } from '@/utils/logger'
>>>>>>> feature/digital-avatar-body-tests
import { CACHE_CONFIG, CacheEntry, CacheMetrics } from '@/config/cache'

export class Cache<T> {
  private cache: Map<string, CacheEntry<T>>
  private metrics: CacheMetrics
  private cleanupTimer: NodeJS.Timeout | null

  constructor() {
    this.cache = new Map()
    this.metrics = {
      hits: 0,
      misses: 0,
      size: 0,
      cleanups: 0,
<<<<<<< HEAD
      lastCleanup: null
=======
      lastCleanup: null,
>>>>>>> feature/digital-avatar-body-tests
    }
    this.cleanupTimer = null
    this.startCleanupTimer()

    logger.info('🚀 Кэш инициализирован:', {
      description: 'Cache initialized',
<<<<<<< HEAD
      config: CACHE_CONFIG
=======
      config: CACHE_CONFIG,
>>>>>>> feature/digital-avatar-body-tests
    })
  }

  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanup()
    }, CACHE_CONFIG.cleanupInterval)

    logger.info('⏰ Таймер очистки кэша запущен:', {
      description: 'Cache cleanup timer started',
<<<<<<< HEAD
      interval: CACHE_CONFIG.cleanupInterval
=======
      interval: CACHE_CONFIG.cleanupInterval,
>>>>>>> feature/digital-avatar-body-tests
    })
  }

  public get(key: string): T | null {
    const entry = this.cache.get(key)

    if (!entry) {
      this.metrics.misses++
      logger.debug('🔍 Кэш промах:', {
        description: 'Cache miss',
        key,
<<<<<<< HEAD
        misses: this.metrics.misses
=======
        misses: this.metrics.misses,
>>>>>>> feature/digital-avatar-body-tests
      })
      return null
    }

    const now = Date.now()
    if (now - entry.timestamp > CACHE_CONFIG.ttl) {
      this.cache.delete(key)
      this.metrics.misses++
      this.metrics.size = this.cache.size
<<<<<<< HEAD
      
      logger.debug('⌛ Кэш устарел:', {
        description: 'Cache entry expired',
        key,
        age: now - entry.timestamp
=======

      logger.debug('⌛ Кэш устарел:', {
        description: 'Cache entry expired',
        key,
        age: now - entry.timestamp,
>>>>>>> feature/digital-avatar-body-tests
      })
      return null
    }

    entry.lastAccessed = now
    entry.accessCount++
    this.metrics.hits++

    logger.debug('✅ Кэш попадание:', {
      description: 'Cache hit',
      key,
      hits: this.metrics.hits,
<<<<<<< HEAD
      accessCount: entry.accessCount
=======
      accessCount: entry.accessCount,
>>>>>>> feature/digital-avatar-body-tests
    })

    return entry.value
  }

  public set(key: string, value: T): void {
    if (this.cache.size >= CACHE_CONFIG.maxSize) {
      this.enforceCleanup()
    }

    const now = Date.now()
    this.cache.set(key, {
      value,
      timestamp: now,
      lastAccessed: now,
<<<<<<< HEAD
      accessCount: 0
=======
      accessCount: 0,
>>>>>>> feature/digital-avatar-body-tests
    })
    this.metrics.size = this.cache.size

    logger.debug('💾 Значение добавлено в кэш:', {
      description: 'Value added to cache',
      key,
<<<<<<< HEAD
      cacheSize: this.metrics.size
=======
      cacheSize: this.metrics.size,
>>>>>>> feature/digital-avatar-body-tests
    })
  }

  public delete(key: string): void {
    const deleted = this.cache.delete(key)
    if (deleted) {
      this.metrics.size = this.cache.size
      logger.debug('🗑️ Значение удалено из кэша:', {
        description: 'Value deleted from cache',
        key,
<<<<<<< HEAD
        cacheSize: this.metrics.size
=======
        cacheSize: this.metrics.size,
>>>>>>> feature/digital-avatar-body-tests
      })
    }
  }

  public clear(): void {
    this.cache.clear()
    this.metrics.size = 0
    this.metrics.cleanups++
    this.metrics.lastCleanup = Date.now()

    logger.info('🧹 Кэш очищен:', {
      description: 'Cache cleared',
<<<<<<< HEAD
      metrics: this.metrics
=======
      metrics: this.metrics,
>>>>>>> feature/digital-avatar-body-tests
    })
  }

  private cleanup(): void {
    const now = Date.now()
    let deletedCount = 0

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > CACHE_CONFIG.ttl) {
        this.cache.delete(key)
        deletedCount++
      }
    }

    if (deletedCount > 0) {
      this.metrics.size = this.cache.size
      this.metrics.cleanups++
      this.metrics.lastCleanup = now

      logger.info('🧹 Выполнена очистка устаревших записей:', {
        description: 'Expired entries cleaned up',
        deletedCount,
<<<<<<< HEAD
        newSize: this.metrics.size
=======
        newSize: this.metrics.size,
>>>>>>> feature/digital-avatar-body-tests
      })
    }
  }

  private enforceCleanup(): void {
<<<<<<< HEAD
    if (this.cache.size >= CACHE_CONFIG.maxSize * CACHE_CONFIG.cleanupThreshold) {
      const entries = Array.from(this.cache.entries())
        .sort((a, b) => {
          // Сортируем по последнему доступу и количеству обращений
          const accessScore = (entry: CacheEntry<T>) => 
            entry.lastAccessed + (entry.accessCount * 1000)
=======
    if (
      this.cache.size >=
      CACHE_CONFIG.maxSize * CACHE_CONFIG.cleanupThreshold
    ) {
      const entries = Array.from(this.cache.entries())
        .sort((a, b) => {
          // Сортируем по последнему доступу и количеству обращений
          const accessScore = (entry: CacheEntry<T>) =>
            entry.lastAccessed + entry.accessCount * 1000
>>>>>>> feature/digital-avatar-body-tests
          return accessScore(a[1]) - accessScore(b[1])
        })
        .slice(0, CACHE_CONFIG.cleanupBatchSize)

      for (const [key] of entries) {
        this.cache.delete(key)
      }

      this.metrics.size = this.cache.size
      this.metrics.cleanups++
      this.metrics.lastCleanup = Date.now()

      logger.info('🧹 Выполнена принудительная очистка:', {
        description: 'Forced cleanup performed',
        deletedCount: CACHE_CONFIG.cleanupBatchSize,
<<<<<<< HEAD
        newSize: this.metrics.size
=======
        newSize: this.metrics.size,
>>>>>>> feature/digital-avatar-body-tests
      })
    }
  }

  public getMetrics(): CacheMetrics {
    return { ...this.metrics }
  }

  public destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = null
    }
    this.clear()
<<<<<<< HEAD
    
    logger.info('🛑 Кэш уничтожен:', {
      description: 'Cache destroyed',
      finalMetrics: this.metrics
    })
  }
} 
=======

    logger.info('🛑 Кэш уничтожен:', {
      description: 'Cache destroyed',
      finalMetrics: this.metrics,
    })
  }
}
>>>>>>> feature/digital-avatar-body-tests
