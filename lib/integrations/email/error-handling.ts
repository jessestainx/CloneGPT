import { EmailResult, EmailData } from './types';

export interface EmailError {
  code: string;
  message: string;
  retryable: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  provider?: string;
  originalError?: Error;
  timestamp: Date;
}

export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number; // milliseconds
  maxDelay: number; // milliseconds
  backoffMultiplier: number;
  retryableErrors: string[];
}

export interface FallbackNotification {
  type: 'in-app' | 'sms' | 'webhook' | 'log';
  enabled: boolean;
  config?: Record<string, any>;
}

export class EmailErrorHandler {
  private retryConfig: RetryConfig = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    backoffMultiplier: 2,
    retryableErrors: [
      'RATE_LIMIT_EXCEEDED',
      'TEMPORARY_FAILURE',
      'NETWORK_ERROR',
      'TIMEOUT',
      'SERVICE_UNAVAILABLE',
      'INTERNAL_SERVER_ERROR',
    ],
  };

  private fallbackNotifications: FallbackNotification[] = [
    { type: 'in-app', enabled: true },
    { type: 'log', enabled: true },
    { type: 'webhook', enabled: false, config: { url: '' } },
    { type: 'sms', enabled: false, config: { provider: '', apiKey: '' } },
  ];

  private errorHistory: EmailError[] = [];

  classifyError(error: Error | string, provider?: string): EmailError {
    const errorMessage = typeof error === 'string' ? error : error.message;
    const originalError = typeof error === 'string' ? undefined : error;

    // Classify common email errors
    let code = 'UNKNOWN_ERROR';
    let retryable = false;
    let severity: EmailError['severity'] = 'medium';

    if (errorMessage.includes('rate limit') || errorMessage.includes('429')) {
      code = 'RATE_LIMIT_EXCEEDED';
      retryable = true;
      severity = 'medium';
    } else if (errorMessage.includes('timeout') || errorMessage.includes('TIMEOUT')) {
      code = 'TIMEOUT';
      retryable = true;
      severity = 'medium';
    } else if (errorMessage.includes('network') || errorMessage.includes('ENOTFOUND')) {
      code = 'NETWORK_ERROR';
      retryable = true;
      severity = 'high';
    } else if (errorMessage.includes('401') || errorMessage.includes('unauthorized')) {
      code = 'AUTHENTICATION_ERROR';
      retryable = false;
      severity = 'critical';
    } else if (errorMessage.includes('403') || errorMessage.includes('forbidden')) {
      code = 'AUTHORIZATION_ERROR';
      retryable = false;
      severity = 'critical';
    } else if (errorMessage.includes('400') || errorMessage.includes('bad request')) {
      code = 'INVALID_REQUEST';
      retryable = false;
      severity = 'high';
    } else if (errorMessage.includes('500') || errorMessage.includes('internal server error')) {
      code = 'INTERNAL_SERVER_ERROR';
      retryable = true;
      severity = 'high';
    } else if (errorMessage.includes('502') || errorMessage.includes('503') || errorMessage.includes('504')) {
      code = 'SERVICE_UNAVAILABLE';
      retryable = true;
      severity = 'medium';
    } else if (errorMessage.includes('invalid email') || errorMessage.includes('malformed')) {
      code = 'INVALID_EMAIL';
      retryable = false;
      severity = 'low';
    } else if (errorMessage.includes('bounce') || errorMessage.includes('rejected')) {
      code = 'EMAIL_BOUNCED';
      retryable = false;
      severity = 'low';
    } else if (errorMessage.includes('spam') || errorMessage.includes('blocked')) {
      code = 'SPAM_DETECTED';
      retryable = false;
      severity = 'medium';
    }

    const emailError: EmailError = {
      code,
      message: errorMessage,
      retryable,
      severity,
      provider,
      originalError,
      timestamp: new Date(),
    };

    this.errorHistory.push(emailError);
    return emailError;
  }

  shouldRetry(error: EmailError, attempt: number): boolean {
    if (attempt >= this.retryConfig.maxAttempts) {
      return false;
    }

    if (!error.retryable) {
      return false;
    }

    return this.retryConfig.retryableErrors.includes(error.code);
  }

  calculateRetryDelay(attempt: number): number {
    const delay = this.retryConfig.baseDelay * Math.pow(this.retryConfig.backoffMultiplier, attempt - 1);
    return Math.min(delay, this.retryConfig.maxDelay);
  }

  async withRetry<T>(
    operation: () => Promise<T>,
    context: { provider?: string; recipient?: string; templateId?: string } = {}
  ): Promise<T> {
    let lastError: EmailError | null = null;

    for (let attempt = 1; attempt <= this.retryConfig.maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        const emailError = this.classifyError(error as Error, context.provider);
        lastError = emailError;

        console.error(`Email operation failed (attempt ${attempt}/${this.retryConfig.maxAttempts}):`, {
          error: emailError,
          context,
        });

        if (!this.shouldRetry(emailError, attempt)) {
          break;
        }

        if (attempt < this.retryConfig.maxAttempts) {
          const delay = this.calculateRetryDelay(attempt);
          console.log(`Retrying email operation in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    // If we get here, all retries failed
    if (lastError) {
      await this.handleFailedEmail(lastError, context);
      throw new Error(`Email operation failed after ${this.retryConfig.maxAttempts} attempts: ${lastError.message}`);
    }

    throw new Error('Email operation failed with unknown error');
  }

  private async handleFailedEmail(
    error: EmailError,
    context: { provider?: string; recipient?: string; templateId?: string }
  ): Promise<void> {
    console.error('Email delivery failed permanently:', { error, context });

    // Trigger fallback notifications
    await this.triggerFallbackNotifications(error, context);

    // Log for monitoring
    await this.logEmailFailure(error, context);

    // Update error statistics
    this.updateErrorStatistics(error);
  }

  private async triggerFallbackNotifications(
    error: EmailError,
    context: { provider?: string; recipient?: string; templateId?: string }
  ): Promise<void> {
    for (const fallback of this.fallbackNotifications) {
      if (!fallback.enabled) continue;

      try {
        switch (fallback.type) {
          case 'in-app':
            await this.sendInAppNotification(error, context);
            break;
          case 'sms':
            await this.sendSMSFallback(error, context, fallback.config);
            break;
          case 'webhook':
            await this.sendWebhookNotification(error, context, fallback.config);
            break;
          case 'log':
            await this.logFallbackNotification(error, context);
            break;
        }
      } catch (fallbackError) {
        console.error(`Fallback notification failed (${fallback.type}):`, fallbackError);
      }
    }
  }

  private async sendInAppNotification(
    error: EmailError,
    context: { provider?: string; recipient?: string; templateId?: string }
  ): Promise<void> {
    // In a real implementation, this would create an in-app notification
    // For now, we'll just log it
    console.log('📱 In-app notification created for email failure:', {
      recipient: context.recipient,
      templateId: context.templateId,
      error: error.message,
      timestamp: new Date(),
    });
  }

  private async sendSMSFallback(
    error: EmailError,
    context: { provider?: string; recipient?: string; templateId?: string },
    config?: Record<string, any>
  ): Promise<void> {
    // In a real implementation, this would send an SMS notification
    // For now, we'll just log it
    console.log('📱 SMS fallback notification (mock):', {
      recipient: context.recipient,
      message: `Email delivery failed for ${context.templateId}. Please check your account.`,
      error: error.code,
    });
  }

  private async sendWebhookNotification(
    error: EmailError,
    context: { provider?: string; recipient?: string; templateId?: string },
    config?: Record<string, any>
  ): Promise<void> {
    if (!config?.url) {
      console.warn('Webhook URL not configured for email failure notifications');
      return;
    }

    try {
      const payload = {
        event: 'email.delivery.failed',
        timestamp: new Date().toISOString(),
        data: {
          error,
          context,
        },
      };

      const response = await fetch(config.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'CloneGPT-Email-Service/1.0',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Webhook request failed: ${response.status}`);
      }

      console.log('🔗 Webhook notification sent for email failure');
    } catch (webhookError) {
      console.error('Failed to send webhook notification:', webhookError);
    }
  }

  private async logFallbackNotification(
    error: EmailError,
    context: { provider?: string; recipient?: string; templateId?: string }
  ): Promise<void> {
    console.log('📝 Email failure logged:', {
      timestamp: new Date().toISOString(),
      error: {
        code: error.code,
        message: error.message,
        severity: error.severity,
        provider: error.provider,
      },
      context,
      fallbackTriggered: true,
    });
  }

  private async logEmailFailure(
    error: EmailError,
    context: { provider?: string; recipient?: string; templateId?: string }
  ): Promise<void> {
    // In a real implementation, this would log to a monitoring service
    console.error('📧 Email delivery failure logged:', {
      timestamp: new Date().toISOString(),
      error,
      context,
      retryAttempts: this.retryConfig.maxAttempts,
    });
  }

  private updateErrorStatistics(error: EmailError): void {
    // Keep only recent errors (last 24 hours)
    const oneDayAgo = new Date();
    oneDayAgo.setHours(oneDayAgo.getHours() - 24);
    
    this.errorHistory = this.errorHistory.filter(e => e.timestamp >= oneDayAgo);
  }

  // Configuration methods
  updateRetryConfig(config: Partial<RetryConfig>): void {
    this.retryConfig = { ...this.retryConfig, ...config };
  }

  updateFallbackNotifications(notifications: FallbackNotification[]): void {
    this.fallbackNotifications = notifications;
  }

  // Analytics and monitoring
  getErrorStatistics(timeRange?: { from: Date; to: Date }): {
    totalErrors: number;
    errorsByCode: Record<string, number>;
    errorsByProvider: Record<string, number>;
    errorsBySeverity: Record<string, number>;
    retryableErrors: number;
    nonRetryableErrors: number;
  } {
    let errors = this.errorHistory;

    if (timeRange) {
      errors = errors.filter(e => e.timestamp >= timeRange.from && e.timestamp <= timeRange.to);
    }

    const stats = {
      totalErrors: errors.length,
      errorsByCode: {} as Record<string, number>,
      errorsByProvider: {} as Record<string, number>,
      errorsBySeverity: {} as Record<string, number>,
      retryableErrors: 0,
      nonRetryableErrors: 0,
    };

    errors.forEach(error => {
      // Count by code
      stats.errorsByCode[error.code] = (stats.errorsByCode[error.code] || 0) + 1;

      // Count by provider
      const provider = error.provider || 'unknown';
      stats.errorsByProvider[provider] = (stats.errorsByProvider[provider] || 0) + 1;

      // Count by severity
      stats.errorsBySeverity[error.severity] = (stats.errorsBySeverity[error.severity] || 0) + 1;

      // Count retryable vs non-retryable
      if (error.retryable) {
        stats.retryableErrors++;
      } else {
        stats.nonRetryableErrors++;
      }
    });

    return stats;
  }

  getRecentErrors(limit: number = 10): EmailError[] {
    return this.errorHistory
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  clearErrorHistory(): void {
    this.errorHistory = [];
  }

  // Health check methods
  isHealthy(): boolean {
    const recentErrors = this.getRecentErrors(10);
    const criticalErrors = recentErrors.filter(e => e.severity === 'critical');
    
    // Consider unhealthy if more than 3 critical errors in recent history
    return criticalErrors.length <= 3;
  }

  getHealthStatus(): {
    healthy: boolean;
    issues: string[];
    recommendations: string[];
  } {
    const stats = this.getErrorStatistics();
    const recentErrors = this.getRecentErrors(10);
    
    const issues: string[] = [];
    const recommendations: string[] = [];

    // Check for high error rates
    if (stats.totalErrors > 50) {
      issues.push('High error rate detected');
      recommendations.push('Review email configuration and provider status');
    }

    // Check for critical errors
    const criticalErrors = recentErrors.filter(e => e.severity === 'critical');
    if (criticalErrors.length > 0) {
      issues.push(`${criticalErrors.length} critical errors detected`);
      recommendations.push('Check API keys and authentication settings');
    }

    // Check for authentication errors
    const authErrors = recentErrors.filter(e => e.code === 'AUTHENTICATION_ERROR');
    if (authErrors.length > 0) {
      issues.push('Authentication errors detected');
      recommendations.push('Verify email provider API keys');
    }

    // Check for rate limiting
    const rateLimitErrors = recentErrors.filter(e => e.code === 'RATE_LIMIT_EXCEEDED');
    if (rateLimitErrors.length > 3) {
      issues.push('Frequent rate limiting detected');
      recommendations.push('Consider upgrading email provider plan or implementing better rate limiting');
    }

    return {
      healthy: issues.length === 0,
      issues,
      recommendations,
    };
  }
}

// Singleton instance
let errorHandlerInstance: EmailErrorHandler | null = null;

export function getEmailErrorHandler(): EmailErrorHandler {
  if (!errorHandlerInstance) {
    errorHandlerInstance = new EmailErrorHandler();
  }
  return errorHandlerInstance;
}

// Export for convenience
export const emailErrorHandler = getEmailErrorHandler();