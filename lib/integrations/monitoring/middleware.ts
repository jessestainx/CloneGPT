import { NextRequest, NextResponse } from 'next/server';
import { monitoringManager } from './MonitoringManager';
import type { IntegrationProvider } from './types';

/**
 * Monitoring middleware for automatic error capture and performance tracking
 */
export class MonitoringMiddleware {
  private static instance: MonitoringMiddleware;
  private initialized = false;

  private constructor() {}

  public static getInstance(): MonitoringMiddleware {
    if (!MonitoringMiddleware.instance) {
      MonitoringMiddleware.instance = new MonitoringMiddleware();
    }
    return MonitoringMiddleware.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      await monitoringManager.initialize();
      this.initialized = true;
    } catch (error) {
      console.error('Failed to initialize monitoring middleware:', error);
    }
  }

  /**
   * Wrap API route handler with monitoring
   */
  withMonitoring<T extends any[], R>(
    handler: (...args: T) => Promise<R>,
    options: {
      name: string;
      provider: IntegrationProvider;
      operation?: string;
      tags?: Record<string, string>;
    }
  ) {
    return async (...args: T): Promise<R> => {
      if (!this.initialized) {
        await this.initialize();
      }

      const transactionId = monitoringManager.startTransaction(
        options.name,
        options.operation || 'api_request',
        options.provider,
        options.tags
      );

      try {
        const result = await handler(...args);
        
        await monitoringManager.finishTransaction(transactionId, 'ok');
        
        return result;
      } catch (error) {
        // Capture error
        await monitoringManager.captureError(
          error instanceof Error ? error : new Error(String(error)),
          options.provider,
          {
            operation: options.operation || 'api_request',
            tags: options.tags,
            level: 'error'
          }
        );

        // Finish transaction with error status
        await monitoringManager.finishTransaction(transactionId, 'internal_error');
        
        throw error;
      }
    };
  }

  /**
   * Next.js API route middleware
   */
  apiRouteMiddleware(
    handler: (req: NextRequest) => Promise<NextResponse>,
    options: {
      name: string;
      provider: IntegrationProvider;
      operation?: string;
      tags?: Record<string, string>;
    }
  ) {
    return async (req: NextRequest): Promise<NextResponse> => {
      if (!this.initialized) {
        await this.initialize();
      }

      const transactionId = monitoringManager.startTransaction(
        options.name,
        options.operation || 'api_request',
        options.provider,
        {
          method: req.method,
          url: req.url,
          ...options.tags
        }
      );

      const startTime = Date.now();

      try {
        const response = await handler(req);
        const duration = Date.now() - startTime;
        
        // Record metrics
        monitoringManager.recordMetric(
          'api_response_time',
          duration,
          options.provider,
          'ms',
          {
            method: req.method,
            status: response.status.toString(),
            ...options.tags
          }
        );

        // Finish transaction
        const status = response.status >= 400 ? 'internal_error' : 'ok';
        await monitoringManager.finishTransaction(transactionId, status, {
          status_code: response.status.toString()
        });
        
        return response;
      } catch (error) {
        const duration = Date.now() - startTime;
        
        // Record error metrics
        monitoringManager.recordMetric(
          'api_response_time',
          duration,
          options.provider,
          'ms',
          {
            method: req.method,
            status: '500',
            error: 'true',
            ...options.tags
          }
        );

        // Capture error
        await monitoringManager.captureError(
          error instanceof Error ? error : new Error(String(error)),
          options.provider,
          {
            operation: options.operation || 'api_request',
            tags: {
              method: req.method,
              url: req.url,
              ...options.tags
            },
            level: 'error'
          }
        );

        // Finish transaction with error
        await monitoringManager.finishTransaction(transactionId, 'internal_error');
        
        // Return error response
        return NextResponse.json({
          success: false,
          error: 'Internal server error',
          details: error instanceof Error ? error.message : 'Unknown error'
        }, { status: 500 });
      }
    };
  }

  /**
   * Generic function wrapper with monitoring
   */
  withErrorCapture<T extends any[], R>(
    fn: (...args: T) => Promise<R>,
    provider: IntegrationProvider,
    operation: string,
    tags?: Record<string, string>
  ) {
    return async (...args: T): Promise<R> => {
      if (!this.initialized) {
        await this.initialize();
      }

      try {
        return await fn(...args);
      } catch (error) {
        await monitoringManager.captureError(
          error instanceof Error ? error : new Error(String(error)),
          provider,
          {
            operation,
            tags,
            level: 'error'
          }
        );
        
        throw error;
      }
    };
  }

  /**
   * Performance tracking decorator
   */
  withPerformanceTracking<T extends any[], R>(
    fn: (...args: T) => Promise<R>,
    name: string,
    provider: IntegrationProvider,
    operation: string,
    tags?: Record<string, string>
  ) {
    return async (...args: T): Promise<R> => {
      if (!this.initialized) {
        await this.initialize();
      }

      const transactionId = monitoringManager.startTransaction(
        name,
        operation,
        provider,
        tags
      );

      const startTime = Date.now();

      try {
        const result = await fn(...args);
        const duration = Date.now() - startTime;
        
        // Record performance metrics
        monitoringManager.recordMetric(
          `${operation}_duration`,
          duration,
          provider,
          'ms',
          tags
        );

        await monitoringManager.finishTransaction(transactionId, 'ok');
        
        return result;
      } catch (error) {
        const duration = Date.now() - startTime;
        
        // Record error metrics
        monitoringManager.recordMetric(
          `${operation}_duration`,
          duration,
          provider,
          'ms',
          {
            error: 'true',
            ...tags
          }
        );

        await monitoringManager.captureError(
          error instanceof Error ? error : new Error(String(error)),
          provider,
          {
            operation,
            tags,
            level: 'error'
          }
        );

        await monitoringManager.finishTransaction(transactionId, 'internal_error');
        
        throw error;
      }
    };
  }

  /**
   * Health check wrapper
   */
  async addHealthCheck(
    name: string,
    provider: IntegrationProvider,
    checkFn: () => Promise<boolean>,
    interval = 60000
  ): Promise<string> {
    if (!this.initialized) {
      await this.initialize();
    }

    return monitoringManager.addHealthCheck(name, provider, checkFn, interval);
  }

  /**
   * Uptime check wrapper
   */
  async addUptimeCheck(
    name: string,
    url: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'HEAD' = 'GET',
    interval = 300000,
    timeout = 30000,
    expectedStatus = [200],
    headers?: Record<string, string>
  ): Promise<string> {
    if (!this.initialized) {
      await this.initialize();
    }

    return monitoringManager.addUptimeCheck(
      name,
      url,
      method,
      interval,
      timeout,
      expectedStatus,
      headers
    );
  }

  /**
   * Manual error capture
   */
  async captureError(
    error: Error,
    provider: IntegrationProvider,
    context?: {
      operation?: string;
      userId?: string;
      tags?: Record<string, string>;
      extra?: Record<string, any>;
      level?: 'error' | 'warning' | 'info' | 'debug';
    }
  ): Promise<string> {
    if (!this.initialized) {
      await this.initialize();
    }

    return monitoringManager.captureError(error, provider, context);
  }

  /**
   * Manual metric recording
   */
  recordMetric(
    name: string,
    value: number,
    provider: IntegrationProvider,
    unit?: string,
    tags?: Record<string, string>
  ): void {
    if (!this.initialized) {
      // Queue metric for later if not initialized
      setTimeout(() => {
        this.recordMetric(name, value, provider, unit, tags);
      }, 1000);
      return;
    }

    monitoringManager.recordMetric(name, value, provider, unit, tags);
  }

  /**
   * Get monitoring status
   */
  getStatus(): {
    initialized: boolean;
    systemHealth?: any;
    errorCount?: number;
    activeTransactions?: number;
  } {
    if (!this.initialized) {
      return { initialized: false };
    }

    try {
      const realTimeMetrics = monitoringManager.getRealTimeMetrics();
      return {
        initialized: true,
        errorCount: realTimeMetrics.then(m => m.errors.total),
        activeTransactions: realTimeMetrics.then(m => m.performance.activeTransactions)
      };
    } catch {
      return { initialized: true };
    }
  }
}

// Export singleton instance
export const monitoringMiddleware = MonitoringMiddleware.getInstance();

// Convenience functions
export const withMonitoring = monitoringMiddleware.withMonitoring.bind(monitoringMiddleware);
export const withErrorCapture = monitoringMiddleware.withErrorCapture.bind(monitoringMiddleware);
export const withPerformanceTracking = monitoringMiddleware.withPerformanceTracking.bind(monitoringMiddleware);
export const apiRouteMiddleware = monitoringMiddleware.apiRouteMiddleware.bind(monitoringMiddleware);
export const captureError = monitoringMiddleware.captureError.bind(monitoringMiddleware);
export const recordMetric = monitoringMiddleware.recordMetric.bind(monitoringMiddleware);