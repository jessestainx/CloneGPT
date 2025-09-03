interface CacheEntry<T> {
  data: T
  timestamp: number
  ttl: number
}

class MemoryCache {
  private cache = new Map<string, CacheEntry<any>>()
  private maxSize = 1000

  set<T>(key: string, data: T, ttlSeconds = 300): void {
    // Clean expired entries if cache is getting full
    if (this.cache.size >= this.maxSize) {
      this.cleanup()
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl: ttlSeconds * 1000
    })
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key)
    
    if (!entry) {
      return null
    }

    // Check if expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key)
      return null
    }

    return entry.data as T
  }

  has(key: string): boolean {
    return this.get(key) !== null
  }

  delete(key: string): boolean {
    return this.cache.delete(key)
  }

  clear(): void {
    this.cache.clear()
  }

  size(): number {
    return this.cache.size
  }

  private cleanup(): void {
    const now = Date.now()
    const keysToDelete: string[] = []

    // Convert to array first to avoid iteration issues
    const entries = Array.from(this.cache.entries())
    for (const [key, entry] of entries) {
      if (now - entry.timestamp > entry.ttl) {
        keysToDelete.push(key)
      }
    }

    keysToDelete.forEach(key => this.cache.delete(key))

    // If still too large, remove oldest entries
    if (this.cache.size >= this.maxSize) {
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp)
      
      const toRemove = entries.slice(0, Math.floor(this.maxSize * 0.2))
      toRemove.forEach(([key]) => this.cache.delete(key))
    }
  }
}

export const cache = new MemoryCache()

// Cache decorator
export function cached(ttlSeconds = 300) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value

    descriptor.value = async function (...args: any[]) {
      const cacheKey = `${target.constructor.name}.${propertyKey}:${JSON.stringify(args)}`
      
      // Try to get from cache
      const cachedResult = cache.get(cacheKey)
      if (cachedResult !== null) {
        return cachedResult
      }

      // Execute original method
      const result = await originalMethod.apply(this, args)
      
      // Cache the result
      cache.set(cacheKey, result, ttlSeconds)
      
      return result
    }

    return descriptor
  }
}

// Analysis cache helpers
export const analysisCache = {
  getAnalysis: (url: string) => cache.get<any>(`analysis:${url}`),
  setAnalysis: (url: string, data: any) => cache.set(`analysis:${url}`, data, 3600), // 1 hour
  
  getScrapedData: (url: string) => cache.get<any>(`scraped:${url}`),
  setScrapedData: (url: string, data: any) => cache.set(`scraped:${url}`, data, 1800), // 30 minutes
  
  getGeneratedCode: (analysisId: string) => cache.get<any>(`code:${analysisId}`),
  setGeneratedCode: (analysisId: string, data: any) => cache.set(`code:${analysisId}`, data, 7200) // 2 hours
}