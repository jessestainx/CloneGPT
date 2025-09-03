import { EventEmitter } from 'events';
import type {
  IntegrationProvider,
  MonitoringConfig,
  HealthCheck,
  SystemHealth,
  UptimeCheck,
  UptimeResult
} from './types';
import { integrationLogger } from './IntegrationLogger';
import { alertManager } from './alerting';

/**
 * System Health Monitoring Service
 * Monitors system uptime, health checks, and service availability
 */
export class SystemHealthService extends EventEmitter {
  private config: MonitoringConfig;
  private healthChecks = new Map<string, HealthCheck & { interval?: NodeJS.Timeout }>();
  private uptimeChecks = new Map<string, UptimeCheck & { interval?: NodeJS.Timeout }>();
  private uptimeResults = new Map<string, UptimeResult[]>();
  private systemStatus = {
    overall: 'healthy' as 'healthy' | 'unhealthy' | 'degraded',
    uptime: 0,
    startTime: new Date(),
    lastHealthCheck: new Date(),
    services: new Map<IntegrationProvider, {
      status: 'healthy' | 'unhealthy' | 'degraded' | 'unknown';
      lastCheck: Date;
      responseTime?: number;
      error?: string;
    }>()
  };

  private monitoringInterval: NodeJS.Timeout | null = null;
  private readonly MONITORING_INTERVAL = 30000; // 30 seconds
  private readonly UPTIME_RESULT_BUFFER_SIZE = 1000;
  private readonly HEALTH_CHECK_TIMEOUT = 10000; // 10 seconds
  private readonly UPTIME_CHECK_TIMEOUT = 30000; // 30 seconds

  constructor(config: MonitoringConfig) {
    super();
    this.config = config;
    this.systemStatus.startTime = new Date();
  }

  async initialize(): Promise<void> {
    try {
      // Start system monitoring
      this.startSystemMonitoring();

      // Setup default health checks
      await this.setupDefaultHealthChecks();

      // Setup health alert rules
      await this.setupHealthAlertRules();

      integrationLogger.info('monitoring', 'System health service initialized');
      this.emit('initialized');
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to initialize system health service', error);
      throw error;
    }
  }

  async shutdown(): Promise<void> {
    try {
      // Stop system monitoring
      if (this.monitoringInterval) {
        clearInterval(this.monitoringInterval);
        this.monitoringInterval = null;
      }

      // Stop all health checks
      for (const [checkId, healthCheck] of this.healthChecks.entries()) {
        if (healthCheck.interval) {
          clearInterval(healthCheck.interval);
        }
      }

      // Stop all uptime checks
      for (const [checkId, uptimeCheck] of this.uptimeChecks.entries()) {
        if (uptimeCheck.interval) {
          clearInterval(uptimeCheck.interval);
        }
      }

      integrationLogger.info('monitoring', 'System health service shutdown');
      this.emit('shutdown');
    } catch (error) {
      integrationLogger.error('monitoring', 'Error during system health shutdown', error);
    }
  }

  /**
   * Add a health check for a service
   */
  async addHealthCheck(
    name: string,
    provider: IntegrationProvider,
    checkFn: () => Promise<boolean>,
    interval = 60000, // 1 minute
    timeout = this.HEALTH_CHECK_TIMEOUT
  ): Promise<string> {
    const checkId = this.generateId();
    
    const healthCheck: HealthCheck & { interval?: NodeJS.Timeout } = {
      id: checkId,
      name,
      provider,
      status: 'unknown',
      lastCheck: new Date(),
      tags: { provider, type: 'health_check' }
    };

    // Start periodic health checking
    const checkInterval = setInterval(async () => {
      await this.performHealthCheck(checkId, checkFn, timeout);
    }, interval);

    healthCheck.interval = checkInterval;
    this.healthChecks.set(checkId, healthCheck);

    // Perform initial check
    await this.performHealthCheck(checkId, checkFn, timeout);

    integrationLogger.info('monitoring', `Health check added: ${name}`, { 
      provider, 
      checkId, 
      interval 
    });
    
    return checkId;
  }

  /**
   * Remove a health check
   */
  removeHealthCheck(checkId: string): void {
    const healthCheck = this.healthChecks.get(checkId);
    
    if (healthCheck) {
      // Clear interval
      if (healthCheck.interval) {
        clearInterval(healthCheck.interval);
      }
      
      this.healthChecks.delete(checkId);
      
      integrationLogger.info('monitoring', `Health check removed: ${healthCheck.name}`, { 
        provider: healthCheck.provider, 
        checkId 
      });

      this.emit('health-check-removed', { checkId, healthCheck });
    }
  }

  /**
   * Add an uptime check for a URL
   */
  async addUptimeCheck(
    name: string,
    url: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'HEAD' = 'GET',
    interval = 300000, // 5 minutes
    timeout = this.UPTIME_CHECK_TIMEOUT,
    expectedStatus = [200],
    headers?: Record<string, string>
  ): Promise<string> {
    const checkId = this.generateId();
    
    const uptimeCheck: UptimeCheck & { interval?: NodeJS.Timeout } = {
      id: checkId,
      name,
      url,
      method,
      headers,
      timeout: timeout / 1000, // Convert to seconds
      interval: interval / 60000, // Convert to minutes
      expectedStatus,
      enabled: true,
      tags: { type: 'uptime_check' },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Start periodic uptime checking
    const checkInterval = setInterval(async () => {
      await this.performUptimeCheck(checkId);
    }, interval);

    uptimeCheck.interval = checkInterval;
    this.uptimeChecks.set(checkId, uptimeCheck);

    // Initialize results array
    this.uptimeResults.set(checkId, []);

    // Perform initial check
    await this.performUptimeCheck(checkId);

    integrationLogger.info('monitoring', `Uptime check added: ${name}`, { 
      url, 
      checkId, 
      interval 
    });
    
    return checkId;
  }

  /**
   * Remove an uptime check
   */
  removeUptimeCheck(checkId: string): void {
    const uptimeCheck = this.uptimeChecks.get(checkId);
    
    if (uptimeCheck) {
      // Clear interval
      if (uptimeCheck.interval) {
        clearInterval(uptimeCheck.interval);
      }
      
      this.uptimeChecks.delete(checkId);
      this.uptimeResults.delete(checkId);
      
      integrationLogger.info('monitoring', `Uptime check removed: ${uptimeCheck.name}`, { 
        url: uptimeCheck.url, 
        checkId 
      });

      this.emit('uptime-check-removed', { checkId, uptimeCheck });
    }
  }

  /**
   * Get current system health status
   */
  async getSystemHealth(): Promise<SystemHealth> {
    const checks = Array.from(this.healthChecks.values()).map(hc => ({
      id: hc.id,
      name: hc.name,
      provider: hc.provider,
      status: hc.status,
      lastCheck: hc.lastCheck,
      nextCheck: hc.nextCheck,
      responseTime: hc.responseTime,
      message: hc.message,
      details: hc.details,
      tags: hc.tags
    }));
    
    const summary = {
      total: checks.length,
      healthy: checks.filter(c => c.status === 'healthy').length,
      unhealthy: checks.filter(c => c.status === 'unhealthy').length,
      degraded: checks.filter(c => c.status === 'degraded').length,
      unknown: checks.filter(c => c.status === 'unknown').length
    };

    // Determine overall status
    let overall: 'healthy' | 'unhealthy' | 'degraded' = 'healthy';
    
    if (summary.unhealthy > 0) {
      overall = 'unhealthy';
    } else if (summary.degraded > 0) {
      overall = 'degraded';
    }

    this.systemStatus.overall = overall;
    this.systemStatus.lastHealthCheck = new Date();

    return {
      overall,
      checks,
      summary,
      lastUpdated: new Date()
    };
  }

  /**
   * Get uptime statistics for a check
   */
  getUptimeStats(checkId: string, timeRange?: { start: Date; end: Date }): {
    uptime: number;
    downtime: number;
    averageResponseTime: number;
    totalChecks: number;
    successfulChecks: number;
    failedChecks: number;
    incidents: Array<{ start: Date; end?: Date; duration?: number; reason: string }>;
  } | null {
    const results = this.uptimeResults.get(checkId);
    
    if (!results) {
      return null;
    }

    let filteredResults = results;
    
    if (timeRange) {
      filteredResults = results.filter(r => 
        r.timestamp >= timeRange.start && r.timestamp <= timeRange.end
      );
    }

    const totalChecks = filteredResults.length;
    const successfulChecks = filteredResults.filter(r => r.status === 'up').length;
    const failedChecks = totalChecks - successfulChecks;
    
    const uptime = totalChecks > 0 ? (successfulChecks / totalChecks) * 100 : 100;
    const downtime = totalChecks > 0 ? (failedChecks / totalChecks) * 100 : 0;

    const responseTimes = filteredResults
      .filter(r => r.responseTime !== undefined)
      .map(r => r.responseTime!);
    
    const averageResponseTime = responseTimes.length > 0 
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length 
      : 0;

    // Calculate incidents (consecutive failures)
    const incidents: Array<{ start: Date; end?: Date; duration?: number; reason: string }> = [];
    let currentIncident: { start: Date; end?: Date; duration?: number; reason: string } | null = null;

    for (const result of filteredResults.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())) {
      if (result.status !== 'up') {
        if (!currentIncident) {
          currentIncident = {
            start: result.timestamp,
            reason: result.error || `Status: ${result.status}`
          };
        }
      } else if (currentIncident) {
        currentIncident.end = result.timestamp;
        currentIncident.duration = currentIncident.end.getTime() - currentIncident.start.getTime();
        incidents.push(currentIncident);
        currentIncident = null;
      }
    }

    // Close any ongoing incident
    if (currentIncident) {
      incidents.push(currentIncident);
    }

    return {
      uptime,
      downtime,
      averageResponseTime,
      totalChecks,
      successfulChecks,
      failedChecks,
      incidents
    };
  }

  /**
   * Get all uptime checks
   */
  getUptimeChecks(): Array<UptimeCheck & { stats?: any }> {
    return Array.from(this.uptimeChecks.values()).map(check => {
      const stats = this.getUptimeStats(check.id);
      return {
        id: check.id,
        name: check.name,
        url: check.url,
        method: check.method,
        headers: check.headers,
        timeout: check.timeout,
        interval: check.interval,
        expectedStatus: check.expectedStatus,
        enabled: check.enabled,
        tags: check.tags,
        createdAt: check.createdAt,
        updatedAt: check.updatedAt,
        stats
      };
    });
  }

  /**
   * Get system uptime
   */
  getSystemUptime(): {
    uptime: number; // in seconds
    uptimePercentage: number;
    startTime: Date;
    lastCheck: Date;
  } {
    const now = new Date();
    const uptimeMs = now.getTime() - this.systemStatus.startTime.getTime();
    const uptimeSeconds = Math.floor(uptimeMs / 1000);
    
    // Calculate uptime percentage based on health checks
    const healthChecks = Array.from(this.healthChecks.values());
    const healthyChecks = healthChecks.filter(hc => hc.status === 'healthy').length;
    const uptimePercentage = healthChecks.length > 0 
      ? (healthyChecks / healthChecks.length) * 100 
      : 100;

    return {
      uptime: uptimeSeconds,
      uptimePercentage,
      startTime: this.systemStatus.startTime,
      lastCheck: this.systemStatus.lastHealthCheck
    };
  }

  // Private methods

  private async setupDefaultHealthChecks(): Promise<void> {
    // Add basic system health checks
    await this.addHealthCheck(
      'System Memory',
      'openai',
      async () => {
        if (typeof process !== 'undefined') {
          const memUsage = process.memoryUsage();
          const memoryUsagePercent = memUsage.heapUsed / memUsage.heapTotal;
          return memoryUsagePercent < 0.9; // Less than 90% memory usage
        }
        return true;
      },
      60000 // Check every minute
    );

    await this.addHealthCheck(
      'System Uptime',
      'openai',
      async () => {
        if (typeof process !== 'undefined') {
          const uptime = process.uptime();
          return uptime > 0; // System is running
        }
        return true;
      },
      300000 // Check every 5 minutes
    );
  }

  private async setupHealthAlertRules(): Promise<void> {
    const healthRules = [
      {
        name: 'Service Down',
        description: 'Triggers when a service health check fails',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'uptime' as const,
          metric: 'service_health',
          operator: 'lt' as const,
          threshold: 100,
          timeWindow: 1,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 5,
        severity: 'critical' as const,
        tags: { category: 'availability', type: 'service_health' }
      },
      {
        name: 'System Degraded',
        description: 'Triggers when system health is degraded',
        enabled: true,
        provider: 'openai' as IntegrationProvider,
        conditions: [{
          type: 'uptime' as const,
          metric: 'system_health',
          operator: 'lt' as const,
          threshold: 95,
          timeWindow: 5,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 15,
        severity: 'medium' as const,
        tags: { category: 'availability', type: 'system_health' }
      }
    ];

    for (const rule of healthRules) {
      try {
        await alertManager.createRule(rule);
      } catch (error) {
        // Rule might already exist, ignore
        integrationLogger.debug('monitoring', `Health alert rule creation skipped: ${rule.name}`, error);
      }
    }
  }

  private startSystemMonitoring(): void {
    this.monitoringInterval = setInterval(async () => {
      try {
        // Update system status
        await this.updateSystemStatus();
        
        // Check for system-wide health issues
        await this.checkSystemHealthAlerts();
        
        this.emit('system-monitoring-cycle-completed');
      } catch (error) {
        integrationLogger.error('monitoring', 'System monitoring cycle failed', error);
      }
    }, this.MONITORING_INTERVAL);
  }

  private async performHealthCheck(
    checkId: string, 
    checkFn: () => Promise<boolean>, 
    timeout: number
  ): Promise<void> {
    const healthCheck = this.healthChecks.get(checkId);
    
    if (!healthCheck) {
      return;
    }

    const startTime = Date.now();
    
    try {
      // Run health check with timeout
      const isHealthy = await Promise.race([
        checkFn(),
        new Promise<boolean>((_, reject) => 
          setTimeout(() => reject(new Error('Health check timeout')), timeout)
        )
      ]);

      const responseTime = Date.now() - startTime;

      healthCheck.status = isHealthy ? 'healthy' : 'unhealthy';
      healthCheck.lastCheck = new Date();
      healthCheck.responseTime = responseTime;
      healthCheck.message = isHealthy ? 'OK' : 'Health check failed';
      delete healthCheck.details;

      // Update service status
      this.systemStatus.services.set(healthCheck.provider, {
        status: healthCheck.status,
        lastCheck: healthCheck.lastCheck,
        responseTime
      });

      // Check for alerts
      if (!isHealthy) {
        await this.triggerHealthAlert(healthCheck.provider, healthCheck.name, 'Health check failed');
      }

      this.emit('health-check-completed', { checkId, healthCheck, isHealthy });

      integrationLogger.debug('monitoring', `Health check completed: ${healthCheck.name}`, {
        checkId,
        status: healthCheck.status,
        responseTime,
        provider: healthCheck.provider
      });
    } catch (error) {
      const responseTime = Date.now() - startTime;

      healthCheck.status = 'unhealthy';
      healthCheck.lastCheck = new Date();
      healthCheck.responseTime = responseTime;
      healthCheck.message = error instanceof Error ? error.message : 'Unknown error';
      healthCheck.details = { error: error instanceof Error ? error.stack : String(error) };

      // Update service status
      this.systemStatus.services.set(healthCheck.provider, {
        status: 'unhealthy',
        lastCheck: healthCheck.lastCheck,
        responseTime,
        error: healthCheck.message
      });

      await this.triggerHealthAlert(
        healthCheck.provider, 
        healthCheck.name, 
        `Health check error: ${healthCheck.message}`
      );
      
      this.emit('health-check-failed', { checkId, healthCheck, error });

      integrationLogger.error('monitoring', `Health check failed: ${healthCheck.name}`, error, {
        checkId,
        provider: healthCheck.provider,
        responseTime
      });
    }
  }

  private async performUptimeCheck(checkId: string): Promise<void> {
    const uptimeCheck = this.uptimeChecks.get(checkId);
    
    if (!uptimeCheck || !uptimeCheck.enabled) {
      return;
    }

    const startTime = Date.now();
    
    try {
      // Perform HTTP request
      const response = await this.makeHttpRequest(
        uptimeCheck.url,
        uptimeCheck.method,
        uptimeCheck.headers,
        uptimeCheck.timeout * 1000
      );

      const responseTime = Date.now() - startTime;
      const isUp = uptimeCheck.expectedStatus?.includes(response.status) ?? true;

      const result: UptimeResult = {
        id: this.generateId(),
        checkId,
        timestamp: new Date(),
        status: isUp ? 'up' : 'down',
        responseTime,
        statusCode: response.status
      };

      // Add to results
      const results = this.uptimeResults.get(checkId) || [];
      results.push(result);
      
      // Trim results buffer
      if (results.length > this.UPTIME_RESULT_BUFFER_SIZE) {
        results.splice(0, results.length - this.UPTIME_RESULT_BUFFER_SIZE);
      }
      
      this.uptimeResults.set(checkId, results);

      // Check for alerts
      if (!isUp) {
        await this.triggerUptimeAlert(uptimeCheck, result);
      }

      this.emit('uptime-check-completed', { checkId, uptimeCheck, result });

      integrationLogger.debug('monitoring', `Uptime check completed: ${uptimeCheck.name}`, {
        checkId,
        status: result.status,
        responseTime,
        statusCode: response.status,
        url: uptimeCheck.url
      });
    } catch (error) {
      const responseTime = Date.now() - startTime;

      const result: UptimeResult = {
        id: this.generateId(),
        checkId,
        timestamp: new Date(),
        status: 'error',
        responseTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };

      // Add to results
      const results = this.uptimeResults.get(checkId) || [];
      results.push(result);
      
      // Trim results buffer
      if (results.length > this.UPTIME_RESULT_BUFFER_SIZE) {
        results.splice(0, results.length - this.UPTIME_RESULT_BUFFER_SIZE);
      }
      
      this.uptimeResults.set(checkId, results);

      await this.triggerUptimeAlert(uptimeCheck, result);
      
      this.emit('uptime-check-failed', { checkId, uptimeCheck, result, error });

      integrationLogger.error('monitoring', `Uptime check failed: ${uptimeCheck.name}`, error, {
        checkId,
        url: uptimeCheck.url,
        responseTime
      });
    }
  }

  private async makeHttpRequest(
    url: string,
    method: string,
    headers?: Record<string, string>,
    timeout = 30000
  ): Promise<{ status: number; headers: Record<string, string> }> {
    // Simple HTTP request implementation
    // In a real implementation, you'd use fetch or axios with proper timeout handling
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method,
        headers,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      return {
        status: response.status,
        headers: Object.fromEntries(response.headers.entries())
      };
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  private async updateSystemStatus(): Promise<void> {
    const systemHealth = await this.getSystemHealth();
    this.systemStatus.overall = systemHealth.overall;
    this.systemStatus.lastHealthCheck = new Date();
    
    // Calculate system uptime
    const uptimeInfo = this.getSystemUptime();
    this.systemStatus.uptime = uptimeInfo.uptimePercentage;
  }

  private async checkSystemHealthAlerts(): Promise<void> {
    const systemHealth = await this.getSystemHealth();
    
    // Check for system-wide health issues
    if (systemHealth.overall === 'unhealthy') {
      await this.triggerSystemHealthAlert('unhealthy', systemHealth.summary);
    } else if (systemHealth.overall === 'degraded') {
      await this.triggerSystemHealthAlert('degraded', systemHealth.summary);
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

  private async triggerUptimeAlert(uptimeCheck: UptimeCheck, result: UptimeResult): Promise<void> {
    const message = `Uptime check failed: ${uptimeCheck.name} (${uptimeCheck.url})`;
    
    try {
      await alertManager.triggerAlert('uptime-check-alert', message, {
        checkId: uptimeCheck.id,
        checkName: uptimeCheck.name,
        url: uptimeCheck.url,
        status: result.status,
        error: result.error,
        timestamp: result.timestamp
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger uptime alert', error);
    }
  }

  private async triggerSystemHealthAlert(
    status: 'unhealthy' | 'degraded',
    summary: any
  ): Promise<void> {
    const message = `System health is ${status}: ${summary.unhealthy} unhealthy, ${summary.degraded} degraded services`;
    
    try {
      await alertManager.triggerAlert('system-health-alert', message, {
        status,
        summary,
        timestamp: new Date()
      });
    } catch (error) {
      integrationLogger.error('monitoring', 'Failed to trigger system health alert', error);
    }
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton instance
export const systemHealthService = new SystemHealthService({
  provider: 'mock',
  environment: process.env.NODE_ENV || 'development',
  enableUptime: true,
  enableAlerts: true,
  enableDebug: process.env.NODE_ENV === 'development'
});