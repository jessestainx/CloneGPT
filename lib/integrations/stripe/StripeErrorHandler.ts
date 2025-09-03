import Stripe from 'stripe';
import { EventEmitter } from 'events';
import { integrationLogger } from '../monitoring/IntegrationLogger';
import type { IntegrationProvider } from '../base/types';

export interface StripeErrorContext {
  operation: string;
  customerId?: string;
  subscriptionId?: string;
  paymentIntentId?: string;
  amount?: number;
  currency?: string;
  metadata?: Record<string, string>;
}

export interface StripeErrorRecoveryAction {
  type: 'retry' | 'fallback' | 'notify' | 'ignore';
  delay?: number;
  maxAttempts?: number;
  fallbackAction?: () => Promise<any>;
  notificationMessage?: string;
}

export interface StripeErrorHandlerConfig {
  enableAutoRecovery: boolean;
  maxRetryAttempts: number;
  baseRetryDelay: number;
  enableNotifications: boolean;
  enableFallbacks: boolean;
}

/**
 * Specialized error handler for Stripe integration
 * Handles Stripe-specific errors with appropriate recovery strategies
 */
export class StripeErrorHandler extends EventEmitter {
  private provider: IntegrationProvider;
  private config: StripeErrorHandlerConfig;
  private errorCounts = new Map<string, number>();
  private lastErrors = new Map<string, Date>();
  private recoveryActions = new Map<string, StripeErrorRecoveryAction>();

  constructor(provider: IntegrationProvider, config?: Partial<StripeErrorHandlerConfig>) {
    super();
    
    this.provider = provider;
    this.config = {
      enableAutoRecovery: true,
      maxRetryAttempts: 3,
      baseRetryDelay: 1000,
      enableNotifications: true,
      enableFallbacks: true,
      ...config
    };

    this.setupDefaultRecoveryActions();
  }

  /**
   * Handle a Stripe error with appropriate recovery strategy
   */
  public async handleError(
    error: any,
    context: StripeErrorContext,
    attempt: number = 1
  ): Promise<{
    shouldRetry: boolean;
    delay?: number;
    fallbackAction?: () => Promise<any>;
    errorType: string;
    userMessage: string;
  }> {
    const stripeError = this.normalizeStripeError(error);
    const errorKey = `${context.operation}:${stripeError.type}`;
    
    // Update error tracking
    this.updateErrorTracking(errorKey);
    
    // Log the error
    integrationLogger.error(
      this.provider,
      `Stripe ${context.operation} failed: ${stripeError.message}`,
      error,
      {
        operation: context.operation,
        requestId: context.metadata?.requestId
      }
    );

    // Emit error event
    this.emit('stripe-error', {
      provider: this.provider,
      errorType: stripeError.type,
      errorCode: stripeError.code,
      operation: context.operation,
      attempt,
      context
    });

    // Determine recovery strategy
    const recoveryStrategy = this.determineRecoveryStrategy(stripeError, context, attempt);
    
    // Execute recovery actions if enabled
    if (this.config.enableAutoRecovery) {
      await this.executeRecoveryActions(stripeError, context, recoveryStrategy);
    }

    return {
      shouldRetry: recoveryStrategy.shouldRetry,
      delay: recoveryStrategy.delay,
      fallbackAction: recoveryStrategy.fallbackAction,
      errorType: stripeError.type,
      userMessage: this.getUserFriendlyMessage(stripeError, context)
    };
  }

  /**
   * Normalize Stripe errors to a consistent format
   */
  private normalizeStripeError(error: any): {
    type: string;
    code?: string;
    message: string;
    statusCode?: number;
    requestId?: string;
    retryable: boolean;
  } {
    if (error instanceof Stripe.errors.StripeError) {
      return {
        type: error.type,
        code: error.code,
        message: error.message,
        statusCode: error.statusCode,
        requestId: error.requestId,
        retryable: this.isRetryableStripeError(error)
      };
    }

    // Handle non-Stripe errors
    return {
      type: 'unknown_error',
      message: error.message || 'Unknown error occurred',
      retryable: false
    };
  }

  /**
   * Determine if a Stripe error is retryable
   */
  private isRetryableStripeError(error: Stripe.errors.StripeError): boolean {
    // Network and server errors are retryable
    if (error instanceof Stripe.errors.StripeConnectionError ||
        error instanceof Stripe.errors.StripeAPIError) {
      return true;
    }

    // Rate limit errors are retryable with delay
    if (error instanceof Stripe.errors.StripeRateLimitError) {
      return true;
    }

    // Some specific error codes are retryable
    const retryableCodes = [
      'lock_timeout',
      'temporary_unavailable',
      'processing_error'
    ];

    return retryableCodes.includes(error.code || '');
  }

  /**
   * Determine the appropriate recovery strategy
   */
  private determineRecoveryStrategy(
    error: any,
    context: StripeErrorContext,
    attempt: number
  ): {
    shouldRetry: boolean;
    delay?: number;
    fallbackAction?: () => Promise<any>;
  } {
    const errorType = error.type;
    const operation = context.operation;

    // Check if we've exceeded max attempts
    if (attempt >= this.config.maxRetryAttempts) {
      return { shouldRetry: false };
    }

    // Handle specific error types
    switch (errorType) {
      case 'StripeRateLimitError':
        return {
          shouldRetry: true,
          delay: this.calculateRateLimitDelay(error)
        };

      case 'StripeConnectionError':
      case 'StripeAPIError':
        return {
          shouldRetry: true,
          delay: this.calculateExponentialBackoff(attempt)
        };

      case 'StripeCardError':
        return this.handleCardError(error, context);

      case 'StripeInvalidRequestError':
        return this.handleInvalidRequestError(error, context);

      case 'StripeAuthenticationError':
        return {
          shouldRetry: false,
          fallbackAction: () => this.handleAuthenticationError(context)
        };

      case 'StripePermissionError':
        return {
          shouldRetry: false,
          fallbackAction: () => this.handlePermissionError(context)
        };

      default:
        return {
          shouldRetry: error.retryable,
          delay: error.retryable ? this.calculateExponentialBackoff(attempt) : undefined
        };
    }
  }

  /**
   * Handle card-specific errors
   */
  private handleCardError(error: any, context: StripeErrorContext): {
    shouldRetry: boolean;
    delay?: number;
    fallbackAction?: () => Promise<any>;
  } {
    const cardErrorCode = error.code;

    switch (cardErrorCode) {
      case 'card_declined':
      case 'insufficient_funds':
      case 'expired_card':
        // These are not retryable, but we can offer alternatives
        return {
          shouldRetry: false,
          fallbackAction: () => this.suggestPaymentAlternatives(context)
        };

      case 'processing_error':
        // Temporary processing errors can be retried
        return {
          shouldRetry: true,
          delay: this.calculateExponentialBackoff(1)
        };

      default:
        return { shouldRetry: false };
    }
  }

  /**
   * Handle invalid request errors
   */
  private handleInvalidRequestError(error: any, context: StripeErrorContext): {
    shouldRetry: boolean;
    fallbackAction?: () => Promise<any>;
  } {
    const errorCode = error.code;

    // Some invalid request errors can be fixed automatically
    switch (errorCode) {
      case 'parameter_missing':
      case 'parameter_invalid_empty':
        return {
          shouldRetry: false,
          fallbackAction: () => this.fixInvalidParameters(context, error)
        };

      case 'resource_missing':
        return {
          shouldRetry: false,
          fallbackAction: () => this.handleMissingResource(context, error)
        };

      default:
        return { shouldRetry: false };
    }
  }

  /**
   * Execute recovery actions based on strategy
   */
  private async executeRecoveryActions(
    error: any,
    context: StripeErrorContext,
    strategy: any
  ): Promise<void> {
    const errorType = error.type;
    const recoveryAction = this.recoveryActions.get(errorType);

    if (recoveryAction) {
      switch (recoveryAction.type) {
        case 'notify':
          if (this.config.enableNotifications) {
            await this.sendErrorNotification(error, context, recoveryAction.notificationMessage);
          }
          break;

        case 'fallback':
          if (this.config.enableFallbacks && recoveryAction.fallbackAction) {
            try {
              await recoveryAction.fallbackAction();
            } catch (fallbackError) {
              integrationLogger.error(
                this.provider,
                'Fallback action failed',
                fallbackError as Error,
                { operation: context.operation }
              );
            }
          }
          break;
      }
    }
  }

  /**
   * Calculate delay for rate limit errors
   */
  private calculateRateLimitDelay(error: any): number {
    // Stripe rate limit errors often include a retry-after header
    const retryAfter = error.headers?.['retry-after'];
    if (retryAfter) {
      return parseInt(retryAfter) * 1000; // Convert to milliseconds
    }

    // Default rate limit delay with jitter
    return 5000 + Math.random() * 2000; // 5-7 seconds
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateExponentialBackoff(attempt: number): number {
    const delay = this.config.baseRetryDelay * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 1000; // Add jitter to prevent thundering herd
    return Math.min(delay + jitter, 30000); // Cap at 30 seconds
  }

  /**
   * Update error tracking statistics
   */
  private updateErrorTracking(errorKey: string): void {
    const currentCount = this.errorCounts.get(errorKey) || 0;
    this.errorCounts.set(errorKey, currentCount + 1);
    this.lastErrors.set(errorKey, new Date());
  }

  /**
   * Get user-friendly error message
   */
  private getUserFriendlyMessage(error: any, context: StripeErrorContext): string {
    const errorType = error.type;
    const operation = context.operation;

    const messages: Record<string, string> = {
      'StripeCardError': 'There was an issue with your payment method. Please try a different card or contact your bank.',
      'StripeRateLimitError': 'Too many requests. Please wait a moment and try again.',
      'StripeConnectionError': 'Unable to connect to payment processor. Please check your internet connection and try again.',
      'StripeAuthenticationError': 'Payment service authentication failed. Please contact support.',
      'StripePermissionError': 'Payment service permission denied. Please contact support.',
      'StripeInvalidRequestError': 'Invalid payment request. Please check your information and try again.',
      'StripeAPIError': 'Payment service temporarily unavailable. Please try again in a few minutes.'
    };

    const baseMessage = messages[errorType] || 'An unexpected error occurred. Please try again.';
    
    // Add operation-specific context
    switch (operation) {
      case 'createSubscription':
        return `Failed to create subscription: ${baseMessage}`;
      case 'createCheckoutSession':
        return `Failed to create checkout session: ${baseMessage}`;
      case 'createPaymentIntent':
        return `Failed to process payment: ${baseMessage}`;
      default:
        return baseMessage;
    }
  }

  // Recovery action implementations

  private async handleAuthenticationError(context: StripeErrorContext): Promise<void> {
    this.emit('authentication-error', {
      provider: this.provider,
      operation: context.operation,
      message: 'Stripe authentication failed - check API keys'
    });
  }

  private async handlePermissionError(context: StripeErrorContext): Promise<void> {
    this.emit('permission-error', {
      provider: this.provider,
      operation: context.operation,
      message: 'Stripe permission denied - check account permissions'
    });
  }

  private async suggestPaymentAlternatives(context: StripeErrorContext): Promise<void> {
    this.emit('payment-alternatives-suggested', {
      provider: this.provider,
      customerId: context.customerId,
      alternatives: ['different_card', 'bank_transfer', 'paypal']
    });
  }

  private async fixInvalidParameters(context: StripeErrorContext, error: any): Promise<void> {
    integrationLogger.warn(
      this.provider,
      `Invalid parameters for ${context.operation}: ${error.message}`,
      undefined,
      { operation: context.operation }
    );
  }

  private async handleMissingResource(context: StripeErrorContext, error: any): Promise<void> {
    this.emit('resource-missing', {
      provider: this.provider,
      operation: context.operation,
      resourceType: this.extractResourceType(error.message),
      resourceId: this.extractResourceId(error.message)
    });
  }

  private async sendErrorNotification(
    error: any,
    context: StripeErrorContext,
    message?: string
  ): Promise<void> {
    this.emit('error-notification', {
      provider: this.provider,
      errorType: error.type,
      operation: context.operation,
      message: message || error.message,
      context
    });
  }

  /**
   * Setup default recovery actions for common error types
   */
  private setupDefaultRecoveryActions(): void {
    this.recoveryActions.set('StripeAuthenticationError', {
      type: 'notify',
      notificationMessage: 'Stripe authentication failed - check API configuration'
    });

    this.recoveryActions.set('StripeRateLimitError', {
      type: 'retry',
      maxAttempts: 5,
      delay: 5000
    });

    this.recoveryActions.set('StripeCardError', {
      type: 'fallback',
      fallbackAction: async () => {
        // Could implement alternative payment methods
      }
    });

    this.recoveryActions.set('StripeConnectionError', {
      type: 'retry',
      maxAttempts: 3,
      delay: 2000
    });
  }

  /**
   * Get error statistics
   */
  public getErrorStats(): {
    totalErrors: number;
    errorsByType: Record<string, number>;
    recentErrors: Array<{ errorKey: string; count: number; lastOccurred: Date }>;
  } {
    const errorsByType: Record<string, number> = {};
    let totalErrors = 0;

    for (const [errorKey, count] of this.errorCounts.entries()) {
      const errorType = errorKey.split(':')[1] || 'unknown';
      errorsByType[errorType] = (errorsByType[errorType] || 0) + count;
      totalErrors += count;
    }

    const recentErrors = Array.from(this.errorCounts.entries())
      .map(([errorKey, count]) => ({
        errorKey,
        count,
        lastOccurred: this.lastErrors.get(errorKey) || new Date()
      }))
      .sort((a, b) => b.lastOccurred.getTime() - a.lastOccurred.getTime())
      .slice(0, 10);

    return {
      totalErrors,
      errorsByType,
      recentErrors
    };
  }

  /**
   * Clear error statistics
   */
  public clearErrorStats(): void {
    this.errorCounts.clear();
    this.lastErrors.clear();
  }

  // Utility methods
  private extractResourceType(message: string): string {
    const match = message.match(/No such (\w+)/);
    return match ? match[1] : 'unknown';
  }

  private extractResourceId(message: string): string {
    const match = message.match(/: (\w+)/);
    return match ? match[1] : 'unknown';
  }
}

export default StripeErrorHandler;