import { BaseIntegration } from '../base/BaseIntegration';
import type { 
  MonitoringIntegration,
  IntegrationResponse,
  ValidationResult,
  BaseIntegrationConfig
} from '../base/interfaces';
import { MonitoringManager, monitoringManager } from './MonitoringManager';
import type {
  MonitoringConfig,
  ErrorEvent,
  PerformanceTransaction,
  CustomMetric,
  Alert,
  AlertRule,
  UptimeCheck,
  UptimeResult,
  HealthCheck,
  SystemHealth,
  MonitoringDashboard,
  RealTimeMetrics,
  MonitoringResponse,
  Breadcrumb
} from './types';
import { AlertManager } from './alerting';
import { integrationLogger } from './IntegrationLogger';
import { metricsCollector } from './MetricsCollector';

/**
 * Main Monitoring Service Implementation
 * Provides comprehensive error tracking, performance monitoring, and alerting
 */
export class MonitoringService extends BaseIntegration implements MonitoringIntegration {
  private config: MonitoringConfig;
  private alertManager: AlertManager;
  private breadcrumbs: Breadcrumb[] = [];
  private activeTransactions = new Map<string, PerformanceTransaction>();
  private uptimeChecks = new Map<string, UptimeCheck>();
  private healthChecks = new Map<string, HealthCheck>();
  private errorBuffer: ErrorEvent[] = [];
  private metricsBuffer: CustomMetric[] = [];
  private readonly MAX_BREADCRUMBS = 100;
  private readonly MAX_BUFFER_SIZE = 1000;

  constructor(config: MonitoringConfig) {
    super(config.provider, config);
    this.config = config;
    this.alertManager = new AlertManager();
    
    // Setup error handling
    this.setupGlobalErrorHandlers();
  }

  async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.config = config as MonitoringConfig;
    
    try {
      // Initialize provider-specific monitoring
      await this.initializeProvider();
      
      // Initialize alert manager
      await this.alertManager.initialize();
      
      // Start health checks
      this.startHealthChecks();
      
      // Start uptime monitoring
      this.startUptimeMonitoring();

      this.setStatus('connected');
      this.emit('initialized', { provider: this.provider });
    } catch (error) {
      this.setStatus('error');
      throw error;
    }
  }

  async shutdown(): Promise<void> {
    try {
      // Flush any pending events
      await this.flushBuffers();
      
      // Stop health checks
      this.stopHealthChecks();
      
      // Stop uptime monitoring
      this.stopUptimeMonitoring();
      
      // Shutdown alert manager
      await this.alertManager.shutdown();

      this.setStatus('disconnected');
      this.emit('shutdown', { provider: this.provider });
    } catch (error) {
      console.error('Error during monitoring shutdown:', error);
    }
  }

  validateConfig(config: BaseIntegrationConfig): ValidationResult {
    const monitoringConfig = config as MonitoringConfig;
    const errors: Array<{ field: string; message: string }> = [];

    if (!monitoringConfig.provider) {
      errors.push({ field: 'provider', message: 'Monitoring provider is required' });
    }

    if (!monitoringConfig.environment) {
      errors.push({ field: 'environment', message: 'Environment is required' });
    }

    // Provider-specific validation
    switch (monitoringConfig.provider) {
      case 'sentry':
        if (!monitoringConfig.dsn) {
          errors.push({ field: 'dsn', message: 'Sentry DSN is required' });
        }
        break;
      case 'datadog':
        if (!monitoringConfig.apiKey) {
          errors.push({ field: 'apiKey', message: 'Datadog API key is required' });
        }
        break;
      case 'newrelic':
        if (!monitoringConfig.apiKey) {
          errors.push({ field: 'apiKey', message: 'New Relic license key is required' });
        }
        break;
      case 'bugsnag':
        if (!monitoringConfig.apiKey) {
          errors.push({ field: 'apiKey', message: 'Bugsnag API key is required' });
        }
        break;
      case 'rollbar':
        if (!monitoringConfig.apiKey) {
          errors.push({ field: 'apiKey', message: 'Rollbar access token is required' });
        }
        break;
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  protected async performHealthCheck(): Promise<void> {
    // Perform a simple test error capture to verify the service is working
    await this.captureError(new Error('Health check test error'), {
      level: 'info',
      tags: { type: 'health_check' },
    });
  }

  // Monitoring Integration Interface Implementation

  async captureError(error: Error, context?: {
    userId?: string;
    tags?: Record<string, string>;
    extra?: Record<string, any>;
    level?: 'error' | 'warning' | 'info' | 'debug';
  }): Promise<IntegrationResponse<{ id: string }>> {
    return this.executeWithRetry(async () => {
      const errorEvent: ErrorEvent = {
        id: this.generateId(),
        timestamp: new Date(),
        level: context?.level || 'error',
        message: error.message,
        error,
        stack: error.stack,
        fingerprint: this.generateFingerprint(error),
        tags: context?.tags,
        extra: context?.extra,
        user: context?.userId ? { id: context.userId } : undefined,
        breadcrumbs: [...this.breadcrumbs],
        context: this.getErrorContext(),
      };

      // Add to buffer for batch processing
      this.errorBuffer.push(errorEvent);
      
      // Flush if buffer is full
      if (this.errorBuffer.length >= this.MAX_BUFFER_SIZE) {
        await this.flushErrorBuffer();
      }

      // Send immediately for high severity errors
      if (errorEvent.level === 'error') {
        await this.sendError(errorEvent);
      }

      // Log the error
      integrationLogger.error(this.provider, error.message, error, {
        userId: context?.userId,
      });

      // Record metrics
      metricsCollector.recordError(this.provider, error.message, 'captureError', error.name);

      // Check for alert conditions
      await this.checkAlertConditions('error_count', 1);

      this.emit('error-captured', { errorEvent });

      return { id: errorEvent.id };
    }, 'captureError', { error: error.message, context });
  }

  async captureTransaction(params: {
    name: string;
    operation: string;
    duration: number;
    status: 'ok' | 'error';
    tags?: Record<string, string>;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const transaction: PerformanceTransaction = {
        id: this.generateId(),
        name: params.name,
        operation: params.operation,
        startTime: new Date(Date.now() - params.duration),
        endTime: new Date(),
        duration: params.duration,
        status: params.status,
        tags: params.tags,
        spans: [],
      };

      await this.sendTransaction(transaction);

      // Record metrics
      metricsCollector.recordRequest(
        this.provider,
        params.status === 'ok',
        params.duration,
        params.operation
      );

      // Check for alert conditions
      await this.checkAlertConditions('latency', params.duration);

      this.emit('transaction-captured', { transaction });
    }, 'captureTransaction', params);
  }

  async captureMetric(params: {
    name: string;
    value: number;
    unit?: string;
    tags?: Record<string, string>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const metric: CustomMetric = {
        name: params.name,
        value: params.value,
        unit: params.unit,
        tags: params.tags,
        timestamp: params.timestamp || new Date(),
        type: 'gauge', // Default type
      };

      // Add to buffer for batch processing
      this.metricsBuffer.push(metric);
      
      // Flush if buffer is full
      if (this.metricsBuffer.length >= this.MAX_BUFFER_SIZE) {
        await this.flushMetricsBuffer();
      }

      // Record in metrics collector
      metricsCollector.recordMetric(
        params.name,
        this.provider,
        params.value,
        params.tags,
        params.unit
      );

      // Check for alert conditions
      await this.checkAlertConditions('custom_metric', params.value, params.name);

      this.emit('metric-captured', { metric });
    }, 'captureMetric', params);
  }

  // Transaction management
  startTransaction(name: string, operation: string, tags?: Record<string, string>): string {
    const transactionId = this.generateId();
    
    const transaction: PerformanceTransaction = {
      id: transactionId,
      name,
      operation,
      startTime: new Date(),
      status: 'ok',
      tags,
      spans: [],
    };

    this.activeTransactions.set(transactionId, transaction);
    
    this.emit('transaction-started', { transaction });
    
    return transactionId;
  }

  async finishTransaction(
    transactionId: string, 
    status: 'ok' | 'error' = 'ok',
    tags?: Record<string, string>
  ): Promise<void> {
    const transaction = this.activeTransactions.get(transactionId);
    
    if (!transaction) {
      throw new Error(`Transaction ${transactionId} not found`);
    }

    transaction.endTime = new Date();
    transaction.duration = transaction.endTime.getTime() - transaction.startTime.getTime();
    transaction.status = status;
    
    if (tags) {
      transaction.tags = { ...transaction.tags, ...tags };
    }

    await this.sendTransaction(transaction);
    this.activeTransactions.delete(transactionId);
    
    this.emit('transaction-finished', { transaction });
  }

  // Breadcrumb management
  addBreadcrumb(breadcrumb: Omit<Breadcrumb, 'timestamp'>): void {
    const fullBreadcrumb: Breadcrumb = {
      timestamp: new Date(),
      ...breadcrumb,
    };

    this.breadcrumbs.push(fullBreadcrumb);

    // Trim breadcrumbs if too many
    if (this.breadcrumbs.length > this.MAX_BREADCRUMBS) {
      this.breadcrumbs = this.breadcrumbs.slice(-this.MAX_BREADCRUMBS);
    }
  }

  // Alert management
  async createAlertRule(rule: Omit<AlertRule, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    return this.alertManager.createRule(rule);
  }

  async updateAlertRule(ruleId: string, updates: Partial<AlertRule>): Promise<void> {
    await this.alertManager.updateRule(ruleId, updates);
  }

  async deleteAlertRule(ruleId: string): Promise<void> {
    await this.alertManager.deleteRule(ruleId);
  }

  async getAlertRules(): Promise<AlertRule[]> {
    return this.alertManager.getRules();
  }

  async getActiveAlerts(): Promise<Alert[]> {
    return this.alertManager.getActiveAlerts();
  }

  async acknowledgeAlert(alertId: string, userId: string): Promise<void> {
    await this.alertManager.acknowledgeAlert(alertId, userId);
  }

  async resolveAlert(alertId: string, userId: string): Promise<void> {
    await this.alertManager.resolveAlert(alertId, userId);
  }

  // Uptime monitoring
  async createUptimeCheck(check: Omit<UptimeCheck, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const uptimeCheck: UptimeCheck = {
      id: this.generateId(),
      createdAt: new Date(),
      updatedAt: new Date(),
      ...check,
    };

    this.uptimeChecks.set(uptimeCheck.id, uptimeCheck);
    
    this.emit('uptime-check-created', { check: uptimeCheck });
    
    return uptimeCheck.id;
  }

  async updateUptimeCheck(checkId: string, updates: Partial<UptimeCheck>): Promise<void> {
    const check = this.uptimeChecks.get(checkId);
    
    if (!check) {
      throw new Error(`Uptime check ${checkId} not found`);
    }

    Object.assign(check, updates, { updatedAt: new Date() });
    
    this.emit('uptime-check-updated', { check });
  }

  async deleteUptimeCheck(checkId: string): Promise<void> {
    this.uptimeChecks.delete(checkId);
    this.emit('uptime-check-deleted', { checkId });
  }

  async getUptimeChecks(): Promise<UptimeCheck[]> {
    return Array.from(this.uptimeChecks.values());
  }

  // Health checks
  async addHealthCheck(check: Omit<HealthCheck, 'id' | 'lastCheck'>): Promise<string> {
    const healthCheck: HealthCheck = {
      id: this.generateId(),
      lastCheck: new Date(),
      ...check,
    };

    this.healthChecks.set(healthCheck.id, healthCheck);
    
    this.emit('health-check-added', { check: healthCheck });
    
    return healthCheck.id;
  }

  async removeHealthCheck(checkId: string): Promise<void> {
    this.healthChecks.delete(checkId);
    this.emit('health-check-removed', { checkId });
  }

  async getSystemHealth(): Promise<SystemHealth> {
    const checks = Array.from(this.healthChecks.values());
    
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

  // Dashboard data
  async getDashboardData(): Promise<MonitoringDashboard> {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    const oneDayAgo = new Date(now.getTime() - 86400000);

    // Get recent errors
    const recentErrors = this.errorBuffer
      .filter(e => e.timestamp >= oneHourAgo)
      .slice(-10);

    // Get active alerts
    const activeAlerts = await this.getActiveAlerts();

    // Get system health
    const systemHealth = await this.getSystemHealth();

    return {
      overview: {
        totalErrors: this.errorBuffer.length,
        errorRate: this.calculateErrorRate(oneHourAgo, now),
        averageResponseTime: this.calculateAverageResponseTime(),
        uptime: this.calculateUptime(),
        activeAlerts: activeAlerts.length,
      },
      errors: {
        recent: recentErrors,
        topErrors: this.getTopErrors(oneDayAgo, now),
        errorsByProvider: this.getErrorsByProvider(oneDayAgo, now),
      },
      performance: {
        averageLatency: this.calculateAverageResponseTime(),
        p95Latency: this.calculateP95Latency(),
        throughput: this.calculateThroughput(oneHourAgo, now),
        slowestTransactions: this.getSlowestTransactions(oneDayAgo, now),
      },
      alerts: {
        active: activeAlerts,
        recent: await this.getRecentAlerts(oneDayAgo, now),
        alertsByProvider: this.getAlertsByProvider(activeAlerts),
      },
      uptime: {
        overall: this.calculateUptime(),
        byProvider: this.getUptimeByProvider(),
        incidents: this.getRecentIncidents(oneDayAgo, now),
      },
    };
  }

  async getRealTimeMetrics(): Promise<RealTimeMetrics> {
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);

    const recentErrors = this.errorBuffer.filter(e => e.timestamp >= oneMinuteAgo);
    const activeAlerts = await this.getActiveAlerts();
    const systemHealth = await this.getSystemHealth();

    return {
      timestamp: now,
      errors: {
        total: recentErrors.length,
        rate: recentErrors.length, // per minute
        byProvider: this.getErrorsByProvider(oneMinuteAgo, now),
      },
      performance: {
        averageLatency: this.calculateAverageResponseTime(),
        requestsPerMinute: this.calculateThroughput(oneMinuteAgo, now),
        activeTransactions: this.activeTransactions.size,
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

  // Private helper methods

  private async initializeProvider(): Promise<void> {
    switch (this.config.provider) {
      case 'sentry':
        await this.initializeSentry();
        break;
      case 'datadog':
        await this.initializeDatadog();
        break;
      case 'newrelic':
        await this.initializeNewRelic();
        break;
      case 'bugsnag':
        await this.initializeBugsnag();
        break;
      case 'rollbar':
        await this.initializeRollbar();
        break;
      case 'mock':
        // Mock provider - no initialization needed
        break;
      default:
        throw new Error(`Unsupported monitoring provider: ${this.config.provider}`);
    }
  }

  private async initializeSentry(): Promise<void> {
    if (this.config.dsn) {
      const Sentry = await import('@sentry/node');
      
      Sentry.init({
        dsn: this.config.dsn,
        environment: this.config.environment,
        release: this.config.release,
        sampleRate: this.config.sampleRate || 1.0,
        tracesSampleRate: this.config.enablePerformanceMonitoring ? 1.0 : 0,
        beforeSend: this.config.beforeSend,
        beforeSendTransaction: this.config.beforeSendTransaction,
        integrations: [
          new Sentry.Integrations.Http({ tracing: true }),
        ],
      });
    }
  }

  private async initializeDatadog(): Promise<void> {
    if (this.config.apiKey) {
      // Initialize Datadog APM
      const tracer = await import('dd-trace');
      tracer.init({
        service: 'clonegpt',
        env: this.config.environment,
        version: this.config.release,
      });
    }
  }

  private async initializeNewRelic(): Promise<void> {
    if (this.config.apiKey) {
      // New Relic initialization would go here
      // This typically requires setting environment variables
      process.env.NEW_RELIC_LICENSE_KEY = this.config.apiKey;
      process.env.NEW_RELIC_APP_NAME = 'CloneGPT';
      process.env.NEW_RELIC_ENVIRONMENT = this.config.environment;
    }
  }

  private async initializeBugsnag(): Promise<void> {
    if (this.config.apiKey) {
      const Bugsnag = await import('@bugsnag/js');
      
      Bugsnag.start({
        apiKey: this.config.apiKey,
        releaseStage: this.config.environment,
        appVersion: this.config.release,
      });
    }
  }

  private async initializeRollbar(): Promise<void> {
    if (this.config.apiKey) {
      const Rollbar = await import('rollbar');
      
      const rollbar = new Rollbar({
        accessToken: this.config.apiKey,
        environment: this.config.environment,
        codeVersion: this.config.release,
      });
    }
  }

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

  private async sendError(errorEvent: ErrorEvent): Promise<void> {
    switch (this.config.provider) {
      case 'sentry':
        await this.sendSentryError(errorEvent);
        break;
      case 'datadog':
        await this.sendDatadogError(errorEvent);
        break;
      case 'newrelic':
        await this.sendNewRelicError(errorEvent);
        break;
      case 'bugsnag':
        await this.sendBugsnagError(errorEvent);
        break;
      case 'rollbar':
        await this.sendRollbarError(errorEvent);
        break;
      case 'mock':
        await this.sendMockError(errorEvent);
        break;
    }
  }

  private async sendTransaction(transaction: PerformanceTransaction): Promise<void> {
    switch (this.config.provider) {
      case 'sentry':
        await this.sendSentryTransaction(transaction);
        break;
      case 'datadog':
        await this.sendDatadogTransaction(transaction);
        break;
      case 'mock':
        await this.sendMockTransaction(transaction);
        break;
    }
  }

  private async sendSentryError(errorEvent: ErrorEvent): Promise<void> {
    if (typeof window !== 'undefined' || typeof process !== 'undefined') {
      const Sentry = await import('@sentry/node');
      
      Sentry.withScope((scope) => {
        if (errorEvent.user) {
          scope.setUser(errorEvent.user);
        }
        
        if (errorEvent.tags) {
          scope.setTags(errorEvent.tags);
        }
        
        if (errorEvent.extra) {
          scope.setExtras(errorEvent.extra);
        }
        
        scope.setLevel(errorEvent.level as any);
        
        Sentry.captureException(errorEvent.error || new Error(errorEvent.message));
      });
    }
  }

  private async sendSentryTransaction(transaction: PerformanceTransaction): Promise<void> {
    if (typeof window !== 'undefined' || typeof process !== 'undefined') {
      const Sentry = await import('@sentry/node');
      
      const sentryTransaction = Sentry.startTransaction({
        name: transaction.name,
        op: transaction.operation,
      });
      
      if (transaction.tags) {
        sentryTransaction.setTags(transaction.tags);
      }
      
      if (transaction.data) {
        sentryTransaction.setData(transaction.data);
      }
      
      sentryTransaction.setStatus(transaction.status);
      sentryTransaction.finish();
    }
  }

  private async sendDatadogError(errorEvent: ErrorEvent): Promise<void> {
    // Datadog error sending implementation
    console.log('Datadog Error:', errorEvent);
  }

  private async sendDatadogTransaction(transaction: PerformanceTransaction): Promise<void> {
    // Datadog transaction sending implementation
    console.log('Datadog Transaction:', transaction);
  }

  private async sendNewRelicError(errorEvent: ErrorEvent): Promise<void> {
    // New Relic error sending implementation
    console.log('New Relic Error:', errorEvent);
  }

  private async sendBugsnagError(errorEvent: ErrorEvent): Promise<void> {
    if (typeof window !== 'undefined') {
      const Bugsnag = await import('@bugsnag/js');
      
      Bugsnag.notify(errorEvent.error || new Error(errorEvent.message), (event) => {
        if (errorEvent.user) {
          event.setUser(errorEvent.user.id, errorEvent.user.email, errorEvent.user.username);
        }
        
        if (errorEvent.tags) {
          event.addMetadata('tags', errorEvent.tags);
        }
        
        if (errorEvent.extra) {
          event.addMetadata('extra', errorEvent.extra);
        }
        
        event.severity = errorEvent.level as any;
      });
    }
  }

  private async sendRollbarError(errorEvent: ErrorEvent): Promise<void> {
    // Rollbar error sending implementation
    console.log('Rollbar Error:', errorEvent);
  }

  private async sendMockError(errorEvent: ErrorEvent): Promise<void> {
    if (this.config.enableDebug) {
      console.log('Mock Monitoring Error:', {
        provider: this.provider,
        id: errorEvent.id,
        level: errorEvent.level,
        message: errorEvent.message,
        tags: errorEvent.tags,
        timestamp: errorEvent.timestamp,
      });
    }
  }

  private async sendMockTransaction(transaction: PerformanceTransaction): Promise<void> {
    if (this.config.enableDebug) {
      console.log('Mock Monitoring Transaction:', {
        provider: this.provider,
        id: transaction.id,
        name: transaction.name,
        operation: transaction.operation,
        duration: transaction.duration,
        status: transaction.status,
        timestamp: transaction.startTime,
      });
    }
  }

  private generateFingerprint(error: Error): string[] {
    return [error.name, error.message.replace(/\d+/g, 'X')];
  }

  private getErrorContext(): Record<string, any> {
    const context: Record<string, any> = {};

    if (typeof process !== 'undefined') {
      context.runtime = {
        name: 'node',
        version: process.version,
      };
      
      context.os = {
        name: process.platform,
        version: process.version,
      };
    }

    if (typeof window !== 'undefined') {
      context.browser = {
        name: navigator.userAgent,
        version: navigator.appVersion,
      };
    }

    return context;
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private async flushBuffers(): Promise<void> {
    await Promise.all([
      this.flushErrorBuffer(),
      this.flushMetricsBuffer(),
    ]);
  }

  private async flushErrorBuffer(): Promise<void> {
    if (this.errorBuffer.length === 0) return;

    const errors = [...this.errorBuffer];
    this.errorBuffer = [];

    for (const error of errors) {
      try {
        await this.sendError(error);
      } catch (err) {
        console.error('Failed to send error:', err);
        // Re-add to buffer for retry
        this.errorBuffer.push(error);
      }
    }
  }

  private async flushMetricsBuffer(): Promise<void> {
    if (this.metricsBuffer.length === 0) return;

    const metrics = [...this.metricsBuffer];
    this.metricsBuffer = [];

    // Send metrics in batch
    try {
      await this.sendMetricsBatch(metrics);
    } catch (err) {
      console.error('Failed to send metrics batch:', err);
      // Re-add to buffer for retry
      this.metricsBuffer.push(...metrics);
    }
  }

  private async sendMetricsBatch(metrics: CustomMetric[]): Promise<void> {
    // Implementation would depend on the provider
    console.log('Sending metrics batch:', metrics.length);
  }

  private async checkAlertConditions(type: string, value: number, metricName?: string): Promise<void> {
    // This would check against configured alert rules
    // For now, just emit an event
    this.emit('alert-condition-checked', { type, value, metricName });
  }

  // Calculation helper methods
  private calculateErrorRate(start: Date, end: Date): number {
    const errors = this.errorBuffer.filter(e => e.timestamp >= start && e.timestamp <= end);
    const timeRange = end.getTime() - start.getTime();
    const hours = timeRange / (1000 * 60 * 60);
    return hours > 0 ? errors.length / hours : 0;
  }

  private calculateAverageResponseTime(): number {
    // This would calculate from actual transaction data
    return 150; // Mock value
  }

  private calculateP95Latency(): number {
    // This would calculate from actual transaction data
    return 300; // Mock value
  }

  private calculateThroughput(start: Date, end: Date): number {
    // This would calculate from actual transaction data
    return 100; // Mock value
  }

  private calculateUptime(): number {
    // This would calculate from health check data
    return 99.9; // Mock value
  }

  private getTopErrors(start: Date, end: Date): Array<{ message: string; count: number; lastSeen: Date }> {
    const errors = this.errorBuffer.filter(e => e.timestamp >= start && e.timestamp <= end);
    const errorCounts = new Map<string, { count: number; lastSeen: Date }>();

    for (const error of errors) {
      const existing = errorCounts.get(error.message);
      if (existing) {
        existing.count++;
        if (error.timestamp > existing.lastSeen) {
          existing.lastSeen = error.timestamp;
        }
      } else {
        errorCounts.set(error.message, { count: 1, lastSeen: error.timestamp });
      }
    }

    return Array.from(errorCounts.entries())
      .map(([message, data]) => ({ message, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  private getErrorsByProvider(start: Date, end: Date): Record<string, number> {
    // This would group errors by provider
    return { [this.provider]: this.errorBuffer.length };
  }

  private getSlowestTransactions(start: Date, end: Date): PerformanceTransaction[] {
    // This would return actual slow transactions
    return [];
  }

  private async getRecentAlerts(start: Date, end: Date): Promise<Alert[]> {
    const allAlerts = await this.alertManager.getAlerts();
    return allAlerts.filter(a => a.triggeredAt >= start && a.triggeredAt <= end);
  }

  private getAlertsByProvider(alerts: Alert[]): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const alert of alerts) {
      counts[alert.provider] = (counts[alert.provider] || 0) + 1;
    }
    return counts;
  }

  private getUptimeByProvider(): Record<string, number> {
    // This would calculate uptime per provider
    return { [this.provider]: 99.9 };
  }

  private getRecentIncidents(start: Date, end: Date): Array<{
    provider: string;
    start: Date;
    end?: Date;
    duration?: number;
    description: string;
  }> {
    // This would return actual incidents
    return [];
  }

  private startHealthChecks(): void {
    // Start periodic health checks
    setInterval(async () => {
      for (const [id, check] of this.healthChecks.entries()) {
        try {
          await this.performHealthCheckForCheck(check);
        } catch (error) {
          console.error(`Health check failed for ${id}:`, error);
        }
      }
    }, 60000); // Every minute
  }

  private stopHealthChecks(): void {
    // Stop health checks - implementation would clear intervals
  }

  private startUptimeMonitoring(): void {
    // Start uptime monitoring - implementation would set up intervals
  }

  private stopUptimeMonitoring(): void {
    // Stop uptime monitoring - implementation would clear intervals
  }

  private async performHealthCheckForCheck(check: HealthCheck): Promise<void> {
    // Perform the actual health check
    check.lastCheck = new Date();
    check.status = 'healthy'; // This would be determined by actual check
    
    this.emit('health-check-performed', { check });
  }
}