import { EventEmitter } from 'events';
import { isDevelopment, isProduction } from '@/lib/config';
import type {
  IntegrationProvider,
  IntegrationError,
  RequestLog,
  ResponseLog,
  IntegrationEvent
} from '../base/types';

export interface LogEntry {
  id: string;
  timestamp: Date;
  level: 'debug' | 'info' | 'warn' | 'error';
  provider: IntegrationProvider;
  operation?: string;
  message: string;
  data?: any;
  userId?: string;
  requestId?: string;
}

/**
 * Centralized logging for integrations
 * Handles request/response logging, error tracking, and audit trails
 */
export class IntegrationLogger extends EventEmitter {
  private static instance: IntegrationLogger;
  private logs: LogEntry[] = [];
  private requestLogs = new Map<string, RequestLog>();
  private responseLogs = new Map<string, ResponseLog>();
  private readonly MAX_LOGS = 10000;
  private readonly LOG_RETENTION_HOURS = 24;
  private logCleanupInterval: NodeJS.Timeout | null = null;

  private constructor() {
    super();
    this.startLogCleanup();
  }

  public static getInstance(): IntegrationLogger {
    if (!IntegrationLogger.instance) {
      IntegrationLogger.instance = new IntegrationLogger();
    }
    return IntegrationLogger.instance;
  }

  /**
   * Log a debug message
   */
  public debug(
    provider: IntegrationProvider,
    message: string,
    data?: any,
    context?: { operation?: string; userId?: string; requestId?: string }
  ): void {
    this.log('debug', provider, message, data, context);
  }

  /**
   * Log an info message
   */
  public info(
    provider: IntegrationProvider,
    message: string,
    data?: any,
    context?: { operation?: string; userId?: string; requestId?: string }
  ): void {
    this.log('info', provider, message, data, context);
  }

  /**
   * Log a warning message
   */
  public warn(
    provider: IntegrationProvider,
    message: string,
    data?: any,
    context?: { operation?: string; userId?: string; requestId?: string }
  ): void {
    this.log('warn', provider, message, data, context);
  }

  /**
   * Log an error message
   */
  public error(
    provider: IntegrationProvider,
    message: string,
    error?: Error | IntegrationError,
    context?: { operation?: string; userId?: string; requestId?: string }
  ): void {
    const data = error ? {
      name: error.name,
      message: error.message,
      stack: error.stack,
      ...(error instanceof Error && 'provider' in error ? {
        provider: (error as IntegrationError).provider,
        operation: (error as IntegrationError).operation,
        retryable: (error as IntegrationError).retryable,
        statusCode: (error as IntegrationError).statusCode
      } : {})
    } : undefined;

    this.log('error', provider, message, data, context);
  }

  /**
   * Log a request
   */
  public logRequest(
    provider: IntegrationProvider,
    request: Omit<RequestLog, 'id' | 'provider' | 'timestamp'>
  ): string {
    const requestId = this.generateId();
    
    const requestLog: RequestLog = {
      id: requestId,
      provider,
      timestamp: new Date(),
      ...request
    };

    this.requestLogs.set(requestId, requestLog);

    // Log in development
    if (isDevelopment()) {
      console.log(`[${provider}] → ${request.method} ${request.url}`);
    }

    this.emit('request-logged', requestLog);
    
    return requestId;
  }

  /**
   * Log a response
   */
  public logResponse(
    requestId: string,
    response: Omit<ResponseLog, 'requestId' | 'timestamp'>
  ): void {
    const responseLog: ResponseLog = {
      requestId,
      timestamp: new Date(),
      ...response
    };

    this.responseLogs.set(requestId, responseLog);

    const requestLog = this.requestLogs.get(requestId);
    
    // Log in development
    if (isDevelopment() && requestLog) {
      const status = response.error ? 'ERR' : response.status;
      console.log(`[${requestLog.provider}] ← ${status} ${requestLog.method} ${requestLog.url} (${response.latency}ms)`);
    }

    this.emit('response-logged', responseLog);
  }

  /**
   * Log an integration event
   */
  public logEvent(event: Omit<IntegrationEvent, 'id' | 'timestamp'>): void {
    const integrationEvent: IntegrationEvent = {
      id: this.generateId(),
      timestamp: new Date(),
      ...event
    };

    this.info(event.provider, `Event: ${event.type}`, event.data, {
      userId: event.userId
    });

    this.emit('event-logged', integrationEvent);
  }

  /**
   * Get logs for a specific provider
   */
  public getProviderLogs(
    provider: IntegrationProvider,
    options: {
      level?: 'debug' | 'info' | 'warn' | 'error';
      limit?: number;
      since?: Date;
    } = {}
  ): LogEntry[] {
    const { level, limit = 100, since } = options;

    let filtered = this.logs.filter(log => log.provider === provider);

    if (level) {
      filtered = filtered.filter(log => log.level === level);
    }

    if (since) {
      filtered = filtered.filter(log => log.timestamp >= since);
    }

    return filtered
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * Get request/response logs for a provider
   */
  public getRequestLogs(
    provider: IntegrationProvider,
    options: {
      limit?: number;
      since?: Date;
      includeResponses?: boolean;
    } = {}
  ): Array<RequestLog & { response?: ResponseLog }> {
    const { limit = 100, since, includeResponses = true } = options;

    let requests = Array.from(this.requestLogs.values())
      .filter(req => req.provider === provider);

    if (since) {
      requests = requests.filter(req => req.timestamp >= since);
    }

    const result = requests
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit)
      .map(request => {
        const result: RequestLog & { response?: ResponseLog } = { ...request };
        
        if (includeResponses) {
          result.response = this.responseLogs.get(request.id);
        }
        
        return result;
      });

    return result;
  }

  /**
   * Get error logs for a provider
   */
  public getErrorLogs(
    provider: IntegrationProvider,
    options: {
      limit?: number;
      since?: Date;
    } = {}
  ): LogEntry[] {
    return this.getProviderLogs(provider, { ...options, level: 'error' });
  }

  /**
   * Get log statistics
   */
  public getLogStats(provider?: IntegrationProvider): {
    total: number;
    byLevel: Record<string, number>;
    byProvider: Record<string, number>;
    lastHour: number;
    lastDay: number;
  } {
    let logs = this.logs;
    
    if (provider) {
      logs = logs.filter(log => log.provider === provider);
    }

    const now = Date.now();
    const hourAgo = now - 3600000;
    const dayAgo = now - 86400000;

    const byLevel: Record<string, number> = {};
    const byProvider: Record<string, number> = {};
    let lastHour = 0;
    let lastDay = 0;

    for (const log of logs) {
      // Count by level
      byLevel[log.level] = (byLevel[log.level] || 0) + 1;
      
      // Count by provider
      byProvider[log.provider] = (byProvider[log.provider] || 0) + 1;
      
      // Count recent logs
      const logTime = log.timestamp.getTime();
      if (logTime >= hourAgo) lastHour++;
      if (logTime >= dayAgo) lastDay++;
    }

    return {
      total: logs.length,
      byLevel,
      byProvider,
      lastHour,
      lastDay
    };
  }

  /**
   * Clear logs for a provider
   */
  public clearLogs(provider?: IntegrationProvider): void {
    if (provider) {
      this.logs = this.logs.filter(log => log.provider !== provider);
      
      // Clear request/response logs
      for (const [id, request] of this.requestLogs.entries()) {
        if (request.provider === provider) {
          this.requestLogs.delete(id);
          this.responseLogs.delete(id);
        }
      }
    } else {
      this.logs = [];
      this.requestLogs.clear();
      this.responseLogs.clear();
    }

    this.emit('logs-cleared', { provider });
  }

  /**
   * Export logs as JSON
   */
  public exportLogs(
    provider?: IntegrationProvider,
    options: {
      includeRequests?: boolean;
      since?: Date;
    } = {}
  ): string {
    const { includeRequests = false, since } = options;
    
    let logs = this.logs;
    if (provider) {
      logs = logs.filter(log => log.provider === provider);
    }
    if (since) {
      logs = logs.filter(log => log.timestamp >= since);
    }

    const exportData: any = {
      logs,
      exportedAt: new Date(),
      provider,
      stats: this.getLogStats(provider)
    };

    if (includeRequests) {
      exportData.requests = this.getRequestLogs(provider || 'openai', { since });
    }

    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Set log level filter
   */
  public setLogLevel(level: 'debug' | 'info' | 'warn' | 'error'): void {
    // In a real implementation, you'd filter logs based on this level
    this.emit('log-level-changed', { level });
  }

  // Private helper methods

  private log(
    level: 'debug' | 'info' | 'warn' | 'error',
    provider: IntegrationProvider,
    message: string,
    data?: any,
    context?: { operation?: string; userId?: string; requestId?: string }
  ): void {
    const entry: LogEntry = {
      id: this.generateId(),
      timestamp: new Date(),
      level,
      provider,
      operation: context?.operation,
      message,
      data,
      userId: context?.userId,
      requestId: context?.requestId
    };

    this.logs.push(entry);

    // Trim logs if too many
    if (this.logs.length > this.MAX_LOGS) {
      this.logs = this.logs.slice(-this.MAX_LOGS);
    }

    // Console output in development
    if (isDevelopment()) {
      const prefix = `[${provider}]`;
      const contextStr = context?.operation ? ` ${context.operation}` : '';
      
      switch (level) {
        case 'debug':
          console.debug(`${prefix}${contextStr} ${message}`, data || '');
          break;
        case 'info':
          console.info(`${prefix}${contextStr} ${message}`, data || '');
          break;
        case 'warn':
          console.warn(`${prefix}${contextStr} ${message}`, data || '');
          break;
        case 'error':
          console.error(`${prefix}${contextStr} ${message}`, data || '');
          break;
      }
    }

    // Emit log event
    this.emit('log-entry', entry);

    // Send to external logging service in production
    if (isProduction()) {
      this.sendToExternalLogger(entry);
    }
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private startLogCleanup(): void {
    // Clean up old logs every hour
    this.logCleanupInterval = setInterval(() => {
      const cutoff = new Date(Date.now() - (this.LOG_RETENTION_HOURS * 3600000));
      
      // Clean up main logs
      this.logs = this.logs.filter(log => log.timestamp >= cutoff);
      
      // Clean up request/response logs
      for (const [id, request] of this.requestLogs.entries()) {
        if (request.timestamp < cutoff) {
          this.requestLogs.delete(id);
          this.responseLogs.delete(id);
        }
      }
      
      this.emit('logs-cleaned', { cutoff, remaining: this.logs.length });
    }, 3600000); // Every hour
  }

  private async sendToExternalLogger(entry: LogEntry): Promise<void> {
    // In a real implementation, send to external logging service
    // like Datadog, Splunk, CloudWatch, etc.
    try {
      // Example: await externalLogger.send(entry);
    } catch (error) {
      // Don't let logging errors break the application
      console.error('Failed to send log to external service:', error);
    }
  }

  public shutdown(): void {
    if (this.logCleanupInterval) {
      clearInterval(this.logCleanupInterval);
      this.logCleanupInterval = null;
    }
    
    this.removeAllListeners();
  }
}

// Export singleton instance
export const integrationLogger = IntegrationLogger.getInstance();