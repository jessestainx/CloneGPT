import { EventEmitter } from 'events';
import type {
  BaseIntegration as IBaseIntegration,
  IntegrationProvider,
  IntegrationStatus,
  IntegrationHealth,
  IntegrationResponse,
  IntegrationError,
  BaseIntegrationConfig,
  IntegrationMetrics,
  ValidationResult,
  RetryConfig,
  RateLimitConfig,
  CircuitBreakerConfig,
  CircuitBreakerState,
  CacheConfig
} from './types';

/**
 * Base class for all integrations
 * Provides common functionality like error handling, retries, metrics, etc.
 */
export abstract class BaseIntegration extends EventEmitter implements IBaseIntegration {
  public readonly provider: IntegrationProvider;
  protected _status: IntegrationStatus = 'disconnected';
  protected _config: BaseIntegrationConfig;
  protected _metrics: IntegrationMetrics;
  protected _retryConfig: RetryConfig;
  protected _rateLimitConfig?: RateLimitConfig;
  protected _circuitBreakerConfig?: CircuitBreakerConfig;
  protected _cacheConfig?: CacheConfig;
  
  // Circuit breaker state
  protected _circuitBreakerState: CircuitBreakerState = 'closed';
  protected _failureCount = 0;
  protected _lastFailureTime?: Date;
  protected _nextAttemptTime?: Date;
  
  // Rate limiting state
  protected _rateLimitState = {
    requests: 0,
    resetTime: 0,
    remaining: 0
  };
  
  // Cache
  protected _cache = new Map<string, { value: any; expires: number }>();
  
  constructor(provider: IntegrationProvider, config: BaseIntegrationConfig) {
    super();
    this.provider = provider;
    this._config = config;
    
    // Initialize metrics
    this._metrics = {
      provider,
      requestCount: 0,
      errorCount: 0,
      averageLatency: 0,
      successRate: 100,
      lastHour: { requests: 0, errors: 0 },
      lastDay: { requests: 0, errors: 0 }
    };
    
    // Default retry configuration
    this._retryConfig = {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffMultiplier: 2,
      retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND']
    };
  }

  // Abstract methods that must be implemented by subclasses
  abstract initialize(config: BaseIntegrationConfig): Promise<void>;
  abstract shutdown(): Promise<void>;
  abstract validateConfig(config: BaseIntegrationConfig): ValidationResult;
  
  // Implemented methods
  
  public get status(): IntegrationStatus {
    return this._status;
  }
  
  public getStatus(): IntegrationStatus {
    return this._status;
  }
  
  public async configure(config: BaseIntegrationConfig): Promise<void> {
    const validation = this.validateConfig(config);
    
    if (!validation.valid) {
      throw new IntegrationError(
        this.provider,
        'configure',
        false,
        undefined,
        new Error(`Configuration validation failed: ${validation.errors.map(e => e.message).join(', ')}`)
      );
    }
    
    this._config = { ...this._config, ...config };
    
    // Reinitialize if already initialized
    if (this._status !== 'disconnected') {
      await this.initialize(this._config);
    }
    
    this.emit('configured', { provider: this.provider, config });
  }
  
  public async healthCheck(): Promise<IntegrationHealth> {
    const startTime = Date.now();
    
    try {
      // Perform provider-specific health check
      await this.performHealthCheck();
      
      const latency = Date.now() - startTime;
      
      const health: IntegrationHealth = {
        status: this._status,
        lastChecked: new Date(),
        latency,
        errorCount: this._metrics.errorCount,
        requestCount: this._metrics.requestCount,
        errorRate: this._metrics.requestCount > 0 
          ? (this._metrics.errorCount / this._metrics.requestCount) * 100 
          : 0,
        uptime: this.calculateUptime()
      };
      
      this.emit('health-check', { provider: this.provider, health });
      
      return health;
    } catch (error) {
      const health: IntegrationHealth = {
        status: 'error',
        lastChecked: new Date(),
        latency: Date.now() - startTime,
        errorCount: this._metrics.errorCount,
        requestCount: this._metrics.requestCount,
        errorRate: 100,
        lastError: error instanceof Error ? error.message : 'Unknown error'
      };
      
      this.emit('health-check-failed', { provider: this.provider, health, error });
      
      return health;
    }
  }
  
  public async getMetrics(): Promise<IntegrationMetrics> {
    return { ...this._metrics };
  }
  
  // Protected helper methods
  
  protected async executeWithRetry<T>(
    operation: () => Promise<T>,
    operationName: string,
    context?: Record<string, any>
  ): Promise<IntegrationResponse<T>> {
    const startTime = Date.now();
    let lastError: Error | undefined;
    
    // Check circuit breaker
    if (this._circuitBreakerState === 'open') {
      if (!this._nextAttemptTime || Date.now() < this._nextAttemptTime.getTime()) {
        throw new IntegrationError(
          this.provider,
          operationName,
          false,
          503,
          new Error('Circuit breaker is open')
        );
      } else {
        // Try to close circuit breaker
        this._circuitBreakerState = 'half-open';
      }
    }
    
    // Check rate limit
    if (this._rateLimitConfig && !this.checkRateLimit()) {
      throw new IntegrationError(
        this.provider,
        operationName,
        true,
        429,
        new Error('Rate limit exceeded')
      );
    }
    
    for (let attempt = 1; attempt <= this._retryConfig.maxAttempts; attempt++) {
      try {
        // Check cache first
        const cacheKey = this.getCacheKey(operationName, context);
        const cached = this.getFromCache(cacheKey);
        
        if (cached) {
          return {
            success: true,
            data: cached,
            metadata: {
              timestamp: new Date(),
              latency: Date.now() - startTime,
              cached: true
            }
          };
        }
        
        // Execute operation
        const result = await operation();
        
        // Update metrics
        this.updateMetrics(true, Date.now() - startTime);
        
        // Update circuit breaker
        this.updateCircuitBreaker(true);
        
        // Cache result if caching is enabled
        if (this._cacheConfig?.enabled) {
          this.setCache(cacheKey, result);
        }
        
        const response: IntegrationResponse<T> = {
          success: true,
          data: result,
          metadata: {
            timestamp: new Date(),
            latency: Date.now() - startTime,
            cached: false
          }
        };
        
        this.emit('operation-success', {
          provider: this.provider,
          operation: operationName,
          attempt,
          latency: Date.now() - startTime
        });
        
        return response;
        
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        // Update metrics
        this.updateMetrics(false, Date.now() - startTime);
        
        // Update circuit breaker
        this.updateCircuitBreaker(false);
        
        // Check if error is retryable
        const isRetryable = this.isRetryableError(lastError);
        
        if (attempt === this._retryConfig.maxAttempts || !isRetryable) {
          const integrationError = new IntegrationError(
            this.provider,
            operationName,
            isRetryable,
            undefined,
            lastError,
            context
          );
          
          this.emit('operation-error', {
            provider: this.provider,
            operation: operationName,
            attempt,
            error: integrationError
          });
          
          throw integrationError;
        }
        
        // Wait before retry
        const delay = Math.min(
          this._retryConfig.baseDelay * Math.pow(this._retryConfig.backoffMultiplier, attempt - 1),
          this._retryConfig.maxDelay
        );
        
        this.emit('operation-retry', {
          provider: this.provider,
          operation: operationName,
          attempt,
          delay,
          error: lastError
        });
        
        await this.delay(delay);
      }
    }
    
    // This should never be reached, but TypeScript requires it
    throw new IntegrationError(
      this.provider,
      operationName,
      false,
      undefined,
      lastError || new Error('Unknown error')
    );
  }
  
  protected updateMetrics(success: boolean, latency: number): void {
    this._metrics.requestCount++;
    
    if (!success) {
      this._metrics.errorCount++;
    }
    
    // Update average latency
    this._metrics.averageLatency = 
      (this._metrics.averageLatency * (this._metrics.requestCount - 1) + latency) / 
      this._metrics.requestCount;
    
    // Update success rate
    this._metrics.successRate = 
      ((this._metrics.requestCount - this._metrics.errorCount) / this._metrics.requestCount) * 100;
    
    // Update hourly/daily metrics (simplified)
    this._metrics.lastHour.requests++;
    this._metrics.lastDay.requests++;
    
    if (!success) {
      this._metrics.lastHour.errors++;
      this._metrics.lastDay.errors++;
    }
  }
  
  protected updateCircuitBreaker(success: boolean): void {
    if (!this._circuitBreakerConfig) return;
    
    if (success) {
      if (this._circuitBreakerState === 'half-open') {
        this._circuitBreakerState = 'closed';
        this._failureCount = 0;
        this.emit('circuit-breaker-closed', { provider: this.provider });
      } else if (this._circuitBreakerState === 'closed') {
        this._failureCount = 0;
      }
    } else {
      this._failureCount++;
      this._lastFailureTime = new Date();
      
      if (this._failureCount >= this._circuitBreakerConfig.failureThreshold) {
        this._circuitBreakerState = 'open';
        this._nextAttemptTime = new Date(Date.now() + this._circuitBreakerConfig.recoveryTimeout);
        this.emit('circuit-breaker-opened', { provider: this.provider });
      }
    }
  }
  
  protected checkRateLimit(): boolean {
    if (!this._rateLimitConfig) return true;
    
    const now = Date.now();
    
    // Reset if window has passed
    if (now >= this._rateLimitState.resetTime) {
      this._rateLimitState.requests = 0;
      this._rateLimitState.resetTime = now + this._rateLimitConfig.window;
      this._rateLimitState.remaining = this._rateLimitConfig.requests;
    }
    
    if (this._rateLimitState.requests >= this._rateLimitConfig.requests) {
      return false;
    }
    
    this._rateLimitState.requests++;
    this._rateLimitState.remaining--;
    
    return true;
  }
  
  protected isRetryableError(error: Error): boolean {
    if (!this._retryConfig.retryableErrors) return true;
    
    return this._retryConfig.retryableErrors.some(retryableError => 
      error.message.includes(retryableError) || 
      (error as any).code === retryableError
    );
  }
  
  protected getCacheKey(operation: string, context?: Record<string, any>): string {
    const prefix = this._cacheConfig?.keyPrefix || this.provider;
    const contextStr = context ? JSON.stringify(context) : '';
    return `${prefix}:${operation}:${contextStr}`;
  }
  
  protected getFromCache<T>(key: string): T | null {
    if (!this._cacheConfig?.enabled) return null;
    
    const entry = this._cache.get(key);
    
    if (!entry) return null;
    
    if (Date.now() > entry.expires) {
      this._cache.delete(key);
      return null;
    }
    
    return entry.value;
  }
  
  protected setCache<T>(key: string, value: T): void {
    if (!this._cacheConfig?.enabled) return;
    
    const expires = Date.now() + (this._cacheConfig.ttl * 1000);
    
    this._cache.set(key, { value, expires });
    
    // Simple cache size management
    if (this._cacheConfig.maxSize && this._cache.size > this._cacheConfig.maxSize) {
      const firstKey = this._cache.keys().next().value;
      if (firstKey) {
        this._cache.delete(firstKey);
      }
    }
  }
  
  protected clearCache(pattern?: string): void {
    if (pattern) {
      for (const key of this._cache.keys()) {
        if (key.includes(pattern)) {
          this._cache.delete(key);
        }
      }
    } else {
      this._cache.clear();
    }
  }
  
  protected async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  protected calculateUptime(): number {
    // Simplified uptime calculation
    // In a real implementation, you'd track when the service was last started
    return this._metrics.requestCount > 0 ? this._metrics.successRate : 0;
  }
  
  protected setStatus(status: IntegrationStatus): void {
    const previousStatus = this._status;
    this._status = status;
    
    if (previousStatus !== status) {
      this.emit('status-changed', {
        provider: this.provider,
        previousStatus,
        currentStatus: status
      });
    }
  }
  
  // Abstract method for provider-specific health checks
  protected abstract performHealthCheck(): Promise<void>;
  
  // Configuration methods
  public setRetryConfig(config: RetryConfig): void {
    this._retryConfig = { ...this._retryConfig, ...config };
  }
  
  public setRateLimitConfig(config: RateLimitConfig): void {
    this._rateLimitConfig = config;
  }
  
  public setCircuitBreakerConfig(config: CircuitBreakerConfig): void {
    this._circuitBreakerConfig = config;
  }
  
  public setCacheConfig(config: CacheConfig): void {
    this._cacheConfig = config;
  }
}

/**
 * Custom error class for integration errors
 */
export class IntegrationError extends Error implements IntegrationError {
  public readonly provider: IntegrationProvider;
  public readonly operation: string;
  public readonly retryable: boolean;
  public readonly statusCode?: number;
  public readonly originalError?: Error;
  public readonly context?: Record<string, any>;
  
  constructor(
    provider: IntegrationProvider,
    operation: string,
    retryable: boolean,
    statusCode?: number,
    originalError?: Error,
    context?: Record<string, any>
  ) {
    const message = `${provider} ${operation} failed: ${originalError?.message || 'Unknown error'}`;
    super(message);
    
    this.name = 'IntegrationError';
    this.provider = provider;
    this.operation = operation;
    this.retryable = retryable;
    this.statusCode = statusCode;
    this.originalError = originalError;
    this.context = context;
    
    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, IntegrationError);
    }
  }
}