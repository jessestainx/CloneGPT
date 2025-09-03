import { EventEmitter } from 'events';
import type {
  IntegrationProvider,
  IntegrationError,
  MonitoringConfig,
  ErrorEvent,
  Alert,
  AlertRule,
  SystemHealth,
  HealthCheck
} from './types';
import { integrationLogger } from './IntegrationLogger';
import { alertManager } from './alerting';
import { errorHandler } from '../errors/ErrorHandler';

/**
 * Enhanced Error Monitoring Service
 * Provides comprehensive error capture, reporting, and alerting
 */
export class ErrorMonitoringService extends EventEmitter {
  private config: MonitoringConfig;
  private errorBuffer: ErrorEvent[] = [];
  private errorStats = new Map<IntegrationProvider, {
    total: number;
    lastHour: number;
    lastDay: number;
    hourlyReset: number;
    dailyReset: number;
    errorRate: number;
    lastError?: Date;
  }>();
  
  private healthChecks = new Map<string, HealthCheck>();
  private systemMetrics = {
    uptime: 0,
    errorRate: 0,
    responseTime: 0,
    memoryUsage: 0,
    cpuUsage: 0
  };

  private monitoringInterval: NodeJS.Timeout | null = null;
  private readonly BUFFER_SIZE = 1000;
  private readonly MONITORING_INTERVAL = 30000; // 30 seconds
  private readonly ERROR_RATE_THRESHOLD = 5; // 5% error rate threshold
  private readonly RESPONSE_TIME_THRESHOLD = 5000; // 5 seconds

  constructor(config: MonitoringConfig) {
    super();
    this.config = config;
    this.setupErrorStatsCleanup();
  }

  async initialize(): Promise<void> {
    try {
      // Initialize alert manager if not already done
      if (!alertManager.listenerCount('alert-triggered')) {
        await alertManager.initialize();
      }

      // Setup default alert rules
      await this.setupDefaultAlertRules();

      // Start monitoring
      this.startMonitoring();

      // Setup error handlers
      this.setupGlobalErrorHandlers();

      integrationLogger.info('monitoring', 'Error monitoring service initialized');
      this.emit('initialized');
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to initialize error monitoring', error);
      throw error;
    }
  }

  async shutdown(): Promise<void> {
    try {
      // Stop monitoring
      if (this.monitoringInterval) {
        clearInterval(this.monitoringInterval);
        this.monitoringInterval = null;
      }

      // Flush any pending errors
      await this.flushErrorBuffer();

      // Shutdown alert manager
      await alertManager.shutdown();

      integrationLogger.info('monitoring', 'Error monitoring service shutdown');
      this.emit('shutdown');
    } catch (error) {
      integrationLogger.error('monitoring', 'Error during shutdown', error);
    }
  }

  /**
   * Capture and process an error
   */
  async captureError(
    error: Error | IntegrationError,
    provider: IntegrationProvider,
    context?: {
      operation?: string;
      userId?: string;
      tags?: Record<string, string>;
      extra?: Record<string, any>;
      level?: 'error' | 'warning' | 'info' | 'debug';
    }
  ): Promise<string> {
    const errorEvent: ErrorEvent = {
      id: this.generateId(),
      timestamp: new Date(),
      level: context?.level || 'error',
      message: error.message,
      error: error instanceof Error ? error : new Error(error.message),
      stack: error.stack,
      fingerprint: this.generateFingerprint(error),
      tags: {
        provider,
        operation: context?.operation || 'unknown',
        ...context?.tags
      },
      extra: context?.extra,
      user: context?.userId ? { id: context.userId } : undefined,
      context: this.getErrorContext()
    };

    // Add to buffer
    this.errorBuffer.push(errorEvent);
    
    // Trim buffer if too large
    if (this.errorBuffer.length > this.BUFFER_SIZE) {
      this.errorBuffer = this.errorBuffer.slice(-this.BUFFER_SIZE);
    }

    // Update error statistics
    this.updateErrorStats(provider, errorEvent);

    // Check for alert conditions
    await this.checkErrorAlerts(provider, errorEvent);

    // Log the error
    integrationLogger.error(provider, error.message, error, {
      errorId: errorEvent.id,
      userId: context?.userId,
      operation: context?.operation
    });

    // Emit event
    this.emit('error-captured', { provider, errorEvent });

    return errorEvent.id;
  }

  /**
   * Get error statistics for a provider
   */
  getErrorStats(provider?: IntegrationProvider): Record<string, any> {
    if (provider) {
      const stats = this.errorStats.get(provider);
      return stats ? {
        provider,
        total: stats.total,
        lastHour: stats.lastHour,
        lastDay: stats.lastDay,
        errorRate: stats.errorRate,
        lastError: stats.lastError
      } : null;
    }

    // Return all provider stats
    const allStats: Record<string, any> = {};
    for (const [prov, stats] of this.errorStats.entries()) {
      allStats[prov] = {
        total: stats.total,
        lastHour: stats.lastHour,
        lastDay: stats.lastDay,
        errorRate: stats.errorRate,
        lastError: stats.lastError
      };
    }
    return allStats;
  }

  /**
   * Get recent errors
   */
  getRecentErrors(limit = 50, provider?: IntegrationProvider): ErrorEvent[] {
    let errors = this.errorBuffer;
    
    if (provider) {
      errors = errors.filter(e => e.tags?.provider === provider);
    }
    
    return errors
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * Get system health status
   */
  async getSystemHealth(): Promise<SystemHealth> {
    const checks = Array.from(this.healthChecks.values());
    
    const summary = {
      total: checks.length,
      healthy: checks.filter(c => c.status === 'healthy').length,
      unhealthy: checks.filter(c => c.status === 'unhealthy').length,
      degraded: checks.filter(c => c.status === 'degraded').length,
      unknown: checks.filter(c => c.status === 'unknown').length
    };

    let overall: 'healthy' | 'unhealthy' | 'degraded' = 'healthy';
    
    if (summary.unhealthy > 0) {
      overall = 'unhealthy';
    } else if (summary.degraded > 0) {
      overall = 'degraded';
    }

    return {
      overall,
      checks,
      summary,
      lastUpdated: new Date()
    };
  }

  /**
   * Add a health check
   */
  async addHealthCheck(
    name: string,
    provider: IntegrationProvider,
    checkFn: () => Promise<boolean>,
    interval = 60000 // 1 minute
  ): Promise<string> {
    const checkId = this.generateId();
    
    const healthCheck: HealthCheck = {
      id: checkId,
      name,
      provider,
      status: 'unknown',
      lastCheck: new Date(),
      tags: { provider }
    };

    this.healthChecks.set(checkId, healthCheck);

    // Start periodic health checking
    const checkInterval = setInterval(async () => {
      try {
        const startTime = Date.now();
        const isHealthy = await checkFn();
        const responseTime = Date.now() - startTime;

        healthCheck.status = isHealthy ? 'healthy' : 'unhealthy';
        healthCheck.lastCheck = new Date();
        healthCheck.responseTime = responseTime;
        healthCheck.message = isHealthy ? 'OK' : 'Health check failed';

        // Check for alerts
        if (!isHealthy) {
          await this.triggerHealthAlert(provider, name, 'Health check failed');
        }

        this.emit('health-check-completed', { checkId, healthCheck });
      } catch (error) {
        healthCheck.status = 'unhealthy';
        healthCheck.lastCheck = new Date();
        healthCheck.message = error instanceof Error ? error.message : 'Unknown error';

        await this.triggerHealthAlert(provider, name, `Health check error: ${healthCheck.message}`);
        
        integrationLogger.error(provider, `Health check failed: ${name}`, error);
      }
    }, interval);

    // Store interval for cleanup
    (healthCheck as any).interval = checkInterval;

    integrationLogger.info('monitoring', `Health check added: ${name}`, { provider, checkId });
    
    return checkId;
  }

  /**
   * Remove a health check
   */
  removeHealthCheck(checkId: string): void {
    const healthCheck = this.healthChecks.get(checkId);
    
    if (healthCheck) {
      // Clear interval
      if ((healthCheck as any).interval) {
        clearInterval((healthCheck as any).interval);
      }
      
      this.healthChecks.delete(checkId);
      
      integrationLogger.info('monitoring', `Health check removed: ${healthCheck.name}`, { 
        provider: healthCheck.provider, 
        checkId 
      });
    }
  }

  /**
   * Get system metrics
   */
  getSystemMetrics(): typeof this.systemMetrics {
    return { ...this.systemMetrics };
  }

  /**
   * Update system metrics
   */
  updateSystemMetrics(metrics: Partial<typeof this.systemMetrics>): void {
    Object.assign(this.systemMetrics, metrics);
    
    // Check for performance alerts
    this.checkPerformanceAlerts(metrics);
  }

  // Private methods

  private async setupDefaultAlertRules(): Promise<void> {
    const defaultRules = [
      {
        name: 'High Error Rate',
        description: 'Triggers when error rate exceeds threshold',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'error_rate' as const,
          metric: 'error_rate',
          operator: 'gt' as const,
          threshold: this.ERROR_RATE_THRESHOLD,
          timeWindow: 5,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 15,
        severity: 'high' as const,
        tags: { category: 'reliability', type: 'error_rate' }
      },
      {
        name: 'Service Unavailable',
        description: 'Triggers when service health checks fail',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'uptime' as const,
          metric: 'uptime',
          operator: 'lt' as const,
          threshold: 95,
          timeWindow: 10,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 5,
        severity: 'critical' as const,
        tags: { category: 'availability', type: 'uptime' }
      },
      {
        name: 'High Response Time',
        description: 'Triggers when response time exceeds threshold',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'latency' as const,
          metric: 'response_time',
          operator: 'gt' as const,
          threshold: this.RESPONSE_TIME_THRESHOLD,
          timeWindow: 5,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 10,
        severity: 'medium' as const,
        tags: { category: 'performance', type: 'latency' }
      }
    ];

    for (const rule of defaultRules) {
      try {
        await alertManager.createRule(rule);
      } catch (error) {
        // Rule might already exist, ignore
        integrationLogger.debug('monitoring', `Alert rule creation skipped: ${rule.name}`, error);
      }
    }
  }

  private startMonitoring(): void {
    this.monitoringInterval = setInterval(async () => {
      try {
        // Update system metrics
        await this.collectSystemMetrics();
        
        // Check error rates
        await this.checkErrorRates();
        
        // Flush error buffer periodically
        if (this.errorBuffer.length > 0) {
          await this.flushErrorBuffer();
        }
        
        this.emit('monitoring-cycle-completed');
      } catch (error) {
        integrationLogger.error('monitoring', 'Monitoring cycle failed', error);
      }
    }, this.MONITORING_INTERVAL);
  }

  private async collectSystemMetrics(): Promise<void> {
    try {
      // Collect basic system metrics
      if (typeof process !== 'undefined') {
        const memUsage = process.memoryUsage();
        this.systemMetrics.memoryUsage = memUsage.heapUsed / memUsage.heapTotal;
        this.systemMetrics.uptime = process.uptime();
      }

      // Calculate error rate
      const now = Date.now();
      const oneHourAgo = now - 3600000;
      const recentErrors = this.errorBuffer.filter(e => e.timestamp.getTime() >= oneHourAgo);
      this.systemMetrics.errorRate = recentErrors.length;

      // Calculate average response time from health checks
      const healthChecks = Array.from(this.healthChecks.values());
      const responseTimes = healthChecks
        .filter(hc => hc.responseTime !== undefined)
        .map(hc => hc.responseTime!);
      
      if (responseTimes.length > 0) {
        this.systemMetrics.responseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      }

      this.emit('metrics-collected', { metrics: this.systemMetrics });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to collect system metrics', error);
    }
  }

  private async checkErrorRates(): Promise<void> {
    for (const [provider, stats] of this.errorStats.entries()) {
      // Calculate error rate (errors per hour)
      const errorRate = stats.lastHour;
      
      if (errorRate > this.ERROR_RATE_THRESHOLD) {
        await this.triggerErrorRateAlert(provider, errorRate);
      }
    }
  }

  private async checkErrorAlerts(provider: IntegrationProvider, errorEvent: ErrorEvent): Promise<void> {
    // Check for critical errors
    if (errorEvent.level === 'error') {
      await this.triggerCriticalErrorAlert(provider, errorEvent);
    }

    // Check for repeated errors
    const recentSimilarErrors = this.errorBuffer.filter(e => 
      e.fingerprint && 
      errorEvent.fingerprint &&
      e.fingerprint.join('|') === errorEvent.fingerprint.join('|') &&
      e.timestamp.getTime() > Date.now() - 300000 // Last 5 minutes
    );

    if (recentSimilarErrors.length >= 5) {
      await this.triggerRepeatedErrorAlert(provider, errorEvent, recentSimilarErrors.length);
    }
  }

  private checkPerformanceAlerts(metrics: Partial<typeof this.systemMetrics>): void {
    // Check memory usage
    if (metrics.memoryUsage && metrics.memoryUsage > 0.9) {
      this.triggerPerformanceAlert('memory', metrics.memoryUsage * 100);
    }

    // Check response time
    if (metrics.responseTime && metrics.responseTime > this.RESPONSE_TIME_THRESHOLD) {
      this.triggerPerformanceAlert('response_time', metrics.responseTime);
    }
  }

  private async triggerErrorRateAlert(provider: IntegrationProvider, errorRate: number): Promise<void> {
    const message = `High error rate detected for ${provider}: ${errorRate} errors/hour`;
    
    try {
      await alertManager.triggerAlert('error-rate-alert', message, {
        provider,
        errorRate,
        threshold: this.ERROR_RATE_THRESHOLD,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger error rate alert', error);
    }
  }

  private async triggerCriticalErrorAlert(provider: IntegrationProvider, errorEvent: ErrorEvent): Promise<void> {
    const message = `Critical error in ${provider}: ${errorEvent.message}`;
    
    try {
      await alertManager.triggerAlert('critical-error-alert', message, {
        provider,
        errorId: errorEvent.id,
        errorMessage: errorEvent.message,
        timestamp: errorEvent.timestamp
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger critical error alert', error);
    }
  }

  private async triggerRepeatedErrorAlert(
    provider: IntegrationProvider, 
    errorEvent: ErrorEvent, 
    count: number
  ): Promise<void> {
    const message = `Repeated error in ${provider}: ${errorEvent.message} (${count} occurrences)`;
    
    try {
      await alertManager.triggerAlert('repeated-error-alert', message, {
        provider,
        errorMessage: errorEvent.message,
        count,
        fingerprint: errorEvent.fingerprint,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger repeated error alert', error);
    }
  }

  private async triggerHealthAlert(
    provider: IntegrationProvider, 
    checkName: string, 
    message: string
  ): Promise<void> {
    try {
      await alertManager.triggerAlert('health-check-alert', message, {
        provider,
        checkName,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger health alert', error);
    }
  }

  private async triggerPerformanceAlert(metric: string, value: number): Promise<void> {
    const message = `Performance alert: ${metric} is ${value}${metric === 'memory' ? '%' : 'ms'}`;
    
    try {
      await alertManager.triggerAlert('performance-alert', message, {
        metric,
        value,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger performance alert', error);
    }
  }

  private updateErrorStats(provider: IntegrationProvider, errorEvent: ErrorEvent): void {
    const stats = this.errorStats.get(provider) || {
      total: 0,
      lastHour: 0,
      lastDay: 0,
      hourlyReset: Date.now() + 3600000,
      dailyReset: Date.now() + 86400000,
      errorRate: 0
    };

    stats.total++;
    stats.lastHour++;
    stats.lastDay++;
    stats.lastError = errorEvent.timestamp;
    stats.errorRate = stats.lastHour; // Simplified error rate calculation

    this.errorStats.set(provider, stats);
  }

  private setupErrorStatsCleanup(): void {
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

  private setupGlobalErrorHandlers(): void {
    if (typeof process !== 'undefined') {
      process.on('uncaughtException', (error) => {
        this.captureError(error, 'openai', { 
          level: 'error', 
          tags: { type: 'uncaught_exception' },
          operation: 'global_error_handler'
        });
      });

      process.on('unhandledRejection', (reason) => {
        const error = reason instanceof Error ? reason : new Error(String(reason));
        this.captureError(error, 'openai', { 
          level: 'error', 
          tags: { type: 'unhandled_rejection' },
          operation: 'global_error_handler'
        });
      });
    }
  }

  private async flushErrorBuffer(): Promise<void> {
    if (this.errorBuffer.length === 0) return;

    const errors = [...this.errorBuffer];
    this.errorBuffer = [];

    // In a real implementation, this would send errors to external monitoring service
    integrationLogger.info('monitoring', `Flushed ${errors.length} errors to monitoring service`);
    
    this.emit('errors-flushed', { count: errors.length });
  }

  private generateFingerprint(error: Error | IntegrationError): string[] {
    return [
      error.name || 'Error',
      error.message.replace(/\d+/g, 'X').replace(/[a-f0-9]{8,}/gi, 'HASH')
    ];
  }

  private getErrorContext(): Record<string, any> {
    const context: Record<string, any> = {};

    if (typeof process !== 'undefined') {
      context.runtime = {
        name: 'node',
        version: process.version,
        platform: process.platform
      };
      
      context.memory = process.memoryUsage();
    }

    if (typeof window !== 'undefined') {
      context.browser = {
        userAgent: navigator.userAgent,
        language: navigator.language
      };
    }

    return context;
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton instance
export const errorMonitoringService = new ErrorMonitoringService({
  provider: 'mock',
  environment: process.env.NODE_ENV || 'development',
  enableErrorTracking: true,
  enableAlerts: true,
  enableDebug: process.env.NODE_ENV === 'development'
});