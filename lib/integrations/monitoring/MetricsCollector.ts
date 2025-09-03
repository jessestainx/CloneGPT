import { EventEmitter } from 'events';
import type {
  IntegrationProvider,
  IntegrationMetrics,
  IntegrationHealth
} from '../base/types';

export interface MetricPoint {
  timestamp: Date;
  value: number;
  tags?: Record<string, string>;
}

export interface TimeSeriesMetric {
  name: string;
  provider: IntegrationProvider;
  points: MetricPoint[];
  unit?: string;
  description?: string;
}

export interface AggregatedMetrics {
  provider: IntegrationProvider;
  timeRange: {
    start: Date;
    end: Date;
  };
  requests: {
    total: number;
    successful: number;
    failed: number;
    rate: number; // requests per minute
  };
  latency: {
    min: number;
    max: number;
    avg: number;
    p50: number;
    p95: number;
    p99: number;
  };
  errors: {
    total: number;
    rate: number; // errors per minute
    byType: Record<string, number>;
  };
  availability: {
    uptime: number; // percentage
    downtime: number; // milliseconds
  };
}

/**
 * Metrics collection and aggregation for integrations
 */
export class MetricsCollector extends EventEmitter {
  private static instance: MetricsCollector;
  private metrics = new Map<string, TimeSeriesMetric>();
  private rawMetrics = new Map<IntegrationProvider, IntegrationMetrics>();
  private healthHistory = new Map<IntegrationProvider, IntegrationHealth[]>();
  private latencyHistory = new Map<IntegrationProvider, number[]>();
  private errorHistory = new Map<IntegrationProvider, Array<{ timestamp: Date; error: string }>>();
  
  private readonly MAX_POINTS_PER_METRIC = 1000;
  private readonly HEALTH_HISTORY_SIZE = 100;
  private readonly LATENCY_HISTORY_SIZE = 1000;
  private readonly ERROR_HISTORY_SIZE = 500;
  
  private metricsCleanupInterval: NodeJS.Timeout | null = null;

  private constructor() {
    super();
    this.startMetricsCleanup();
  }

  public static getInstance(): MetricsCollector {
    if (!MetricsCollector.instance) {
      MetricsCollector.instance = new MetricsCollector();
    }
    return MetricsCollector.instance;
  }

  /**
   * Record a metric point
   */
  public recordMetric(
    name: string,
    provider: IntegrationProvider,
    value: number,
    tags?: Record<string, string>,
    unit?: string,
    description?: string
  ): void {
    const metricKey = `${provider}:${name}`;
    
    let metric = this.metrics.get(metricKey);
    if (!metric) {
      metric = {
        name,
        provider,
        points: [],
        unit,
        description
      };
      this.metrics.set(metricKey, metric);
    }

    const point: MetricPoint = {
      timestamp: new Date(),
      value,
      tags
    };

    metric.points.push(point);

    // Trim points if too many
    if (metric.points.length > this.MAX_POINTS_PER_METRIC) {
      metric.points = metric.points.slice(-this.MAX_POINTS_PER_METRIC);
    }

    this.emit('metric-recorded', { name, provider, value, tags });
  }

  /**
   * Record request metrics
   */
  public recordRequest(
    provider: IntegrationProvider,
    success: boolean,
    latency: number,
    operation?: string,
    statusCode?: number
  ): void {
    const tags = {
      operation: operation || 'unknown',
      success: success.toString(),
      ...(statusCode && { status_code: statusCode.toString() })
    };

    // Record basic metrics
    this.recordMetric('requests_total', provider, 1, tags, 'count', 'Total number of requests');
    this.recordMetric('request_latency', provider, latency, tags, 'ms', 'Request latency in milliseconds');

    if (!success) {
      this.recordMetric('errors_total', provider, 1, tags, 'count', 'Total number of errors');
    }

    // Update latency history
    const latencyHist = this.latencyHistory.get(provider) || [];
    latencyHist.push(latency);
    
    if (latencyHist.length > this.LATENCY_HISTORY_SIZE) {
      latencyHist.shift();
    }
    
    this.latencyHistory.set(provider, latencyHist);

    this.emit('request-recorded', { provider, success, latency, operation, statusCode });
  }

  /**
   * Record error metrics
   */
  public recordError(
    provider: IntegrationProvider,
    error: string,
    operation?: string,
    errorType?: string
  ): void {
    const tags = {
      operation: operation || 'unknown',
      error_type: errorType || 'unknown'
    };

    this.recordMetric('errors_total', provider, 1, tags, 'count', 'Total number of errors');

    // Update error history
    const errorHist = this.errorHistory.get(provider) || [];
    errorHist.push({ timestamp: new Date(), error });
    
    if (errorHist.length > this.ERROR_HISTORY_SIZE) {
      errorHist.shift();
    }
    
    this.errorHistory.set(provider, errorHist);

    this.emit('error-recorded', { provider, error, operation, errorType });
  }

  /**
   * Record health check metrics
   */
  public recordHealthCheck(provider: IntegrationProvider, health: IntegrationHealth): void {
    const isHealthy = health.status === 'connected' ? 1 : 0;
    
    this.recordMetric('health_status', provider, isHealthy, {
      status: health.status
    }, 'boolean', 'Health status (1 = healthy, 0 = unhealthy)');

    if (health.latency) {
      this.recordMetric('health_check_latency', provider, health.latency, undefined, 'ms', 'Health check latency');
    }

    this.recordMetric('error_rate', provider, health.errorRate, undefined, 'percent', 'Error rate percentage');

    // Update health history
    const healthHist = this.healthHistory.get(provider) || [];
    healthHist.push(health);
    
    if (healthHist.length > this.HEALTH_HISTORY_SIZE) {
      healthHist.shift();
    }
    
    this.healthHistory.set(provider, healthHist);

    this.emit('health-recorded', { provider, health });
  }

  /**
   * Update integration metrics
   */
  public updateIntegrationMetrics(provider: IntegrationProvider, metrics: IntegrationMetrics): void {
    this.rawMetrics.set(provider, metrics);

    // Record derived metrics
    this.recordMetric('requests_total', provider, metrics.requestCount, undefined, 'count');
    this.recordMetric('errors_total', provider, metrics.errorCount, undefined, 'count');
    this.recordMetric('success_rate', provider, metrics.successRate, undefined, 'percent');
    this.recordMetric('average_latency', provider, metrics.averageLatency, undefined, 'ms');

    this.emit('integration-metrics-updated', { provider, metrics });
  }

  /**
   * Get metrics for a provider
   */
  public getProviderMetrics(provider: IntegrationProvider): TimeSeriesMetric[] {
    const providerMetrics: TimeSeriesMetric[] = [];
    
    for (const [key, metric] of this.metrics.entries()) {
      if (metric.provider === provider) {
        providerMetrics.push(metric);
      }
    }
    
    return providerMetrics;
  }

  /**
   * Get aggregated metrics for a time range
   */
  public getAggregatedMetrics(
    provider: IntegrationProvider,
    timeRange: { start: Date; end: Date }
  ): AggregatedMetrics {
    const providerMetrics = this.getProviderMetrics(provider);
    const latencyHist = this.latencyHistory.get(provider) || [];
    const errorHist = this.errorHistory.get(provider) || [];
    const healthHist = this.healthHistory.get(provider) || [];

    // Filter metrics by time range
    const filteredMetrics = providerMetrics.map(metric => ({
      ...metric,
      points: metric.points.filter(point => 
        point.timestamp >= timeRange.start && point.timestamp <= timeRange.end
      )
    }));

    // Calculate request metrics
    const requestsMetric = filteredMetrics.find(m => m.name === 'requests_total');
    const errorsMetric = filteredMetrics.find(m => m.name === 'errors_total');
    
    const totalRequests = requestsMetric?.points.reduce((sum, p) => sum + p.value, 0) || 0;
    const totalErrors = errorsMetric?.points.reduce((sum, p) => sum + p.value, 0) || 0;
    const successfulRequests = totalRequests - totalErrors;
    
    const timeRangeMs = timeRange.end.getTime() - timeRange.start.getTime();
    const timeRangeMinutes = timeRangeMs / (1000 * 60);
    const requestRate = timeRangeMinutes > 0 ? totalRequests / timeRangeMinutes : 0;
    const errorRate = timeRangeMinutes > 0 ? totalErrors / timeRangeMinutes : 0;

    // Calculate latency percentiles
    const sortedLatencies = [...latencyHist].sort((a, b) => a - b);
    const latencyStats = {
      min: sortedLatencies[0] || 0,
      max: sortedLatencies[sortedLatencies.length - 1] || 0,
      avg: sortedLatencies.length > 0 ? sortedLatencies.reduce((a, b) => a + b, 0) / sortedLatencies.length : 0,
      p50: this.percentile(sortedLatencies, 50),
      p95: this.percentile(sortedLatencies, 95),
      p99: this.percentile(sortedLatencies, 99)
    };

    // Calculate error breakdown
    const errorsByType: Record<string, number> = {};
    for (const error of errorHist) {
      if (error.timestamp >= timeRange.start && error.timestamp <= timeRange.end) {
        const errorType = this.categorizeError(error.error);
        errorsByType[errorType] = (errorsByType[errorType] || 0) + 1;
      }
    }

    // Calculate availability
    const healthInRange = healthHist.filter(h => 
      h.lastChecked >= timeRange.start && h.lastChecked <= timeRange.end
    );
    
    const healthyChecks = healthInRange.filter(h => h.status === 'connected').length;
    const totalChecks = healthInRange.length;
    const uptime = totalChecks > 0 ? (healthyChecks / totalChecks) * 100 : 100;
    const downtime = timeRangeMs * (1 - uptime / 100);

    return {
      provider,
      timeRange,
      requests: {
        total: totalRequests,
        successful: successfulRequests,
        failed: totalErrors,
        rate: requestRate
      },
      latency: latencyStats,
      errors: {
        total: totalErrors,
        rate: errorRate,
        byType: errorsByType
      },
      availability: {
        uptime,
        downtime
      }
    };
  }

  /**
   * Get real-time metrics summary
   */
  public getRealTimeMetrics(): Record<IntegrationProvider, {
    requestsPerMinute: number;
    errorsPerMinute: number;
    averageLatency: number;
    errorRate: number;
    status: string;
  }> {
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60000);
    
    const summary: Record<string, any> = {};
    
    for (const provider of this.getActiveProviders()) {
      const recentMetrics = this.getAggregatedMetrics(provider, {
        start: oneMinuteAgo,
        end: now
      });
      
      const latestHealth = this.healthHistory.get(provider)?.slice(-1)[0];
      
      summary[provider] = {
        requestsPerMinute: recentMetrics.requests.rate,
        errorsPerMinute: recentMetrics.errors.rate,
        averageLatency: recentMetrics.latency.avg,
        errorRate: recentMetrics.requests.total > 0 
          ? (recentMetrics.errors.total / recentMetrics.requests.total) * 100 
          : 0,
        status: latestHealth?.status || 'unknown'
      };
    }
    
    return summary;
  }

  /**
   * Get top errors for a provider
   */
  public getTopErrors(
    provider: IntegrationProvider,
    limit = 10,
    timeRange?: { start: Date; end: Date }
  ): Array<{ error: string; count: number; lastSeen: Date }> {
    const errorHist = this.errorHistory.get(provider) || [];
    
    let filteredErrors = errorHist;
    if (timeRange) {
      filteredErrors = errorHist.filter(e => 
        e.timestamp >= timeRange.start && e.timestamp <= timeRange.end
      );
    }
    
    const errorCounts = new Map<string, { count: number; lastSeen: Date }>();
    
    for (const error of filteredErrors) {
      const existing = errorCounts.get(error.error);
      if (existing) {
        existing.count++;
        if (error.timestamp > existing.lastSeen) {
          existing.lastSeen = error.timestamp;
        }
      } else {
        errorCounts.set(error.error, { count: 1, lastSeen: error.timestamp });
      }
    }
    
    return Array.from(errorCounts.entries())
      .map(([error, data]) => ({ error, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  /**
   * Export metrics as JSON
   */
  public exportMetrics(
    provider?: IntegrationProvider,
    timeRange?: { start: Date; end: Date }
  ): string {
    let metricsToExport = Array.from(this.metrics.values());
    
    if (provider) {
      metricsToExport = metricsToExport.filter(m => m.provider === provider);
    }
    
    if (timeRange) {
      metricsToExport = metricsToExport.map(metric => ({
        ...metric,
        points: metric.points.filter(p => 
          p.timestamp >= timeRange.start && p.timestamp <= timeRange.end
        )
      }));
    }
    
    const exportData = {
      metrics: metricsToExport,
      exportedAt: new Date(),
      provider,
      timeRange,
      summary: provider ? this.getAggregatedMetrics(provider, timeRange || {
        start: new Date(Date.now() - 86400000), // 24 hours ago
        end: new Date()
      }) : undefined
    };
    
    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Clear metrics for a provider
   */
  public clearMetrics(provider?: IntegrationProvider): void {
    if (provider) {
      // Clear specific provider metrics
      for (const [key, metric] of this.metrics.entries()) {
        if (metric.provider === provider) {
          this.metrics.delete(key);
        }
      }
      
      this.rawMetrics.delete(provider);
      this.healthHistory.delete(provider);
      this.latencyHistory.delete(provider);
      this.errorHistory.delete(provider);
    } else {
      // Clear all metrics
      this.metrics.clear();
      this.rawMetrics.clear();
      this.healthHistory.clear();
      this.latencyHistory.clear();
      this.errorHistory.clear();
    }
    
    this.emit('metrics-cleared', { provider });
  }

  // Private helper methods

  private getActiveProviders(): IntegrationProvider[] {
    const providers = new Set<IntegrationProvider>();
    
    for (const metric of this.metrics.values()) {
      providers.add(metric.provider);
    }
    
    return Array.from(providers);
  }

  private percentile(sortedArray: number[], percentile: number): number {
    if (sortedArray.length === 0) return 0;
    
    const index = (percentile / 100) * (sortedArray.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    
    if (lower === upper) {
      return sortedArray[lower];
    }
    
    const weight = index - lower;
    return sortedArray[lower] * (1 - weight) + sortedArray[upper] * weight;
  }

  private categorizeError(error: string): string {
    const errorLower = error.toLowerCase();
    
    if (errorLower.includes('timeout')) return 'timeout';
    if (errorLower.includes('network') || errorLower.includes('connection')) return 'network';
    if (errorLower.includes('rate limit')) return 'rate_limit';
    if (errorLower.includes('auth')) return 'authentication';
    if (errorLower.includes('permission') || errorLower.includes('forbidden')) return 'authorization';
    if (errorLower.includes('not found')) return 'not_found';
    if (errorLower.includes('validation')) return 'validation';
    
    return 'other';
  }

  private startMetricsCleanup(): void {
    // Clean up old metrics every hour
    this.metricsCleanupInterval = setInterval(() => {
      const cutoff = new Date(Date.now() - 86400000); // 24 hours ago
      
      for (const metric of this.metrics.values()) {
        metric.points = metric.points.filter(point => point.timestamp >= cutoff);
      }
      
      // Clean up history arrays
      for (const [provider, history] of this.healthHistory.entries()) {
        const filtered = history.filter(h => h.lastChecked >= cutoff);
        this.healthHistory.set(provider, filtered);
      }
      
      for (const [provider, history] of this.errorHistory.entries()) {
        const filtered = history.filter(e => e.timestamp >= cutoff);
        this.errorHistory.set(provider, filtered);
      }
      
      this.emit('metrics-cleaned', { cutoff });
    }, 3600000); // Every hour
  }

  public shutdown(): void {
    if (this.metricsCleanupInterval) {
      clearInterval(this.metricsCleanupInterval);
      this.metricsCleanupInterval = null;
    }
    
    this.removeAllListeners();
  }
}

// Export singleton instance
export const metricsCollector = MetricsCollector.getInstance();