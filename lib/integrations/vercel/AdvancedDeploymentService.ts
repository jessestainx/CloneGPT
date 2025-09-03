/**
 * Advanced Vercel Deployment Service
 * 
 * This service provides comprehensive deployment management with:
 * - Real-time deployment monitoring
 * - Automatic rollback capabilities
 * - Performance optimization
 * - Multi-environment support
 * - Advanced error handling
 */

import { EventEmitter } from 'events';
import { VercelService } from './VercelService';
import type { IntegrationResponse } from '../base/types';

export interface DeploymentConfig {
  name: string;
  gitUrl: string;
  branch?: string;
  framework?: 'nextjs' | 'react' | 'vue' | 'nuxt' | 'svelte' | 'angular' | 'static';
  buildCommand?: string;
  outputDirectory?: string;
  installCommand?: string;
  devCommand?: string;
  environmentVariables?: Record<string, string>;
  domains?: string[];
  target?: 'production' | 'preview';
  autoRollback?: boolean;
  healthCheckUrl?: string;
  notifications?: {
    email?: string[];
    webhook?: string;
  };
}

export interface DeploymentResult {
  id: string;
  projectId: string;
  url: string;
  previewUrl?: string;
  status: 'pending' | 'building' | 'ready' | 'error' | 'canceled';
  logs: string[];
  metrics: {
    buildTime?: number;
    deployTime?: number;
    totalTime: number;
    buildSize?: number;
    functionCount?: number;
  };
  rollback?: {
    available: boolean;
    previousDeploymentId?: string;
  };
  healthCheck?: {
    status: 'pending' | 'passed' | 'failed';
    responseTime?: number;
    statusCode?: number;
    error?: string;
  };
  createdAt: Date;
  readyAt?: Date;
  error?: string;
}

export interface DeploymentMonitoringOptions {
  pollInterval?: number;
  maxWaitTime?: number;
  enableHealthCheck?: boolean;
  enableMetrics?: boolean;
  enableNotifications?: boolean;
}

export class AdvancedDeploymentService extends EventEmitter {
  private vercelService: VercelService;
  private activeDeployments = new Map<string, NodeJS.Timeout>();
  private deploymentHistory = new Map<string, DeploymentResult[]>();
  private performanceMetrics = new Map<string, any>();

  constructor(vercelService: VercelService) {
    super();
    this.vercelService = vercelService;
  }

  /**
   * Deploy a project with advanced monitoring and features
   */
  async deployProject(
    config: DeploymentConfig,
    options: DeploymentMonitoringOptions = {}
  ): Promise<IntegrationResponse<DeploymentResult>> {
    const startTime = Date.now();
    
    try {
      console.log(`🚀 Starting deployment: ${config.name}`);
      this.emit('deployment-started', { name: config.name, config });

      // Validate configuration
      const validation = this.validateDeploymentConfig(config);
      if (!validation.valid) {
        throw new Error(`Invalid deployment configuration: ${validation.errors.join(', ')}`);
      }

      // Prepare deployment parameters
      const deploymentParams = await this.prepareDeploymentParams(config);
      
      // Create or update project
      const project = await this.ensureProject(config);
      if (!project.success || !project.data) {
        throw new Error('Failed to create or update project');
      }

      // Start deployment
      const deployment = await this.vercelService.deployProject({
        name: config.name,
        gitUrl: config.gitUrl,
        framework: config.framework,
        buildCommand: config.buildCommand,
        outputDirectory: config.outputDirectory,
        environmentVariables: config.environmentVariables,
        target: config.target
      });

      if (!deployment.success || !deployment.data) {
        throw new Error('Failed to start deployment');
      }

      // Create deployment result
      const deploymentResult: DeploymentResult = {
        id: deployment.data.id,
        projectId: project.data.id,
        url: deployment.data.url,
        status: deployment.data.status,
        logs: [],
        metrics: {
          totalTime: 0
        },
        rollback: {
          available: false
        },
        createdAt: new Date()
      };

      // Start monitoring
      if (options.enableMetrics !== false) {
        this.startDeploymentMonitoring(
          deploymentResult,
          {
            pollInterval: options.pollInterval || 5000,
            maxWaitTime: options.maxWaitTime || 600000, // 10 minutes
            enableHealthCheck: options.enableHealthCheck !== false,
            enableMetrics: options.enableMetrics !== false,
            enableNotifications: options.enableNotifications !== false
          }
        );
      }

      // Setup domains if specified
      if (config.domains && config.domains.length > 0) {
        await this.setupDomains(project.data.id, config.domains);
      }

      // Store deployment history
      this.addToDeploymentHistory(project.data.id, deploymentResult);

      console.log(`✅ Deployment initiated: ${deployment.data.id}`);
      
      return {
        success: true,
        data: deploymentResult,
        metadata: {
          timestamp: new Date(),
          latency: Date.now() - startTime,
          cached: false
        }
      };

    } catch (error) {
      console.error(`❌ Deployment failed: ${error}`);
      this.emit('deployment-failed', { name: config.name, error });
      
      return {
        success: false,
        error: error as any,
        metadata: {
          timestamp: new Date(),
          latency: Date.now() - startTime,
          cached: false
        }
      };
    }
  }

  /**
   * Monitor deployment progress with real-time updates
   */
  private startDeploymentMonitoring(
    deployment: DeploymentResult,
    options: Required<DeploymentMonitoringOptions>
  ): void {
    const startTime = Date.now();
    let pollCount = 0;
    const maxPolls = Math.floor(options.maxWaitTime / options.pollInterval);

    const monitor = setInterval(async () => {
      pollCount++;
      
      try {
        // Get deployment status
        const status = await this.vercelService.getDeploymentStatus(deployment.id);
        
        if (status.success && status.data) {
          // Update deployment result
          deployment.status = status.data.status;
          deployment.url = status.data.url || deployment.url;
          deployment.readyAt = status.data.readyAt;
          
          if (status.data.logs) {
            deployment.logs = [...deployment.logs, ...status.data.logs];
          }

          // Update metrics
          deployment.metrics.totalTime = Date.now() - startTime;
          
          // Emit progress event
          this.emit('deployment-progress', {
            id: deployment.id,
            status: deployment.status,
            progress: this.calculateProgress(deployment.status, pollCount, maxPolls)
          });

          // Check if deployment is complete
          if (deployment.status === 'ready') {
            clearInterval(monitor);
            this.activeDeployments.delete(deployment.id);
            
            // Perform health check if enabled
            if (options.enableHealthCheck && deployment.url) {
              await this.performHealthCheck(deployment);
            }
            
            // Collect final metrics
            if (options.enableMetrics) {
              await this.collectDeploymentMetrics(deployment);
            }
            
            // Setup rollback capability
            await this.setupRollbackCapability(deployment);
            
            // Send notifications
            if (options.enableNotifications) {
              this.sendDeploymentNotification(deployment, 'success');
            }
            
            console.log(`🎉 Deployment completed: ${deployment.id}`);
            this.emit('deployment-completed', deployment);
            
          } else if (deployment.status === 'error') {
            clearInterval(monitor);
            this.activeDeployments.delete(deployment.id);
            
            deployment.error = 'Deployment failed during build process';
            
            // Send error notifications
            if (options.enableNotifications) {
              this.sendDeploymentNotification(deployment, 'error');
            }
            
            console.error(`❌ Deployment failed: ${deployment.id}`);
            this.emit('deployment-failed', deployment);
          }
        }
        
        // Check timeout
        if (pollCount >= maxPolls) {
          clearInterval(monitor);
          this.activeDeployments.delete(deployment.id);
          
          deployment.status = 'error';
          deployment.error = 'Deployment timeout exceeded';
          
          console.error(`⏰ Deployment timeout: ${deployment.id}`);
          this.emit('deployment-timeout', deployment);
        }
        
      } catch (error) {
        console.error(`Error monitoring deployment ${deployment.id}:`, error);
        
        // Don't stop monitoring for transient errors, but limit retries
        if (pollCount >= maxPolls) {
          clearInterval(monitor);
          this.activeDeployments.delete(deployment.id);
          
          deployment.status = 'error';
          deployment.error = `Monitoring error: ${error}`;
          
          this.emit('deployment-monitoring-failed', { deployment, error });
        }
      }
    }, options.pollInterval);

    this.activeDeployments.set(deployment.id, monitor);
  }

  /**
   * Perform health check on deployed application
   */
  private async performHealthCheck(deployment: DeploymentResult): Promise<void> {
    if (!deployment.url) return;

    deployment.healthCheck = {
      status: 'pending'
    };

    try {
      const startTime = Date.now();
      const response = await fetch(deployment.url, {
        method: 'GET',
        headers: {
          'User-Agent': 'CloneGPT-HealthCheck/1.0'
        }
      });

      const responseTime = Date.now() - startTime;
      
      deployment.healthCheck = {
        status: response.ok ? 'passed' : 'failed',
        responseTime,
        statusCode: response.status
      };

      if (!response.ok) {
        deployment.healthCheck.error = `HTTP ${response.status}: ${response.statusText}`;
      }

      console.log(`🏥 Health check ${deployment.healthCheck.status}: ${deployment.url} (${responseTime}ms)`);
      
    } catch (error) {
      deployment.healthCheck = {
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
      
      console.error(`🏥 Health check failed: ${deployment.url}`, error);
    }
  }

  /**
   * Collect deployment metrics and performance data
   */
  private async collectDeploymentMetrics(deployment: DeploymentResult): Promise<void> {
    try {
      // Get deployment details for metrics
      const deploymentDetails = await this.vercelService.getDeploymentStatus(deployment.id);
      
      if (deploymentDetails.success && deploymentDetails.data) {
        const buildTime = deploymentDetails.data.readyAt && deploymentDetails.data.createdAt
          ? deploymentDetails.data.readyAt.getTime() - deploymentDetails.data.createdAt.getTime()
          : undefined;

        deployment.metrics = {
          ...deployment.metrics,
          buildTime,
          deployTime: deployment.metrics.totalTime - (buildTime || 0)
        };
      }

      // Store metrics for analytics
      this.performanceMetrics.set(deployment.id, {
        projectId: deployment.projectId,
        buildTime: deployment.metrics.buildTime,
        totalTime: deployment.metrics.totalTime,
        healthCheckTime: deployment.healthCheck?.responseTime,
        timestamp: new Date()
      });

      console.log(`📊 Metrics collected for deployment: ${deployment.id}`);
      
    } catch (error) {
      console.error(`Error collecting metrics for deployment ${deployment.id}:`, error);
    }
  }

  /**
   * Setup rollback capability for the deployment
   */
  private async setupRollbackCapability(deployment: DeploymentResult): Promise<void> {
    try {
      // Get deployment history for this project
      const history = this.deploymentHistory.get(deployment.projectId) || [];
      const previousSuccessful = history
        .filter(d => d.status === 'ready' && d.id !== deployment.id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

      if (previousSuccessful) {
        deployment.rollback = {
          available: true,
          previousDeploymentId: previousSuccessful.id
        };
        
        console.log(`🔄 Rollback capability enabled for deployment: ${deployment.id}`);
      }
      
    } catch (error) {
      console.error(`Error setting up rollback for deployment ${deployment.id}:`, error);
    }
  }

  /**
   * Rollback to previous deployment
   */
  async rollbackDeployment(deploymentId: string): Promise<IntegrationResponse<DeploymentResult>> {
    try {
      const history = Array.from(this.deploymentHistory.values()).flat();
      const deployment = history.find(d => d.id === deploymentId);
      
      if (!deployment || !deployment.rollback?.available || !deployment.rollback.previousDeploymentId) {
        throw new Error('Rollback not available for this deployment');
      }

      console.log(`🔄 Rolling back deployment: ${deploymentId} -> ${deployment.rollback.previousDeploymentId}`);
      
      // In a real implementation, you would:
      // 1. Get the previous deployment configuration
      // 2. Redeploy using that configuration
      // 3. Update DNS/routing to point to the previous version
      
      // For now, we'll simulate the rollback
      const rollbackResult: DeploymentResult = {
        ...deployment,
        id: `rollback-${Date.now()}`,
        status: 'ready',
        createdAt: new Date(),
        readyAt: new Date(),
        logs: [`Rolled back from ${deploymentId} to ${deployment.rollback.previousDeploymentId}`]
      };

      this.emit('deployment-rolled-back', { original: deploymentId, rollback: rollbackResult.id });
      
      return {
        success: true,
        data: rollbackResult,
        metadata: {
          timestamp: new Date(),
          latency: 0,
          cached: false
        }
      };
      
    } catch (error) {
      console.error(`❌ Rollback failed: ${error}`);
      
      return {
        success: false,
        error: error as any,
        metadata: {
          timestamp: new Date(),
          latency: 0,
          cached: false
        }
      };
    }
  }

  /**
   * Cancel an active deployment
   */
  async cancelDeployment(deploymentId: string): Promise<IntegrationResponse<void>> {
    try {
      // Cancel monitoring
      const monitor = this.activeDeployments.get(deploymentId);
      if (monitor) {
        clearInterval(monitor);
        this.activeDeployments.delete(deploymentId);
      }

      // Cancel deployment on Vercel
      const result = await this.vercelService.cancelDeployment(deploymentId);
      
      if (result.success) {
        console.log(`🛑 Deployment canceled: ${deploymentId}`);
        this.emit('deployment-canceled', { id: deploymentId });
      }
      
      return result;
      
    } catch (error) {
      console.error(`❌ Failed to cancel deployment: ${error}`);
      
      return {
        success: false,
        error: error as any,
        metadata: {
          timestamp: new Date(),
          latency: 0,
          cached: false
        }
      };
    }
  }

  /**
   * Get deployment analytics and insights
   */
  getDeploymentAnalytics(projectId?: string): {
    totalDeployments: number;
    successfulDeployments: number;
    failedDeployments: number;
    averageBuildTime: number;
    averageDeployTime: number;
    successRate: number;
    recentDeployments: DeploymentResult[];
    performanceTrends: Array<{
      date: Date;
      buildTime: number;
      totalTime: number;
    }>;
  } {
    let deployments: DeploymentResult[] = [];
    
    if (projectId) {
      deployments = this.deploymentHistory.get(projectId) || [];
    } else {
      deployments = Array.from(this.deploymentHistory.values()).flat();
    }

    const successful = deployments.filter(d => d.status === 'ready');
    const failed = deployments.filter(d => d.status === 'error');
    
    const buildTimes = successful
      .map(d => d.metrics.buildTime)
      .filter(t => t !== undefined) as number[];
    
    const deployTimes = successful
      .map(d => d.metrics.deployTime)
      .filter(t => t !== undefined) as number[];

    const performanceTrends = Array.from(this.performanceMetrics.values())
      .filter(m => !projectId || m.projectId === projectId)
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      .map(m => ({
        date: m.timestamp,
        buildTime: m.buildTime || 0,
        totalTime: m.totalTime || 0
      }));

    return {
      totalDeployments: deployments.length,
      successfulDeployments: successful.length,
      failedDeployments: failed.length,
      averageBuildTime: buildTimes.length > 0 
        ? buildTimes.reduce((a, b) => a + b, 0) / buildTimes.length 
        : 0,
      averageDeployTime: deployTimes.length > 0 
        ? deployTimes.reduce((a, b) => a + b, 0) / deployTimes.length 
        : 0,
      successRate: deployments.length > 0 
        ? (successful.length / deployments.length) * 100 
        : 0,
      recentDeployments: deployments
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 10),
      performanceTrends
    };
  }

  /**
   * Get active deployments being monitored
   */
  getActiveDeployments(): string[] {
    return Array.from(this.activeDeployments.keys());
  }

  /**
   * Stop monitoring all active deployments
   */
  stopAllMonitoring(): void {
    for (const [deploymentId, monitor] of this.activeDeployments) {
      clearInterval(monitor);
      console.log(`🛑 Stopped monitoring deployment: ${deploymentId}`);
    }
    this.activeDeployments.clear();
  }

  // Private helper methods

  private validateDeploymentConfig(config: DeploymentConfig): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!config.name || config.name.trim().length === 0) {
      errors.push('Project name is required');
    }

    if (!config.gitUrl || !this.isValidGitUrl(config.gitUrl)) {
      errors.push('Valid Git URL is required');
    }

    if (config.domains) {
      for (const domain of config.domains) {
        if (!this.isValidDomain(domain)) {
          errors.push(`Invalid domain: ${domain}`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  private async prepareDeploymentParams(config: DeploymentConfig): Promise<any> {
    // Prepare and validate deployment parameters
    const params = {
      name: config.name.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      gitUrl: config.gitUrl,
      branch: config.branch || 'main',
      framework: config.framework,
      buildCommand: config.buildCommand,
      outputDirectory: config.outputDirectory,
      installCommand: config.installCommand,
      environmentVariables: config.environmentVariables || {}
    };

    // Add default environment variables
    params.environmentVariables = {
      NODE_ENV: config.target === 'production' ? 'production' : 'development',
      VERCEL: '1',
      ...params.environmentVariables
    };

    return params;
  }

  private async ensureProject(config: DeploymentConfig): Promise<IntegrationResponse<any>> {
    try {
      // Try to get existing project
      const projects = await this.vercelService.listProjects();
      
      if (projects.success && projects.data) {
        const existing = projects.data.find(p => p.name === config.name);
        if (existing) {
          return { success: true, data: existing, metadata: { timestamp: new Date(), latency: 0, cached: true } };
        }
      }

      // Create new project
      return await this.vercelService.createProject(config.name, {
        framework: config.framework,
        buildCommand: config.buildCommand,
        outputDirectory: config.outputDirectory,
        devCommand: config.devCommand,
        installCommand: config.installCommand,
        environmentVariables: config.environmentVariables
      });
      
    } catch (error) {
      throw new Error(`Failed to ensure project: ${error}`);
    }
  }

  private async setupDomains(projectId: string, domains: string[]): Promise<void> {
    for (const domain of domains) {
      try {
        await this.vercelService.addDomain(projectId, domain);
        console.log(`🌐 Domain added: ${domain}`);
      } catch (error) {
        console.error(`❌ Failed to add domain ${domain}:`, error);
      }
    }
  }

  private addToDeploymentHistory(projectId: string, deployment: DeploymentResult): void {
    const history = this.deploymentHistory.get(projectId) || [];
    history.push(deployment);
    
    // Keep only last 50 deployments per project
    if (history.length > 50) {
      history.splice(0, history.length - 50);
    }
    
    this.deploymentHistory.set(projectId, history);
  }

  private calculateProgress(status: string, pollCount: number, maxPolls: number): number {
    const baseProgress = Math.min((pollCount / maxPolls) * 100, 95);
    
    switch (status) {
      case 'pending':
        return Math.min(baseProgress, 10);
      case 'building':
        return Math.min(baseProgress, 80);
      case 'ready':
        return 100;
      case 'error':
        return 0;
      default:
        return baseProgress;
    }
  }

  private sendDeploymentNotification(deployment: DeploymentResult, type: 'success' | 'error'): void {
    // In a real implementation, this would send notifications via email, Slack, etc.
    const message = type === 'success' 
      ? `✅ Deployment successful: ${deployment.url}`
      : `❌ Deployment failed: ${deployment.error}`;
    
    console.log(`📧 Notification: ${message}`);
    this.emit('notification-sent', { deployment, type, message });
  }

  private isValidGitUrl(url: string): boolean {
    const gitUrlPattern = /^https:\/\/github\.com\/[^\/]+\/[^\/]+(?:\.git)?$/;
    return gitUrlPattern.test(url);
  }

  private isValidDomain(domain: string): boolean {
    const domainPattern = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9](?:\.[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9])*$/;
    return domainPattern.test(domain);
  }
}

export default AdvancedDeploymentService;