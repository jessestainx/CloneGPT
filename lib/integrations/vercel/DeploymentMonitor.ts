import { EventEmitter } from 'events';
import type { VercelService, VercelDeployment } from './VercelService';
import type { IntegrationResponse } from '../base/types';

export interface DeploymentStatus {
  id: string;
  projectId: string;
  status: 'pending' | 'building' | 'ready' | 'error';
  url?: string;
  progress?: number;
  logs: DeploymentLog[];
  startTime: Date;
  endTime?: Date;
  duration?: number;
  error?: string;
  buildStats?: {
    totalFiles: number;
    totalSize: number;
    buildTime: number;
    functions: number;
  };
}

export interface DeploymentLog {
  id: string;
  timestamp: Date;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  source: 'build' | 'runtime' | 'system';
  metadata?: Record<string, any>;
}

export interface DeploymentMetrics {
  deploymentId: string;
  totalDeployments: number;
  successfulDeployments: number;
  failedDeployments: number;
  averageBuildTime: number;
  averageDeployTime: number;
  successRate: number;
  lastDeployment?: Date;
  buildTrends: Array<{
    date: Date;
    buildTime: number;
    success: boolean;
  }>;
}

export interface MonitoringConfig {
  pollInterval: number; // milliseconds
  maxRetries: number;
  logRetention: number; // days
  enableRealTimeUpdates: boolean;
  webhookUrl?: string;
}

/**
 * Deployment monitoring service for Vercel deployments
 * Provides real-time status tracking, log aggregation, and failure analysis
 */
export class DeploymentMonitor extends EventEmitter {
  private vercelService: VercelService;
  private config: MonitoringConfig;
  private activeMonitors = new Map<string, NodeJS.Timeout>();
  private deploymentCache = new Map<string, DeploymentStatus>();
  private metricsCache = new Map<string, DeploymentMetrics>();
  private logBuffer = new Map<string, DeploymentLog[]>();

  constructor(vercelService: VercelService, config: MonitoringConfig) {
    super();
    this.vercelService = vercelService;
    this.config = config;
    
    // Set up periodic cleanup
    setInterval(() => this.cleanup(), 60000); // Clean up every minute
  }

  /**
   * Start monitoring a deployment
   */
  public async startMonitoring(deploymentId: string, projectId?: string): Promise<void> {
    if (this.activeMonitors.has(deploymentId)) {
      console.log(`Already monitoring deployment ${deploymentId}`);
      return;
    }

    console.log(`Starting monitoring for deployment ${deploymentId}`);
    
    // Initialize deployment status
    const initialStatus: DeploymentStatus = {
      id: deploymentId,
      projectId: projectId || '',
      status: 'pending',
      logs: [],
      startTime: new Date()
    };
    
    this.deploymentCache.set(deploymentId, initialStatus);
    this.logBuffer.set(deploymentId, []);
    
    // Start polling
    const monitor = setInterval(async () => {
      try {
        await this.pollDeploymentStatus(deploymentId);
      } catch (error) {
        console.error(`Error polling deployment ${deploymentId}:`, error);
        this.emit('monitoring-error', { deploymentId, error });
      }
    }, this.config.pollInterval);
    
    this.activeMonitors.set(deploymentId, monitor);
    
    // Emit monitoring started event
    this.emit('monitoring-started', { deploymentId, projectId });
    
    // Get initial status
    await this.pollDeploymentStatus(deploymentId);
  }

  /**
   * Stop monitoring a deployment
   */
  public stopMonitoring(deploymentId: string): void {
    const monitor = this.activeMonitors.get(deploymentId);
    if (monitor) {
      clearInterval(monitor);
      this.activeMonitors.delete(deploymentId);
      
      console.log(`Stopped monitoring deployment ${deploymentId}`);
      this.emit('monitoring-stopped', { deploymentId });
    }
  }

  /**
   * Get current deployment status
   */
  public getDeploymentStatus(deploymentId: string): DeploymentStatus | null {
    return this.deploymentCache.get(deploymentId) || null;
  }

  /**
   * Get deployment logs
   */
  public getDeploymentLogs(
    deploymentId: string,
    options: {
      level?: 'info' | 'warn' | 'error' | 'debug';
      source?: 'build' | 'runtime' | 'system';
      since?: Date;
      limit?: number;
    } = {}
  ): DeploymentLog[] {
    const status = this.deploymentCache.get(deploymentId);
    if (!status) return [];
    
    let logs = status.logs;
    
    // Filter by level
    if (options.level) {
      logs = logs.filter(log => log.level === options.level);
    }
    
    // Filter by source
    if (options.source) {
      logs = logs.filter(log => log.source === options.source);
    }
    
    // Filter by timestamp
    if (options.since) {
      logs = logs.filter(log => log.timestamp >= options.since!);
    }
    
    // Limit results
    if (options.limit) {
      logs = logs.slice(-options.limit);
    }
    
    return logs;
  }

  /**
   * Get deployment metrics for a project
   */
  public async getProjectMetrics(projectId: string): Promise<DeploymentMetrics> {
    let metrics = this.metricsCache.get(projectId);
    
    if (!metrics) {
      metrics = await this.calculateProjectMetrics(projectId);
      this.metricsCache.set(projectId, metrics);
    }
    
    return metrics;
  }

  /**
   * Analyze deployment failures
   */
  public async analyzeFailures(
    deploymentId: string
  ): Promise<{
    errorType: 'build' | 'runtime' | 'timeout' | 'resource' | 'unknown';
    errorMessage: string;
    suggestions: string[];
    relatedLogs: DeploymentLog[];
  }> {
    const status = this.deploymentCache.get(deploymentId);
    if (!status || status.status !== 'error') {
      throw new Error('Deployment is not in error state or not found');
    }
    
    const errorLogs = status.logs.filter(log => log.level === 'error');
    const lastError = errorLogs[errorLogs.length - 1];
    
    let errorType: 'build' | 'runtime' | 'timeout' | 'resource' | 'unknown' = 'unknown';
    let suggestions: string[] = [];
    
    if (lastError) {
      const message = lastError.message.toLowerCase();
      
      // Analyze error patterns
      if (message.includes('build') || message.includes('compile')) {
        errorType = 'build';
        suggestions = [
          'Check your build command and configuration',
          'Verify all dependencies are properly installed',
          'Review build logs for specific error messages',
          'Ensure your code compiles locally'
        ];
      } else if (message.includes('timeout')) {
        errorType = 'timeout';
        suggestions = [
          'Optimize your build process to reduce build time',
          'Consider splitting large builds into smaller chunks',
          'Check for infinite loops or hanging processes',
          'Increase timeout limits if possible'
        ];
      } else if (message.includes('memory') || message.includes('resource')) {
        errorType = 'resource';
        suggestions = [
          'Optimize memory usage in your build process',
          'Reduce the size of your dependencies',
          'Consider upgrading to a higher tier plan',
          'Use build caching to reduce resource usage'
        ];
      } else if (message.includes('runtime') || message.includes('function')) {
        errorType = 'runtime';
        suggestions = [
          'Check your runtime configuration',
          'Verify environment variables are set correctly',
          'Review function code for runtime errors',
          'Check compatibility with the target runtime'
        ];
      }
    }
    
    return {
      errorType,
      errorMessage: status.error || lastError?.message || 'Unknown error',
      suggestions,
      relatedLogs: errorLogs.slice(-10) // Last 10 error logs
    };
  }

  /**
   * Get real-time deployment updates via Server-Sent Events
   */
  public getRealtimeUpdates(deploymentId: string): EventSource | null {
    if (!this.config.enableRealTimeUpdates) {
      return null;
    }
    
    // This would typically connect to a real-time endpoint
    // For now, we'll simulate it with our polling mechanism
    const eventSource = new EventTarget() as any;
    
    // Listen to our internal events and forward them
    const handler = (data: any) => {
      if (data.deploymentId === deploymentId) {
        const event = new CustomEvent('message', {
          detail: { data: JSON.stringify(data) }
        });
        eventSource.dispatchEvent(event);
      }
    };
    
    this.on('status-updated', handler);
    this.on('logs-updated', handler);
    
    // Cleanup function
    eventSource.close = () => {
      this.off('status-updated', handler);
      this.off('logs-updated', handler);
    };
    
    return eventSource;
  }

  /**
   * Export deployment logs
   */
  public exportLogs(
    deploymentId: string,
    format: 'json' | 'csv' | 'txt' = 'json'
  ): string {
    const logs = this.getDeploymentLogs(deploymentId);
    
    switch (format) {
      case 'json':
        return JSON.stringify(logs, null, 2);
        
      case 'csv':
        const headers = 'timestamp,level,source,message\n';
        const rows = logs.map(log => 
          `${log.timestamp.toISOString()},${log.level},${log.source},"${log.message.replace(/"/g, '""')}"`
        ).join('\n');
        return headers + rows;
        
      case 'txt':
        return logs.map(log => 
          `[${log.timestamp.toISOString()}] ${log.level.toUpperCase()} (${log.source}): ${log.message}`
        ).join('\n');
        
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  // Private methods

  private async pollDeploymentStatus(deploymentId: string): Promise<void> {
    try {
      const response = await this.vercelService.getDeploymentStatus(deploymentId);
      
      if (!response.success || !response.data) {
        throw new Error('Failed to get deployment status');
      }
      
      const vercelStatus = response.data;
      const currentStatus = this.deploymentCache.get(deploymentId);
      
      if (!currentStatus) return;
      
      // Update status
      const wasCompleted = currentStatus.status === 'ready' || currentStatus.status === 'error';
      const isNowCompleted = vercelStatus.status === 'ready' || vercelStatus.status === 'error';
      
      const updatedStatus: DeploymentStatus = {
        ...currentStatus,
        status: vercelStatus.status,
        url: vercelStatus.url,
        endTime: vercelStatus.readyAt,
        duration: vercelStatus.readyAt ? 
          vercelStatus.readyAt.getTime() - currentStatus.startTime.getTime() : undefined,
        error: vercelStatus.status === 'error' ? 'Deployment failed' : undefined
      };
      
      // Update logs if available
      if (vercelStatus.logs) {
        const newLogs = this.parseVercelLogs(vercelStatus.logs, deploymentId);
        updatedStatus.logs = [...currentStatus.logs, ...newLogs];
        
        if (newLogs.length > 0) {
          this.emit('logs-updated', { deploymentId, logs: newLogs });
        }
      }
      
      this.deploymentCache.set(deploymentId, updatedStatus);
      
      // Emit status update
      this.emit('status-updated', {
        deploymentId,
        status: updatedStatus.status,
        previousStatus: currentStatus.status,
        url: updatedStatus.url
      });
      
      // Handle completion
      if (!wasCompleted && isNowCompleted) {
        this.stopMonitoring(deploymentId);
        
        if (vercelStatus.status === 'ready') {
          this.emit('deployment-completed', {
            deploymentId,
            url: updatedStatus.url,
            duration: updatedStatus.duration
          });
        } else {
          this.emit('deployment-failed', {
            deploymentId,
            error: updatedStatus.error,
            logs: updatedStatus.logs.filter(log => log.level === 'error')
          });
        }
      }
      
    } catch (error) {
      console.error(`Failed to poll deployment ${deploymentId}:`, error);
      
      // Update status to error if we can't get updates
      const currentStatus = this.deploymentCache.get(deploymentId);
      if (currentStatus && currentStatus.status !== 'error') {
        const errorStatus: DeploymentStatus = {
          ...currentStatus,
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
          endTime: new Date()
        };
        
        this.deploymentCache.set(deploymentId, errorStatus);
        this.emit('monitoring-error', { deploymentId, error });
      }
    }
  }

  private parseVercelLogs(rawLogs: string[], deploymentId: string): DeploymentLog[] {
    return rawLogs.map((logLine, index) => {
      // Parse timestamp and message from Vercel log format
      const timestampMatch = logLine.match(/^\[([^\]]+)\]/);
      const timestamp = timestampMatch ? new Date(timestampMatch[1]) : new Date();
      
      // Determine log level based on content
      let level: 'info' | 'warn' | 'error' | 'debug' = 'info';
      const lowerLine = logLine.toLowerCase();
      
      if (lowerLine.includes('error') || lowerLine.includes('failed')) {
        level = 'error';
      } else if (lowerLine.includes('warn') || lowerLine.includes('warning')) {
        level = 'warn';
      } else if (lowerLine.includes('debug')) {
        level = 'debug';
      }
      
      // Determine source
      let source: 'build' | 'runtime' | 'system' = 'build';
      if (lowerLine.includes('runtime') || lowerLine.includes('function')) {
        source = 'runtime';
      } else if (lowerLine.includes('system') || lowerLine.includes('vercel')) {
        source = 'system';
      }
      
      return {
        id: `${deploymentId}-${Date.now()}-${index}`,
        timestamp,
        level,
        message: logLine.replace(/^\[[^\]]+\]\s*/, ''), // Remove timestamp prefix
        source,
        metadata: {
          deploymentId,
          rawLine: logLine
        }
      };
    });
  }

  private async calculateProjectMetrics(projectId: string): Promise<DeploymentMetrics> {
    try {
      const deploymentsResponse = await this.vercelService.listDeployments(projectId, {
        limit: 100 // Get last 100 deployments for metrics
      });
      
      if (!deploymentsResponse.success || !deploymentsResponse.data) {
        throw new Error('Failed to get deployments for metrics');
      }
      
      const deployments = deploymentsResponse.data;
      const successfulDeployments = deployments.filter(d => d.state === 'READY').length;
      const failedDeployments = deployments.filter(d => d.state === 'ERROR').length;
      
      // Calculate average build times
      const buildTimes = deployments
        .filter(d => d.buildingAt && d.readyAt)
        .map(d => d.readyAt!.getTime() - d.buildingAt!.getTime());
      
      const averageBuildTime = buildTimes.length > 0 
        ? buildTimes.reduce((sum, time) => sum + time, 0) / buildTimes.length 
        : 0;
      
      // Calculate deploy times (from creation to ready)
      const deployTimes = deployments
        .filter(d => d.createdAt && d.readyAt)
        .map(d => d.readyAt!.getTime() - d.createdAt.getTime());
      
      const averageDeployTime = deployTimes.length > 0
        ? deployTimes.reduce((sum, time) => sum + time, 0) / deployTimes.length
        : 0;
      
      const successRate = deployments.length > 0 
        ? (successfulDeployments / deployments.length) * 100 
        : 0;
      
      // Build trends for the last 30 deployments
      const buildTrends = deployments
        .slice(0, 30)
        .filter(d => d.buildingAt && d.readyAt)
        .map(d => ({
          date: d.createdAt,
          buildTime: d.readyAt!.getTime() - d.buildingAt!.getTime(),
          success: d.state === 'READY'
        }))
        .reverse(); // Most recent first
      
      return {
        deploymentId: '', // This is project-level metrics
        totalDeployments: deployments.length,
        successfulDeployments,
        failedDeployments,
        averageBuildTime,
        averageDeployTime,
        successRate,
        lastDeployment: deployments.length > 0 ? deployments[0].createdAt : undefined,
        buildTrends
      };
      
    } catch (error) {
      console.error(`Failed to calculate metrics for project ${projectId}:`, error);
      
      // Return empty metrics on error
      return {
        deploymentId: '',
        totalDeployments: 0,
        successfulDeployments: 0,
        failedDeployments: 0,
        averageBuildTime: 0,
        averageDeployTime: 0,
        successRate: 0,
        buildTrends: []
      };
    }
  }

  private cleanup(): void {
    const now = Date.now();
    const retentionMs = this.config.logRetention * 24 * 60 * 60 * 1000;
    
    // Clean up old deployment data
    for (const [deploymentId, status] of this.deploymentCache.entries()) {
      if (now - status.startTime.getTime() > retentionMs) {
        this.deploymentCache.delete(deploymentId);
        this.logBuffer.delete(deploymentId);
        
        // Stop monitoring if still active
        if (this.activeMonitors.has(deploymentId)) {
          this.stopMonitoring(deploymentId);
        }
      }
    }
    
    // Clean up metrics cache (refresh every hour)
    const metricsRetentionMs = 60 * 60 * 1000; // 1 hour
    for (const [projectId, metrics] of this.metricsCache.entries()) {
      // We don't have a timestamp on metrics, so we'll clear them periodically
      // In a real implementation, you'd add timestamps to metrics
      if (Math.random() < 0.1) { // 10% chance to refresh metrics on each cleanup
        this.metricsCache.delete(projectId);
      }
    }
  }

  /**
   * Get all active monitoring sessions
   */
  public getActiveMonitors(): string[] {
    return Array.from(this.activeMonitors.keys());
  }

  /**
   * Stop all monitoring sessions
   */
  public stopAllMonitoring(): void {
    for (const deploymentId of this.activeMonitors.keys()) {
      this.stopMonitoring(deploymentId);
    }
  }

  /**
   * Get monitoring statistics
   */
  public getMonitoringStats(): {
    activeMonitors: number;
    cachedDeployments: number;
    totalLogs: number;
    cacheSize: number;
  } {
    const totalLogs = Array.from(this.deploymentCache.values())
      .reduce((sum, status) => sum + status.logs.length, 0);
    
    return {
      activeMonitors: this.activeMonitors.size,
      cachedDeployments: this.deploymentCache.size,
      totalLogs,
      cacheSize: this.deploymentCache.size + this.metricsCache.size
    };
  }
}

export default DeploymentMonitor;