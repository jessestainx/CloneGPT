import type {
  IntegrationProvider,
  ServiceRegistry as IServiceRegistry,
  IntegrationHealth,
  IntegrationMetrics
} from '../base/types';
import { BaseIntegration } from '../base/BaseIntegration';
import { EventEmitter } from 'events';

/**
 * Service registry for managing integration instances
 * Provides dependency injection and service discovery
 */
export class ServiceRegistry extends EventEmitter implements IServiceRegistry {
  private static instance: ServiceRegistry;
  private services = new Map<IntegrationProvider, BaseIntegration>();
  private dependencies = new Map<IntegrationProvider, IntegrationProvider[]>();
  private healthCache = new Map<IntegrationProvider, { health: IntegrationHealth; expires: number }>();
  private readonly HEALTH_CACHE_TTL = 30000; // 30 seconds

  private constructor() {
    super();
    this.setupDependencies();
  }

  public static getInstance(): ServiceRegistry {
    if (!ServiceRegistry.instance) {
      ServiceRegistry.instance = new ServiceRegistry();
    }
    return ServiceRegistry.instance;
  }

  /**
   * Register a service instance
   */
  public register<T extends BaseIntegration>(provider: IntegrationProvider, service: T): void {
    // Validate service
    if (!service || typeof service.initialize !== 'function') {
      throw new Error(`Invalid service provided for ${provider}`);
    }

    // Check dependencies
    const deps = this.dependencies.get(provider) || [];
    for (const dep of deps) {
      if (!this.services.has(dep)) {
        console.warn(`Dependency ${dep} not registered for ${provider}`);
      }
    }

    // Store service
    this.services.set(provider, service);

    // Setup event forwarding
    this.setupServiceEvents(provider, service);

    this.emit('service-registered', { provider, service });
    console.log(`✅ Service registered: ${provider}`);
  }

  /**
   * Get a service instance
   */
  public get<T extends BaseIntegration>(provider: IntegrationProvider): T | null {
    const service = this.services.get(provider);
    return service as T || null;
  }

  /**
   * Unregister a service
   */
  public unregister(provider: IntegrationProvider): void {
    const service = this.services.get(provider);
    
    if (service) {
      // Remove event listeners
      service.removeAllListeners();
      
      // Shutdown service
      service.shutdown().catch(error => {
        console.error(`Error shutting down ${provider}:`, error);
      });
      
      // Remove from registry
      this.services.delete(provider);
      
      // Clear health cache
      this.healthCache.delete(provider);
      
      this.emit('service-unregistered', { provider });
      console.log(`🗑️  Service unregistered: ${provider}`);
    }
  }

  /**
   * List all registered services
   */
  public list(): IntegrationProvider[] {
    return Array.from(this.services.keys());
  }

  /**
   * Check if a service is registered
   */
  public isRegistered(provider: IntegrationProvider): boolean {
    return this.services.has(provider);
  }

  /**
   * Get health status for all services
   */
  public async getHealthStatus(): Promise<Record<IntegrationProvider, IntegrationHealth>> {
    const healthPromises = Array.from(this.services.entries()).map(async ([provider, service]) => {
      try {
        const health = await this.getCachedHealth(provider, service);
        return [provider, health] as const;
      } catch (error) {
        return [provider, {
          status: 'error' as const,
          lastChecked: new Date(),
          errorCount: 0,
          requestCount: 0,
          errorRate: 100,
          lastError: error instanceof Error ? error.message : 'Unknown error'
        }] as const;
      }
    });

    const results = await Promise.all(healthPromises);
    return Object.fromEntries(results);
  }

  /**
   * Get metrics for all services
   */
  public async getMetrics(): Promise<Record<IntegrationProvider, IntegrationMetrics>> {
    const metricsPromises = Array.from(this.services.entries()).map(async ([provider, service]) => {
      try {
        const metrics = await service.getMetrics();
        return [provider, metrics] as const;
      } catch (error) {
        return [provider, {
          provider,
          requestCount: 0,
          errorCount: 0,
          averageLatency: 0,
          successRate: 0,
          lastHour: { requests: 0, errors: 0 },
          lastDay: { requests: 0, errors: 0 }
        }] as const;
      }
    });

    const results = await Promise.all(metricsPromises);
    return Object.fromEntries(results);
  }

  /**
   * Restart a service
   */
  public async restart(provider: IntegrationProvider): Promise<void> {
    const service = this.services.get(provider);
    
    if (!service) {
      throw new Error(`Service ${provider} not registered`);
    }

    try {
      // Shutdown current instance
      await service.shutdown();
      
      // Clear health cache
      this.healthCache.delete(provider);
      
      // Reinitialize
      await service.initialize(service['_config']);
      
      this.emit('service-restarted', { provider });
      console.log(`🔄 Service restarted: ${provider}`);
    } catch (error) {
      this.emit('service-restart-failed', { provider, error });
      throw error;
    }
  }

  /**
   * Restart all services
   */
  public async restartAll(): Promise<void> {
    const restartPromises = Array.from(this.services.keys()).map(provider => 
      this.restart(provider).catch(error => {
        console.error(`Failed to restart ${provider}:`, error);
        return error;
      })
    );

    await Promise.all(restartPromises);
  }

  /**
   * Shutdown all services
   */
  public async shutdown(): Promise<void> {
    const shutdownPromises = Array.from(this.services.values()).map(service => 
      service.shutdown().catch(error => {
        console.error('Error during service shutdown:', error);
      })
    );

    await Promise.all(shutdownPromises);
    
    this.services.clear();
    this.healthCache.clear();
    
    this.emit('registry-shutdown');
    console.log('🛑 Service registry shutdown complete');
  }

  /**
   * Get services by status
   */
  public getServicesByStatus(status: 'connected' | 'disconnected' | 'error' | 'mock'): IntegrationProvider[] {
    return Array.from(this.services.entries())
      .filter(([, service]) => service.status === status)
      .map(([provider]) => provider);
  }

  /**
   * Get service dependencies
   */
  public getDependencies(provider: IntegrationProvider): IntegrationProvider[] {
    return this.dependencies.get(provider) || [];
  }

  /**
   * Check if all dependencies are satisfied
   */
  public areDependenciesSatisfied(provider: IntegrationProvider): boolean {
    const deps = this.dependencies.get(provider) || [];
    return deps.every(dep => this.services.has(dep));
  }

  /**
   * Get services that depend on a given provider
   */
  public getDependents(provider: IntegrationProvider): IntegrationProvider[] {
    const dependents: IntegrationProvider[] = [];
    
    for (const [service, deps] of this.dependencies.entries()) {
      if (deps.includes(provider)) {
        dependents.push(service);
      }
    }
    
    return dependents;
  }

  /**
   * Validate service configuration
   */
  public validateService(provider: IntegrationProvider): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const service = this.services.get(provider);
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!service) {
      errors.push(`Service ${provider} is not registered`);
      return { valid: false, errors, warnings };
    }

    // Check dependencies
    const deps = this.dependencies.get(provider) || [];
    for (const dep of deps) {
      if (!this.services.has(dep)) {
        errors.push(`Missing dependency: ${dep}`);
      }
    }

    // Check service status
    if (service.status === 'error') {
      warnings.push(`Service ${provider} is in error state`);
    } else if (service.status === 'disconnected') {
      warnings.push(`Service ${provider} is disconnected`);
    } else if (service.status === 'mock') {
      warnings.push(`Service ${provider} is using mock implementation`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  // Private helper methods

  private setupDependencies(): void {
    // Define service dependencies
    // For example, some services might depend on others
    
    // Analytics might depend on user authentication
    this.dependencies.set('vercel-analytics', []);
    this.dependencies.set('google-analytics', []);
    this.dependencies.set('posthog', []);
    
    // Email services are independent
    this.dependencies.set('resend', []);
    this.dependencies.set('sendgrid', []);
    
    // Monitoring services are independent
    this.dependencies.set('sentry', []);
    this.dependencies.set('datadog', []);
    
    // Core services are independent
    this.dependencies.set('openai', []);
    this.dependencies.set('stripe', []);
    this.dependencies.set('github', []);
    this.dependencies.set('vercel', []);
  }

  private setupServiceEvents(provider: IntegrationProvider, service: BaseIntegration): void {
    // Forward service events with provider context
    const events = [
      'status-changed',
      'operation-success',
      'operation-error',
      'operation-retry',
      'health-check',
      'health-check-failed',
      'circuit-breaker-opened',
      'circuit-breaker-closed',
      'configured'
    ];

    events.forEach(event => {
      service.on(event, (data) => {
        this.emit(`service-${event}`, { provider, ...data });
      });
    });

    // Clear health cache on status changes
    service.on('status-changed', () => {
      this.healthCache.delete(provider);
    });
  }

  private async getCachedHealth(provider: IntegrationProvider, service: BaseIntegration): Promise<IntegrationHealth> {
    const cached = this.healthCache.get(provider);
    
    if (cached && Date.now() < cached.expires) {
      return cached.health;
    }

    const health = await service.healthCheck();
    
    this.healthCache.set(provider, {
      health,
      expires: Date.now() + this.HEALTH_CACHE_TTL
    });

    return health;
  }
}

// Export singleton instance
export const serviceRegistry = ServiceRegistry.getInstance();