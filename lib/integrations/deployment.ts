/**
 * Deployment Integration Service
 * 
 * Main entry point for all deployment-related operations
 * Provides a unified interface for deployment across different providers
 */

import { EventEmitter } from 'events';
import { VercelService } from './vercel/VercelService';
import { VercelMock } from './mocks/VercelMock';
import { AdvancedDeploymentService, type DeploymentConfig, type DeploymentResult } from './vercel/AdvancedDeploymentService';
import { getConfig, shouldUseMocks } from '@/lib/config';
import type { IntegrationResponse, VercelConfig } from './base/types';

export interface DeploymentProvider {
  name: string;
  id: 'vercel' | 'netlify' | 'aws' | 'railway' | 'render';
  available: boolean;
  features: {
    customDomains: boolean;
    environmentVariables: boolean;
    buildLogs: boolean;
    rollback: boolean;
    previewDeployments: boolean;
    analytics: boolean;
  };
}

export interface DeploymentOptions {
  provider?: 'vercel' | 'netlify' | 'aws' | 'railway' | 'render';
  enableMonitoring?: boolean;
  enableHealthCheck?: boolean;
  enableNotifications?: boolean;
  autoRollback?: boolean;
  maxWaitTime?: number;
}

export interface DeploymentSummary {
  id: string;
  projectId: string;
  name: string;
  url: string;
  status: 'pending' | 'building' | 'ready' | 'error' | 'canceled';
  provider: string;
  createdAt: Date;
  readyAt?: Date;
  buildTime?: number;
  error?: string;
}

export class DeploymentIntegrationService extends EventEmitter {
  private vercelService?: VercelService | VercelMock;
  private advancedDeploymentService?: AdvancedDeploymentService;
  private initialized = false;

  constructor() {
    super();
  }

  /**
   * Initialize the deployment service
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      console.log('🚀 Initializing deployment integration service...');

      const config = getConfig();
      const vercelConfig: VercelConfig = {
        enabled: true,
        provider: 'vercel',
        token: config.vercel.token,
        teamId: config.vercel.teamId,
        projectId: config.vercel.projectId,
        timeout: 30000,
        retries: 3
      };

      // Initialize Vercel service (real or mock)
      if (shouldUseMocks() || !vercelConfig.token || vercelConfig.token === 'mock-vercel-token') {
        this.vercelService = new VercelMock('vercel', vercelConfig);
        console.log('🎭 Using Vercel mock service for development');
      } else {
        this.vercelService = new VercelService('vercel', vercelConfig);
        console.log('🚀 Using real Vercel service');
      }

      await this.vercelService.initialize(vercelConfig);

      // Initialize advanced deployment service
      if (this.vercelService instanceof VercelService) {
        this.advancedDeploymentService = new AdvancedDeploymentService(this.vercelService);
        
        // Forward events from advanced service
        this.advancedDeploymentService.on('deployment-started', (data) => this.emit('deployment-started', data));
        this.advancedDeploymentService.on('deployment-progress', (data) => this.emit('deployment-progress', data));
        this.advancedDeploymentService.on('deployment-completed', (data) => this.emit('deployment-completed', data));
        this.advancedDeploymentService.on('deployment-failed', (data) => this.emit('deployment-failed', data));
        this.advancedDeploymentService.on('deployment-canceled', (data) => this.emit('deployment-canceled', data));
        this.advancedDeploymentService.on('deployment-rolled-back', (data) => this.emit('deployment-rolled-back', data));
      }

      this.initialized = true;
      console.log('✅ Deployment integration service initialized successfully');

    } catch (error) {
      console.error('❌ Failed to initialize deployment service:', error);
      throw error;
    }
  }

  /**
   * Deploy a project with advanced features
   */
  async deployProject(
    config: DeploymentConfig,
    options: DeploymentOptions = {}
  ): Promise<IntegrationResponse<DeploymentResult>> {
    await this.ensureInitialized();

    const provider = options.provider || 'vercel';
    
    if (provider !== 'vercel') {
      throw new Error(`Provider ${provider} is not yet supported. Currently only Vercel is available.`);
    }

    if (this.advancedDeploymentService) {
      // Use advanced deployment service for real Vercel
      return this.advancedDeploymentService.deployProject(config, {
        enableHealthCheck: options.enableHealthCheck,
        enableMetrics: options.enableMonitoring,
        enableNotifications: options.enableNotifications,
        maxWaitTime: options.maxWaitTime
      });
    } else {
      // Use basic deployment for mock service
      return this.vercelService!.deployProject({
        name: config.name,
        gitUrl: config.gitUrl,
        framework: config.framework,
        buildCommand: config.buildCommand,
        outputDirectory: config.outputDirectory,
        environmentVariables: config.environmentVariables,
        target: config.target
      });
    }
  }

  /**
   * Get deployment status with enhanced information
   */
  async getDeploymentStatus(deploymentId: string): Promise<IntegrationResponse<DeploymentSummary>> {
    await this.ensureInitialized();

    const status = await this.vercelService!.getDeploymentStatus(deploymentId);
    
    if (!status.success || !status.data) {
      return status as any;
    }

    const summary: DeploymentSummary = {
      id: status.data.id,
      projectId: 'unknown', // Would need to be tracked separately
      name: 'unknown', // Would need to be tracked separately
      url: status.data.url || '',
      status: status.data.status,
      provider: 'vercel',
      createdAt: status.data.createdAt,
      readyAt: status.data.readyAt,
      error: status.data.status === 'error' ? 'Deployment failed' : undefined
    };

    return {
      success: true,
      data: summary,
      metadata: status.metadata
    };
  }

  /**
   * List all available deployment providers
   */
  getAvailableProviders(): DeploymentProvider[] {
    const providers: DeploymentProvider[] = [
      {
        name: 'Vercel',
        id: 'vercel',
        available: !!this.vercelService,
        features: {
          customDomains: true,
          environmentVariables: true,
          buildLogs: true,
          rollback: true,
          previewDeployments: true,
          analytics: true
        }
      },
      {
        name: 'Netlify',
        id: 'netlify',
        available: false, // Not implemented yet
        features: {
          customDomains: true,
          environmentVariables: true,
          buildLogs: true,
          rollback: true,
          previewDeployments: true,
          analytics: false
        }
      },
      {
        name: 'AWS Amplify',
        id: 'aws',
        available: false, // Not implemented yet
        features: {
          customDomains: true,
          environmentVariables: true,
          buildLogs: true,
          rollback: false,
          previewDeployments: true,
          analytics: false
        }
      },
      {
        name: 'Railway',
        id: 'railway',
        available: false, // Not implemented yet
        features: {
          customDomains: true,
          environmentVariables: true,
          buildLogs: true,
          rollback: false,
          previewDeployments: false,
          analytics: false
        }
      },
      {
        name: 'Render',
        id: 'render',
        available: false, // Not implemented yet
        features: {
          customDomains: true,
          environmentVariables: true,
          buildLogs: true,
          rollback: false,
          previewDeployments: true,
          analytics: false
        }
      }
    ];

    return providers;
  }

  /**
   * Get deployment analytics and insights
   */
  getDeploymentAnalytics(projectId?: string): {
    totalDeployments: number;
    successfulDeployments: number;
    failedDeployments: number;
    averageBuildTime: number;
    successRate: number;
    recentDeployments: DeploymentSummary[];
    providers: Record<string, number>;
  } {
    if (this.advancedDeploymentService) {
      const analytics = this.advancedDeploymentService.getDeploymentAnalytics(projectId);
      
      return {
        totalDeployments: analytics.totalDeployments,
        successfulDeployments: analytics.successfulDeployments,
        failedDeployments: analytics.failedDeployments,
        averageBuildTime: analytics.averageBuildTime,
        successRate: analytics.successRate,
        recentDeployments: analytics.recentDeployments.map(d => ({
          id: d.id,
          projectId: d.projectId,
          name: 'unknown', // Would need project name mapping
          url: d.url,
          status: d.status,
          provider: 'vercel',
          createdAt: d.createdAt,
          readyAt: d.readyAt,
          buildTime: d.metrics.buildTime,
          error: d.error
        })),
        providers: {
          vercel: analytics.totalDeployments
        }
      };
    }

    // Return empty analytics for mock service
    return {
      totalDeployments: 0,
      successfulDeployments: 0,
      failedDeployments: 0,
      averageBuildTime: 0,
      successRate: 0,
      recentDeployments: [],
      providers: {}
    };
  }

  /**
   * Cancel a deployment
   */
  async cancelDeployment(deploymentId: string): Promise<IntegrationResponse<void>> {
    await this.ensureInitialized();

    if (this.advancedDeploymentService) {
      return this.advancedDeploymentService.cancelDeployment(deploymentId);
    } else {
      return this.vercelService!.cancelDeployment(deploymentId);
    }
  }

  /**
   * Rollback a deployment (if supported)
   */
  async rollbackDeployment(deploymentId: string): Promise<IntegrationResponse<DeploymentResult>> {
    await this.ensureInitialized();

    if (this.advancedDeploymentService) {
      return this.advancedDeploymentService.rollbackDeployment(deploymentId);
    } else {
      throw new Error('Rollback is not supported in mock mode');
    }
  }

  /**
   * Get deployment logs
   */
  async getDeploymentLogs(deploymentId: string): Promise<IntegrationResponse<string[]>> {
    await this.ensureInitialized();

    return this.vercelService!.getDeploymentLogs(deploymentId);
  }

  /**
   * Add a custom domain to a project
   */
  async addDomain(projectId: string, domain: string): Promise<IntegrationResponse<{
    domain: string;
    verified: boolean;
  }>> {
    await this.ensureInitialized();

    return this.vercelService!.addDomain(projectId, domain);
  }

  /**
   * Get service health status
   */
  async getHealthStatus(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    providers: Record<string, {
      status: 'connected' | 'disconnected' | 'error' | 'mock';
      latency?: number;
      error?: string;
    }>;
    activeDeployments: number;
    totalDeployments: number;
  }> {
    const health = {
      status: 'healthy' as const,
      providers: {} as Record<string, any>,
      activeDeployments: 0,
      totalDeployments: 0
    };

    if (this.vercelService) {
      try {
        const vercelHealth = await this.vercelService.healthCheck();
        health.providers.vercel = {
          status: vercelHealth.status,
          latency: vercelHealth.latency,
          error: vercelHealth.error
        };

        if (vercelHealth.status === 'error') {
          health.status = 'degraded';
        }
      } catch (error) {
        health.providers.vercel = {
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error'
        };
        health.status = 'unhealthy';
      }
    }

    if (this.advancedDeploymentService) {
      health.activeDeployments = this.advancedDeploymentService.getActiveDeployments().length;
      const analytics = this.advancedDeploymentService.getDeploymentAnalytics();
      health.totalDeployments = analytics.totalDeployments;
    }

    return health;
  }

  /**
   * Shutdown the service and cleanup resources
   */
  async shutdown(): Promise<void> {
    if (!this.initialized) return;

    console.log('🛑 Shutting down deployment integration service...');

    if (this.advancedDeploymentService) {
      this.advancedDeploymentService.stopAllMonitoring();
    }

    if (this.vercelService) {
      await this.vercelService.shutdown();
    }

    this.initialized = false;
    console.log('✅ Deployment integration service shut down');
  }

  // Private helper methods

  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  // Static factory methods

  /**
   * Create a deployment service instance
   */
  static async create(): Promise<DeploymentIntegrationService> {
    const service = new DeploymentIntegrationService();
    await service.initialize();
    return service;
  }

  /**
   * Create deployment configuration from project data
   */
  static createDeploymentConfig(params: {
    name: string;
    gitUrl: string;
    framework?: string;
    environmentVariables?: Record<string, string>;
    domains?: string[];
    target?: 'production' | 'preview';
  }): DeploymentConfig {
    return {
      name: params.name,
      gitUrl: params.gitUrl,
      framework: params.framework as any,
      environmentVariables: params.environmentVariables,
      domains: params.domains,
      target: params.target || 'production',
      autoRollback: true,
      notifications: {
        email: ['admin@clonegpt.com']
      }
    };
  }

  /**
   * Validate deployment configuration
   */
  static validateDeploymentConfig(config: DeploymentConfig): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!config.name || config.name.trim().length === 0) {
      errors.push('Project name is required');
    }

    if (!config.gitUrl || !config.gitUrl.startsWith('https://github.com/')) {
      errors.push('Valid GitHub repository URL is required');
    }

    if (config.domains) {
      for (const domain of config.domains) {
        if (!/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9](?:\.[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9])*$/.test(domain)) {
          errors.push(`Invalid domain format: ${domain}`);
        }
      }
    }

    if (config.framework && !['nextjs', 'react', 'vue', 'nuxt', 'svelte', 'angular', 'static'].includes(config.framework)) {
      warnings.push(`Framework '${config.framework}' may not be fully supported`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
}

// Export singleton instance
let deploymentService: DeploymentIntegrationService | null = null;

export async function getDeploymentService(): Promise<DeploymentIntegrationService> {
  if (!deploymentService) {
    deploymentService = await DeploymentIntegrationService.create();
  }
  return deploymentService;
}

export default DeploymentIntegrationService;