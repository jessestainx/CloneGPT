import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Utilities
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Performance optimizations
export const withPerformanceTracking = <T extends (...args: any[]) => any>(
  fn: T,
  name: string
) => {
  return async (...args: Parameters<T>): Promise<ReturnType<T>> => {
    const start = performance.now()
    try {
      const result = await fn(...args)
      const duration = performance.now() - start
      if (duration > 1000) { // Log slow operations (>1s)
        console.warn(`[Performance] ${name} took ${duration.toFixed(2)}ms`)
      }
      return result
    } catch (error) {
      console.error(`[Error] ${name} failed:`, error)
      throw error
    }
  }
}

// Debounce utility
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout

  return (...args: Parameters<T>): void => {
    clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

// Memoization utility
export function memoize<T extends (...args: any[]) => any>(
  fn: T,
  ttl: number = 5 * 60 * 1000 // 5 minutes default
): T {
  const cache = new Map<string, { value: any; timestamp: number }>()

  return ((...args: Parameters<T>): ReturnType<T> => {
    const key = JSON.stringify(args)
    const cached = cache.get(key)
    const now = Date.now()

    if (cached && now - cached.timestamp < ttl) {
      return cached.value
    }

    const result = fn(...args)
    cache.set(key, { value: result, timestamp: now })
    return result
  }) as T
}
