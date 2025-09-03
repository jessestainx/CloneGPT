import { VercelService } from './VercelService';
import { VercelMock } from '../mocks/VercelMock';
import { DeploymentMonitor } from './DeploymentMonitor';
import { DeploymentAnalytics } from './DeploymentAnalytics';
import { DeploymentErrorHandler } from './DeploymentErrorHandler';
import { AlternativeDeployment } from './AlternativeDeployment';
import type { VercelConfig, BaseIntegrationConfig } from '../base/types';

/**
 * Vercel integration factory
 * Creates and configures all Vercel-related services
 */
export class VercelIntegrationFactory {
  private static instance: VercelIntegrationFactory;
  private vercelService?: VercelService | VercelMock;
  private deploymentMonitor?: DeploymentMonitor;
  private deploymentAnalytics?: DeploymentAnalytics;
  private errorHandler?: DeploymentErrorHandler;
  private alternativeDeployment?: AlternativeDeployment;

  private constructor() {}

  public static getInstance(): VercelIntegrationFactory {
    if (!VercelIntegrationFactory.instance) {
      VercelIntegrationFactory.instance = new VercelIntegrationFactory();
    }
    return VercelIntegrationFactory.instance;
  }

  /**
   * Initialize Vercel integration with configuration
   */
  public async initialize(config: VercelConfig): Promise<{
    vercelService: VercelService | VercelMock;
    deploymentMonitor: DeploymentMonitor;
    deploymentAnalytics: DeploymentAnalytics;
    errorHandler: DeploymentErrorHandler;
    alternativeDeployment: AlternativeDeployment;
  }> {
    // Determine if we should use mock or real service
    const useMock = !config.token || config.token === 'mock' || process.env.NODE_ENV === 'test';

    // Create Vercel service
    if (useMock) {
      this.vercelService = new VercelMock('vercel', config);
      console.log('🎭 Using Vercel mock service for development');
    } else {
      this.vercelService = new VercelService('vercel', config);
      console.log('🚀 Using real Vercel service');
    }

    // Initialize the service
    await this.vercelService.initialize(config);

    // Create monitoring and analytics services
    this.deploymentMonitor = new DeploymentMonitor(
      this.vercelService as VercelService,
      {
        pollInterval: 5000, // 5 seconds
        maxRetries: 3,
        logRetention: 30, // 30 days
        enableRealTimeUpdates: true
      }
    );

    this.deploymentAnalytics = new DeploymentAnalytics(
      this.vercelService as VercelService
    );

    this.errorHandler = new DeploymentErrorHandler(
      this.vercelService as VercelService,
      this.deploymentMonitor
    );

    this.alternativeDeployment = new AlternativeDeployment(
      this.vercelService as VercelService,
      this.errorHandler
    );

    return {
      vercelService: this.vercelService,
      deploymentMonitor: this.deploymentMonitor,
      deploymentAnalytics: this.deploymentAnalytics,
      errorHandler: this.errorHandler,
      alternativeDeployment: this.alternativeDeployment
    };
  }

  /**
   * Get existing services (must be initialized first)
   */
  public getServices(): {
    vercelService: VercelService | VercelMock;
    deploymentMonitor: DeploymentMonitor;
    deploymentAnalytics: DeploymentAnalytics;
    errorHandler: DeploymentErrorHandler;
    alternativeDeployment: AlternativeDeployment;
  } {
    if (!this.vercelService || !this.deploymentMonitor || !this.deploymentAnalytics || 
        !this.errorHandler || !this.alternativeDeployment) {
      throw new Error('Vercel integration not initialized. Call initialize() first.');
    }

    return {
      vercelService: this.vercelService,
      deploymentMonitor: this.deploymentMonitor,
      deploymentAnalytics: this.deploymentAnalytics,
      errorHandler: this.errorHandler,
      alternativeDeployment: this.alternativeDeployment
    };
  }

  /**
   * Create configuration from environment variables
   */
  public static createConfigFromEnv(): VercelConfig {
    return {
      enabled: true,
      provider: 'vercel',
      token: process.env.VERCEL_TOKEN || 'mock',
      teamId: process.env.VERCEL_TEAM_ID,
      projectId: process.env.VERCEL_PROJECT_ID,
      timeout: parseInt(process.env.VERCEL_TIMEOUT || '30000'),
      retries: parseInt(process.env.VERCEL_RETRIES || '3')
    };
  }

  /**
   * Validate Vercel configuration
   */
  public static validateConfig(config: VercelConfig): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!config.token) {
      errors.push('Vercel token is required');
    } else if (config.token === 'mock') {
      warnings.push('Using mock Vercel service - no real deployments will be made');
    } else if (!config.token.startsWith('vercel_')) {
      warnings.push('Vercel token format may be invalid - should start with "vercel_"');
    }

    if (config.teamId && typeof config.teamId !== 'string') {
      errors.push('Team ID must be a string');
    }

    if (config.timeout && (config.timeout < 1000 || config.timeout > 300000)) {
      warnings.push('Timeout should be between 1 second and 5 minutes');
    }

    if (config.retries && (config.retries < 0 || config.retries > 10)) {
      warnings.push('Retries should be between 0 and 10');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Shutdown all services
   */
  public async shutdown(): Promise<void> {
    if (this.deploymentMonitor) {
      this.deploymentMonitor.stopAllMonitoring();
    }

    if (this.errorHandler) {
      this.errorHandler.cleanup();
    }

    if (this.vercelService) {
      await this.vercelService.shutdown();
    }

    // Clear references
    this.vercelService = undefined;
    this.deploymentMonitor = undefined;
    this.deploymentAnalytics = undefined;
    this.errorHandler = undefined;
    this.alternativeDeployment = undefined;
  }

  /**
   * Get integration health status
   */
  public async getHealthStatus(): Promise<{
    vercel: {
      status: 'connected' | 'disconnected' | 'error' | 'mock';
      latency?: number;
      error?: string;
    };
    monitoring: {
      activeDeployments: number;
      cachedDeployments: number;
      totalLogs: number;
    };
    alternatives: {
      availableProviders: number;
      totalDeployments: number;
      successRate: number;
    };
  }> {
    const health = {
      vercel: {
        status: 'disconnected' as const,
        latency: undefined as number | undefined,
        error: undefined as string | undefined
      },
      monitoring: {
        activeDeployments: 0,
        cachedDeployments: 0,
        totalLogs: 0
      },
      alternatives: {
        availableProviders: 0,
        totalDeployments: 0,
        successRate: 0
      }
    };

    // Check Vercel service health
    if (this.vercelService) {
      try {
        const startTime = Date.now();
        const healthCheck = await this.vercelService.healthCheck();
        health.vercel.status = healthCheck.status;
        health.vercel.latency = Date.now() - startTime;
      } catch (error) {
        health.vercel.status = 'error';
        health.vercel.error = error instanceof Error ? error.message : 'Unknown error';
      }
    }

    // Get monitoring stats
    if (this.deploymentMonitor) {
      const stats = this.deploymentMonitor.getMonitoringStats();
      health.monitoring = {
        activeDeployments: stats.activeMonitors,
        cachedDeployments: stats.cachedDeployments,
        totalLogs: stats.totalLogs
      };
    }

    // Get alternative deployment stats
    if (this.alternativeDeployment) {
      const providers = this.alternativeDeployment.getAvailableProviders();
      const history = this.alternativeDeployment.getDeploymentHistory();
      
      health.alternatives = {
        availableProviders: providers.length,
        totalDeployments: history.totalDeployments,
        successRate: history.totalDeployments > 0 
          ? (history.successfulDeployments / history.totalDeployments) * 100 
          : 0
      };
    }

    return health;
  }
}

// Export all types and classes
export * from './VercelService';
export * from './DeploymentMonitor';
export * from './DeploymentAnalytics';
export * from './DeploymentErrorHandler';
export * from './AlternativeDeployment';
export { VercelMock } from '../mocks/VercelMock';

// Export factory as default
export default VercelIntegrationFactory;