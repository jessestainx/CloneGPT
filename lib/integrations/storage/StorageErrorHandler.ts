import { StorageError, STORAGE_ERRORS, StorageProvider } from './types'

export interface RetryConfig {
  maxRetries: number
  baseDelay: number
  maxDelay: number
  backoffMultiplier: number
  retryableErrors: string[]
}

export interface CircuitBreakerConfig {
  failureThreshold: number
  resetTimeout: number
  monitoringPeriod: number
}

export interface StorageErrorHandlerConfig {
  retry: RetryConfig
  circuitBreaker: CircuitBreakerConfig
  fallbackProviders?: StorageProvider[]
  enableLogging: boolean
}

export enum CircuitBreakerState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN'
}

export class CircuitBreaker {
  private state: CircuitBreakerState = CircuitBreakerState.CLOSED
  private failureCount = 0
  private lastFailureTime = 0
  private successCount = 0
  private config: CircuitBreakerConfig

  constructor(config: CircuitBreakerConfig) {
    this.config = config
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === CircuitBreakerState.OPEN) {
      if (Date.now() - this.lastFailureTime > this.config.resetTimeout) {
        this.state = CircuitBreakerState.HALF_OPEN
        this.successCount = 0
      } else {
        throw new StorageError(
          'Circuit breaker is OPEN - service temporarily unavailable',
          STORAGE_ERRORS.PROVIDER_ERROR,
          503
        )
      }
    }

    try {
      const result = await operation()
      this.onSuccess()
      return result
    } catch (error) {
      this.onFailure()
      throw error
    }
  }

  private onSuccess(): void {
    this.failureCount = 0
    
    if (this.state === CircuitBreakerState.HALF_OPEN) {
      this.successCount++
      if (this.successCount >= 3) { // Require 3 successes to close
        this.state = CircuitBreakerState.CLOSED
      }
    }
  }

  private onFailure(): void {
    this.failureCount++
    this.lastFailureTime = Date.now()
    
    if (this.failureCount >= this.config.failureThreshold) {
      this.state = CircuitBreakerState.OPEN
    }
  }

  getState(): CircuitBreakerState {
    return this.state
  }

  getStats(): {
    state: CircuitBreakerState
    failureCount: number
    successCount: number
    lastFailureTime: number
  } {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime
    }
  }

  reset(): void {
    this.state = CircuitBreakerState.CLOSED
    this.failureCount = 0
    this.successCount = 0
    this.lastFailureTime = 0
  }
}

export class StorageErrorHandler {
  private config: StorageErrorHandlerConfig
  private circuitBreaker: CircuitBreaker
  private errorCounts: Map<string, number> = new Map()
  private lastErrors: Map<string, Date> = new Map()

  constructor(config: StorageErrorHandlerConfig) {
    this.config = config
    this.circuitBreaker = new CircuitBreaker(config.circuitBreaker)
  }

  async executeWithRetry<T>(
    operation: () => Promise<T>,
    operationName: string,
    context?: any
  ): Promise<T> {
    return this.circuitBreaker.execute(async () => {
      let lastError: Error | null = null
      
      for (let attempt = 0; attempt <= this.config.retry.maxRetries; attempt++) {
        try {
          const result = await operation()
          
          // Reset error count on success
          this.errorCounts.delete(operationName)
          this.lastErrors.delete(operationName)
          
          if (attempt > 0 && this.config.enableLogging) {
            console.log(`✅ Storage operation '${operationName}' succeeded after ${attempt} retries`)
          }
          
          return result
        } catch (error) {
          lastError = error instanceof Error ? error : new Error('Unknown error')
          
          // Check if error is retryable
          if (!this.isRetryableError(lastError)) {
            this.logError(operationName, lastError, attempt, false, context)
            throw lastError
          }
          
          // Don't retry on last attempt
          if (attempt === this.config.retry.maxRetries) {
            this.logError(operationName, lastError, attempt, false, context)
            break
          }
          
          // Calculate delay for next retry
          const delay = this.calculateRetryDelay(attempt)
          
          this.logError(operationName, lastError, attempt, true, context)
          this.trackError(operationName)
          
          // Wait before retrying
          await this.sleep(delay)
        }
      }
      
      // All retries exhausted
      throw new StorageError(
        `Storage operation '${operationName}' failed after ${this.config.retry.maxRetries} retries: ${lastError?.message}`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500
      )
    })
  }

  async executeWithFallback<T>(
    primaryOperation: () => Promise<T>,
    operationName: string,
    context?: any
  ): Promise<T> {
    try {
      return await this.executeWithRetry(primaryOperation, operationName, context)
    } catch (primaryError) {
      if (!this.config.fallbackProviders || this.config.fallbackProviders.length === 0) {
        throw primaryError
      }

      if (this.config.enableLogging) {
        console.warn(`🔄 Primary storage failed for '${operationName}', trying fallback providers...`)
      }

      let lastFallbackError: Error | null = null

      for (let i = 0; i < this.config.fallbackProviders.length; i++) {
        const fallbackProvider = this.config.fallbackProviders[i]
        
        try {
          // This is a simplified approach - in practice, you'd need to adapt the operation
          // to work with different providers
          const result = await this.executeWithRetry(
            primaryOperation, // This would need to be adapted for the fallback provider
            `${operationName}_fallback_${i}`,
            { ...context, fallbackProvider: fallbackProvider.name }
          )
          
          if (this.config.enableLogging) {
            console.log(`✅ Fallback provider '${fallbackProvider.name}' succeeded for '${operationName}'`)
          }
          
          return result
        } catch (error) {
          lastFallbackError = error instanceof Error ? error : new Error('Unknown error')
          
          if (this.config.enableLogging) {
            console.warn(`❌ Fallback provider '${fallbackProvider.name}' failed for '${operationName}': ${lastFallbackError.message}`)
          }
        }
      }

      // All fallbacks failed
      throw new StorageError(
        `All storage providers failed for '${operationName}'. Primary: ${primaryError instanceof Error ? primaryError.message : 'Unknown'}. Last fallback: ${lastFallbackError?.message || 'Unknown'}`,
        STORAGE_ERRORS.PROVIDER_ERROR,
        500
      )
    }
  }

  private isRetryableError(error: Error): boolean {
    if (error instanceof StorageError) {
      // Don't retry client errors (4xx) except for specific cases
      if (error.statusCode >= 400 && error.statusCode < 500) {
        const retryableClientErrors = [408, 429] // Timeout, Rate Limited
        return retryableClientErrors.includes(error.statusCode)
      }
      
      // Retry server errors (5xx)
      if (error.statusCode >= 500) {
        return true
      }
      
      // Check if error code is in retryable list
      return this.config.retry.retryableErrors.includes(error.code)
    }
    
    // Retry network errors, timeouts, etc.
    const retryableMessages = [
      'ECONNRESET',
      'ENOTFOUND',
      'ECONNREFUSED',
      'ETIMEDOUT',
      'NETWORK_ERROR',
      'TIMEOUT'
    ]
    
    return retryableMessages.some(msg => 
      error.message.toUpperCase().includes(msg)
    )
  }

  private calculateRetryDelay(attempt: number): number {
    const baseDelay = this.config.retry.baseDelay
    const backoffMultiplier = this.config.retry.backoffMultiplier
    const maxDelay = this.config.retry.maxDelay
    
    // Exponential backoff with jitter
    const exponentialDelay = baseDelay * Math.pow(backoffMultiplier, attempt)
    const jitter = Math.random() * 0.1 * exponentialDelay // 10% jitter
    
    return Math.min(exponentialDelay + jitter, maxDelay)
  }

  private trackError(operationName: string): void {
    const currentCount = this.errorCounts.get(operationName) || 0
    this.errorCounts.set(operationName, currentCount + 1)
    this.lastErrors.set(operationName, new Date())
  }

  private logError(
    operationName: string,
    error: Error,
    attempt: number,
    willRetry: boolean,
    context?: any
  ): void {
    if (!this.config.enableLogging) return

    const logLevel = willRetry ? 'warn' : 'error'
    const retryInfo = willRetry ? ` (attempt ${attempt + 1}/${this.config.retry.maxRetries + 1}, will retry)` : ` (final attempt)`
    
    const logMessage = `❌ Storage operation '${operationName}' failed${retryInfo}: ${error.message}`
    
    if (logLevel === 'error') {
      console.error(logMessage, {
        error: error.message,
        stack: error.stack,
        context,
        attempt,
        operationName
      })
    } else {
      console.warn(logMessage)
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  // Public methods for monitoring
  getErrorStats(): {
    circuitBreaker: ReturnType<CircuitBreaker['getStats']>
    errorCounts: Record<string, number>
    lastErrors: Record<string, string>
  } {
    const errorCounts: Record<string, number> = {}
    const lastErrors: Record<string, string> = {}
    
    this.errorCounts.forEach((count, operation) => {
      errorCounts[operation] = count
    })
    
    this.lastErrors.forEach((date, operation) => {
      lastErrors[operation] = date.toISOString()
    })
    
    return {
      circuitBreaker: this.circuitBreaker.getStats(),
      errorCounts,
      lastErrors
    }
  }

  resetStats(): void {
    this.circuitBreaker.reset()
    this.errorCounts.clear()
    this.lastErrors.clear()
  }

  isHealthy(): boolean {
    const cbState = this.circuitBreaker.getState()
    return cbState === CircuitBreakerState.CLOSED || cbState === CircuitBreakerState.HALF_OPEN
  }
}

// Default configurations
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffMultiplier: 2,
  retryableErrors: [
    STORAGE_ERRORS.UPLOAD_FAILED,
    STORAGE_ERRORS.DOWNLOAD_FAILED,
    STORAGE_ERRORS.PROVIDER_ERROR
  ]
}

export const DEFAULT_CIRCUIT_BREAKER_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,
  resetTimeout: 60000, // 1 minute
  monitoringPeriod: 10000 // 10 seconds
}

export const DEFAULT_ERROR_HANDLER_CONFIG: StorageErrorHandlerConfig = {
  retry: DEFAULT_RETRY_CONFIG,
  circuitBreaker: DEFAULT_CIRCUIT_BREAKER_CONFIG,
  enableLogging: true
}

// Utility function to create error handler with custom config
export function createStorageErrorHandler(
  customConfig?: Partial<StorageErrorHandlerConfig>
): StorageErrorHandler {
  const config = {
    ...DEFAULT_ERROR_HANDLER_CONFIG,
    ...customConfig,
    retry: {
      ...DEFAULT_RETRY_CONFIG,
      ...customConfig?.retry
    },
    circuitBreaker: {
      ...DEFAULT_CIRCUIT_BREAKER_CONFIG,
      ...customConfig?.circuitBreaker
    }
  }
  
  return new StorageErrorHandler(config)
}