import { EventEmitter } from 'events';
import type {
  IntegrationProvider,
  IntegrationError,
  RetryConfig,
  CircuitBreakerConfig,
  CircuitBreakerState,
  Alert,
  AlertConfig
} from '../base/types';

/**
 * Centralized error handling and retry logic for integrations
 */
export class ErrorHandler extends EventEmitter {
  private static instance: ErrorHandler;
  private retryConfigs = new Map<IntegrationProvider, RetryConfig>();
  private circuitBreakers = new Map<IntegrationProvider, CircuitBreakerState>();
  private circuitBreakerConfigs = new Map<IntegrationProvider, CircuitBreakerConfig>();
  private failureCounts = new Map<IntegrationProvider, number>();
  private lastFailureTimes = new Map<IntegrationProvider, Date>();
  private nextAttemptTimes = new Map<IntegrationProvider, Date>();
  private alertConfigs = new Map<IntegrationProvider, AlertConfig>();
  private recentErrors = new Map<IntegrationProvider, IntegrationError[]>();
  private errorStats = new Map<IntegrationProvider, {
    total: number;
    lastHour: number;
    lastDay: number;
    hourlyReset: number;
    dailyReset: number;
  }>();

  private constructor() {
    super();
    this.setupDefaultConfigs();
    this.startErrorStatsCleanup();
  }

  public static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * Handle an integration error with retry logic
   */
  public async handleError<T>(
    provider: IntegrationProvider,
    operation: () => Promise<T>,
    operationName: string,
    attempt: number = 1,
    context?: Record<string, any>
  ): Promise<T> {
    const retryConfig = this.getRetryConfig(provider);
    
    try {
      // Check circuit breaker
      if (!this.canAttempt(provider)) {
        throw this.createCircuitBreakerError(provider, operationName);
      }

      // Execute operation
      const result = await operation();
      
      // Reset failure count on success
      this.onSuccess(provider);
      
      return result;
      
    } catch (error) {
      const integrationError = this.normalizeError(error, provider, operationName, context);
      
      // Record error
      this.recordError(provider, integrationError);
      
      // Update circuit breaker
      this.onFailure(provider);
      
      // Check if we should retry
      if (attempt < retryConfig.maxAttempts && this.isRetryableError(integrationError)) {
        const delay = this.calculateDelay(attempt, retryConfig);
        
        this.emit('retry-attempt', {
          provider,
          operation: operationName,
          attempt,
          delay,
          error: integrationError
        });
        
        // Wait before retry
        await this.delay(delay);
        
        // Recursive retry
        return this.handleError(provider, operation, operationName, attempt + 1, context);
      }
      
      // No more retries, emit final error
      this.emit('operation-failed', {
        provider,
        operation: operationName,
        attempts: attempt,
        error: integrationError
      });
      
      // Check if we should trigger alerts
      this.checkAlerts(provider, integrationError);
      
      throw integrationError;
    }
  }

  /**
   * Configure retry settings for a provider
   */
  public setRetryConfig(provider: IntegrationProvider, config: Partial<RetryConfig>): void {
    const currentConfig = this.getRetryConfig(provider);
    this.retryConfigs.set(provider, { ...currentConfig, ...config });
  }

  /**
   * Configure circuit breaker for a provider
   */
  public setCircuitBreakerConfig(provider: IntegrationProvider, config: CircuitBreakerConfig): void {
    this.circuitBreakerConfigs.set(provider, config);
    
    // Initialize circuit breaker state if not exists
    if (!this.circuitBreakers.has(provider)) {
      this.circuitBreakers.set(provider, 'closed');
    }
  }

  /**
   * Configure alerts for a provider
   */
  public setAlertConfig(provider: IntegrationProvider, config: AlertConfig): void {
    this.alertConfigs.set(provider, config);
  }

  /**
   * Get circuit breaker status
   */
  public getCircuitBreakerStatus(provider: IntegrationProvider): {
    state: CircuitBreakerState;
    failureCount: number;
    lastFailureTime?: Date;
    nextAttemptTime?: Date;
  } {
    return {
      state: this.circuitBreakers.get(provider) || 'closed',
      failureCount: this.failureCounts.get(provider) || 0,
      lastFailureTime: this.lastFailureTimes.get(provider),
      nextAttemptTime: this.nextAttemptTimes.get(provider)
    };
  }

  /**
   * Get error statistics for a provider
   */
  public getErrorStats(provider: IntegrationProvider): {
    total: number;
    lastHour: number;
    lastDay: number;
    recentErrors: IntegrationError[];
    errorRate: number;
  } {
    const stats = this.errorStats.get(provider) || {
      total: 0,
      lastHour: 0,
      lastDay: 0,
      hourlyReset: Date.now() + 3600000,
      dailyReset: Date.now() + 86400000
    };
    
    const recentErrors = this.recentErrors.get(provider) || [];
    
    // Calculate error rate (simplified)
    const errorRate = stats.total > 0 ? (stats.lastHour / Math.max(stats.total, 1)) * 100 : 0;
    
    return {
      total: stats.total,
      lastHour: stats.lastHour,
      lastDay: stats.lastDay,
      recentErrors: recentErrors.slice(-10), // Last 10 errors
      errorRate
    };
  }

  /**
   * Reset circuit breaker for a provider
   */
  public resetCircuitBreaker(provider: IntegrationProvider): void {
    this.circuitBreakers.set(provider, 'closed');
    this.failureCounts.set(provider, 0);
    this.lastFailureTimes.delete(provider);
    this.nextAttemptTimes.delete(provider);
    
    this.emit('circuit-breaker-reset', { provider });
  }

  /**
   * Get all providers with open circuit breakers
   */
  public getOpenCircuitBreakers(): IntegrationProvider[] {
    const openBreakers: IntegrationProvider[] = [];
    
    for (const [provider, state] of this.circuitBreakers.entries()) {
      if (state === 'open') {
        openBreakers.push(provider);
      }
    }
    
    return openBreakers;
  }

  /**
   * Clear error history for a provider
   */
  public clearErrorHistory(provider: IntegrationProvider): void {
    this.recentErrors.delete(provider);
    this.errorStats.delete(provider);
    
    this.emit('error-history-cleared', { provider });
  }

  // Private helper methods

  private setupDefaultConfigs(): void {
    const defaultRetryConfig: RetryConfig = {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffMultiplier: 2,
      retryableErrors: [
        'ECONNRESET',
        'ETIMEDOUT',
        'ENOTFOUND',
        'ECONNREFUSED',
        'NETWORK_ERROR',
        'TIMEOUT_ERROR',
        'RATE_LIMITED'
      ]
    };

    const defaultCircuitBreakerConfig: CircuitBreakerConfig = {
      failureThreshold: 5,
      recoveryTimeout: 60000, // 1 minute
      monitoringPeriod: 300000 // 5 minutes
    };

    const defaultAlertConfig: AlertConfig = {
      errorRateThreshold: 50, // 50%
      latencyThreshold: 5000, // 5 seconds
      uptimeThreshold: 95, // 95%
      channels: ['email']
    };

    // Apply defaults to all providers
    const providers: IntegrationProvider[] = [
      'openai', 'stripe', 'github', 'vercel', 'resend', 'sendgrid',
      'sentry', 'datadog', 'vercel-analytics', 'google-analytics', 'posthog'
    ];

    providers.forEach(provider => {
      this.retryConfigs.set(provider, { ...defaultRetryConfig });
      this.circuitBreakerConfigs.set(provider, { ...defaultCircuitBreakerConfig });
      this.alertConfigs.set(provider, { ...defaultAlertConfig });
      this.circuitBreakers.set(provider, 'closed');
    });
  }

  private getRetryConfig(provider: IntegrationProvider): RetryConfig {
    return this.retryConfigs.get(provider) || {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffMultiplier: 2,
      retryableErrors: []
    };
  }

  private canAttempt(provider: IntegrationProvider): boolean {
    const state = this.circuitBreakers.get(provider);
    
    if (state === 'closed') {
      return true;
    }
    
    if (state === 'open') {
      const nextAttempt = this.nextAttemptTimes.get(provider);
      if (nextAttempt && Date.now() >= nextAttempt.getTime()) {
        // Try to move to half-open
        this.circuitBreakers.set(provider, 'half-open');
        return true;
      }
      return false;
    }
    
    if (state === 'half-open') {
      return true;
    }
    
    return false;
  }

  private onSuccess(provider: IntegrationProvider): void {
    const state = this.circuitBreakers.get(provider);
    
    if (state === 'half-open') {
      // Close circuit breaker
      this.circuitBreakers.set(provider, 'closed');
      this.failureCounts.set(provider, 0);
      this.lastFailureTimes.delete(provider);
      this.nextAttemptTimes.delete(provider);
      
      this.emit('circuit-breaker-closed', { provider });
    } else if (state === 'closed') {
      // Reset failure count
      this.failureCounts.set(provider, 0);
    }
  }

  private onFailure(provider: IntegrationProvider): void {
    const config = this.circuitBreakerConfigs.get(provider);
    if (!config) return;
    
    const currentFailures = (this.failureCounts.get(provider) || 0) + 1;
    this.failureCounts.set(provider, currentFailures);
    this.lastFailureTimes.set(provider, new Date());
    
    const state = this.circuitBreakers.get(provider);
    
    if (state === 'half-open') {
      // Go back to open
      this.circuitBreakers.set(provider, 'open');
      this.nextAttemptTimes.set(provider, new Date(Date.now() + config.recoveryTimeout));
      
      this.emit('circuit-breaker-opened', { provider, reason: 'half-open-failure' });
    } else if (state === 'closed' && currentFailures >= config.failureThreshold) {
      // Open circuit breaker
      this.circuitBreakers.set(provider, 'open');
      this.nextAttemptTimes.set(provider, new Date(Date.now() + config.recoveryTimeout));
      
      this.emit('circuit-breaker-opened', { provider, reason: 'threshold-exceeded' });
    }
  }

  private recordError(provider: IntegrationProvider, error: IntegrationError): void {
    // Add to recent errors
    const recentErrors = this.recentErrors.get(provider) || [];
    recentErrors.push(error);
    
    // Keep only last 50 errors
    if (recentErrors.length > 50) {
      recentErrors.shift();
    }
    
    this.recentErrors.set(provider, recentErrors);
    
    // Update error statistics
    const stats = this.errorStats.get(provider) || {
      total: 0,
      lastHour: 0,
      lastDay: 0,
      hourlyReset: Date.now() + 3600000,
      dailyReset: Date.now() + 86400000
    };
    
    stats.total++;
    stats.lastHour++;
    stats.lastDay++;
    
    this.errorStats.set(provider, stats);
    
    this.emit('error-recorded', { provider, error, stats });
  }

  private normalizeError(
    error: any,
    provider: IntegrationProvider,
    operation: string,
    context?: Record<string, any>
  ): IntegrationError {
    if (error instanceof IntegrationError) {
      return error;
    }
    
    let retryable = false;
    let statusCode: number | undefined;
    
    // Determine if error is retryable based on type/message
    if (error.code) {
      const retryConfig = this.getRetryConfig(provider);
      retryable = retryConfig.retryableErrors?.includes(error.code) || false;
    }
    
    if (error.response?.status) {
      statusCode = error.response.status;
      retryable = statusCode >= 500 || statusCode === 429 || statusCode === 408;
    }
    
    if (error.message) {
      const message = error.message.toLowerCase();
      retryable = retryable || 
        message.includes('timeout') ||
        message.includes('network') ||
        message.includes('connection') ||
        message.includes('rate limit');
    }
    
    return {
      name: 'IntegrationError',
      message: error.message || 'Unknown error',
      provider,
      operation,
      retryable,
      statusCode,
      originalError: error,
      context
    } as IntegrationError;
  }

  private isRetryableError(error: IntegrationError): boolean {
    return error.retryable;
  }

  private calculateDelay(attempt: number, config: RetryConfig): number {
    const delay = config.baseDelay * Math.pow(config.backoffMultiplier, attempt - 1);
    return Math.min(delay, config.maxDelay);
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private createCircuitBreakerError(provider: IntegrationProvider, operation: string): IntegrationError {
    return {
      name: 'IntegrationError',
      message: 'Circuit breaker is open',
      provider,
      operation,
      retryable: false,
      statusCode: 503,
      originalError: new Error('Circuit breaker is open'),
      context: { circuitBreakerState: 'open' }
    } as IntegrationError;
  }

  private checkAlerts(provider: IntegrationProvider, error: IntegrationError): void {
    const alertConfig = this.alertConfigs.get(provider);
    if (!alertConfig) return;
    
    const stats = this.getErrorStats(provider);
    
    // Check error rate threshold
    if (stats.errorRate > alertConfig.errorRateThreshold) {
      this.triggerAlert(provider, 'error-rate', {
        threshold: alertConfig.errorRateThreshold,
        current: stats.errorRate,
        error
      });
    }
    
    // Check for critical errors
    if (error.statusCode && error.statusCode >= 500) {
      this.triggerAlert(provider, 'failure', {
        error,
        statusCode: error.statusCode
      });
    }
  }

  private triggerAlert(provider: IntegrationProvider, type: string, data: any): void {
    const alert: Alert = {
      id: `${provider}-${type}-${Date.now()}`,
      provider,
      type: type as any,
      severity: this.getAlertSeverity(type, data),
      message: this.getAlertMessage(provider, type, data),
      timestamp: new Date(),
      resolved: false
    };
    
    this.emit('alert-triggered', { alert, data });
  }

  private getAlertSeverity(type: string, data: any): 'low' | 'medium' | 'high' | 'critical' {
    switch (type) {
      case 'error-rate':
        return data.current > 80 ? 'critical' : data.current > 60 ? 'high' : 'medium';
      case 'failure':
        return data.statusCode >= 500 ? 'high' : 'medium';
      default:
        return 'medium';
    }
  }

  private getAlertMessage(provider: IntegrationProvider, type: string, data: any): string {
    switch (type) {
      case 'error-rate':
        return `High error rate for ${provider}: ${data.current.toFixed(1)}% (threshold: ${data.threshold}%)`;
      case 'failure':
        return `Service failure for ${provider}: ${data.error.message}`;
      default:
        return `Alert for ${provider}: ${type}`;
    }
  }

  private startErrorStatsCleanup(): void {
    // Clean up error stats every hour
    setInterval(() => {
      const now = Date.now();
      
      for (const [provider, stats] of this.errorStats.entries()) {
        // Reset hourly stats
        if (now >= stats.hourlyReset) {
          stats.lastHour = 0;
          stats.hourlyReset = now + 3600000;
        }
        
        // Reset daily stats
        if (now >= stats.dailyReset) {
          stats.lastDay = 0;
          stats.dailyReset = now + 86400000;
        }
      }
    }, 3600000); // Every hour
  }
}

// Export singleton instance
export const errorHandler = ErrorHandler.getInstance();