import type { AnalyticsEvent, AnalyticsConfig } from './types';

/**
 * Analytics Error Types
 */
export enum AnalyticsErrorType {
  VALIDATION_ERROR = 'validation_error',
  CONFIGURATION_ERROR = 'configuration_error',
  NETWORK_ERROR = 'network_error',
  RATE_LIMIT_ERROR = 'rate_limit_error',
  AUTHENTICATION_ERROR = 'authentication_error',
  PROVIDER_ERROR = 'provider_error',
  PRIVACY_ERROR = 'privacy_error',
  STORAGE_ERROR = 'storage_error',
  BATCH_ERROR = 'batch_error',
  TIMEOUT_ERROR = 'timeout_error',
  UNKNOWN_ERROR = 'unknown_error',
}

/**
 * Base Analytics Error Class
 */
export class AnalyticsError extends Error {
  public readonly type: AnalyticsErrorType;
  public readonly provider: string;
  public readonly retryable: boolean;
  public readonly context?: Record<string, any>;
  public readonly timestamp: Date;

  constructor(
    type: AnalyticsErrorType,
    provider: string,
    message: string,
    retryable: boolean = false,
    context?: Record<string, any>
  ) {
    super(message);
    this.name = 'AnalyticsError';
    this.type = type;
    this.provider = provider;
    this.retryable = retryable;
    this.context = context;
    this.timestamp = new Date();
  }

  toJSON() {
    return {
      name: this.name,
      type: this.type,
      provider: this.provider,
      message: this.message,
      retryable: this.retryable,
      context: this.context,
      timestamp: this.timestamp.toISOString(),
      stack: this.stack,
    };
  }
}

/**
 * Specific Analytics Error Classes
 */
export class AnalyticsValidationError extends AnalyticsError {
  constructor(
    provider: string,
    field: string,
    value: any,
    message: string,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.VALIDATION_ERROR,
      provider,
      `Validation failed for field '${field}': ${message}`,
      false,
      { field, value, ...context }
    );
    this.name = 'AnalyticsValidationError';
  }
}

export class AnalyticsConfigurationError extends AnalyticsError {
  constructor(
    provider: string,
    configField: string,
    message: string,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.CONFIGURATION_ERROR,
      provider,
      `Configuration error for '${configField}': ${message}`,
      false,
      { configField, ...context }
    );
    this.name = 'AnalyticsConfigurationError';
  }
}

export class AnalyticsNetworkError extends AnalyticsError {
  constructor(
    provider: string,
    operation: string,
    message: string,
    retryable: boolean = true,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.NETWORK_ERROR,
      provider,
      `Network error during ${operation}: ${message}`,
      retryable,
      { operation, ...context }
    );
    this.name = 'AnalyticsNetworkError';
  }
}

export class AnalyticsRateLimitError extends AnalyticsError {
  public readonly retryAfter?: number;

  constructor(
    provider: string,
    retryAfter?: number,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.RATE_LIMIT_ERROR,
      provider,
      `Rate limit exceeded${retryAfter ? `, retry after ${retryAfter}ms` : ''}`,
      true,
      { retryAfter, ...context }
    );
    this.name = 'AnalyticsRateLimitError';
    this.retryAfter = retryAfter;
  }
}

export class AnalyticsAuthenticationError extends AnalyticsError {
  constructor(
    provider: string,
    message: string,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.AUTHENTICATION_ERROR,
      provider,
      `Authentication failed: ${message}`,
      false,
      context
    );
    this.name = 'AnalyticsAuthenticationError';
  }
}

export class AnalyticsProviderError extends AnalyticsError {
  public readonly statusCode?: number;

  constructor(
    provider: string,
    operation: string,
    message: string,
    statusCode?: number,
    retryable: boolean = false,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.PROVIDER_ERROR,
      provider,
      `Provider error during ${operation}: ${message}`,
      retryable,
      { operation, statusCode, ...context }
    );
    this.name = 'AnalyticsProviderError';
    this.statusCode = statusCode;
  }
}

export class AnalyticsPrivacyError extends AnalyticsError {
  constructor(
    provider: string,
    reason: string,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.PRIVACY_ERROR,
      provider,
      `Privacy constraint violation: ${reason}`,
      false,
      { reason, ...context }
    );
    this.name = 'AnalyticsPrivacyError';
  }
}

export class AnalyticsStorageError extends AnalyticsError {
  constructor(
    provider: string,
    operation: string,
    message: string,
    retryable: boolean = true,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.STORAGE_ERROR,
      provider,
      `Storage error during ${operation}: ${message}`,
      retryable,
      { operation, ...context }
    );
    this.name = 'AnalyticsStorageError';
  }
}

export class AnalyticsBatchError extends AnalyticsError {
  public readonly batchId: string;
  public readonly failedEvents: number;

  constructor(
    provider: string,
    batchId: string,
    failedEvents: number,
    message: string,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.BATCH_ERROR,
      provider,
      `Batch processing error for batch ${batchId}: ${message}`,
      true,
      { batchId, failedEvents, ...context }
    );
    this.name = 'AnalyticsBatchError';
    this.batchId = batchId;
    this.failedEvents = failedEvents;
  }
}

export class AnalyticsTimeoutError extends AnalyticsError {
  public readonly timeoutMs: number;

  constructor(
    provider: string,
    operation: string,
    timeoutMs: number,
    context?: Record<string, any>
  ) {
    super(
      AnalyticsErrorType.TIMEOUT_ERROR,
      provider,
      `Operation ${operation} timed out after ${timeoutMs}ms`,
      true,
      { operation, timeoutMs, ...context }
    );
    this.name = 'AnalyticsTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Error Handler Class
 */
export class AnalyticsErrorHandler {
  private errorCallbacks: Map<AnalyticsErrorType, Array<(error: AnalyticsError) => void>> = new Map();
  private fallbackStorage: AnalyticsEvent[] = [];
  private maxFallbackEvents: number = 1000;

  constructor(maxFallbackEvents: number = 1000) {
    this.maxFallbackEvents = maxFallbackEvents;
  }

  /**
   * Register error callback for specific error types
   */
  onError(type: AnalyticsErrorType, callback: (error: AnalyticsError) => void): void {
    if (!this.errorCallbacks.has(type)) {
      this.errorCallbacks.set(type, []);
    }
    this.errorCallbacks.get(type)!.push(callback);
  }

  /**
   * Handle analytics error
   */
  handleError(error: AnalyticsError, event?: AnalyticsEvent): void {
    // Log error
    console.error('Analytics Error:', error.toJSON());

    // Store event in fallback storage if retryable
    if (error.retryable && event) {
      this.addToFallbackStorage(event);
    }

    // Call registered callbacks
    const callbacks = this.errorCallbacks.get(error.type) || [];
    callbacks.forEach(callback => {
      try {
        callback(error);
      } catch (callbackError) {
        console.error('Error in analytics error callback:', callbackError);
      }
    });

    // Call global error callbacks
    const globalCallbacks = this.errorCallbacks.get(AnalyticsErrorType.UNKNOWN_ERROR) || [];
    globalCallbacks.forEach(callback => {
      try {
        callback(error);
      } catch (callbackError) {
        console.error('Error in global analytics error callback:', callbackError);
      }
    });
  }

  /**
   * Determine if error is retryable
   */
  isRetryable(error: AnalyticsError): boolean {
    return error.retryable;
  }

  /**
   * Get retry delay based on error type and attempt count
   */
  getRetryDelay(error: AnalyticsError, attempt: number): number {
    const baseDelay = this.getBaseRetryDelay(error.type);
    
    // Exponential backoff with jitter
    const exponentialDelay = baseDelay * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 0.1 * exponentialDelay;
    
    return Math.min(exponentialDelay + jitter, 30000); // Max 30 seconds
  }

  /**
   * Add event to fallback storage for offline scenarios
   */
  addToFallbackStorage(event: AnalyticsEvent): void {
    this.fallbackStorage.push(event);
    
    // Remove oldest events if we exceed the limit
    if (this.fallbackStorage.length > this.maxFallbackEvents) {
      this.fallbackStorage.shift();
    }
  }

  /**
   * Get and clear fallback storage
   */
  getFallbackEvents(): AnalyticsEvent[] {
    const events = [...this.fallbackStorage];
    this.fallbackStorage = [];
    return events;
  }

  /**
   * Clear fallback storage
   */
  clearFallbackStorage(): void {
    this.fallbackStorage = [];
  }

  /**
   * Get fallback storage size
   */
  getFallbackStorageSize(): number {
    return this.fallbackStorage.length;
  }

  /**
   * Create error from unknown error
   */
  static createFromError(
    provider: string,
    operation: string,
    error: unknown,
    context?: Record<string, any>
  ): AnalyticsError {
    if (error instanceof AnalyticsError) {
      return error;
    }

    if (error instanceof Error) {
      // Try to classify the error based on message
      const message = error.message.toLowerCase();
      
      if (message.includes('network') || message.includes('fetch') || message.includes('connection')) {
        return new AnalyticsNetworkError(provider, operation, error.message, true, context);
      }
      
      if (message.includes('timeout')) {
        return new AnalyticsTimeoutError(provider, operation, 30000, context);
      }
      
      if (message.includes('rate limit') || message.includes('too many requests')) {
        return new AnalyticsRateLimitError(provider, undefined, context);
      }
      
      if (message.includes('unauthorized') || message.includes('authentication') || message.includes('api key')) {
        return new AnalyticsAuthenticationError(provider, error.message, context);
      }
      
      if (message.includes('validation') || message.includes('invalid')) {
        return new AnalyticsValidationError(provider, 'unknown', error.message, error.message, context);
      }
      
      return new AnalyticsError(
        AnalyticsErrorType.UNKNOWN_ERROR,
        provider,
        error.message,
        false,
        { originalError: error.name, ...context }
      );
    }

    return new AnalyticsError(
      AnalyticsErrorType.UNKNOWN_ERROR,
      provider,
      String(error),
      false,
      context
    );
  }

  /**
   * Private helper methods
   */
  private getBaseRetryDelay(errorType: AnalyticsErrorType): number {
    switch (errorType) {
      case AnalyticsErrorType.NETWORK_ERROR:
        return 1000; // 1 second
      case AnalyticsErrorType.RATE_LIMIT_ERROR:
        return 5000; // 5 seconds
      case AnalyticsErrorType.TIMEOUT_ERROR:
        return 2000; // 2 seconds
      case AnalyticsErrorType.PROVIDER_ERROR:
        return 3000; // 3 seconds
      case AnalyticsErrorType.STORAGE_ERROR:
        return 1500; // 1.5 seconds
      case AnalyticsErrorType.BATCH_ERROR:
        return 2500; // 2.5 seconds
      default:
        return 1000; // 1 second
    }
  }
}

/**
 * Utility functions for error handling
 */
export function isAnalyticsError(error: unknown): error is AnalyticsError {
  return error instanceof AnalyticsError;
}

export function isRetryableError(error: unknown): boolean {
  return isAnalyticsError(error) && error.retryable;
}

export function getErrorType(error: unknown): AnalyticsErrorType {
  if (isAnalyticsError(error)) {
    return error.type;
  }
  return AnalyticsErrorType.UNKNOWN_ERROR;
}

export function shouldRetryError(error: unknown, maxRetries: number, currentAttempt: number): boolean {
  return isRetryableError(error) && currentAttempt < maxRetries;
}

/**
 * Error recovery strategies
 */
export interface ErrorRecoveryStrategy {
  canRecover(error: AnalyticsError): boolean;
  recover(error: AnalyticsError, event?: AnalyticsEvent): Promise<void>;
}

export class FallbackStorageRecovery implements ErrorRecoveryStrategy {
  private fallbackHandler: AnalyticsErrorHandler;

  constructor(fallbackHandler: AnalyticsErrorHandler) {
    this.fallbackHandler = fallbackHandler;
  }

  canRecover(error: AnalyticsError): boolean {
    return error.retryable && (
      error.type === AnalyticsErrorType.NETWORK_ERROR ||
      error.type === AnalyticsErrorType.TIMEOUT_ERROR ||
      error.type === AnalyticsErrorType.RATE_LIMIT_ERROR
    );
  }

  async recover(error: AnalyticsError, event?: AnalyticsEvent): Promise<void> {
    if (event) {
      this.fallbackHandler.addToFallbackStorage(event);
    }
  }
}

export class RetryRecovery implements ErrorRecoveryStrategy {
  private maxRetries: number;
  private retryAttempts: Map<string, number> = new Map();

  constructor(maxRetries: number = 3) {
    this.maxRetries = maxRetries;
  }

  canRecover(error: AnalyticsError): boolean {
    const key = `${error.provider}-${error.type}`;
    const attempts = this.retryAttempts.get(key) || 0;
    return error.retryable && attempts < this.maxRetries;
  }

  async recover(error: AnalyticsError, event?: AnalyticsEvent): Promise<void> {
    const key = `${error.provider}-${error.type}`;
    const attempts = this.retryAttempts.get(key) || 0;
    this.retryAttempts.set(key, attempts + 1);

    // Clean up old retry attempts periodically
    if (Math.random() < 0.1) {
      this.cleanupRetryAttempts();
    }
  }

  private cleanupRetryAttempts(): void {
    // Remove retry attempts older than 1 hour
    // In a real implementation, you'd track timestamps
    if (this.retryAttempts.size > 100) {
      this.retryAttempts.clear();
    }
  }
}

// Export singleton error handler
export const analyticsErrorHandler = new AnalyticsErrorHandler();

// Export default recovery strategies
export const fallbackStorageRecovery = new FallbackStorageRecovery(analyticsErrorHandler);
export const retryRecovery = new RetryRecovery(3);