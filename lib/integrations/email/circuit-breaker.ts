import { EmailProvider, EmailData, EmailResult } from './types';

export interface CircuitBreakerConfig {
  failureThreshold: number; // Number of failures before opening circuit
  recoveryTimeout: number; // Time in ms before attempting to close circuit
  monitoringWindow: number; // Time window in ms for tracking failures
  halfOpenMaxCalls: number; // Max calls allowed in half-open state
}

export enum CircuitState {
  CLOSED = 'closed',     // Normal operation
  OPEN = 'open',         // Circuit is open, calls fail fast
  HALF_OPEN = 'half-open' // Testing if service has recovered
}

export interface CircuitBreakerStats {
  state: CircuitState;
  failureCount: number;
  successCount: number;
  lastFailureTime?: Date;
  lastSuccessTime?: Date;
  nextAttemptTime?: Date;
}

export class EmailProviderCircuitBreaker implements EmailProvider {
  name: string;
  private provider: EmailProvider;
  private config: CircuitBreakerConfig;
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime?: Date;
  private lastSuccessTime?: Date;
  private nextAttemptTime?: Date;
  private halfOpenCalls = 0;
  private failures: Date[] = []; // Track failures within monitoring window

  constructor(provider: EmailProvider, config?: Partial<CircuitBreakerConfig>) {
    this.provider = provider;
    this.name = `${provider.name}-circuit-breaker`;
    this.config = {
      failureThreshold: 5,
      recoveryTimeout: 60000, // 1 minute
      monitoringWindow: 300000, // 5 minutes
      halfOpenMaxCalls: 3,
      ...config,
    };
  }

  async send(data: EmailData): Promise<EmailResult> {
    // Check circuit state before attempting to send
    if (this.state === CircuitState.OPEN) {
      if (this.shouldAttemptReset()) {
        this.state = CircuitState.HALF_OPEN;
        this.halfOpenCalls = 0;
        console.log(`Circuit breaker for ${this.provider.name} moved to HALF_OPEN state`);
      } else {
        return this.createFailFastResult('Circuit breaker is OPEN');
      }
    }

    if (this.state === CircuitState.HALF_OPEN && this.halfOpenCalls >= this.config.halfOpenMaxCalls) {
      return this.createFailFastResult('Circuit breaker HALF_OPEN call limit exceeded');
    }

    try {
      const result = await this.provider.send(data);
      
      if (result.success) {
        this.onSuccess();
      } else {
        this.onFailure(result.error || 'Email sending failed');
      }
      
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.onFailure(errorMessage);
      
      return {
        success: false,
        error: errorMessage,
        provider: this.name,
        timestamp: new Date(),
      };
    }
  }

  async validateConfig(): Promise<boolean> {
    if (this.state === CircuitState.OPEN) {
      return false;
    }

    try {
      const isValid = await this.provider.validateConfig();
      if (isValid) {
        this.onSuccess();
      } else {
        this.onFailure('Configuration validation failed');
      }
      return isValid;
    } catch (error) {
      this.onFailure(error instanceof Error ? error.message : 'Config validation error');
      return false;
    }
  }

  async getAnalytics(templateId?: string, dateRange?: { from: Date; to: Date }) {
    if (this.provider.getAnalytics) {
      return await this.provider.getAnalytics(templateId, dateRange);
    }
    
    return {
      sent: 0,
      delivered: 0,
      opened: 0,
      clicked: 0,
      bounced: 0,
      complained: 0,
      unsubscribed: 0,
    };
  }

  private onSuccess(): void {
    this.successCount++;
    this.lastSuccessTime = new Date();
    
    if (this.state === CircuitState.HALF_OPEN) {
      this.halfOpenCalls++;
      
      // If we've had enough successful calls in half-open state, close the circuit
      if (this.halfOpenCalls >= this.config.halfOpenMaxCalls) {
        this.state = CircuitState.CLOSED;
        this.failureCount = 0;
        this.failures = [];
        this.nextAttemptTime = undefined;
        console.log(`Circuit breaker for ${this.provider.name} moved to CLOSED state`);
      }
    } else if (this.state === CircuitState.CLOSED) {
      // Reset failure count on success in closed state
      this.failureCount = Math.max(0, this.failureCount - 1);
      this.cleanupOldFailures();
    }
  }

  private onFailure(error: string): void {
    this.failureCount++;
    this.lastFailureTime = new Date();
    this.failures.push(new Date());
    
    console.error(`Circuit breaker failure for ${this.provider.name}:`, error);
    
    this.cleanupOldFailures();
    
    if (this.state === CircuitState.HALF_OPEN) {
      // Any failure in half-open state opens the circuit again
      this.openCircuit();
    } else if (this.state === CircuitState.CLOSED) {
      // Check if we should open the circuit
      const recentFailures = this.failures.length;
      if (recentFailures >= this.config.failureThreshold) {
        this.openCircuit();
      }
    }
  }

  private openCircuit(): void {
    this.state = CircuitState.OPEN;
    this.nextAttemptTime = new Date(Date.now() + this.config.recoveryTimeout);
    console.warn(`Circuit breaker for ${this.provider.name} OPENED. Next attempt at ${this.nextAttemptTime}`);
  }

  private shouldAttemptReset(): boolean {
    return this.nextAttemptTime ? new Date() >= this.nextAttemptTime : false;
  }

  private cleanupOldFailures(): void {
    const cutoffTime = new Date(Date.now() - this.config.monitoringWindow);
    this.failures = this.failures.filter(failure => failure >= cutoffTime);
  }

  private createFailFastResult(reason: string): EmailResult {
    return {
      success: false,
      error: `Circuit breaker: ${reason}`,
      provider: this.name,
      timestamp: new Date(),
    };
  }

  // Public methods for monitoring
  getStats(): CircuitBreakerStats {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      lastSuccessTime: this.lastSuccessTime,
      nextAttemptTime: this.nextAttemptTime,
    };
  }

  getRecentFailures(): Date[] {
    this.cleanupOldFailures();
    return [...this.failures];
  }

  // Manual circuit control (for testing/admin purposes)
  forceOpen(): void {
    this.state = CircuitState.OPEN;
    this.nextAttemptTime = new Date(Date.now() + this.config.recoveryTimeout);
    console.log(`Circuit breaker for ${this.provider.name} manually OPENED`);
  }

  forceClose(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.failures = [];
    this.nextAttemptTime = undefined;
    console.log(`Circuit breaker for ${this.provider.name} manually CLOSED`);
  }

  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.failures = [];
    this.lastFailureTime = undefined;
    this.lastSuccessTime = undefined;
    this.nextAttemptTime = undefined;
    this.halfOpenCalls = 0;
    console.log(`Circuit breaker for ${this.provider.name} RESET`);
  }

  // Configuration updates
  updateConfig(config: Partial<CircuitBreakerConfig>): void {
    this.config = { ...this.config, ...config };
    console.log(`Circuit breaker config updated for ${this.provider.name}:`, config);
  }
}

// Factory function to wrap providers with circuit breakers
export function withCircuitBreaker(
  provider: EmailProvider, 
  config?: Partial<CircuitBreakerConfig>
): EmailProviderCircuitBreaker {
  return new EmailProviderCircuitBreaker(provider, config);
}

// Multi-provider circuit breaker manager
export class EmailProviderManager {
  private providers: Map<string, EmailProviderCircuitBreaker> = new Map();
  private primaryProvider?: string;
  private fallbackProviders: string[] = [];

  addProvider(name: string, provider: EmailProvider, config?: Partial<CircuitBreakerConfig>): void {
    const circuitBreaker = new EmailProviderCircuitBreaker(provider, config);
    this.providers.set(name, circuitBreaker);
    
    if (!this.primaryProvider) {
      this.primaryProvider = name;
    }
  }

  setPrimaryProvider(name: string): void {
    if (!this.providers.has(name)) {
      throw new Error(`Provider ${name} not found`);
    }
    this.primaryProvider = name;
  }

  setFallbackProviders(names: string[]): void {
    for (const name of names) {
      if (!this.providers.has(name)) {
        throw new Error(`Fallback provider ${name} not found`);
      }
    }
    this.fallbackProviders = names;
  }

  async send(data: EmailData): Promise<EmailResult> {
    // Try primary provider first
    if (this.primaryProvider) {
      const provider = this.providers.get(this.primaryProvider);
      if (provider) {
        const result = await provider.send(data);
        if (result.success) {
          return result;
        }
        console.warn(`Primary provider ${this.primaryProvider} failed:`, result.error);
      }
    }

    // Try fallback providers
    for (const fallbackName of this.fallbackProviders) {
      const provider = this.providers.get(fallbackName);
      if (provider) {
        console.log(`Attempting fallback provider: ${fallbackName}`);
        const result = await provider.send(data);
        if (result.success) {
          console.log(`Fallback provider ${fallbackName} succeeded`);
          return result;
        }
        console.warn(`Fallback provider ${fallbackName} failed:`, result.error);
      }
    }

    return {
      success: false,
      error: 'All email providers failed',
      provider: 'provider-manager',
      timestamp: new Date(),
    };
  }

  getProviderStats(): Record<string, CircuitBreakerStats> {
    const stats: Record<string, CircuitBreakerStats> = {};
    for (const [name, provider] of this.providers) {
      stats[name] = provider.getStats();
    }
    return stats;
  }

  getHealthyProviders(): string[] {
    const healthy: string[] = [];
    for (const [name, provider] of this.providers) {
      const stats = provider.getStats();
      if (stats.state === CircuitState.CLOSED || stats.state === CircuitState.HALF_OPEN) {
        healthy.push(name);
      }
    }
    return healthy;
  }

  getUnhealthyProviders(): string[] {
    const unhealthy: string[] = [];
    for (const [name, provider] of this.providers) {
      const stats = provider.getStats();
      if (stats.state === CircuitState.OPEN) {
        unhealthy.push(name);
      }
    }
    return unhealthy;
  }
}