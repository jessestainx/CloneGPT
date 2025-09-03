import { Redis } from 'ioredis'
import { logger } from '@/lib/logger'

class CacheManager {
  private redis: Redis
  private defaultTTL: number = 3600 // 1 hora

  constructor() {
    this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379')
    this.redis.on('error', (err) => logger.error('Redis Error:', err))
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await this.redis.get(key)
      return data ? JSON.parse(data) : null
    } catch (error) {
      logger.error('Cache get error:', error)
      return null
    }
  }

  async set(key: string, value: any, ttl: number = this.defaultTTL): Promise<void> {
    try {
      await this.redis.setex(key, ttl, JSON.stringify(value))
    } catch (error) {
      logger.error('Cache set error:', error)
    }
  }

  async invalidate(pattern: string): Promise<void> {
    try {
      const keys = await this.redis.keys(pattern)
      if (keys.length) {
        await this.redis.del(...keys)
      }
    } catch (error) {
      logger.error('Cache invalidation error:', error)
    }
  }
}

export const cacheManager = new CacheManager()
