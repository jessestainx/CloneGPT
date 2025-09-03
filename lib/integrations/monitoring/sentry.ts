import * as Sentry from '@sentry/nextjs';
import { MonitoringService, ErrorReport, PerformanceMetric, CustomMetric } from './types';

export class SentryService implements MonitoringService {
  private dsn: string;
  private environment: string;
  private initialized = false;

  constructor(dsn: string, environment: string = process.env.NODE_ENV || 'development') {
    this.dsn = dsn;
    this.environment = environment;
    this.initialize();
  }

  private initialize(): void {
    if (this.initialized) return;

    try {
      Sentry.init({
        dsn: this.dsn,
        environment: this.environment,
        tracesSampleRate: this.environment === 'production' ? 0.1 : 1.0,
        profilesSampleRate: this.environment === 'production' ? 0.1 : 1.0,
        debug: this.environment === 'development',
        integrations: [
          new Sentry.Integrations.Http({ tracing: true }),
          new Sentry.Integrations.Express({ app: undefined }),
          new Sentry.Integrations.Prisma({ client: undefined }),
        ],
        beforeSend(event) {
          // Filter out non-critical errors in production
          if (event.level === 'info' || event.level === 'debug') {
            return null;
          }
          return event;
        },
        beforeSendTransaction(event) {
          // Sample transactions in production
          if (process.env.NODE_ENV === 'production' && Math.random() > 0.1) {
            return null;
          }
          return event;
        },
      });

      this.initialized = true;
      console.log('✅ Sentry monitoring initialized');
    } catch (error) {
      console.error('❌ Failed to initialize Sentry:', error);
    }
  }

  async reportError(error: ErrorReport): Promise<void> {
    try {
      Sentry.withScope((scope) => {
        // Set context
        if (error.userId) {
          scope.setUser({ id: error.userId });
        }

        if (error.context) {
          scope.setContext('error_context', error.context);
        }

        if (error.tags) {
          Object.entries(error.tags).forEach(([key, value]) => {
            scope.setTag(key, value);
          });
        }

        // Set level
        scope.setLevel(this.mapSeverityToLevel(error.severity));

        // Set fingerprint for grouping
        if (error.fingerprint) {
          scope.setFingerprint(error.fingerprint);
        }

        // Capture exception
        if (error.error instanceof Error) {
          Sentry.captureException(error.error);
        } else {
          Sentry.captureMessage(error.message, error.severity as any);
        }
      });
    } catch (sentryError) {
      console.error('Failed to report error to Sentry:', sentryError);
    }
  }

  async reportPerformance(metric: PerformanceMetric): Promise<void> {
    try {
      // Create a transaction for performance monitoring
      const transaction = Sentry.startTransaction({
        name: metric.name,
        op: metric.operation || 'performance',
        tags: {
          ...metric.tags,
          metric_type: 'performance',
        },
      });

      // Set measurements
      if (metric.value !== undefined) {
        transaction.setMeasurement(metric.name, metric.value, metric.unit || 'millisecond');
      }

      if (metric.measurements) {
        Object.entries(metric.measurements).forEach(([key, value]) => {
          transaction.setMeasurement(key, value, 'millisecond');
        });
      }

      // Set context
      if (metric.context) {
        transaction.setContext('performance_context', metric.context);
      }

      // Finish transaction
      transaction.finish();
    } catch (error) {
      console.error('Failed to report performance to Sentry:', error);
    }
  }

  async reportCustomMetric(metric: CustomMetric): Promise<void> {
    try {
      Sentry.withScope((scope) => {
        // Set tags
        if (metric.tags) {
          Object.entries(metric.tags).forEach(([key, value]) => {
            scope.setTag(key, value);
          });
        }

        // Set context
        scope.setContext('custom_metric', {
          name: metric.name,
          value: metric.value,
          unit: metric.unit,
          timestamp: metric.timestamp,
          ...metric.context,
        });

        // Capture as a message
        Sentry.captureMessage(`Custom metric: ${metric.name}`, 'info');
      });
    } catch (error) {
      console.error('Failed to report custom metric to Sentry:', error);
    }
  }

  async setUserContext(userId: string, properties?: Record<string, any>): Promise<void> {
    try {
      Sentry.setUser({
        id: userId,
        ...properties,
      });
    } catch (error) {
      console.error('Failed to set user context in Sentry:', error);
    }
  }

  async addBreadcrumb(message: string, category?: string, level?: string, data?: Record<string, any>): Promise<void> {
    try {
      Sentry.addBreadcrumb({
        message,
        category: category || 'custom',
        level: (level as any) || 'info',
        data,
        timestamp: Date.now() / 1000,
      });
    } catch (error) {
      console.error('Failed to add breadcrumb to Sentry:', error);
    }
  }

  async startTransaction(name: string, operation?: string): Promise<string> {
    try {
      const transaction = Sentry.startTransaction({
        name,
        op: operation || 'custom',
      });

      return transaction.toTraceparent();
    } catch (error) {
      console.error('Failed to start transaction in Sentry:', error);
      return '';
    }
  }

  async finishTransaction(transactionId: string, status?: string): Promise<void> {
    try {
      // Note: In a real implementation, you'd need to track transactions
      // This is a simplified version
      const activeTransaction = Sentry.getCurrentHub().getScope()?.getTransaction();
      if (activeTransaction) {
        if (status) {
          activeTransaction.setStatus(status as any);
        }
        activeTransaction.finish();
      }
    } catch (error) {
      console.error('Failed to finish transaction in Sentry:', error);
    }
  }

  async testConnection(): Promise<void> {
    try {
      // Test Sentry connection by sending a test message
      Sentry.captureMessage('Sentry connection test', 'info');
      
      // Wait a bit to ensure the message is sent
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      throw new Error(`Sentry connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  private mapSeverityToLevel(severity: string): Sentry.Severity {
    switch (severity.toLowerCase()) {
      case 'critical':
      case 'fatal':
        return 'fatal';
      case 'error':
        return 'error';
      case 'warning':
      case 'warn':
        return 'warning';
      case 'info':
        return 'info';
      case 'debug':
        return 'debug';
      default:
        return 'error';
    }
  }

  // Sentry-specific methods
  async captureException(error: Error, context?: Record<string, any>): Promise<void> {
    try {
      Sentry.withScope((scope) => {
        if (context) {
          scope.setContext('exception_context', context);
        }
        Sentry.captureException(error);
      });
    } catch (sentryError) {
      console.error('Failed to capture exception in Sentry:', sentryError);
    }
  }

  async captureMessage(message: string, level: string = 'info', context?: Record<string, any>): Promise<void> {
    try {
      Sentry.withScope((scope) => {
        if (context) {
          scope.setContext('message_context', context);
        }
        Sentry.captureMessage(message, level as any);
      });
    } catch (error) {
      console.error('Failed to capture message in Sentry:', error);
    }
  }

  async setTag(key: string, value: string): Promise<void> {
    try {
      Sentry.setTag(key, value);
    } catch (error) {
      console.error('Failed to set tag in Sentry:', error);
    }
  }

  async setTags(tags: Record<string, string>): Promise<void> {
    try {
      Sentry.setTags(tags);
    } catch (error) {
      console.error('Failed to set tags in Sentry:', error);
    }
  }

  async setContext(key: string, context: Record<string, any>): Promise<void> {
    try {
      Sentry.setContext(key, context);
    } catch (error) {
      console.error('Failed to set context in Sentry:', error);
    }
  }

  async setLevel(level: string): Promise<void> {
    try {
      Sentry.getCurrentHub().getScope()?.setLevel(level as any);
    } catch (error) {
      console.error('Failed to set level in Sentry:', error);
    }
  }

  async flush(timeout: number = 2000): Promise<boolean> {
    try {
      return await Sentry.flush(timeout);
    } catch (error) {
      console.error('Failed to flush Sentry:', error);
      return false;
    }
  }

  async close(timeout: number = 2000): Promise<boolean> {
    try {
      return await Sentry.close(timeout);
    } catch (error) {
      console.error('Failed to close Sentry:', error);
      return false;
    }
  }

  // Performance monitoring methods
  async startSpan(name: string, operation?: string): Promise<any> {
    try {
      const activeTransaction = Sentry.getCurrentHub().getScope()?.getTransaction();
      if (activeTransaction) {
        return activeTransaction.startChild({
          op: operation || 'custom',
          description: name,
        });
      }
      
      // If no active transaction, start a new one
      return Sentry.startTransaction({
        name,
        op: operation || 'custom',
      });
    } catch (error) {
      console.error('Failed to start span in Sentry:', error);
      return null;
    }
  }

  async finishSpan(span: any, status?: string): Promise<void> {
    try {
      if (span) {
        if (status) {
          span.setStatus(status);
        }
        span.finish();
      }
    } catch (error) {
      console.error('Failed to finish span in Sentry:', error);
    }
  }

  // Integration-specific methods
  async reportIntegrationError(service: string, operation: string, error: Error, context?: Record<string, any>): Promise<void> {
    try {
      await this.reportError({
        message: `Integration error in ${service}`,
        error,
        severity: 'error',
        tags: {
          service,
          operation,
          integration: 'true',
        },
        context: {
          service,
          operation,
          ...context,
        },
        fingerprint: [`integration-error`, service, operation],
      });
    } catch (reportError) {
      console.error('Failed to report integration error to Sentry:', reportError);
    }
  }

  async reportAPIError(endpoint: string, method: string, statusCode: number, error: Error, context?: Record<string, any>): Promise<void> {
    try {
      await this.reportError({
        message: `API error: ${method} ${endpoint}`,
        error,
        severity: statusCode >= 500 ? 'error' : 'warning',
        tags: {
          endpoint,
          method,
          status_code: statusCode.toString(),
          api_error: 'true',
        },
        context: {
          endpoint,
          method,
          statusCode,
          ...context,
        },
        fingerprint: [`api-error`, method, endpoint, statusCode.toString()],
      });
    } catch (reportError) {
      console.error('Failed to report API error to Sentry:', reportError);
    }
  }

  async reportDatabaseError(query: string, error: Error, context?: Record<string, any>): Promise<void> {
    try {
      await this.reportError({
        message: 'Database error',
        error,
        severity: 'error',
        tags: {
          database: 'true',
          query_type: this.extractQueryType(query),
        },
        context: {
          query: query.substring(0, 500), // Limit query length
          ...context,
        },
        fingerprint: [`database-error`, this.extractQueryType(query)],
      });
    } catch (reportError) {
      console.error('Failed to report database error to Sentry:', reportError);
    }
  }

  private extractQueryType(query: string): string {
    const trimmed = query.trim().toLowerCase();
    if (trimmed.startsWith('select')) return 'select';
    if (trimmed.startsWith('insert')) return 'insert';
    if (trimmed.startsWith('update')) return 'update';
    if (trimmed.startsWith('delete')) return 'delete';
    if (trimmed.startsWith('create')) return 'create';
    if (trimmed.startsWith('drop')) return 'drop';
    if (trimmed.startsWith('alter')) return 'alter';
    return 'unknown';
  }
}