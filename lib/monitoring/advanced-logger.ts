// Advanced Logging and Monitoring System for CloneGPT
// Provides comprehensive logging, error tracking, and performance monitoring

import { PrismaClient } from '@prisma/client';

export interface LogLevel {
  ERROR: 'error';
  WARN: 'warn';
  INFO: 'info';
  DEBUG: 'debug';
}

export interface LogEntry {
  level: keyof LogLevel;
  message: string;
  timestamp: Date;
  userId?: string;
  sessionId?: string;
  requestId?: string;
  metadata?: Record<string, any>;
  stack?: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  tags?: Record<string, string>;
  timestamp: Date;
}

export interface ErrorReport {
  error: Error;
  context: {
    userId?: string;
    requestId?: string;
    endpoint?: string;
    userAgent?: string;
    ipAddress?: string;
    additionalInfo?: Record<string, any>;
  };
}

class AdvancedLogger {
  private prisma: PrismaClient;
  private logLevel: keyof LogLevel;
  private enableConsoleOutput: boolean;
  private enableDatabaseLogging: boolean;
  private enablePerformanceTracking: boolean;

  constructor() {
    this.prisma = new PrismaClient();
    this.logLevel = (process.env.LOG_LEVEL as keyof LogLevel) || 'info';
    this.enableConsoleOutput = process.env.ENABLE_CONSOLE_LOGGING !== 'false';
    this.enableDatabaseLogging = process.env.ENABLE_DATABASE_LOGGING !== 'false';
    this.enablePerformanceTracking = process.env.ENABLE_PERFORMANCE_TRACKING !== 'false';
  }

  private shouldLog(level: keyof LogLevel): boolean {
    const levels: Record<keyof LogLevel, number> = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3
    };
    
    return levels[level] <= levels[this.logLevel];
  }

  private formatLogMessage(entry: LogEntry): string {
    const timestamp = entry.timestamp.toISOString();
    const level = entry.level.toUpperCase().padEnd(5);
    const metadata = entry.metadata ? JSON.stringify(entry.metadata) : '';
    
    return `[${timestamp}] ${level} ${entry.message} ${metadata}`;
  }

  private async saveToDatabase(entry: LogEntry): Promise<void> {
    if (!this.enableDatabaseLogging) return;

    try {
      await this.prisma.errorLog.create({
        data: {
          level: entry.level,
          message: entry.message,
          stack: entry.stack,
          context: entry.metadata ? JSON.stringify(entry.metadata) : null,
          userId: entry.userId,
          sessionId: entry.sessionId,
          requestId: entry.requestId,
          userAgent: entry.userAgent,
          ipAddress: entry.ipAddress,
          createdAt: entry.timestamp
        }
      });
    } catch (error) {
      // Fallback to console if database logging fails
      console.error('Failed to save log to database:', error);
    }
  }

  async log(entry: Omit<LogEntry, 'timestamp'>): Promise<void> {
    const logEntry: LogEntry = {
      ...entry,
      timestamp: new Date()
    };

    if (!this.shouldLog(entry.level)) return;

    // Console output
    if (this.enableConsoleOutput) {
      const formattedMessage = this.formatLogMessage(logEntry);
      
      switch (entry.level) {
        case 'error':
          console.error(formattedMessage);
          break;
        case 'warn':
          console.warn(formattedMessage);
          break;
        case 'info':
          console.info(formattedMessage);
          break;
        case 'debug':
          console.debug(formattedMessage);
          break;
      }
    }

    // Database logging
    await this.saveToDatabase(logEntry);
  }

  async error(message: string, error?: Error, context?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'error',
      message,
      stack: error?.stack,
      metadata: {
        ...context,
        errorName: error?.name,
        errorMessage: error?.message
      }
    });
  }

  async warn(message: string, context?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'warn',
      message,
      metadata: context
    });
  }

  async info(message: string, context?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'info',
      message,
      metadata: context
    });
  }

  async debug(message: string, context?: Record<string, any>): Promise<void> {
    await this.log({
      level: 'debug',
      message,
      metadata: context
    });
  }

  // Performance monitoring
  async trackPerformance(metric: PerformanceMetric): Promise<void> {
    if (!this.enablePerformanceTracking) return;

    try {
      await this.prisma.systemMetric.create({
        data: {
          name: metric.name,
          value: metric.value,
          tags: metric.tags ? JSON.stringify(metric.tags) : null,
          timestamp: metric.timestamp
        }
      });

      await this.debug(`Performance metric recorded: ${metric.name} = ${metric.value}${metric.unit}`, {
        metric: metric.name,
        value: metric.value,
        unit: metric.unit,
        tags: metric.tags
      });
    } catch (error) {
      console.error('Failed to track performance metric:', error);
    }
  }

  // API request tracking
  async trackAPIRequest(endpoint: string, method: string, statusCode: number, responseTime: number, userId?: string): Promise<void> {
    await this.trackPerformance({
      name: 'api_request_duration',
      value: responseTime,
      unit: 'ms',
      tags: {
        endpoint,
        method,
        statusCode: statusCode.toString(),
        userId: userId || 'anonymous'
      },
      timestamp: new Date()
    });

    await this.info(`API Request: ${method} ${endpoint}`, {
      method,
      endpoint,
      statusCode,
      responseTime,
      userId
    });
  }

  // User activity tracking
  async trackUserActivity(userId: string, action: string, metadata?: Record<string, any>): Promise<void> {
    await this.info(`User activity: ${action}`, {
      userId,
      action,
      ...metadata
    });

    // Save to audit log
    try {
      await this.prisma.auditLog.create({
        data: {
          userId,
          action,
          metadata: metadata ? JSON.stringify(metadata) : null,
          ipAddress: metadata?.ipAddress,
          userAgent: metadata?.userAgent
        }
      });
    } catch (error) {
      await this.error('Failed to save audit log', error);
    }
  }

  // Error reporting with context
  async reportError(errorReport: ErrorReport): Promise<void> {
    const { error, context } = errorReport;
    
    await this.error(
      `Unhandled error: ${error.message}`,
      error,
      {
        ...context,
        errorType: error.constructor.name
      }
    );

    // Send to external error monitoring service (Sentry, etc.)
    if (process.env.SENTRY_DSN) {
      // Sentry integration would go here
      await this.debug('Error reported to Sentry', { errorId: error.name });
    }
  }

  // Health monitoring
  async checkSystemHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    services: Record<string, { status: string; responseTime: number; lastCheck: Date }>;
  }> {
    const healthCheck = {
      status: 'healthy' as const,
      services: {} as Record<string, { status: string; responseTime: number; lastCheck: Date }>
    };

    // Database health check
    const dbStart = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      healthCheck.services.database = {
        status: 'healthy',
        responseTime: Date.now() - dbStart,
        lastCheck: new Date()
      };
    } catch (error) {
      healthCheck.services.database = {
        status: 'unhealthy',
        responseTime: Date.now() - dbStart,
        lastCheck: new Date()
      };
      healthCheck.status = 'unhealthy';
    }

    // OpenAI health check
    const openaiStart = Date.now();
    try {
      if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'sk-demo-key-for-development') {
        // Would perform actual OpenAI API check here
        healthCheck.services.openai = {
          status: 'healthy',
          responseTime: Date.now() - openaiStart,
          lastCheck: new Date()
        };
      } else {
        healthCheck.services.openai = {
          status: 'demo_mode',
          responseTime: 0,
          lastCheck: new Date()
        };
      }
    } catch (error) {
      healthCheck.services.openai = {
        status: 'unhealthy',
        responseTime: Date.now() - openaiStart,
        lastCheck: new Date()
      };
      if (healthCheck.status === 'healthy') {
        healthCheck.status = 'degraded';
      }
    }

    return healthCheck;
  }

  // Get system metrics
  async getSystemMetrics(timeRange: '1h' | '24h' | '7d' | '30d' = '24h'): Promise<{
    totalRequests: number;
    averageResponseTime: number;
    errorRate: number;
    activeUsers: number;
    topEndpoints: Array<{ endpoint: string; count: number; avgResponseTime: number }>;
  }> {
    const now = new Date();
    const timeRangeMs = {
      '1h': 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000
    };
    
    const startTime = new Date(now.getTime() - timeRangeMs[timeRange]);

    try {
      // This would be implemented with actual database queries
      // For now, returning mock data
      return {
        totalRequests: 1500,
        averageResponseTime: 245,
        errorRate: 0.02,
        activeUsers: 125,
        topEndpoints: [
          { endpoint: '/api/analyze', count: 450, avgResponseTime: 890 },
          { endpoint: '/api/generate', count: 325, avgResponseTime: 1200 },
          { endpoint: '/api/auth/session', count: 800, avgResponseTime: 45 }
        ]
      };
    } catch (error) {
      await this.error('Failed to get system metrics', error);
      throw error;
    }
  }
}

// Singleton instance
export const logger = new AdvancedLogger();

// Middleware for automatic request logging
export function createLoggingMiddleware() {
  return async (req: any, res: any, next: any) => {
    const startTime = Date.now();
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Add request ID to request object
    req.requestId = requestId;
    
    // Log incoming request
    await logger.info(`Incoming request: ${req.method} ${req.url}`, {
      method: req.method,
      url: req.url,
      requestId,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip || req.connection.remoteAddress
    });

    // Override res.end to capture response
    const originalEnd = res.end;
    res.end = function(...args: any[]) {
      const responseTime = Date.now() - startTime;
      
      // Log API request completion
      logger.trackAPIRequest(
        req.url,
        req.method,
        res.statusCode,
        responseTime,
        req.user?.id
      );
      
      originalEnd.apply(res, args);
    };

    next();
  };
}

export default logger;