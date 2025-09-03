import { EventEmitter } from 'events';
import type { IntegrationProvider } from '../base/types';

export interface QueuedRequest {
  id: string;
  operation: string;
  args: any[];
  priority: number;
  timestamp: Date;
  resolve: (value: any) => void;
  reject: (error: any) => void;
  retries: number;
  maxRetries: number;
}

export interface QueueConfig {
  maxConcurrent: number;
  maxQueueSize: number;
  defaultPriority: number;
  processingDelay: number;
  retryDelay: number;
  maxRetries: number;
}

export interface RateLimitConfig {
  requestsPerMinute: number;
  requestsPerHour: number;
  requestsPerDay: number;
  tokensPerMinute: number;
  tokensPerHour: number;
  tokensPerDay: number;
}

export interface RateLimitState {
  requests: {
    minute: { count: number; resetTime: number };
    hour: { count: number; resetTime: number };
    day: { count: number; resetTime: number };
  };
  tokens: {
    minute: { count: number; resetTime: number };
    hour: { count: number; resetTime: number };
    day: { count: number; resetTime: number };
  };
}

/**
 * OpenAI request queue and rate limiting manager
 * Handles request queuing, rate limiting, and token management
 */
export class OpenAIQueue extends EventEmitter {
  private provider: IntegrationProvider;
  private config: QueueConfig;
  private rateLimitConfig: RateLimitConfig;
  private rateLimitState: RateLimitState;
  
  private queue: QueuedRequest[] = [];
  private processing = new Set<string>();
  private isProcessing = false;
  private requestIdCounter = 0;
  
  private processingInterval: NodeJS.Timeout | null = null;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(provider: IntegrationProvider, config?: Partial<QueueConfig & RateLimitConfig>) {
    super();
    
    this.provider = provider;
    
    // Default queue configuration
    this.config = {
      maxConcurrent: 5,
      maxQueueSize: 100,
      defaultPriority: 5,
      processingDelay: 100,
      retryDelay: 1000,
      maxRetries: 3,
      ...config
    };
    
    // Default rate limit configuration (OpenAI limits)
    this.rateLimitConfig = {
      requestsPerMinute: 60,
      requestsPerHour: 3600,
      requestsPerDay: 86400,
      tokensPerMinute: 150000,
      tokensPerHour: 9000000,
      tokensPerDay: 216000000,
      ...config
    };
    
    // Initialize rate limit state
    this.rateLimitState = this.initializeRateLimitState();
    
    this.startProcessing();
    this.startCleanup();
  }

  /**
   * Add a request to the queue
   */
  public async enqueue<T>(
    operation: string,
    args: any[],
    options: {
      priority?: number;
      maxRetries?: number;
      estimatedTokens?: number;
    } = {}
  ): Promise<T> {
    const {
      priority = this.config.defaultPriority,
      maxRetries = this.config.maxRetries,
      estimatedTokens = 1000
    } = options;

    // Check if queue is full
    if (this.queue.length >= this.config.maxQueueSize) {
      throw new Error(`Queue is full (${this.config.maxQueueSize} requests)`);
    }

    // Check rate limits before queuing
    if (!this.canMakeRequest(estimatedTokens)) {
      const waitTime = this.getWaitTime(estimatedTokens);
      throw new Error(`Rate limit exceeded. Try again in ${Math.ceil(waitTime / 1000)} seconds`);
    }

    return new Promise<T>((resolve, reject) => {
      const request: QueuedRequest = {
        id: this.generateRequestId(),
        operation,
        args,
        priority,
        timestamp: new Date(),
        resolve,
        reject,
        retries: 0,
        maxRetries
      };

      // Insert request in priority order
      this.insertByPriority(request);
      
      this.emit('request-queued', {
        provider: this.provider,
        requestId: request.id,
        operation,
        queueSize: this.queue.length,
        priority
      });
    });
  }

  /**
   * Process the queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    // Check if we can process more requests
    if (this.processing.size >= this.config.maxConcurrent) {
      return;
    }

    this.isProcessing = true;

    try {
      while (this.queue.length > 0 && this.processing.size < this.config.maxConcurrent) {
        const request = this.queue.shift();
        if (!request) break;

        // Check rate limits again before processing
        if (!this.canMakeRequest()) {
          // Put request back at front of queue
          this.queue.unshift(request);
          break;
        }

        // Start processing request
        this.processing.add(request.id);
        this.processRequest(request);
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Process a single request
   */
  private async processRequest(request: QueuedRequest): Promise<void> {
    try {
      this.emit('request-processing', {
        provider: this.provider,
        requestId: request.id,
        operation: request.operation,
        attempt: request.retries + 1
      });

      // Record request in rate limit state
      this.recordRequest();

      // Execute the request (this would be handled by the actual service)
      const result = await this.executeRequest(request);

      // Record token usage if available
      if (result && result.usage) {
        this.recordTokenUsage(result.usage.totalTokens);
      }

      request.resolve(result);
      
      this.emit('request-completed', {
        provider: this.provider,
        requestId: request.id,
        operation: request.operation,
        success: true
      });

    } catch (error) {
      await this.handleRequestError(request, error);
    } finally {
      this.processing.delete(request.id);
      
      // Continue processing queue
      setTimeout(() => this.processQueue(), this.config.processingDelay);
    }
  }

  /**
   * Handle request errors with retry logic
   */
  private async handleRequestError(request: QueuedRequest, error: any): Promise<void> {
    request.retries++;

    const isRetryable = this.isRetryableError(error);
    const canRetry = request.retries < request.maxRetries && isRetryable;

    if (canRetry) {
      // Add delay before retry
      await this.delay(this.config.retryDelay * request.retries);
      
      // Put request back in queue with higher priority
      request.priority = Math.max(1, request.priority - 1);
      this.insertByPriority(request);
      
      this.emit('request-retry', {
        provider: this.provider,
        requestId: request.id,
        operation: request.operation,
        attempt: request.retries,
        error: error.message
      });
    } else {
      request.reject(error);
      
      this.emit('request-failed', {
        provider: this.provider,
        requestId: request.id,
        operation: request.operation,
        attempts: request.retries,
        error: error.message
      });
    }
  }

  /**
   * Execute a request (placeholder - actual execution handled by service)
   */
  private async executeRequest(request: QueuedRequest): Promise<any> {
    // This is a placeholder - in the actual implementation,
    // this would delegate to the OpenAI service
    throw new Error('Request execution must be handled by the OpenAI service');
  }

  /**
   * Check if a request can be made within rate limits
   */
  private canMakeRequest(estimatedTokens: number = 1000): boolean {
    const now = Date.now();
    
    // Check request rate limits
    if (!this.checkRateLimit('requests', 'minute', now, 1)) return false;
    if (!this.checkRateLimit('requests', 'hour', now, 1)) return false;
    if (!this.checkRateLimit('requests', 'day', now, 1)) return false;
    
    // Check token rate limits
    if (!this.checkRateLimit('tokens', 'minute', now, estimatedTokens)) return false;
    if (!this.checkRateLimit('tokens', 'hour', now, estimatedTokens)) return false;
    if (!this.checkRateLimit('tokens', 'day', now, estimatedTokens)) return false;
    
    return true;
  }

  /**
   * Check a specific rate limit
   */
  private checkRateLimit(
    type: 'requests' | 'tokens',
    period: 'minute' | 'hour' | 'day',
    now: number,
    amount: number
  ): boolean {
    const state = this.rateLimitState[type][period];
    const limit = this.getRateLimit(type, period);
    
    // Reset if period has passed
    if (now >= state.resetTime) {
      state.count = 0;
      state.resetTime = this.getNextResetTime(period, now);
    }
    
    return (state.count + amount) <= limit;
  }

  /**
   * Get rate limit for type and period
   */
  private getRateLimit(type: 'requests' | 'tokens', period: 'minute' | 'hour' | 'day'): number {
    if (type === 'requests') {
      switch (period) {
        case 'minute': return this.rateLimitConfig.requestsPerMinute;
        case 'hour': return this.rateLimitConfig.requestsPerHour;
        case 'day': return this.rateLimitConfig.requestsPerDay;
      }
    } else {
      switch (period) {
        case 'minute': return this.rateLimitConfig.tokensPerMinute;
        case 'hour': return this.rateLimitConfig.tokensPerHour;
        case 'day': return this.rateLimitConfig.tokensPerDay;
      }
    }
  }

  /**
   * Get next reset time for a period
   */
  private getNextResetTime(period: 'minute' | 'hour' | 'day', now: number): number {
    switch (period) {
      case 'minute': return now + 60000;
      case 'hour': return now + 3600000;
      case 'day': return now + 86400000;
    }
  }

  /**
   * Record a request in rate limit state
   */
  private recordRequest(): void {
    const now = Date.now();
    
    ['minute', 'hour', 'day'].forEach(period => {
      const state = this.rateLimitState.requests[period as keyof typeof this.rateLimitState.requests];
      
      if (now >= state.resetTime) {
        state.count = 0;
        state.resetTime = this.getNextResetTime(period as any, now);
      }
      
      state.count++;
    });
  }

  /**
   * Record token usage in rate limit state
   */
  private recordTokenUsage(tokens: number): void {
    const now = Date.now();
    
    ['minute', 'hour', 'day'].forEach(period => {
      const state = this.rateLimitState.tokens[period as keyof typeof this.rateLimitState.tokens];
      
      if (now >= state.resetTime) {
        state.count = 0;
        state.resetTime = this.getNextResetTime(period as any, now);
      }
      
      state.count += tokens;
    });
  }

  /**
   * Get wait time until next request can be made
   */
  private getWaitTime(estimatedTokens: number = 1000): number {
    const now = Date.now();
    let maxWaitTime = 0;
    
    // Check all rate limits and find the longest wait time
    const checks = [
      { type: 'requests' as const, period: 'minute' as const, amount: 1 },
      { type: 'requests' as const, period: 'hour' as const, amount: 1 },
      { type: 'requests' as const, period: 'day' as const, amount: 1 },
      { type: 'tokens' as const, period: 'minute' as const, amount: estimatedTokens },
      { type: 'tokens' as const, period: 'hour' as const, amount: estimatedTokens },
      { type: 'tokens' as const, period: 'day' as const, amount: estimatedTokens }
    ];
    
    for (const check of checks) {
      if (!this.checkRateLimit(check.type, check.period, now, check.amount)) {
        const state = this.rateLimitState[check.type][check.period];
        const waitTime = state.resetTime - now;
        maxWaitTime = Math.max(maxWaitTime, waitTime);
      }
    }
    
    return maxWaitTime;
  }

  /**
   * Get queue statistics
   */
  public getQueueStats(): {
    queueSize: number;
    processing: number;
    maxConcurrent: number;
    rateLimits: RateLimitState;
    config: QueueConfig & RateLimitConfig;
  } {
    return {
      queueSize: this.queue.length,
      processing: this.processing.size,
      maxConcurrent: this.config.maxConcurrent,
      rateLimits: { ...this.rateLimitState },
      config: { ...this.config, ...this.rateLimitConfig }
    };
  }

  /**
   * Clear the queue
   */
  public clearQueue(): void {
    // Reject all pending requests
    for (const request of this.queue) {
      request.reject(new Error('Queue cleared'));
    }
    
    this.queue = [];
    
    this.emit('queue-cleared', { provider: this.provider });
  }

  /**
   * Update configuration
   */
  public updateConfig(config: Partial<QueueConfig & RateLimitConfig>): void {
    this.config = { ...this.config, ...config };
    this.rateLimitConfig = { ...this.rateLimitConfig, ...config };
    
    this.emit('config-updated', { provider: this.provider, config });
  }

  /**
   * Shutdown the queue
   */
  public shutdown(): void {
    this.clearQueue();
    
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }
    
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    
    this.removeAllListeners();
  }

  // Private helper methods

  private initializeRateLimitState(): RateLimitState {
    const now = Date.now();
    
    return {
      requests: {
        minute: { count: 0, resetTime: now + 60000 },
        hour: { count: 0, resetTime: now + 3600000 },
        day: { count: 0, resetTime: now + 86400000 }
      },
      tokens: {
        minute: { count: 0, resetTime: now + 60000 },
        hour: { count: 0, resetTime: now + 3600000 },
        day: { count: 0, resetTime: now + 86400000 }
      }
    };
  }

  private insertByPriority(request: QueuedRequest): void {
    // Insert request in priority order (lower number = higher priority)
    let insertIndex = this.queue.length;
    
    for (let i = 0; i < this.queue.length; i++) {
      if (request.priority < this.queue[i].priority) {
        insertIndex = i;
        break;
      }
    }
    
    this.queue.splice(insertIndex, 0, request);
  }

  private generateRequestId(): string {
    return `${this.provider}-${Date.now()}-${++this.requestIdCounter}`;
  }

  private isRetryableError(error: any): boolean {
    // Check if error is retryable based on type/status
    if (error.response?.status) {
      const status = error.response.status;
      return status >= 500 || status === 429 || status === 408;
    }
    
    if (error.code) {
      const retryableCodes = ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'];
      return retryableCodes.includes(error.code);
    }
    
    return false;
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private startProcessing(): void {
    this.processingInterval = setInterval(() => {
      this.processQueue().catch(error => {
        this.emit('processing-error', { provider: this.provider, error });
      });
    }, this.config.processingDelay);
  }

  private startCleanup(): void {
    // Clean up old completed requests every 5 minutes
    this.cleanupInterval = setInterval(() => {
      // In a real implementation, you might want to clean up
      // old rate limit data or other housekeeping tasks
    }, 300000);
  }
}

export default OpenAIQueue;