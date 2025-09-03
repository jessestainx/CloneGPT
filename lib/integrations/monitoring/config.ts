import type { MonitoringConfig, MonitoringProviderConfig } from './types';
import type { IntegrationProvider } from '../base/types';

/**
 * Monitoring configuration utilities
 */
export class MonitoringConfigManager {
  /**
   * Create monitoring configuration from environment variables
   */
  static createFromEnv(): MonitoringConfig {
    const provider = (process.env.MONITORING_PROVIDER as any) || 'mock';
    
    const baseConfig: MonitoringConfig = {
      provider,
      environment: process.env.NODE_ENV || 'development',
      release: process.env.APP_VERSION || process.env.VERCEL_GIT_COMMIT_SHA,
      sampleRate: parseFloat(process.env.MONITORING_SAMPLE_RATE || '1.0'),
      enablePerformanceMonitoring: process.env.ENABLE_PERFORMANCE_MONITORING === 'true',
      enableErrorTracking: process.env.ENABLE_ERROR_TRACKING !== 'false',
      enableCustomMetrics: process.env.ENABLE_CUSTOM_METRICS !== 'false',
      enableAlerts: process.env.ENABLE_ALERTS !== 'false',
      enableUptime: process.env.ENABLE_UPTIME_MONITORING === 'true',
      enableRealUserMonitoring: process.env.ENABLE_RUM === 'true',
      enableSessionReplay: process.env.ENABLE_SESSION_REPLAY === 'true',
      enableProfiler: process.env.ENABLE_PROFILER === 'true',
      enableDebug: process.env.NODE_ENV === 'development',
      tags: {
        service: 'clonegpt',
        version: process.env.APP_VERSION || 'unknown',
        environment: process.env.NODE_ENV || 'development',
        region: process.env.VERCEL_REGION || 'unknown'
      }
    };

    // Add provider-specific configuration
    switch (provider) {
      case 'sentry':
        return {
          ...baseConfig,
          dsn: process.env.SENTRY_DSN,
          beforeSend: (event: any) => {
            // Filter out development errors in production
            if (baseConfig.environment === 'production' && event.level === 'debug') {
              return null;
            }
            return event;
          }
        };

      case 'datadog':
        return {
          ...baseConfig,
          apiKey: process.env.DATADOG_API_KEY,
          applicationKey: process.env.DATADOG_APPLICATION_KEY,
          site: process.env.DATADOG_SITE || 'datadoghq.com'
        };

      case 'newrelic':
        return {
          ...baseConfig,
          apiKey: process.env.NEW_RELIC_LICENSE_KEY,
          enableBrowserMonitoring: process.env.NEW_RELIC_BROWSER_MONITORING === 'true'
        };

      case 'bugsnag':
        return {
          ...baseConfig,
          apiKey: process.env.BUGSNAG_API_KEY,
          enabledReleaseStages: process.env.BUGSNAG_RELEASE_STAGES?.split(',') || ['production']
        };

      case 'rollbar':
        return {
          ...baseConfig,
          apiKey: process.env.ROLLBAR_ACCESS_TOKEN,
          captureUncaught: true,
          captureUnhandledRejections: true
        };

      default:
        return baseConfig;
    }
  }

  /**
   * Create provider-specific configurations for multiple providers
   */
  static createMultiProviderConfig(): Record<IntegrationProvider, MonitoringConfig> {
    const configs: Record<string, MonitoringConfig> = {};
    
    // OpenAI monitoring
    if (process.env.OPENAI_API_KEY) {
      configs.openai = {
        ...this.createFromEnv(),
        provider: 'sentry', // Use Sentry for OpenAI monitoring
        tags: {
          ...this.createFromEnv().tags,
          integration: 'openai'
        }
      };
    }

    // Stripe monitoring
    if (process.env.STRIPE_SECRET_KEY) {
      configs.stripe = {
        ...this.createFromEnv(),
        provider: 'datadog', // Use Datadog for payment monitoring
        tags: {
          ...this.createFromEnv().tags,
          integration: 'stripe'
        }
      };
    }

    // GitHub monitoring
    if (process.env.GITHUB_CLIENT_ID) {
      configs.github = {
        ...this.createFromEnv(),
        provider: 'bugsnag', // Use Bugsnag for GitHub integration monitoring
        tags: {
          ...this.createFromEnv().tags,
          integration: 'github'
        }
      };
    }

    // Vercel monitoring
    if (process.env.VERCEL_TOKEN) {
      configs.vercel = {
        ...this.createFromEnv(),
        provider: 'newrelic', // Use New Relic for deployment monitoring
        tags: {
          ...this.createFromEnv().tags,
          integration: 'vercel'
        }
      };
    }

    // Database monitoring
    if (process.env.DATABASE_URL) {
      configs.database = {
        ...this.createFromEnv(),
        provider: 'datadog', // Use Datadog for database monitoring
        tags: {
          ...this.createFromEnv().tags,
          integration: 'database'
        }
      };
    }

    return configs as Record<IntegrationProvider, MonitoringConfig>;
  }

  /**
   * Validate monitoring configuration
   */
  static validateConfig(config: MonitoringConfig): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!config.provider) {
      errors.push('Monitoring provider is required');
    }

    if (!config.environment) {
      errors.push('Environment is required');
    }

    // Provider-specific validation
    switch (config.provider) {
      case 'sentry':
        if (!config.dsn) {
          errors.push('Sentry DSN is required');
        }
        break;
      
      case 'datadog':
        if (!config.apiKey) {
          errors.push('Datadog API key is required');
        }
        break;
      
      case 'newrelic':
        if (!config.apiKey) {
          errors.push('New Relic license key is required');
        }
        break;
      
      case 'bugsnag':
        if (!config.apiKey) {
          errors.push('Bugsnag API key is required');
        }
        break;
      
      case 'rollbar':
        if (!config.apiKey) {
          errors.push('Rollbar access token is required');
        }
        break;
    }

    // Validate sample rate
    if (config.sampleRate !== undefined && (config.sampleRate < 0 || config.sampleRate > 1)) {
      errors.push('Sample rate must be between 0 and 1');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Get default alert rules for a provider
   */
  static getDefaultAlertRules(provider: IntegrationProvider) {
    const baseRules = [
      {
        name: `${provider} High Error Rate`,
        description: `Triggers when ${provider} error rate exceeds 5%`,
        enabled: true,
        provider,
        conditions: [{
          type: 'error_rate' as const,
          metric: 'error_rate',
          operator: 'gt' as const,
          threshold: 5,
          timeWindow: 5,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: process.env.ALERT_EMAIL || 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 15,
        severity: 'high' as const,
        tags: { provider, category: 'reliability' }
      },
      {
        name: `${provider} High Latency`,
        description: `Triggers when ${provider} average latency exceeds threshold`,
        enabled: true,
        provider,
        conditions: [{
          type: 'latency' as const,
          metric: 'latency',
          operator: 'gt' as const,
          threshold: this.getLatencyThreshold(provider),
          timeWindow: 5,
          aggregation: 'avg' as const
        }],
        actions: [{
          type: 'email' as const,
          config: { to: process.env.ALERT_EMAIL || 'admin@clonegpt.com' },
          enabled: true
        }],
        cooldown: 10,
        severity: 'medium' as const,
        tags: { provider, category: 'performance' }
      }
    ];

    // Add provider-specific rules
    switch (provider) {
      case 'openai':
        baseRules.push({
          name: 'OpenAI Rate Limit',
          description: 'Triggers when OpenAI rate limit is exceeded',
          enabled: true,
          provider,
          conditions: [{
            type: 'custom_metric' as const,
            metric: 'rate_limit_exceeded',
            operator: 'gt' as const,
            threshold: 0,
            timeWindow: 1,
            aggregation: 'sum' as const
          }],
          actions: [{
            type: 'email' as const,
            config: { to: process.env.ALERT_EMAIL || 'admin@clonegpt.com' },
            enabled: true
          }],
          cooldown: 5,
          severity: 'critical' as const,
          tags: { provider, category: 'rate_limit' }
        });
        break;

      case 'stripe':
        baseRules.push({
          name: 'Stripe Payment Failures',
          description: 'Triggers when Stripe payment failure rate is high',
          enabled: true,
          provider,
          conditions: [{
            type: 'custom_metric' as const,
            metric: 'payment_failure_rate',
            operator: 'gt' as const,
            threshold: 10,
            timeWindow: 10,
            aggregation: 'avg' as const
          }],
          actions: [{
            type: 'email' as const,
            config: { to: process.env.ALERT_EMAIL || 'admin@clonegpt.com' },
            enabled: true
          }],
          cooldown: 15,
          severity: 'high' as const,
          tags: { provider, category: 'payments' }
        });
        break;

      case 'vercel':
        baseRules.push({
          name: 'Vercel Deployment Failures',
          description: 'Triggers when Vercel deployment failure rate is high',
          enabled: true,
          provider,
          conditions: [{
            type: 'custom_metric' as const,
            metric: 'deployment_failure_rate',
            operator: 'gt' as const,
            threshold: 20,
            timeWindow: 15,
            aggregation: 'avg' as const
          }],
          actions: [{
            type: 'email' as const,
            config: { to: process.env.ALERT_EMAIL || 'admin@clonegpt.com' },
            enabled: true
          }],
          cooldown: 20,
          severity: 'high' as const,
          tags: { provider, category: 'deployments' }
        });
        break;
    }

    return baseRules;
  }

  /**
   * Get latency threshold for a provider
   */
  private static getLatencyThreshold(provider: IntegrationProvider): number {
    switch (provider) {
      case 'openai':
        return 10000; // 10 seconds for AI operations
      case 'stripe':
        return 5000; // 5 seconds for payment operations
      case 'github':
        return 3000; // 3 seconds for Git operations
      case 'vercel':
        return 30000; // 30 seconds for deployments
      case 'database':
        return 1000; // 1 second for database operations
      default:
        return 5000; // 5 seconds default
    }
  }

  /**
   * Create monitoring configuration for development
   */
  static createDevelopmentConfig(): MonitoringConfig {
    return {
      provider: 'mock',
      environment: 'development',
      enableErrorTracking: true,
      enablePerformanceMonitoring: true,
      enableCustomMetrics: true,
      enableAlerts: false, // Disable alerts in development
      enableUptime: false,
      enableRealUserMonitoring: false,
      enableSessionReplay: false,
      enableProfiler: false,
      enableDebug: true,
      sampleRate: 1.0,
      tags: {
        service: 'clonegpt',
        version: 'development',
        environment: 'development'
      }
    };
  }

  /**
   * Create monitoring configuration for production
   */
  static createProductionConfig(): MonitoringConfig {
    return {
      ...this.createFromEnv(),
      environment: 'production',
      enableErrorTracking: true,
      enablePerformanceMonitoring: true,
      enableCustomMetrics: true,
      enableAlerts: true,
      enableUptime: true,
      enableRealUserMonitoring: true,
      enableSessionReplay: process.env.ENABLE_SESSION_REPLAY === 'true',
      enableProfiler: process.env.ENABLE_PROFILER === 'true',
      enableDebug: false,
      sampleRate: parseFloat(process.env.MONITORING_SAMPLE_RATE || '0.1'), // Lower sample rate in production
    };
  }
}

/**
 * Default monitoring configuration
 */
export const defaultMonitoringConfig: MonitoringConfig = MonitoringConfigManager.createFromEnv();

/**
 * Multi-provider monitoring configurations
 */
export const multiProviderConfigs = MonitoringConfigManager.createMultiProviderConfig();