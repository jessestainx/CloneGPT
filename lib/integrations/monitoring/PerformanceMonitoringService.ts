import { EventEmitter } from 'events';
import type {
  IntegrationProvider,
  MonitoringConfig,
  PerformanceTransaction,
  CustomMetric,
  Alert
} from './types';
import { integrationLogger } from './IntegrationLogger';
import { alertManager } from './alerting';

/**
 * Performance Monitoring Service
 * Tracks response times, throughput, and system performance metrics
 */
export class PerformanceMonitoringService extends EventEmitter {
  private config: MonitoringConfig;
  private activeTransactions = new Map<string, PerformanceTransaction>();
  private completedTransactions: PerformanceTransaction[] = [];
  private metrics = new Map<string, CustomMetric[]>();
  private performanceStats = new Map<IntegrationProvider, {
    averageResponseTime: number;
    p95ResponseTime: number;
    p99ResponseTime: number;
    throughput: number;
    errorRate: number;
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    lastReset: number;
  }>();

  private monitoringInterval: NodeJS.Timeout | null = null;
  private readonly TRANSACTION_BUFFER_SIZE = 1000;
  private readonly METRICS_BUFFER_SIZE = 5000;
  private readonly MONITORING_INTERVAL = 30000; // 30 seconds
  private readonly SLOW_TRANSACTION_THRESHOLD = 5000; // 5 seconds
  private readonly HIGH_ERROR_RATE_THRESHOLD = 0.05; // 5%

  constructor(config: MonitoringConfig) {
    super();
    this.config = config;
    this.setupStatsReset();
  }

  async initialize(): Promise<void> {
    try {
      // Start performance monitoring
      this.startMonitoring();

      // Setup performance alert rules
      await this.setupPerformanceAlertRules();

      integrationLogger.info('monitoring', 'Performance monitoring service initialized');
      this.emit('initialized');
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to initialize performance monitoring', error);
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

      // Flush any pending data
      await this.flushMetrics();

      integrationLogger.info('monitoring', 'Performance monitoring service shutdown');
      this.emit('shutdown');
    } catch (error) {
      integrationLogger.error('monitoring', 'Error during performance monitoring shutdown', error);
    }
  }

  /**
   * Start a performance transaction
   */
  startTransaction(
    name: string,
    operation: string,
    provider: IntegrationProvider,
    tags?: Record<string, string>
  ): string {
    const transactionId = this.generateId();
    
    const transaction: PerformanceTransaction = {
      id: transactionId,
      name,
      operation,
      startTime: new Date(),
      status: 'ok',
      tags: {
        provider,
        ...tags
      },
      spans: []
    };

    this.activeTransactions.set(transactionId, transaction);
    
    integrationLogger.debug('monitoring', `Transaction started: ${name}`, {
      transactionId,
      provider,
      operation
    });

    this.emit('transaction-started', { transaction, provider });
    
    return transactionId;
  }

  /**
   * Finish a performance transaction
   */
  async finishTransaction(
    transactionId: string,
    status: PerformanceTransaction['status'] = 'ok',
    tags?: Record<string, string>
  ): Promise<void> {
    const transaction = this.activeTransactions.get(transactionId);
    
    if (!transaction) {
      integrationLogger.warn('monitoring', `Transaction not found: ${transactionId}`);
      return;
    }

    transaction.endTime = new Date();
    transaction.duration = transaction.endTime.getTime() - transaction.startTime.getTime();
    transaction.status = status;
    
    if (tags) {
      transaction.tags = { ...transaction.tags, ...tags };
    }

    // Move to completed transactions
    this.activeTransactions.delete(transactionId);
    this.completedTransactions.push(transaction);

    // Trim completed transactions buffer
    if (this.completedTransactions.length > this.TRANSACTION_BUFFER_SIZE) {
      this.completedTransactions = this.completedTransactions.slice(-this.TRANSACTION_BUFFER_SIZE);
    }

    const provider = transaction.tags?.provider as IntegrationProvider;
    if (provider) {
      // Update performance stats
      this.updatePerformanceStats(provider, transaction);

      // Check for performance alerts
      await this.checkPerformanceAlerts(provider, transaction);
    }

    integrationLogger.debug('monitoring', `Transaction finished: ${transaction.name}`, {
      transactionId,
      duration: transaction.duration,
      status: transaction.status,
      provider
    });

    this.emit('transaction-finished', { transaction, provider });
  }

  /**
   * Record a custom metric
   */
  recordMetric(
    name: string,
    value: number,
    provider: IntegrationProvider,
    unit?: string,
    tags?: Record<string, string>
  ): void {
    const metric: CustomMetric = {
      name,
      value,
      unit,
      tags: {
        provider,
        ...tags
      },
      timestamp: new Date(),
      type: 'gauge'
    };

    // Add to metrics buffer
    const providerMetrics = this.metrics.get(provider) || [];
    providerMetrics.push(metric);
    
    // Trim metrics buffer
    if (providerMetrics.length > this.METRICS_BUFFER_SIZE) {
      providerMetrics.splice(0, providerMetrics.length - this.METRICS_BUFFER_SIZE);
    }
    
    this.metrics.set(provider, providerMetrics);

    integrationLogger.debug('monitoring', `Metric recorded: ${name}`, {
      value,
      unit,
      provider,
      tags
    });

    this.emit('metric-recorded', { metric, provider });
  }

  /**
   * Get performance statistics for a provider
   */
  getPerformanceStats(provider?: IntegrationProvider): Record<string, any> {
    if (provider) {
      const stats = this.performanceStats.get(provider);
      return stats ? {
        provider,
        ...stats,
        lastUpdated: new Date()
      } : null;
    }

    // Return all provider stats
    const allStats: Record<string, any> = {};
    for (const [prov, stats] of this.performanceStats.entries()) {
      allStats[prov] = {
        ...stats,
        lastUpdated: new Date()
      };
    }
    return allStats;
  }

  /**
   * Get recent transactions
   */
  getRecentTransactions(limit = 50, provider?: IntegrationProvider): PerformanceTransaction[] {
    let transactions = this.completedTransactions;
    
    if (provider) {
      transactions = transactions.filter(t => t.tags?.provider === provider);
    }
    
    return transactions
      .sort((a, b) => (b.endTime?.getTime() || 0) - (a.endTime?.getTime() || 0))
      .slice(0, limit);
  }

  /**
   * Get slowest transactions
   */
  getSlowestTransactions(limit = 10, provider?: IntegrationProvider): PerformanceTransaction[] {
    let transactions = this.completedTransactions.filter(t => t.duration !== undefined);
    
    if (provider) {
      transactions = transactions.filter(t => t.tags?.provider === provider);
    }
    
    return transactions
      .sort((a, b) => (b.duration || 0) - (a.duration || 0))
      .slice(0, limit);
  }

  /**
   * Get metrics for a provider
   */
  getMetrics(provider: IntegrationProvider, metricName?: string): CustomMetric[] {
    const providerMetrics = this.metrics.get(provider) || [];
    
    if (metricName) {
      return providerMetrics.filter(m => m.name === metricName);
    }
    
    return providerMetrics;
  }

  /**
   * Get aggregated metrics
   */
  getAggregatedMetrics(
    provider: IntegrationProvider,
    timeRange?: { start: Date; end: Date }
  ): {
    requests: { total: number; rate: number };
    errors: { total: number; rate: number };
    latency: { avg: number; p95: number; p99: number };
    availability: { uptime: number };
  } {
    let transactions = this.completedTransactions.filter(t => t.tags?.provider === provider);
    
    if (timeRange) {
      transactions = transactions.filter(t => 
        t.startTime >= timeRange.start && 
        (t.endTime || t.startTime) <= timeRange.end
      );
    }

    const totalRequests = transactions.length;
    const errorRequests = transactions.filter(t => t.status !== 'ok').length;
    const durations = transactions
      .filter(t => t.duration !== undefined)
      .map(t => t.duration!)
      .sort((a, b) => a - b);

    const timeRangeMs = timeRange 
      ? timeRange.end.getTime() - timeRange.start.getTime()
      : 3600000; // Default to 1 hour

    const requestRate = totalRequests / (timeRangeMs / 1000); // requests per second
    const errorRate = totalRequests > 0 ? errorRequests / totalRequests : 0;

    let avgLatency = 0;
    let p95Latency = 0;
    let p99Latency = 0;

    if (durations.length > 0) {
      avgLatency = durations.reduce((a, b) => a + b, 0) / durations.length;
      p95Latency = durations[Math.floor(durations.length * 0.95)] || 0;
      p99Latency = durations[Math.floor(durations.length * 0.99)] || 0;
    }

    const uptime = totalRequests > 0 ? ((totalRequests - errorRequests) / totalRequests) * 100 : 100;

    return {
      requests: {
        total: totalRequests,
        rate: requestRate
      },
      errors: {
        total: errorRequests,
        rate: errorRate
      },
      latency: {
        avg: avgLatency,
        p95: p95Latency,
        p99: p99Latency
      },
      availability: {
        uptime
      }
    };
  }

  /**
   * Get real-time performance metrics
   */
  getRealTimeMetrics(): {
    activeTransactions: number;
    averageResponseTime: number;
    requestsPerSecond: number;
    errorRate: number;
    slowTransactions: number;
  } {
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);
    
    const recentTransactions = this.completedTransactions.filter(t => 
      (t.endTime || t.startTime) >= oneMinuteAgo
    );

    const totalRequests = recentTransactions.length;
    const errorRequests = recentTransactions.filter(t => t.status !== 'ok').length;
    const slowTransactions = recentTransactions.filter(t => 
      t.duration && t.duration > this.SLOW_TRANSACTION_THRESHOLD
    ).length;

    const durations = recentTransactions
      .filter(t => t.duration !== undefined)
      .map(t => t.duration!);

    const averageResponseTime = durations.length > 0 
      ? durations.reduce((a, b) => a + b, 0) / durations.length 
      : 0;

    const requestsPerSecond = totalRequests / 60; // per second over last minute
    const errorRate = totalRequests > 0 ? errorRequests / totalRequests : 0;

    return {
      activeTransactions: this.activeTransactions.size,
      averageResponseTime,
      requestsPerSecond,
      errorRate,
      slowTransactions
    };
  }

  // Private methods

  private async setupPerformanceAlertRules(): Promise<void> {
    const performanceRules = [
      {
        name: 'Slow Response Time',
        description: 'Triggers when average response time exceeds threshold',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'latency' as const,
          metric: 'response_time',
          operator: 'gt' as const,
          threshold: this.SLOW_TRANSACTION_THRESHOLD,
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
      },
      {
        name: 'High Error Rate',
        description: 'Triggers when error rate exceeds threshold',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'error_rate' as const,
          metric: 'error_rate',
          operator: 'gt' as const,
          threshold: this.HIGH_ERROR_RATE_THRESHOLD * 100,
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
      }
    ];

    for (const rule of performanceRules) {
      try {
        await alertManager.createRule(rule);
      } catch (error) {
        // Rule might already exist, ignore
        integrationLogger.debug('monitoring', `Performance alert rule creation skipped: ${rule.name}`, error);
      }
    }
  }

  private startMonitoring(): void {
    this.monitoringInterval = setInterval(async () => {
      try {
        // Update performance statistics
        await this.updateAllPerformanceStats();
        
        // Check for performance issues
        await this.checkSystemPerformance();
        
        // Flush metrics periodically
        await this.flushMetrics();
        
        this.emit('performance-monitoring-cycle-completed');
      } catch (error) {
        integrationLogger.error('monitoring', 'Performance monitoring cycle failed', error);
      }
    }, this.MONITORING_INTERVAL);
  }

  private updatePerformanceStats(provider: IntegrationProvider, transaction: PerformanceTransaction): void {
    const stats = this.performanceStats.get(provider) || {
      averageResponseTime: 0,
      p95ResponseTime: 0,
      p99ResponseTime: 0,
      throughput: 0,
      errorRate: 0,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      lastReset: Date.now()
    };

    stats.totalRequests++;
    
    if (transaction.status === 'ok') {
      stats.successfulRequests++;
    } else {
      stats.failedRequests++;
    }

    if (transaction.duration !== undefined) {
      // Update average response time (simple moving average)
      stats.averageResponseTime = (
        (stats.averageResponseTime * (stats.totalRequests - 1)) + transaction.duration
      ) / stats.totalRequests;
    }

    stats.errorRate = stats.totalRequests > 0 ? stats.failedRequests / stats.totalRequests : 0;
    
    // Calculate throughput (requests per second over last hour)
    const hoursSinceReset = (Date.now() - stats.lastReset) / (1000 * 60 * 60);
    stats.throughput = hoursSinceReset > 0 ? stats.totalRequests / hoursSinceReset : 0;

    this.performanceStats.set(provider, stats);
  }

  private async updateAllPerformanceStats(): Promise<void> {
    for (const [provider, stats] of this.performanceStats.entries()) {
      // Calculate percentiles from recent transactions
      const recentTransactions = this.completedTransactions
        .filter(t => t.tags?.provider === provider)
        .filter(t => t.duration !== undefined)
        .map(t => t.duration!)
        .sort((a, b) => a - b);

      if (recentTransactions.length > 0) {
        stats.p95ResponseTime = recentTransactions[Math.floor(recentTransactions.length * 0.95)] || 0;
        stats.p99ResponseTime = recentTransactions[Math.floor(recentTransactions.length * 0.99)] || 0;
      }
    }
  }

  private async checkPerformanceAlerts(
    provider: IntegrationProvider, 
    transaction: PerformanceTransaction
  ): Promise<void> {
    // Check for slow transactions
    if (transaction.duration && transaction.duration > this.SLOW_TRANSACTION_THRESHOLD) {
      await this.triggerSlowTransactionAlert(provider, transaction);
    }

    // Check error rate
    const stats = this.performanceStats.get(provider);
    if (stats && stats.errorRate > this.HIGH_ERROR_RATE_THRESHOLD) {
      await this.triggerHighErrorRateAlert(provider, stats.errorRate);
    }
  }

  private async checkSystemPerformance(): Promise<void> {
    const realTimeMetrics = this.getRealTimeMetrics();
    
    // Check for system-wide performance issues
    if (realTimeMetrics.errorRate > this.HIGH_ERROR_RATE_THRESHOLD) {
      await this.triggerSystemErrorRateAlert(realTimeMetrics.errorRate);
    }

    if (realTimeMetrics.averageResponseTime > this.SLOW_TRANSACTION_THRESHOLD) {
      await this.triggerSystemSlowResponseAlert(realTimeMetrics.averageResponseTime);
    }
  }

  private async triggerSlowTransactionAlert(
    provider: IntegrationProvider, 
    transaction: PerformanceTransaction
  ): Promise<void> {
    const message = `Slow transaction detected in ${provider}: ${transaction.name} (${transaction.duration}ms)`;
    
    try {
      await alertManager.triggerAlert('slow-transaction-alert', message, {
        provider,
        transactionId: transaction.id,
        transactionName: transaction.name,
        duration: transaction.duration,
        threshold: this.SLOW_TRANSACTION_THRESHOLD,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger slow transaction alert', error);
    }
  }

  private async triggerHighErrorRateAlert(provider: IntegrationProvider, errorRate: number): Promise<void> {
    const message = `High error rate detected in ${provider}: ${(errorRate * 100).toFixed(2)}%`;
    
    try {
      await alertManager.triggerAlert('high-error-rate-alert', message, {
        provider,
        errorRate: errorRate * 100,
        threshold: this.HIGH_ERROR_RATE_THRESHOLD * 100,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger high error rate alert', error);
    }
  }

  private async triggerSystemErrorRateAlert(errorRate: number): Promise<void> {
    const message = `System-wide high error rate: ${(errorRate * 100).toFixed(2)}%`;
    
    try {
      await alertManager.triggerAlert('system-error-rate-alert', message, {
        errorRate: errorRate * 100,
        threshold: this.HIGH_ERROR_RATE_THRESHOLD * 100,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger system error rate alert', error);
    }
  }

  private async triggerSystemSlowResponseAlert(averageResponseTime: number): Promise<void> {
    const message = `System-wide slow response time: ${averageResponseTime.toFixed(0)}ms`;
    
    try {
      await alertManager.triggerAlert('system-slow-response-alert', message, {
        averageResponseTime,
        threshold: this.SLOW_TRANSACTION_THRESHOLD,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger system slow response alert', error);
    }
  }

  private setupStatsReset(): void {
    // Reset performance stats every hour
    setInterval(() => {
      for (const [provider, stats] of this.performanceStats.entries()) {
        stats.totalRequests = 0;
        stats.successfulRequests = 0;
        stats.failedRequests = 0;
        stats.lastReset = Date.now();
      }
    }, 3600000); // Every hour
  }

  private async flushMetrics(): Promise<void> {
    // In a real implementation, this would send metrics to external monitoring service
    const totalMetrics = Array.from(this.metrics.values()).reduce((sum, metrics) => sum + metrics.length, 0);
    
    if (totalMetrics > 0) {
      integrationLogger.info('monitoring', `Flushed ${totalMetrics} performance metrics`);
      this.emit('metrics-flushed', { count: totalMetrics });
    }
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton instance
export const performanceMonitoringService = new PerformanceMonitoringService({
  provider: 'mock',
  environment: process.env.NODE_ENV || 'development',
  enablePerformanceMonitoring: true,
  enableAlerts: true,
  enableDebug: process.env.NODE_ENV === 'development'
});