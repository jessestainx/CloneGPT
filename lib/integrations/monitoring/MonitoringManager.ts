import { EventEmitter } from 'events';
import type {
  MonitoringConfig,
  ErrorEvent,
  PerformanceTransaction,
  CustomMetric,
  Alert,
  AlertRule,
  UptimeCheck,
  HealthCheck,
  SystemHealth,
  MonitoringDashboard,
  RealTimeMetrics,
  IntegrationProvider
} from './types';
import { MonitoringService } from './service';
import { MonitoringMock } from './mock';
import { MonitoringFactory } from './factory';
import { AlertManager, alertManager } from './alerting';
import { integrationLogger } from './IntegrationLogger';
import { metricsCollector } from './MetricsCollector';

/**
 * Central monitoring manager that coordinates all monitoring services
 * Provides a unified interface for error tracking, performance monitoring, and alerting
 */
export class MonitoringManager extends EventEmitter {
  private static instance: MonitoringManager;
  private services = new Map<IntegrationProvider, MonitoringService | MonitoringMock>();
  private globalConfig: Partial<MonitoringConfig> = {};
  private isInitialized = false;
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private uptimeCheckInterval: NodeJS.Timeout | null = null;
  private readonly HEALTH_CHECK_INTERVAL = 60000; // 1 minute
  private readonly UPTIME_CHECK_INTERVAL = 300000; // 5 minutes

  private constructor() {
    super();
  }

  public static getInstance(): MonitoringManager {
    if (!MonitoringManager.instance) {
      MonitoringManager.instance = new MonitoringManager();
    }
    return MonitoringManager.instance;
  }

  /**
   * Initialize the monitoring manager
   */
  public async initialize(config?: Partial<MonitoringConfig>): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    this.globalConfig = config || {};

    try {
      // Initialize alert manager
      await alertManager.initialize();

      // Setup global error handlers
      this.setupGlobalErrorHandlers();

      // Start health monitoring
      this.startHealthMonitoring();

      // Start uptime monitoring
      this.startUptimeMonitoring();

      this.isInitialized = true;
      
      integrationLogger.info('monitoring', 'Monitoring manager initialized');
      this.emit('initialized');
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to initialize monitoring manager', error);
      throw error;
    }
  }

  /**
   * Shutdown the monitoring manager
   */
  public async shutdown(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    try {
      // Shutdown all services
      for (const service of this.services.values()) {
        await service.shutdown();
      }

      // Shutdown alert manager
      await alertManager.shutdown();

      // Stop monitoring intervals
      if (this.healthCheckInterval) {
        clearInterval(this.healthCheckInterval);
        this.healthCheckInterval = null;
      }

      if (this.uptimeCheckInterval) {
        clearInterval(this.uptimeCheckInterval);
        this.uptimeCheckInterval = null;
      }

      // Shutdown logger and metrics collector
      integrationLogger.shutdown();
      metricsCollector.shutdown();

      this.services.clear();
      this.isInitialized = false;

      integrationLogger.info('monitoring', 'Monitoring manager shutdown');
      this.emit('shutdown');
    } catch (error) {
      integrationLogger.error('monitoring', 'Error during monitoring manager shutdown', error);
    }
  }

  /**
   * Register a monitoring service for a provider
   */
  public async registerService(
    provider: IntegrationProvider,
    config: MonitoringConfig
  ): Promise<void> {
    try {
      const service = MonitoringFactory.create({
        ...this.globalConfig,
        ...config,
        provider
      });

      await service.initialize(config);
      this.services.set(provider, service);

      // Forward events from the service
      service.on('error-captured', (data) => this.emit('error-captured', { provider, ...data }));
      service.on('transaction-captured', (data) => this.emit('transaction-captured', { provider, ...data }));
      service.on('metric-captured', (data) => this.emit('metric-captured', { provider, ...data }));
      service.on('alert-triggered', (data) => this.emit('alert-triggered', { provider, ...data }));

      integrationLogger.info('monitoring', `Monitoring service registered for ${provider}`);
      this.emit('service-registered', { provider, service });
    } catch (error) {
      integrationLogger.error('monitoring', `Failed to register monitoring service for ${provider}`, error);
      throw error;
    }
  }

  /**
   * Unregister a monitoring service
   */
  public async unregisterService(provider: IntegrationProvider): Promise<void> {
    const service = this.services.get(provider);
    
    if (service) {
      await service.shutdown();
      this.services.delete(provider);
      
      integrationLogger.info('monitoring', `Monitoring service unregistered for ${provider}`);
      this.emit('service-unregistered', { provider });
    }
  }

  /**
   * Get a monitoring service for a provider
   */
  public getService(provider: IntegrationProvider): MonitoringService | MonitoringMock | undefined {
    return this.services.get(provider);
  }

  /**
   * Get all registered services
   */
  public getServices(): Map<IntegrationProvider, MonitoringService | MonitoringMock> {
    return new Map(this.services);
  }

  /**
   * Capture an error across all services or a specific provider
   */
  public async captureError(
    error: Error,
    context?: {
      provider?: IntegrationProvider;
      userId?: string;
      tags?: Record<string, string>;
      extra?: Record<string, any>;
      level?: 'error' | 'warning' | 'info' | 'debug';
    }
  ): Promise<string[]> {
    const results: string[] = [];

    if (context?.provider) {
      // Capture for specific provider
      const service = this.services.get(context.provider);
      if (service) {
        const result = await service.captureError(error, context);
        if (result.success && result.data?.id) {
          results.push(result.data.id);
        }
      }
    } else {
      // Capture for all services
      for (const [provider, service] of this.services.entries()) {
        try {
          const result = await service.captureError(error, { ...context, provider });
          if (result.success && result.data?.id) {
            results.push(result.data.id);
          }
        } catch (err) {
          integrationLogger.error('monitoring', `Failed to capture error for ${provider}`, err);
        }
      }
    }

    // Log the error
    integrationLogger.error(
      context?.provider || 'global',
      error.message,
      error,
      { userId: context?.userId }
    );

    // Record metrics
    metricsCollector.recordError(
      context?.provider || 'global',
      error.message,
      'captureError',
      error.name
    );

    this.emit('error-captured-global', { error, context, results });

    return results;
  }

  /**
   * Capture a performance transaction
   */
  public async captureTransaction(
    provider: IntegrationProvider,
    params: {
      name: string;
      operation: string;
      duration: number;
      status: 'ok' | 'error';
      tags?: Record<string, string>;
    }
  ): Promise<void> {
    const service = this.services.get(provider);
    
    if (service) {
      await service.captureTransaction(params);
    }

    // Record metrics
    metricsCollector.recordRequest(
      provider,
      params.status === 'ok',
      params.duration,
      params.operation
    );

    this.emit('transaction-captured-global', { provider, params });
  }

  /**
   * Capture a custom metric
   */
  public async captureMetric(
    provider: IntegrationProvider,
    params: {
      name: string;
      value: number;
      unit?: string;
      tags?: Record<string, string>;
      timestamp?: Date;
    }
  ): Promise<void> {
    const service = this.services.get(provider);
    
    if (service) {
      await service.captureMetric(params);
    }

    // Record in metrics collector
    metricsCollector.recordMetric(
      params.name,
      provider,
      params.value,
      params.tags,
      params.unit
    );

    this.emit('metric-captured-global', { provider, params });
  }

  /**
   * Start a performance transaction
   */
  public startTransaction(
    provider: IntegrationProvider,
    name: string,
    operation: string,
    tags?: Record<string, string>
  ): string | null {
    const service = this.services.get(provider);
    
    if (service && 'startTransaction' in service) {
      return service.startTransaction(name, operation, tags);
    }

    return null;
  }

  /**
   * Finish a performance transaction
   */
  public async finishTransaction(
    provider: IntegrationProvider,
    transactionId: string,
    status: 'ok' | 'error' = 'ok',
    tags?: Record<string, string>
  ): Promise<void> {
    const service = this.services.get(provider);
    
    if (service && 'finishTransaction' in service) {
      await service.finishTransaction(transactionId, status, tags);
    }
  }

  /**
   * Add a breadcrumb to all services or a specific provider
   */
  public addBreadcrumb(
    breadcrumb: {
      message?: string;
      category?: string;
      level?: 'error' | 'warning' | 'info' | 'debug';
      data?: Record<string, any>;
      type?: 'default' | 'http' | 'navigation' | 'user' | 'error';
    },
    provider?: IntegrationProvider
  ): void {
    if (provider) {
      const service = this.services.get(provider);
      if (service && 'addBreadcrumb' in service) {
        service.addBreadcrumb(breadcrumb);
      }
    } else {
      // Add to all services
      for (const service of this.services.values()) {
        if ('addBreadcrumb' in service) {
          service.addBreadcrumb(breadcrumb);
        }
      }
    }

    this.emit('breadcrumb-added', { breadcrumb, provider });
  }

  /**
   * Get system health across all providers
   */
  public async getSystemHealth(): Promise<SystemHealth> {
    const checks: HealthCheck[] = [];
    
    for (const [provider, service] of this.services.entries()) {
      try {
        if ('getSystemHealth' in service) {
          const providerHealth = await service.getSystemHealth();
          checks.push(...providerHealth.checks);
        } else {
          // Create a basic health check for services without detailed health
          const health = await service.getHealth();
          checks.push({
            id: `${provider}-basic`,
            name: `${provider} Service`,
            provider,
            status: health.status === 'connected' ? 'healthy' : 'unhealthy',
            lastCheck: new Date(),
            responseTime: health.latency,
            message: health.status === 'connected' ? 'Service is operational' : 'Service is not responding',
          });
        }
      } catch (error) {
        checks.push({
          id: `${provider}-error`,
          name: `${provider} Service`,
          provider,
          status: 'unhealthy',
          lastCheck: new Date(),
          message: `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        });
      }
    }

    const summary = {
      total: checks.length,
      healthy: checks.filter(c => c.status === 'healthy').length,
      unhealthy: checks.filter(c => c.status === 'unhealthy').length,
      degraded: checks.filter(c => c.status === 'degraded').length,
      unknown: checks.filter(c => c.status === 'unknown').length,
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
      lastUpdated: new Date(),
    };
  }

  /**
   * Get monitoring dashboard data
   */
  public async getMonitoringDashboard(): Promise<MonitoringDashboard> {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    const oneDayAgo = new Date(now.getTime() - 86400000);

    // Aggregate data from all providers
    let totalErrors = 0;
    let totalRequests = 0;
    let totalLatency = 0;
    let providerCount = 0;
    const errorsByProvider: Record<string, number> = {};
    const alertsByProvider: Record<string, number> = {};

    for (const [provider, service] of this.services.entries()) {
      try {
        const metrics = metricsCollector.getAggregatedMetrics(provider, {
          start: oneDayAgo,
          end: now
        });

        totalErrors += metrics.errors.total;
        totalRequests += metrics.requests.total;
        totalLatency += metrics.latency.avg;
        providerCount++;

        errorsByProvider[provider] = metrics.errors.total;
      } catch (error) {
        integrationLogger.error('monitoring', `Failed to get metrics for ${provider}`, error);
      }
    }

    // Get alerts
    const activeAlerts = await alertManager.getActiveAlerts();
    const recentAlerts = activeAlerts.filter(a => a.triggeredAt >= oneDayAgo);

    for (const alert of activeAlerts) {
      alertsByProvider[alert.provider] = (alertsByProvider[alert.provider] || 0) + 1;
    }

    // Calculate averages
    const averageResponseTime = providerCount > 0 ? totalLatency / providerCount : 0;
    const errorRate = totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;
    const uptime = 99.9; // This would be calculated from actual uptime data

    // Get system health
    const systemHealth = await this.getSystemHealth();

    return {
      overview: {
        totalErrors,
        errorRate,
        averageResponseTime,
        uptime,
        activeAlerts: activeAlerts.length,
      },
      errors: {
        recent: [], // This would be populated from actual error data
        topErrors: [], // This would be calculated from error history
        errorsByProvider: errorsByProvider as Record<IntegrationProvider, number>,
      },
      performance: {
        averageLatency: averageResponseTime,
        p95Latency: averageResponseTime * 1.5, // Mock calculation
        throughput: totalRequests,
        slowestTransactions: [], // This would be populated from transaction data
      },
      alerts: {
        active: activeAlerts,
        recent: recentAlerts,
        alertsByProvider: alertsByProvider as Record<IntegrationProvider, number>,
      },
      uptime: {
        overall: uptime,
        byProvider: Object.fromEntries(
          Array.from(this.services.keys()).map(provider => [provider, uptime])
        ) as Record<IntegrationProvider, number>,
        incidents: [], // This would be populated from incident data
      },
    };
  }

  /**
   * Get real-time metrics
   */
  public async getRealTimeMetrics(): Promise<RealTimeMetrics> {
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);

    const realTimeData = metricsCollector.getRealTimeMetrics();
    const activeAlerts = await alertManager.getActiveAlerts();
    const systemHealth = await this.getSystemHealth();

    // Aggregate across all providers
    let totalErrors = 0;
    let totalRequests = 0;
    let totalLatency = 0;
    let providerCount = 0;

    for (const [provider, data] of Object.entries(realTimeData)) {
      totalErrors += data.errorsPerMinute;
      totalRequests += data.requestsPerMinute;
      totalLatency += data.averageLatency;
      providerCount++;
    }

    return {
      timestamp: now,
      errors: {
        total: totalErrors,
        rate: totalErrors, // per minute
        byProvider: Object.fromEntries(
          Object.entries(realTimeData).map(([provider, data]) => [provider, data.errorsPerMinute])
        ) as Record<IntegrationProvider, number>,
      },
      performance: {
        averageLatency: providerCount > 0 ? totalLatency / providerCount : 0,
        requestsPerMinute: totalRequests,
        activeTransactions: 0, // This would be tracked separately
      },
      alerts: {
        active: activeAlerts.length,
        triggered: activeAlerts.filter(a => a.triggeredAt >= new Date(now.getTime() - 3600000)).length,
      },
      health: {
        healthy: systemHealth.summary.healthy,
        unhealthy: systemHealth.summary.unhealthy,
        degraded: systemHealth.summary.degraded,
      },
    };
  }

  /**
   * Create an alert rule
   */
  public async createAlertRule(rule: Omit<AlertRule, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    return alertManager.createRule(rule);
  }

  /**
   * Get all alert rules
   */
  public async getAlertRules(): Promise<AlertRule[]> {
    return alertManager.getRules();
  }

  /**
   * Get active alerts
   */
  public async getActiveAlerts(): Promise<Alert[]> {
    return alertManager.getActiveAlerts();
  }

  /**
   * Acknowledge an alert
   */
  public async acknowledgeAlert(alertId: string, userId: string): Promise<void> {
    await alertManager.acknowledgeAlert(alertId, userId);
  }

  /**
   * Resolve an alert
   */
  public async resolveAlert(alertId: string, userId: string): Promise<void> {
    await alertManager.resolveAlert(alertId, userId);
  }

  // Private helper methods

  private setupGlobalErrorHandlers(): void {
    if (typeof process !== 'undefined') {
      process.on('uncaughtException', (error) => {
        this.captureError(error, { level: 'error', tags: { type: 'uncaught_exception' } });
      });

      process.on('unhandledRejection', (reason) => {
        const error = reason instanceof Error ? reason : new Error(String(reason));
        this.captureError(error, { level: 'error', tags: { type: 'unhandled_rejection' } });
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('error', (event) => {
        this.captureError(event.error, { level: 'error', tags: { type: 'window_error' } });
      });

      window.addEventListener('unhandledrejection', (event) => {
        const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
        this.captureError(error, { level: 'error', tags: { type: 'unhandled_rejection' } });
      });
    }
  }

  private startHealthMonitoring(): void {
    this.healthCheckInterval = setInterval(async () => {
      try {
        for (const [provider, service] of this.services.entries()) {
          try {
            const health = await service.getHealth();
            metricsCollector.recordHealthCheck(provider, health);
          } catch (error) {
            integrationLogger.error('monitoring', `Health check failed for ${provider}`, error);
          }
        }
      } catch (error) {
        integrationLogger.error('monitoring', 'Health monitoring failed', error);
      }
    }, this.HEALTH_CHECK_INTERVAL);
  }

  private startUptimeMonitoring(): void {
    this.uptimeCheckInterval = setInterval(async () => {
      try {
        // This would perform uptime checks for configured endpoints
        // For now, we'll just emit an event
        this.emit('uptime-check-performed');
      } catch (error) {
        integrationLogger.error('monitoring', 'Uptime monitoring failed', error);
      }
    }, this.UPTIME_CHECK_INTERVAL);
  }
}

// Export singleton instance
export const monitoringManager = MonitoringManager.getInstance();