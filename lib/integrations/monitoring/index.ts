// Main monitoring components
export { MonitoringManager, monitoringManager } from './MonitoringManager';
export { ErrorMonitoringService, errorMonitoringService } from './ErrorMonitoringService';
export { PerformanceMonitoringService, performanceMonitoringService } from './PerformanceMonitoringService';
export { SystemHealthService, systemHealthService } from './SystemHealthService';
export { AlertManager, alertManager } from './alerting';

// Middleware and utilities
export { 
  MonitoringMiddleware, 
  monitoringMiddleware,
  withMonitoring,
  withErrorCapture,
  withPerformanceTracking,
  apiRouteMiddleware,
  captureError,
  recordMetric
} from './middleware';

// Types
export type * from './types';

// Factory and service
export { MonitoringFactory } from './factory';
export { MonitoringService } from './service';

// Logger and metrics
export { integrationLogger } from './IntegrationLogger';
export { metricsCollector } from './MetricsCollector';

// Mock service
export { MonitoringMock } from './mock';

// Convenience functions for easy integration
export const monitoring = {
  // Initialize monitoring
  async initialize() {
    return monitoringManager.initialize();
  },

  // Error monitoring
  async captureError(error: Error, provider: any, context?: any) {
    return monitoringManager.captureError(error, provider, context);
  },

  // Performance monitoring
  startTransaction(name: string, operation: string, provider: any, tags?: any) {
    return monitoringManager.startTransaction(name, operation, provider, tags);
  },

  async finishTransaction(transactionId: string, status?: any, tags?: any) {
    return monitoringManager.finishTransaction(transactionId, status, tags);
  },

  recordMetric(name: string, value: number, provider: any, unit?: string, tags?: any) {
    return monitoringManager.recordMetric(name, value, provider, unit, tags);
  },

  // Health monitoring
  async addHealthCheck(name: string, provider: any, checkFn: () => Promise<boolean>, interval?: number) {
    return monitoringManager.addHealthCheck(name, provider, checkFn, interval);
  },

  async addUptimeCheck(name: string, url: string, method?: any, interval?: number, timeout?: number, expectedStatus?: number[], headers?: any) {
    return monitoringManager.addUptimeCheck(name, url, method, interval, timeout, expectedStatus, headers);
  },

  // Dashboard and reporting
  async getDashboardData() {
    return monitoringManager.getDashboardData();
  },

  async getRealTimeMetrics() {
    return monitoringManager.getRealTimeMetrics();
  },

  async getSystemHealth() {
    return monitoringManager.getSystemHealth();
  },

  // Alert management
  async getActiveAlerts() {
    return monitoringManager.getActiveAlerts();
  },

  async acknowledgeAlert(alertId: string, userId: string) {
    return monitoringManager.acknowledgeAlert(alertId, userId);
  },

  async resolveAlert(alertId: string, userId: string) {
    return monitoringManager.resolveAlert(alertId, userId);
  }
};

// Default export
export default monitoring;