import { BaseIntegration } from '../base/BaseIntegration';
import type { 
  MonitoringIntegration,
  IntegrationResponse,
  ValidationResult,
  BaseIntegrationConfig
} from '../base/interfaces';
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
  Breadcrumb
} from './types';
import { integrationLogger } from './IntegrationLogger';
import { metricsCollector } from './MetricsCollector';

/**
 * Mock Monitoring Service for development and testing
 * Simulates monitoring functionality without external dependencies
 */
export class MonitoringMock extends BaseIntegration implements MonitoringIntegration {
  private config: MonitoringConfig;
  private mockErrors: ErrorEvent[] = [];
  private mockTransactions: PerformanceTransaction[] = [];
  private mockMetrics: CustomMetric[] = [];
  private mockAlerts: Alert[] = [];
  private mockBreadcrumbs: Breadcrumb[] = [];
  private activeTransactions = new Map<string, PerformanceTransaction>();
  private readonly MAX_MOCK_DATA = 1000;

  constructor(config: MonitoringConfig) {
    super('mock', config);
    this.config = config;
    
    // Generate some initial mock data
    this.generateMockData();
  }

  async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.config = config as MonitoringConfig;
    
    // Simulate initialization delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    this.setStatus('connected');
    this.emit('initialized', { provider: this.provider });
    
    integrationLogger.info('monitoring', 'Mock monitoring service initialized');
  }

  async shutdown(): Promise<void> {
    this.setStatus('disconnected');
    this.emit('shutdown', { provider: this.provider });
    
    integrationLogger.info('monitoring', 'Mock monitoring service shutdown');
  }

  validateConfig(config: BaseIntegrationConfig): ValidationResult {
    // Mock validation always passes
    return { valid: true, errors: [] };
  }

  protected async performHealthCheck(): Promise<void> {
    // Mock health check - always succeeds
    await new Promise(resolve => setTimeout(resolve, 50));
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
        fingerprint: [error.name, error.message.replace(/\d+/g, 'X')],
        tags: context?.tags,
        extra: context?.extra,
        user: context?.userId ? { id: context.userId } : undefined,
        breadcrumbs: [...this.mockBreadcrumbs],
        context: this.getMockContext(),
      };

      this.mockErrors.push(errorEvent);
      this.trimMockData();

      if (this.config.enableDebug) {
        console.log('Mock Monitoring - Error Captured:', {
          id: errorEvent.id,
          level: errorEvent.level,
          message: errorEvent.message,
          tags: errorEvent.tags,
        });
      }

      // Simulate random processing delay
      await new Promise(resolve => setTimeout(resolve, Math.random() * 100));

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

      this.mockTransactions.push(transaction);
      this.trimMockData();

      if (this.config.enableDebug) {
        console.log('Mock Monitoring - Transaction Captured:', {
          id: transaction.id,
          name: transaction.name,
          operation: transaction.operation,
          duration: transaction.duration,
          status: transaction.status,
        });
      }

      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, Math.random() * 50));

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
        type: 'gauge',
      };

      this.mockMetrics.push(metric);
      this.trimMockData();

      if (this.config.enableDebug) {
        console.log('Mock Monitoring - Metric Captured:', {
          name: metric.name,
          value: metric.value,
          unit: metric.unit,
          tags: metric.tags,
        });
      }

      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, Math.random() * 30));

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
    
    if (this.config.enableDebug) {
      console.log('Mock Monitoring - Transaction Started:', {
        id: transactionId,
        name,
        operation,
      });
    }
    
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

    this.mockTransactions.push(transaction);
    this.activeTransactions.delete(transactionId);
    
    if (this.config.enableDebug) {
      console.log('Mock Monitoring - Transaction Finished:', {
        id: transactionId,
        duration: transaction.duration,
        status: transaction.status,
      });
    }
    
    this.emit('transaction-finished', { transaction });
  }

  // Breadcrumb management
  addBreadcrumb(breadcrumb: Omit<Breadcrumb, 'timestamp'>): void {
    const fullBreadcrumb: Breadcrumb = {
      timestamp: new Date(),
      ...breadcrumb,
    };

    this.mockBreadcrumbs.push(fullBreadcrumb);

    // Trim breadcrumbs if too many
    if (this.mockBreadcrumbs.length > 100) {
      this.mockBreadcrumbs = this.mockBreadcrumbs.slice(-100);
    }

    if (this.config.enableDebug) {
      console.log('Mock Monitoring - Breadcrumb Added:', fullBreadcrumb);
    }
  }

  // Mock-specific methods for testing

  /**
   * Get mock errors for testing
   */
  getMockErrors(): ErrorEvent[] {
    return [...this.mockErrors];
  }

  /**
   * Get mock transactions for testing
   */
  getMockTransactions(): PerformanceTransaction[] {
    return [...this.mockTransactions];
  }

  /**
   * Get mock metrics for testing
   */
  getMockMetrics(): CustomMetric[] {
    return [...this.mockMetrics];
  }

  /**
   * Get mock alerts for testing
   */
  getMockAlerts(): Alert[] {
    return [...this.mockAlerts];
  }

  /**
   * Clear all mock data
   */
  clearMockData(): void {
    this.mockErrors = [];
    this.mockTransactions = [];
    this.mockMetrics = [];
    this.mockAlerts = [];
    this.mockBreadcrumbs = [];
    this.activeTransactions.clear();
  }

  /**
   * Generate mock alert for testing
   */
  generateMockAlert(severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'): Alert {
    const alert: Alert = {
      id: this.generateId(),
      ruleId: this.generateId(),
      ruleName: `Mock Alert Rule ${Math.floor(Math.random() * 100)}`,
      provider: 'mock',
      severity,
      status: 'open',
      message: `Mock alert message - ${severity} severity`,
      description: 'This is a mock alert for testing purposes',
      triggeredAt: new Date(),
      tags: { mock: 'true', severity },
      context: { mockData: true },
      actions: []
    };

    this.mockAlerts.push(alert);
    return alert;
  }

  /**
   * Simulate error scenarios for testing
   */
  simulateError(errorType: 'network' | 'timeout' | 'auth' | 'validation' | 'server'): void {
    const errorMessages = {
      network: 'Network connection failed',
      timeout: 'Request timeout after 30 seconds',
      auth: 'Authentication failed - invalid credentials',
      validation: 'Validation error - invalid input data',
      server: 'Internal server error - unexpected condition'
    };

    const error = new Error(errorMessages[errorType]);
    error.name = `${errorType.charAt(0).toUpperCase() + errorType.slice(1)}Error`;

    this.captureError(error, {
      level: 'error',
      tags: { simulated: 'true', type: errorType }
    });
  }

  /**
   * Simulate performance issues for testing
   */
  simulateSlowTransaction(name: string, operation: string, duration: number = 5000): string {
    const transactionId = this.startTransaction(name, operation, { simulated: 'true', slow: 'true' });
    
    // Simulate the slow operation
    setTimeout(() => {
      this.finishTransaction(transactionId, 'ok', { actualDuration: duration.toString() });
    }, Math.min(duration, 1000)); // Cap at 1 second for testing

    return transactionId;
  }

  /**
   * Get system health (mock implementation)
   */
  async getSystemHealth(): Promise<SystemHealth> {
    const checks: HealthCheck[] = [
      {
        id: 'mock-service-1',
        name: 'Mock Service 1',
        provider: 'mock',
        status: Math.random() > 0.1 ? 'healthy' : 'degraded',
        lastCheck: new Date(),
        responseTime: Math.floor(Math.random() * 200) + 50,
        message: 'Mock service is operational',
        tags: { mock: 'true' }
      },
      {
        id: 'mock-service-2',
        name: 'Mock Service 2',
        provider: 'mock',
        status: Math.random() > 0.05 ? 'healthy' : 'unhealthy',
        lastCheck: new Date(),
        responseTime: Math.floor(Math.random() * 300) + 100,
        message: 'Mock service is operational',
        tags: { mock: 'true' }
      }
    ];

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
   * Get mock dashboard data
   */
  async getDashboardData(): Promise<MonitoringDashboard> {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    const oneDayAgo = new Date(now.getTime() - 86400000);

    // Generate mock data
    const recentErrors = this.mockErrors
      .filter(e => e.timestamp >= oneHourAgo)
      .slice(-10);

    const topErrors = [
      { message: 'Network timeout error', count: 15, lastSeen: new Date() },
      { message: 'Authentication failed', count: 8, lastSeen: new Date() },
      { message: 'Validation error', count: 5, lastSeen: new Date() }
    ];

    const slowestTransactions = this.mockTransactions
      .filter(t => t.duration && t.duration > 1000)
      .sort((a, b) => (b.duration || 0) - (a.duration || 0))
      .slice(0, 5);

    return {
      overview: {
        totalErrors: this.mockErrors.length,
        errorRate: Math.random() * 5, // 0-5%
        averageResponseTime: Math.floor(Math.random() * 200) + 100,
        uptime: 99.9 - Math.random() * 0.5,
        activeAlerts: this.mockAlerts.filter(a => a.status === 'open').length,
      },
      errors: {
        recent: recentErrors,
        topErrors,
        errorsByProvider: { mock: this.mockErrors.length },
      },
      performance: {
        averageLatency: Math.floor(Math.random() * 200) + 100,
        p95Latency: Math.floor(Math.random() * 500) + 300,
        throughput: Math.floor(Math.random() * 1000) + 500,
        slowestTransactions,
      },
      alerts: {
        active: this.mockAlerts.filter(a => a.status === 'open'),
        recent: this.mockAlerts.filter(a => a.triggeredAt >= oneDayAgo),
        alertsByProvider: { mock: this.mockAlerts.length },
      },
      uptime: {
        overall: 99.9 - Math.random() * 0.5,
        byProvider: { mock: 99.9 - Math.random() * 0.5 },
        incidents: [
          {
            provider: 'mock',
            start: new Date(Date.now() - 7200000), // 2 hours ago
            end: new Date(Date.now() - 6600000), // 1.5 hours ago
            duration: 600000, // 10 minutes
            description: 'Mock service degradation'
          }
        ],
      },
    };
  }

  /**
   * Get mock real-time metrics
   */
  async getRealTimeMetrics(): Promise<RealTimeMetrics> {
    const now = new Date();

    return {
      timestamp: now,
      errors: {
        total: Math.floor(Math.random() * 10),
        rate: Math.floor(Math.random() * 5),
        byProvider: { mock: Math.floor(Math.random() * 10) },
      },
      performance: {
        averageLatency: Math.floor(Math.random() * 200) + 100,
        requestsPerMinute: Math.floor(Math.random() * 100) + 50,
        activeTransactions: this.activeTransactions.size,
      },
      alerts: {
        active: this.mockAlerts.filter(a => a.status === 'open').length,
        triggered: Math.floor(Math.random() * 3),
      },
      health: {
        healthy: 2,
        unhealthy: 0,
        degraded: Math.floor(Math.random() * 2),
      },
    };
  }

  // Private helper methods

  private generateMockData(): void {
    // Generate some initial mock errors
    for (let i = 0; i < 10; i++) {
      const error = new Error(`Mock error ${i + 1}`);
      error.name = 'MockError';
      
      this.captureError(error, {
        level: i % 4 === 0 ? 'error' : i % 3 === 0 ? 'warning' : 'info',
        tags: { mock: 'true', index: i.toString() }
      });
    }

    // Generate some initial mock transactions
    for (let i = 0; i < 20; i++) {
      this.captureTransaction({
        name: `Mock Transaction ${i + 1}`,
        operation: 'mock_operation',
        duration: Math.floor(Math.random() * 1000) + 100,
        status: Math.random() > 0.1 ? 'ok' : 'error',
        tags: { mock: 'true', index: i.toString() }
      });
    }

    // Generate some initial mock metrics
    for (let i = 0; i < 15; i++) {
      this.captureMetric({
        name: `mock_metric_${i + 1}`,
        value: Math.random() * 100,
        unit: 'count',
        tags: { mock: 'true', index: i.toString() }
      });
    }

    // Generate some mock alerts
    for (let i = 0; i < 3; i++) {
      this.generateMockAlert(i === 0 ? 'high' : i === 1 ? 'medium' : 'low');
    }
  }

  private getMockContext(): Record<string, any> {
    return {
      runtime: {
        name: 'mock',
        version: '1.0.0',
      },
      os: {
        name: 'mock-os',
        version: '1.0.0',
      },
      mock: true,
    };
  }

  private trimMockData(): void {
    if (this.mockErrors.length > this.MAX_MOCK_DATA) {
      this.mockErrors = this.mockErrors.slice(-this.MAX_MOCK_DATA);
    }
    
    if (this.mockTransactions.length > this.MAX_MOCK_DATA) {
      this.mockTransactions = this.mockTransactions.slice(-this.MAX_MOCK_DATA);
    }
    
    if (this.mockMetrics.length > this.MAX_MOCK_DATA) {
      this.mockMetrics = this.mockMetrics.slice(-this.MAX_MOCK_DATA);
    }
    
    if (this.mockAlerts.length > this.MAX_MOCK_DATA) {
      this.mockAlerts = this.mockAlerts.slice(-this.MAX_MOCK_DATA);
    }
  }

  private generateId(): string {
    return `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}