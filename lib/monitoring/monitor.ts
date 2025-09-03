import IntegrationManager from '../integrations/manager';
import HealthChecker from '../integrations/health';
import DegradationManager from '../integrations/degradation';
import AlertManager, { MonitoringData } from './alerts';

export interface MonitoringConfig {
  enabled: boolean;
  interval: number; // milliseconds
  healthCheckInterval: number;
  alertingEnabled: boolean;
  metricsRetention: number; // days
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

export interface MetricsSnapshot {
  timestamp: Date;
  health: any;
  metrics: any;
  degradation: any;
  healthCheck: any;
  systemInfo: {
    uptime: number;
    memory: NodeJS.MemoryUsage;
    cpu: number;
    version: string;
  };
}

class SystemMonitor {
  private static instance: SystemMonitor;
  private config: MonitoringConfig;
  private isRunning = false;
  private monitoringInterval?: NodeJS.Timeout;
  private healthCheckInterval?: NodeJS.Timeout;
  private metricsHistory: MetricsSnapshot[] = [];
  private startTime: Date;

  private constructor(config: MonitoringConfig) {
    this.config = config;
    this.startTime = new Date();
  }

  public static getInstance(config?: MonitoringConfig): SystemMonitor {
    if (!SystemMonitor.instance) {
      const defaultConfig: MonitoringConfig = {
        enabled: process.env.NODE_ENV === 'production',
        interval: 30 * 1000, // 30 seconds
        healthCheckInterval: 5 * 60 * 1000, // 5 minutes
        alertingEnabled: true,
        metricsRetention: 7, // 7 days
        logLevel: 'info',
      };
      
      SystemMonitor.instance = new SystemMonitor(config || defaultConfig);
    }
    return SystemMonitor.instance;
  }

  public async start(): Promise<void> {
    if (!this.config.enabled || this.isRunning) {
      return;
    }

    this.log('info', '🔍 Starting system monitoring...');
    this.isRunning = true;

    // Start monitoring loop
    this.monitoringInterval = setInterval(async () => {
      await this.performMonitoringCycle();
    }, this.config.interval);

    // Start health check loop
    this.healthCheckInterval = setInterval(async () => {
      await this.performHealthCheck();
    }, this.config.healthCheckInterval);

    // Perform initial monitoring cycle
    await this.performMonitoringCycle();

    this.log('info', '✅ System monitoring started');
  }

  public async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.log('info', '🛑 Stopping system monitoring...');
    this.isRunning = false;

    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = undefined;
    }

    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = undefined;
    }

    this.log('info', '✅ System monitoring stopped');
  }

  private async performMonitoringCycle(): Promise<void> {
    try {
      this.log('debug', 'Performing monitoring cycle...');

      // Collect metrics
      const snapshot = await this.collectMetrics();
      
      // Store metrics
      this.storeMetrics(snapshot);

      // Evaluate alerts if enabled
      if (this.config.alertingEnabled) {
        await this.evaluateAlerts(snapshot);
      }

      // Clean up old metrics
      this.cleanupOldMetrics();

      this.log('debug', 'Monitoring cycle completed');
    } catch (error) {
      this.log('error', `Monitoring cycle failed: ${error}`);
    }
  }

  private async performHealthCheck(): Promise<void> {
    try {
      this.log('debug', 'Performing health check...');

      const healthChecker = HealthChecker.getInstance();
      await healthChecker.performHealthCheck();

      this.log('debug', 'Health check completed');
    } catch (error) {
      this.log('error', `Health check failed: ${error}`);
    }
  }

  private async collectMetrics(): Promise<MetricsSnapshot> {
    const manager = IntegrationManager.getInstance();
    const healthChecker = HealthChecker.getInstance();
    const degradationManager = DegradationManager.getInstance();

    const health = manager.getHealth();
    const metrics = manager.getMetrics();
    const degradation = degradationManager.getDegradationStatus();
    const healthCheck = await healthChecker.performHealthCheck();

    // Collect system information
    const systemInfo = {
      uptime: Date.now() - this.startTime.getTime(),
      memory: process.memoryUsage(),
      cpu: await this.getCPUUsage(),
      version: process.env.npm_package_version || '1.0.0',
    };

    return {
      timestamp: new Date(),
      health,
      metrics,
      degradation,
      healthCheck,
      systemInfo,
    };
  }

  private async getCPUUsage(): Promise<number> {
    // Simple CPU usage calculation
    const startUsage = process.cpuUsage();
    await new Promise(resolve => setTimeout(resolve, 100));
    const endUsage = process.cpuUsage(startUsage);
    
    const totalUsage = endUsage.user + endUsage.system;
    const totalTime = 100 * 1000; // 100ms in microseconds
    
    return (totalUsage / totalTime) * 100;
  }

  private storeMetrics(snapshot: MetricsSnapshot): void {
    this.metricsHistory.push(snapshot);
    
    // Log key metrics
    this.log('info', `Metrics collected - Health: ${snapshot.healthCheck.status}, Services: ${Object.values(snapshot.health).filter(s => s === 'connected').length}/8 connected`);
  }

  private async evaluateAlerts(snapshot: MetricsSnapshot): Promise<void> {
    try {
      const alertManager = AlertManager.getInstance();
      
      const monitoringData: MonitoringData = {
        health: snapshot.health,
        metrics: snapshot.metrics,
        degradation: snapshot.degradation,
        healthCheck: snapshot.healthCheck,
        timestamp: snapshot.timestamp,
      };

      const newAlerts = await alertManager.evaluateRules(monitoringData);
      
      if (newAlerts.length > 0) {
        this.log('warn', `Generated ${newAlerts.length} new alerts`);
        newAlerts.forEach(alert => {
          this.log('warn', `Alert: ${alert.title} (${alert.severity})`);
        });
      }
    } catch (error) {
      this.log('error', `Alert evaluation failed: ${error}`);
    }
  }

  private cleanupOldMetrics(): void {
    const retentionTime = this.config.metricsRetention * 24 * 60 * 60 * 1000; // Convert days to milliseconds
    const cutoffTime = Date.now() - retentionTime;

    const initialCount = this.metricsHistory.length;
    this.metricsHistory = this.metricsHistory.filter(
      snapshot => snapshot.timestamp.getTime() > cutoffTime
    );

    const removedCount = initialCount - this.metricsHistory.length;
    if (removedCount > 0) {
      this.log('debug', `Cleaned up ${removedCount} old metrics snapshots`);
    }
  }

  public getMetricsHistory(options?: {
    since?: Date;
    limit?: number;
  }): MetricsSnapshot[] {
    let history = [...this.metricsHistory];

    if (options?.since) {
      history = history.filter(snapshot => snapshot.timestamp >= options.since!);
    }

    // Sort by timestamp (newest first)
    history.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (options?.limit) {
      history = history.slice(0, options.limit);
    }

    return history;
  }

  public getCurrentMetrics(): MetricsSnapshot | null {
    return this.metricsHistory.length > 0 
      ? this.metricsHistory[this.metricsHistory.length - 1] 
      : null;
  }

  public getSystemStats(): {
    uptime: number;
    metricsCount: number;
    isRunning: boolean;
    config: MonitoringConfig;
    lastSnapshot?: Date;
  } {
    const lastSnapshot = this.metricsHistory.length > 0 
      ? this.metricsHistory[this.metricsHistory.length - 1].timestamp
      : undefined;

    return {
      uptime: Date.now() - this.startTime.getTime(),
      metricsCount: this.metricsHistory.length,
      isRunning: this.isRunning,
      config: this.config,
      lastSnapshot,
    };
  }

  public async generateReport(): Promise<string> {
    const currentMetrics = this.getCurrentMetrics();
    const alertManager = AlertManager.getInstance();
    const alerts = alertManager.getAlerts({ resolved: false });
    const alertStats = alertManager.getAlertStats();

    if (!currentMetrics) {
      return 'No metrics available';
    }

    const report = `
# CloneGPT System Monitoring Report
Generated: ${new Date().toISOString()}

## System Overview
- Status: ${currentMetrics.healthCheck.status.toUpperCase()}
- Uptime: ${this.formatUptime(currentMetrics.systemInfo.uptime)}
- Version: ${currentMetrics.systemInfo.version}

## Service Health
${Object.entries(currentMetrics.health).map(([service, status]) => 
  `- ${service}: ${status.toUpperCase()}`
).join('\n')}

## System Resources
- Memory Usage: ${(currentMetrics.systemInfo.memory.heapUsed / 1024 / 1024).toFixed(2)} MB
- CPU Usage: ${currentMetrics.systemInfo.cpu.toFixed(2)}%

## Alerts
- Total Alerts: ${alertStats.total}
- Unresolved: ${alertStats.unresolved}
- Critical: ${alertStats.bySeverity.critical || 0}
- High: ${alertStats.bySeverity.high || 0}
- Medium: ${alertStats.bySeverity.medium || 0}
- Low: ${alertStats.bySeverity.low || 0}

## Recent Unresolved Alerts
${alerts.slice(0, 5).map(alert => 
  `- [${alert.severity.toUpperCase()}] ${alert.title} (${alert.timestamp.toISOString()})`
).join('\n') || 'No unresolved alerts'}

## Degradation Status
${currentMetrics.degradation.isActive 
  ? `- Active degradation affecting ${currentMetrics.degradation.affectedServices.length} services
- User Impact: ${currentMetrics.degradation.userImpact.toUpperCase()}
- Affected Services: ${currentMetrics.degradation.affectedServices.join(', ')}`
  : '- No active degradation'}

## Monitoring Configuration
- Monitoring Interval: ${this.config.interval / 1000}s
- Health Check Interval: ${this.config.healthCheckInterval / 1000}s
- Metrics Retention: ${this.config.metricsRetention} days
- Alerting: ${this.config.alertingEnabled ? 'Enabled' : 'Disabled'}
`;

    return report.trim();
  }

  private formatUptime(uptimeMs: number): string {
    const seconds = Math.floor(uptimeMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  private log(level: string, message: string): void {
    const levels = ['debug', 'info', 'warn', 'error'];
    const configLevel = levels.indexOf(this.config.logLevel);
    const messageLevel = levels.indexOf(level);

    if (messageLevel >= configLevel) {
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] [MONITOR] [${level.toUpperCase()}] ${message}`);
    }
  }

  public updateConfig(updates: Partial<MonitoringConfig>): void {
    this.config = { ...this.config, ...updates };
    
    // Restart monitoring if interval changed and monitoring is running
    if (this.isRunning && (updates.interval || updates.healthCheckInterval)) {
      this.stop().then(() => this.start());
    }
  }
}

export default SystemMonitor;