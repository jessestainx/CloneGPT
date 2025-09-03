import { getConfig, shouldUseMocks } from '@/lib/config';
import type {
  IntegrationProvider,
  BaseIntegrationConfig,
  IntegrationFactory as IIntegrationFactory,
  IntegrationHealth,
  ConfigMap,
  IntegrationServiceMap
} from '../base/types';
import { BaseIntegration } from '../base/BaseIntegration';

/**
 * Factory for creating integration instances
 * Handles both real and mock implementations based on configuration
 */
export class IntegrationFactory implements IIntegrationFactory {
  private static instance: IntegrationFactory;
  private integrationClasses = new Map<IntegrationProvider, any>();
  private mockClasses = new Map<IntegrationProvider, any>();
  private instances = new Map<IntegrationProvider, BaseIntegration>();

  private constructor() {
    this.registerIntegrations();
  }

  public static getInstance(): IntegrationFactory {
    if (!IntegrationFactory.instance) {
      IntegrationFactory.instance = new IntegrationFactory();
    }
    return IntegrationFactory.instance;
  }

  /**
   * Register all available integrations
   */
  private registerIntegrations(): void {
    // Register real implementations (lazy loaded)
    this.integrationClasses.set('openai', () => import('../openai/OpenAIService'));
    this.integrationClasses.set('stripe', () => import('../stripe/StripeService'));
    this.integrationClasses.set('github', () => import('../github/GitHubService'));
    this.integrationClasses.set('vercel', () => import('../vercel/VercelService'));
    this.integrationClasses.set('resend', () => import('../email/ResendService'));
    this.integrationClasses.set('sendgrid', () => import('../email/SendGridService'));
    this.integrationClasses.set('sentry', () => import('../monitoring/SentryService'));
    this.integrationClasses.set('datadog', () => import('../monitoring/DatadogService'));
    this.integrationClasses.set('vercel-analytics', () => import('../analytics/VercelAnalyticsService'));
    this.integrationClasses.set('google-analytics', () => import('../analytics/GoogleAnalyticsService'));
    this.integrationClasses.set('posthog', () => import('../analytics/PostHogService'));

    // Register mock implementations
    this.mockClasses.set('openai', () => import('../mocks/OpenAIMock'));
    this.mockClasses.set('stripe', () => import('../mocks/StripeMock'));
    this.mockClasses.set('github', () => import('../mocks/GitHubMock'));
    this.mockClasses.set('vercel', () => import('../mocks/VercelMock'));
    this.mockClasses.set('resend', () => import('../mocks/EmailMock'));
    this.mockClasses.set('sendgrid', () => import('../mocks/EmailMock'));
    this.mockClasses.set('sentry', () => import('../mocks/MonitoringMock'));
    this.mockClasses.set('datadog', () => import('../mocks/MonitoringMock'));
    this.mockClasses.set('vercel-analytics', () => import('../mocks/AnalyticsMock'));
    this.mockClasses.set('google-analytics', () => import('../mocks/AnalyticsMock'));
    this.mockClasses.set('posthog', () => import('../mocks/AnalyticsMock'));
  }

  /**
   * Create an integration instance
   */
  public async create<T extends BaseIntegration>(
    provider: IntegrationProvider,
    config?: BaseIntegrationConfig
  ): Promise<T> {
    // Check if instance already exists
    const existingInstance = this.instances.get(provider);
    if (existingInstance) {
      return existingInstance as T;
    }

    // Get configuration
    const fullConfig = config || this.getProviderConfig(provider);
    
    // Determine if we should use mock
    const useMock = shouldUseMocks() || !this.isConfigured(provider);
    
    let IntegrationClass: any;
    
    if (useMock) {
      IntegrationClass = await this.loadMockClass(provider);
    } else {
      IntegrationClass = await this.loadRealClass(provider);
    }

    // Create instance
    const instance = new IntegrationClass(provider, fullConfig);
    
    // Initialize the instance
    await instance.initialize(fullConfig);
    
    // Store instance for reuse
    this.instances.set(provider, instance);
    
    return instance as T;
  }

  /**
   * Create a mock instance (for testing)
   */
  public async createMock<T extends BaseIntegration>(provider: IntegrationProvider): Promise<T> {
    const MockClass = await this.loadMockClass(provider);
    const config = this.getProviderConfig(provider);
    
    const instance = new MockClass(provider, config);
    await instance.initialize(config);
    
    return instance as T;
  }

  /**
   * Check if a provider is configured
   */
  public isConfigured(provider: IntegrationProvider): boolean {
    const config = this.getProviderConfig(provider);
    
    switch (provider) {
      case 'openai':
        return !!(config as any).apiKey && !(config as any).apiKey.includes('mock');
      case 'stripe':
        return !!(config as any).secretKey && !(config as any).secretKey.includes('mock');
      case 'github':
        return !!(config as any).clientId && !(config as any).clientId.includes('mock');
      case 'vercel':
        return !!(config as any).token && !(config as any).token.includes('mock');
      case 'resend':
      case 'sendgrid':
        return !!(config as any).apiKey && !(config as any).apiKey.includes('mock');
      case 'sentry':
      case 'datadog':
        return !!(config as any).dsn && !(config as any).dsn.includes('mock');
      case 'vercel-analytics':
      case 'google-analytics':
      case 'posthog':
        return !!(config as any).trackingId && !(config as any).trackingId.includes('mock');
      default:
        return false;
    }
  }

  /**
   * Get health status for a provider
   */
  public async getHealth(provider: IntegrationProvider): Promise<IntegrationHealth> {
    const instance = this.instances.get(provider);
    
    if (!instance) {
      return {
        status: 'disconnected',
        lastChecked: new Date(),
        errorCount: 0,
        requestCount: 0,
        errorRate: 0
      };
    }
    
    return instance.healthCheck();
  }

  /**
   * Get or create an instance
   */
  public async getInstance<T extends BaseIntegration>(provider: IntegrationProvider): Promise<T> {
    const existingInstance = this.instances.get(provider);
    
    if (existingInstance) {
      return existingInstance as T;
    }
    
    return this.create<T>(provider);
  }

  /**
   * Remove an instance (for cleanup or reconfiguration)
   */
  public async removeInstance(provider: IntegrationProvider): Promise<void> {
    const instance = this.instances.get(provider);
    
    if (instance) {
      await instance.shutdown();
      this.instances.delete(provider);
    }
  }

  /**
   * Shutdown all instances
   */
  public async shutdownAll(): Promise<void> {
    const shutdownPromises = Array.from(this.instances.values()).map(instance => 
      instance.shutdown()
    );
    
    await Promise.all(shutdownPromises);
    this.instances.clear();
  }

  /**
   * Get all active instances
   */
  public getActiveInstances(): IntegrationProvider[] {
    return Array.from(this.instances.keys());
  }

  /**
   * Reconfigure an existing instance
   */
  public async reconfigure(
    provider: IntegrationProvider,
    config: BaseIntegrationConfig
  ): Promise<void> {
    const instance = this.instances.get(provider);
    
    if (instance) {
      await instance.configure(config);
    }
  }

  // Private helper methods

  private async loadRealClass(provider: IntegrationProvider): Promise<any> {
    const loader = this.integrationClasses.get(provider);
    
    if (!loader) {
      throw new Error(`No integration class registered for provider: ${provider}`);
    }
    
    try {
      const module = await loader();
      return module.default || module[this.getClassName(provider)];
    } catch (error) {
      console.warn(`Failed to load real integration for ${provider}, falling back to mock:`, error);
      return this.loadMockClass(provider);
    }
  }

  private async loadMockClass(provider: IntegrationProvider): Promise<any> {
    const loader = this.mockClasses.get(provider);
    
    if (!loader) {
      throw new Error(`No mock class registered for provider: ${provider}`);
    }
    
    const module = await loader();
    return module.default || module[this.getMockClassName(provider)];
  }

  private getClassName(provider: IntegrationProvider): string {
    const name = provider.split('-').map(part => 
      part.charAt(0).toUpperCase() + part.slice(1)
    ).join('');
    
    return `${name}Service`;
  }

  private getMockClassName(provider: IntegrationProvider): string {
    const name = provider.split('-').map(part => 
      part.charAt(0).toUpperCase() + part.slice(1)
    ).join('');
    
    return `${name}Mock`;
  }

  private getProviderConfig(provider: IntegrationProvider): BaseIntegrationConfig {
    const appConfig = getConfig();
    
    const baseConfig: BaseIntegrationConfig = {
      enabled: true,
      provider,
      timeout: 30000,
      retries: 3
    };

    switch (provider) {
      case 'openai':
        return {
          ...baseConfig,
          ...appConfig.openai
        };
      case 'stripe':
        return {
          ...baseConfig,
          ...appConfig.stripe
        };
      case 'github':
        return {
          ...baseConfig,
          ...appConfig.github
        };
      case 'vercel':
        return {
          ...baseConfig,
          ...appConfig.vercel
        };
      case 'resend':
      case 'sendgrid':
        return {
          ...baseConfig,
          ...appConfig.email
        };
      case 'sentry':
      case 'datadog':
        return {
          ...baseConfig,
          ...appConfig.monitoring
        };
      case 'vercel-analytics':
      case 'google-analytics':
      case 'posthog':
        return {
          ...baseConfig,
          ...appConfig.analytics
        };
      default:
        return baseConfig;
    }
  }
}

// Export singleton instance
export const integrationFactory = IntegrationFactory.getInstance();