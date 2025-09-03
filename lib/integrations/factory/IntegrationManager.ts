import { EventEmitter } from 'events';
import { getConfig, isDevelopment } from '@/lib/config';
import { integrationFactory } from './IntegrationFactory';
import { serviceRegistry } from './ServiceRegistry';
import type {
  IntegrationProvider,
  IntegrationManager as IIntegrationManager,
  IntegrationHealth,
  IntegrationMetrics,
  BaseIntegrationConfig,
  IntegrationEvent
} from '../base/types';
import { BaseIntegration } from '../base/BaseIntegration';

/**
 * Central manager for all integrations
 * Handles initialization, configuration, monitoring, and lifecycle management
 */
export class IntegrationManager extends EventEmitter implements IIntegrationManager {
  private static instance: IntegrationManager;
  private initialized = false;
  private initializationPromise: Promise<void> | null = null;
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private metricsCollectionInterval: NodeJS.Timeout | null = null;
  
  // Configuration
  private readonly HEALTH_CHECK_INTERVAL = 60000; // 1 minute
  private readonly METRICS_COLLECTION_INTERVAL = 300000; // 5 minutes
  
  private constructor() {
    super();
    this.setupEventHandlers();
  }

  public static getInstance(): IntegrationManager {
    if (!IntegrationManager.instance) {
      IntegrationManager.instance = new IntegrationManager();
    }
    return IntegrationManager.instance;
  }

  /**
   * Initialize all integrations
   */
  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = this.performInitialization();
    await this.initializationPromise;
  }

  private async performInitialization(): Promise<void> {
    try {
      console.log('🔧 Initializing integration manager...');
      
      const config = getConfig();
      const providers = this.getEnabledProviders();
      
      console.log(`📋 Found ${providers.length} enabled integrations`);
      
      // Initialize integrations in parallel
      const initPromises = providers.map(async (provider) => {
        try {
          console.log(`🔄 Initializing ${provider}...`);
          
          const service = await integrationFactory.create(provider);
          serviceRegistry.register(provider, service);
          
          console.log(`✅ ${provider} initialized successfully`);
          
          this.emit('integration-initialized', { provider, service });
          
          return { provider, success: true };
        } catch (error) {
          console.error(`❌ Failed to initialize ${provider}:`, error);
          
          this.emit('integration-failed', { provider, error });
          
          return { provider, success: false, error };
        }
      });

      const results = await Promise.all(initPromises);
      
      // Log results
      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;
      
      console.log(`✅ Integration initialization complete: ${successful} successful, ${failed} failed`);
      
      // Start monitoring
      this.startHealthChecks();
      this.startMetricsCollection();
      
      this.initialized = true;
      this.emit('manager-initialized', { successful, failed, results });
      
    } catch (error) {
      console.error('❌ Integration manager initialization failed:', error);
      this.emit('manager-initialization-failed', { error });
      throw error;
    }
  }

  /**
   * Shutdown all integrations
   */
  public async shutdown(): Promise<void> {
    if (!this.initialized) {
      return;
    }

    try {
      console.log('🛑 Shutting down integration manager...');
      
      // Stop monitoring
      this.stopHealthChecks();
      this.stopMetricsCollection();
      
      // Shutdown all services
      await serviceRegistry.shutdown();
      await integrationFactory.shutdownAll();
      
      this.initialized = false;
      this.initializationPromise = null;
      
      this.emit('manager-shutdown');
      console.log('✅ Integration manager shutdown complete');
      
    } catch (error) {
      console.error('❌ Error during integration manager shutdown:', error);
      this.emit('manager-shutdown-failed', { error });
      throw error;
    }
  }

  /**
   * Get a service instance
   */
  public getService<T extends BaseIntegration>(provider: IntegrationProvider): T | null {
    if (!this.initialized) {
      console.warn(`Integration manager not initialized, cannot get service: ${provider}`);
      return null;
    }

    return serviceRegistry.get<T>(provider);
  }

  /**
   * Get health status for all integrations
   */
  public async getHealth(): Promise<Record<IntegrationProvider, IntegrationHealth>> {
    if (!this.initialized) {
      return {};
    }

    return serviceRegistry.getHealthStatus();
  }

  /**
   * Get metrics for all integrations
   */
  public async getMetrics(): Promise<Record<IntegrationProvider, IntegrationMetrics>> {
    if (!this.initialized) {
      return {};
    }

    return serviceRegistry.getMetrics();
  }

  /**
   * Restart a specific integration
   */
  public async restart(provider: IntegrationProvider): Promise<void> {
    if (!this.initialized) {
      throw new Error('Integration manager not initialized');
    }

    try {
      console.log(`🔄 Restarting ${provider}...`);
      
      await serviceRegistry.restart(provider);
      
      console.log(`✅ ${provider} restarted successfully`);
      this.emit('integration-restarted', { provider });
      
    } catch (error) {
      console.error(`❌ Failed to restart ${provider}:`, error);
      this.emit('integration-restart-failed', { provider, error });
      throw error;
    }
  }

  /**
   * Configure a specific integration
   */
  public async configure(provider: IntegrationProvider, config: BaseIntegrationConfig): Promise<void> {
    if (!this.initialized) {
      throw new Error('Integration manager not initialized');
    }

    try {
      console.log(`⚙️  Configuring ${provider}...`);
      
      const service = serviceRegistry.get(provider);
      
      if (!service) {
        // Create new service if it doesn't exist
        const newService = await integrationFactory.create(provider, config);
        serviceRegistry.register(provider, newService);
      } else {
        // Reconfigure existing service
        await service.configure(config);
      }
      
      console.log(`✅ ${provider} configured successfully`);
      this.emit('integration-configured', { provider, config });
      
    } catch (error) {
      console.error(`❌ Failed to configure ${provider}:`, error);
      this.emit('integration-configuration-failed', { provider, error });
      throw error;
    }
  }

  /**
   * Add a new integration at runtime
   */
  public async addIntegration(provider: IntegrationProvider, config?: BaseIntegrationConfig): Promise<void> {
    try {
      console.log(`➕ Adding integration: ${provider}`);
      
      const service = await integrationFactory.create(provider, config);
      serviceRegistry.register(provider, service);
      
      console.log(`✅ ${provider} added successfully`);
      this.emit('integration-added', { provider, service });
      
    } catch (error) {
      console.error(`❌ Failed to add ${provider}:`, error);
      this.emit('integration-add-failed', { provider, error });
      throw error;
    }
  }

  /**
   * Remove an integration
   */
  public async removeIntegration(provider: IntegrationProvider): Promise<void> {
    try {
      console.log(`➖ Removing integration: ${provider}`);
      
      serviceRegistry.unregister(provider);
      await integrationFactory.removeInstance(provider);
      
      console.log(`✅ ${provider} removed successfully`);
      this.emit('integration-removed', { provider });
      
    } catch (error) {
      console.error(`❌ Failed to remove ${provider}:`, error);
      this.emit('integration-remove-failed', { provider, error });
      throw error;
    }
  }

  /**
   * Get integration status summary
   */
  public getStatusSummary(): {
    total: number;
    connected: number;
    disconnected: number;
    error: number;
    mock: number;
    providers: IntegrationProvider[];
  } {
    const providers = serviceRegistry.list();
    const connected = serviceRegistry.getServicesByStatus('connected');
    const disconnected = serviceRegistry.getServicesByStatus('disconnected');
    const error = serviceRegistry.getServicesByStatus('error');
    const mock = serviceRegistry.getServicesByStatus('mock');

    return {
      total: providers.length,
      connected: connected.length,
      disconnected: disconnected.length,
      error: error.length,
      mock: mock.length,
      providers
    };
  }

  /**
   * Validate all integrations
   */
  public validateIntegrations(): Record<IntegrationProvider, {
    valid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const providers = serviceRegistry.list();
    const results: Record<string, any> = {};

    for (const provider of providers) {
      results[provider] = serviceRegistry.validateService(provider);
    }

    return results;
  }

  /**
   * Get integration events (for monitoring/debugging)
   */
  public getRecentEvents(limit = 100): IntegrationEvent[] {
    // In a real implementation, you'd store events in a circular buffer
    // For now, return empty array
    return [];
  }

  // Private helper methods

  private getEnabledProviders(): IntegrationProvider[] {
    const config = getConfig();
    const providers: IntegrationProvider[] = [];

    // Check each integration type
    if (config.openai.apiKey) providers.push('openai');
    if (config.stripe.secretKey) providers.push('stripe');
    if (config.github.clientId) providers.push('github');
    if (config.vercel.token) providers.push('vercel');
    
    // Email providers
    if (config.email.provider === 'resend' && config.email.apiKey) providers.push('resend');
    if (config.email.provider === 'sendgrid' && config.email.apiKey) providers.push('sendgrid');
    
    // Monitoring providers
    if (config.monitoring.provider === 'sentry' && config.monitoring.dsn) providers.push('sentry');
    if (config.monitoring.provider === 'datadog' && config.monitoring.apiKey) providers.push('datadog');
    
    // Analytics providers
    if (config.analytics.provider === 'vercel-analytics' && config.analytics.trackingId) providers.push('vercel-analytics');
    if (config.analytics.provider === 'google-analytics' && config.analytics.trackingId) providers.push('google-analytics');
    if (config.analytics.provider === 'posthog' && config.analytics.apiKey) providers.push('posthog');

    // In development, always include mocks for missing providers
    if (isDevelopment()) {
      const allProviders: IntegrationProvider[] = [
        'openai', 'stripe', 'github', 'vercel', 'resend', 'sentry', 'vercel-analytics'
      ];
      
      for (const provider of allProviders) {
        if (!providers.includes(provider)) {
          providers.push(provider);
        }
      }
    }

    return providers;
  }

  private setupEventHandlers(): void {
    // Forward service registry events
    serviceRegistry.on('service-registered', (data) => {
      this.emit('integration-registered', data);
    });

    serviceRegistry.on('service-unregistered', (data) => {
      this.emit('integration-unregistered', data);
    });

    serviceRegistry.on('service-status-changed', (data) => {
      this.emit('integration-status-changed', data);
    });

    serviceRegistry.on('service-health-check-failed', (data) => {
      this.emit('integration-health-check-failed', data);
    });

    // Handle process signals for graceful shutdown
    process.on('SIGTERM', () => {
      console.log('SIGTERM received, shutting down integrations...');
      this.shutdown().catch(console.error);
    });

    process.on('SIGINT', () => {
      console.log('SIGINT received, shutting down integrations...');
      this.shutdown().catch(console.error);
    });
  }

  private startHealthChecks(): void {
    if (this.healthCheckInterval) {
      return;
    }

    this.healthCheckInterval = setInterval(async () => {
      try {
        const health = await this.getHealth();
        
        // Check for unhealthy services
        for (const [provider, status] of Object.entries(health)) {
          if (status.status === 'error' || status.errorRate > 50) {
            this.emit('integration-unhealthy', { provider, health: status });
          }
        }
        
        this.emit('health-check-completed', { health });
        
      } catch (error) {
        console.error('Health check failed:', error);
        this.emit('health-check-failed', { error });
      }
    }, this.HEALTH_CHECK_INTERVAL);

    console.log(`🏥 Health checks started (interval: ${this.HEALTH_CHECK_INTERVAL}ms)`);
  }

  private stopHealthChecks(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
      console.log('🏥 Health checks stopped');
    }
  }

  private startMetricsCollection(): void {
    if (this.metricsCollectionInterval) {
      return;
    }

    this.metricsCollectionInterval = setInterval(async () => {
      try {
        const metrics = await this.getMetrics();
        this.emit('metrics-collected', { metrics });
        
        // Log metrics in development
        if (isDevelopment()) {
          console.log('📊 Integration metrics:', Object.keys(metrics).length, 'services');
        }
        
      } catch (error) {
        console.error('Metrics collection failed:', error);
        this.emit('metrics-collection-failed', { error });
      }
    }, this.METRICS_COLLECTION_INTERVAL);

    console.log(`📊 Metrics collection started (interval: ${this.METRICS_COLLECTION_INTERVAL}ms)`);
  }

  private stopMetricsCollection(): void {
    if (this.metricsCollectionInterval) {
      clearInterval(this.metricsCollectionInterval);
      this.metricsCollectionInterval = null;
      console.log('📊 Metrics collection stopped');
    }
  }
}

// Export singleton instance
export const integrationManager = IntegrationManager.getInstance();