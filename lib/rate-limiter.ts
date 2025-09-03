interface RateLimitEntry {
  count: number
  resetTime: number
}

class RateLimiter {
  private limits = new Map<string, RateLimitEntry>()
  private defaultLimit = 100
  private defaultWindow = 60 * 1000 // 1 minute

  check(
    identifier: string, 
    limit = this.defaultLimit, 
    windowMs = this.defaultWindow
  ): { allowed: boolean; remaining: number; resetTime: number } {
    const now = Date.now()
    const entry = this.limits.get(identifier)

    // Clean expired entries periodically
    if (Math.random() < 0.01) {
      this.cleanup()
    }

    if (!entry || now > entry.resetTime) {
      // First request or window expired
      const newEntry: RateLimitEntry = {
        count: 1,
        resetTime: now + windowMs
      }
      this.limits.set(identifier, newEntry)
      
      return {
        allowed: true,
        remaining: limit - 1,
        resetTime: newEntry.resetTime
      }
    }

    if (entry.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: entry.resetTime
      }
    }

    entry.count++
    this.limits.set(identifier, entry)

    return {
      allowed: true,
      remaining: limit - entry.count,
      resetTime: entry.resetTime
    }
  }

  reset(identifier: string): void {
    this.limits.delete(identifier)
  }

  getStats() {
    const now = Date.now()
    const active = Array.from(this.limits.values()).filter(entry => now < entry.resetTime)
    
    return {
      totalEntries: this.limits.size,
      activeEntries: active.length,
      totalRequests: active.reduce((sum, entry) => sum + entry.count, 0)
    }
  }

  private cleanup(): void {
    const now = Date.now()
    const keysToDelete: string[] = []

    // Convert to array first to avoid iteration issues
    const entries = Array.from(this.limits.entries())
    for (const [key, entry] of entries) {
      if (now > entry.resetTime) {
        keysToDelete.push(key)
      }
    }

    keysToDelete.forEach(key => this.limits.delete(key))
  }
}

export const rateLimiter = new RateLimiter()

// Rate limit configurations for different endpoints
export const rateLimits = {
  analyze: { limit: 10, window: 60 * 1000 }, // 10 per minute
  generate: { limit: 5, window: 60 * 1000 }, // 5 per minute
  deploy: { limit: 3, window: 60 * 1000 }, // 3 per minute
  auth: { limit: 5, window: 15 * 60 * 1000 }, // 5 per 15 minutes
  general: { limit: 100, window: 60 * 1000 } // 100 per minute
}

// Middleware helper
export function checkRateLimit(
  identifier: string, 
  type: keyof typeof rateLimits = 'general'
) {
  const config = rateLimits[type]
  return rateLimiter.check(identifier, config.limit, config.window)
}