import { Redis } from 'ioredis'
import { createClient } from '@upstash/redis'

export class CacheService {
  private redis: Redis
  private upstash
  private defaultTTL: number

  constructor() {
    // Local Redis instance
    this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379')
    
    // Upstash Redis (para produção)
    this.upstash = createClient({
      url: process.env.REDIS_URL || '',
      token: process.env.REDIS_TOKEN || '',
    })

    this.defaultTTL = parseInt(process.env.CACHE_TTL || '3600')

    // Error handling
    this.redis.on('error', (err) => {
      console.error('Redis Error:', err)
      // Fallback para Upstash se Redis local falhar
      this.redis = this.upstash
    })
  }

  // Cache genérico com tipos
  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await this.redis.get(key)
      return data ? JSON.parse(data) : null
    } catch (error) {
      console.error('Cache get error:', error)
      return null
    }
  }

  async set(key: string, value: any, ttl: number = this.defaultTTL): Promise<void> {
    try {
      await this.redis.setex(key, ttl, JSON.stringify(value))
    } catch (error) {
      console.error('Cache set error:', error)
    }
  }

  // Cache específico para análise de URLs
  async getCachedAnalysis(url: string) {
    return this.get<any>(`analysis:${url}`)
  }

  async setCachedAnalysis(url: string, analysis: any) {
    return this.set(`analysis:${url}`, analysis, 24 * 3600) // 24 horas
  }

  // Cache para templates
  async getCachedTemplate(framework: string, type: string) {
    return this.get<string>(`template:${framework}:${type}`)
  }

  async setCachedTemplate(framework: string, type: string, template: string) {
    return this.set(`template:${framework}:${type}`, template, 7 * 24 * 3600) // 7 dias
  }

  // Cache para resultados de AI
  async getCachedAIResult(prompt: string) {
    const key = `ai:${Buffer.from(prompt).toString('base64')}`
    return this.get<any>(key)
  }

  async setCachedAIResult(prompt: string, result: any) {
    const key = `ai:${Buffer.from(prompt).toString('base64')}`
    return this.set(key, result, 12 * 3600) // 12 horas
  }

  // Invalidação de cache
  async invalidate(pattern: string): Promise<void> {
    try {
      const keys = await this.redis.keys(pattern)
      if (keys.length) {
        await this.redis.del(...keys)
      }
    } catch (error) {
      console.error('Cache invalidation error:', error)
    }
  }

  // Métricas de cache
  async getMetrics() {
    try {
      const info = await this.redis.info()
      return {
        hitRate: await this.calculateHitRate(),
        memoryUsage: info['used_memory_human'],
        totalKeys: await this.redis.dbsize(),
        uptime: info['uptime_in_seconds']
      }
    } catch (error) {
      console.error('Metrics error:', error)
      return null
    }
  }

  private async calculateHitRate() {
    const hits = await this.redis.info('stats')
    const keyspaceHits = parseInt(hits['keyspace_hits'] || '0')
    const keyspaceMisses = parseInt(hits['keyspace_misses'] || '0')
    const total = keyspaceHits + keyspaceMisses
    return total > 0 ? (keyspaceHits / total) * 100 : 0
  }
}
