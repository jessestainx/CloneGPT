import type { AnalyticsConfig } from './types';
import { AnalyticsService } from './service';
import { AnalyticsMock } from './mock';
import { VercelAnalyticsService } from './vercel';
import { GoogleAnalyticsService } from './google';
import { PostHogService } from './posthog';
import { AnalyticsValidator } from './validation';
import { AnalyticsConfigurationError } from './errors';
import { integrationLogger } from '../base/logger';

/**
 * Analytics Service Factory
 * Creates the appropriate analytics service based on configuration
 */
export class AnalyticsFactory {
  /**
   * Create analytics service instance
   */
  static create(config: AnalyticsConfig): AnalyticsService | AnalyticsMock | VercelAnalyticsService | GoogleAnalyticsService | PostHogService {
    integrationLogger.info('analytics', `Creating analytics service: ${config.provider}`);

    // Validate configuration
    const validation = AnalyticsValidator.validateConfig(config);
    if (!validation.valid) {
      throw new AnalyticsConfigurationError(
        config.provider,
        'configuration',
        `Invalid configuration: ${validation.errors.join(', ')}`
      );
    }

    // Log warnings
    if (validation.warnings && validation.warnings.length > 0) {
      validation.warnings.forEach(warning => {
        integrationLogger.warn('analytics', warning);
      });
    }

    // Use mock service in development or when explicitly configured
    if (config.provider === 'mock' || 
        process.env.NODE_ENV === 'development' && !config.apiKey && !config.trackingId) {
      integrationLogger.info('analytics', 'Using mock analytics service');
      return new AnalyticsMock(validation.sanitized!);
    }

    // Create provider-specific services
    switch (config.provider) {
      case 'vercel-analytics':
      case 'vercel-analytics':
        integrationLogger.info('analytics', 'Using Vercel Analytics service');
        return new VercelAnalyticsService(config.projectId);

      case 'google-analytics':
        if (!config.trackingId) {
          throw new AnalyticsConfigurationError(
            config.provider,
            'configuration',
            'Google Analytics requires trackingId'
          );
        }
        integrationLogger.info('analytics', 'Using Google Analytics service');
        return new GoogleAnalyticsService({ trackingId: config.trackingId });

      case 'posthog':
        if (!config.apiKey) {
          throw new AnalyticsConfigurationError(
            config.provider,
            'configuration',
            'PostHog requires apiKey'
          );
        }
        integrationLogger.info('analytics', 'Using PostHog service');
        return new PostHogService(config.apiKey, config.host);

      default:
        // Fallback to generic service
        integrationLogger.info('analytics', `Using generic analytics service: ${config.provider}`);
        return new AnalyticsService(validation.sanitized!);
    }
  }

  /**
   * Create analytics service from environment variables
   */
  static createFromEnv(): AnalyticsService | AnalyticsMock | VercelAnalyticsService | GoogleAnalyticsService | PostHogService {
    const config: AnalyticsConfig = {
      enabled: true,
      provider: (process.env.ANALYTICS_PROVIDER as any) || 'mock',
      trackingId: process.env.ANALYTICS_TRACKING_ID,
      projectId: process.env.ANALYTICS_PROJECT_ID,
      siteId: process.env.ANALYTICS_SITE_ID,
      apiKey: process.env.ANALYTICS_API_KEY,
      host: process.env.ANALYTICS_HOST,
      enableAutoTracking: process.env.ANALYTICS_AUTO_TRACKING !== 'false',
      enableErrorTracking: process.env.ANALYTICS_ERROR_TRACKING !== 'false',
      enablePerformanceTracking: process.env.ANALYTICS_PERFORMANCE_TRACKING !== 'false',
      enableUserTracking: process.env.ANALYTICS_USER_TRACKING !== 'false',
      enablePageTracking: process.env.ANALYTICS_PAGE_TRACKING !== 'false',
      enableConversionTracking: process.env.ANALYTICS_CONVERSION_TRACKING !== 'false',
      enableCustomMetrics: process.env.ANALYTICS_CUSTOM_METRICS !== 'false',
      batchSize: parseInt(process.env.ANALYTICS_BATCH_SIZE || '10'),
      flushInterval: parseInt(process.env.ANALYTICS_FLUSH_INTERVAL || '5000'),
      enableDebug: process.env.ANALYTICS_DEBUG === 'true',
      enablePrivacyMode: process.env.ANALYTICS_PRIVACY_MODE === 'true',
      cookieConsent: process.env.ANALYTICS_COOKIE_CONSENT !== 'false',
      dataRetentionDays: parseInt(process.env.ANALYTICS_DATA_RETENTION_DAYS || '365'),
    };

    return this.create(config);
  }

  /**
   * Get recommended configuration for a provider
   */
  static getRecommendedConfig(provider: AnalyticsConfig['provider']): Partial<AnalyticsConfig> {
    const baseConfig: Partial<AnalyticsConfig> = {
      enableAutoTracking: true,
      enableErrorTracking: true,
      enablePerformanceTracking: true,
      enableUserTracking: true,
      enablePageTracking: true,
      enableConversionTracking: true,
      enableCustomMetrics: true,
      batchSize: 10,
      flushInterval: 5000,
      enableDebug: process.env.NODE_ENV === 'development',
      enablePrivacyMode: true,
      cookieConsent: true,
      dataRetentionDays: 365,
    };

    switch (provider) {
      case 'vercel-analytics':
        return {
          ...baseConfig,
          provider: 'vercel-analytics',
          batchSize: 1, // Vercel Analytics doesn't support batching
          enableUserTracking: false, // Vercel Analytics is privacy-focused
        };

      case 'google-analytics':
        return {
          ...baseConfig,
          provider: 'google-analytics',
          batchSize: 20, // GA supports larger batches
          flushInterval: 10000, // Less frequent flushing
        };

      case 'posthog':
        return {
          ...baseConfig,
          provider: 'posthog',
          batchSize: 50, // PostHog supports large batches
          enableCustomMetrics: true,
        };

      case 'mixpanel':
        return {
          ...baseConfig,
          provider: 'mixpanel',
          batchSize: 50,
          enableUserTracking: true, // Mixpanel is user-centric
        };

      case 'amplitude':
        return {
          ...baseConfig,
          provider: 'amplitude',
          batchSize: 30,
          enableUserTracking: true,
        };

      case 'mock':
        return {
          ...baseConfig,
          provider: 'mock',
          enableDebug: true,
          batchSize: 5, // Smaller batches for testing
          flushInterval: 2000, // More frequent flushing for testing
        };

      default:
        return baseConfig;
    }
  }

  /**
   * Validate provider-specific requirements
   */
  static validateProviderRequirements(config: AnalyticsConfig): { valid: boolean; missing: string[] } {
    const missing: string[] = [];

    switch (config.provider) {
      case 'google-analytics':
        if (!config.trackingId) {
          missing.push('trackingId (Google Analytics Tracking ID)');
        }
        break;

      case 'posthog':
        if (!config.apiKey) {
          missing.push('apiKey (PostHog API Key)');
        }
        break;

      case 'mixpanel':
        if (!config.apiKey) {
          missing.push('apiKey (Mixpanel Token)');
        }
        break;

      case 'amplitude':
        if (!config.apiKey) {
          missing.push('apiKey (Amplitude API Key)');
        }
        break;

      case 'vercel-analytics':
        // Vercel Analytics doesn't require additional configuration
        break;

      case 'mock':
        // Mock service doesn't require additional configuration
        break;

      default:
        missing.push(`Unsupported provider: ${config.provider}`);
    }

    return {
      valid: missing.length === 0,
      missing,
    };
  }

  /**
   * Get environment variable template for a provider
   */
  static getEnvTemplate(provider: AnalyticsConfig['provider']): Record<string, string> {
    const baseTemplate = {
      ANALYTICS_PROVIDER: provider,
      ANALYTICS_AUTO_TRACKING: 'true',
      ANALYTICS_ERROR_TRACKING: 'true',
      ANALYTICS_PERFORMANCE_TRACKING: 'true',
      ANALYTICS_USER_TRACKING: 'true',
      ANALYTICS_PAGE_TRACKING: 'true',
      ANALYTICS_CONVERSION_TRACKING: 'true',
      ANALYTICS_CUSTOM_METRICS: 'true',
      ANALYTICS_BATCH_SIZE: '10',
      ANALYTICS_FLUSH_INTERVAL: '5000',
      ANALYTICS_DEBUG: 'false',
      ANALYTICS_PRIVACY_MODE: 'true',
      ANALYTICS_COOKIE_CONSENT: 'true',
      ANALYTICS_DATA_RETENTION_DAYS: '365',
    };

    switch (provider) {
      case 'google-analytics':
        return {
          ...baseTemplate,
          ANALYTICS_TRACKING_ID: 'G-XXXXXXXXXX', // Replace with actual tracking ID
        };

      case 'posthog':
        return {
          ...baseTemplate,
          ANALYTICS_API_KEY: 'phc_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', // Replace with actual API key
          ANALYTICS_HOST: 'https://app.posthog.com', // Optional: custom host
        };

      case 'mixpanel':
        return {
          ...baseTemplate,
          ANALYTICS_API_KEY: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', // Replace with actual token
        };

      case 'amplitude':
        return {
          ...baseTemplate,
          ANALYTICS_API_KEY: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', // Replace with actual API key
        };

      case 'vercel-analytics':
        return {
          ...baseTemplate,
          // Vercel Analytics doesn't require additional env vars
        };

      case 'mock':
        return {
          ...baseTemplate,
          ANALYTICS_DEBUG: 'true',
        };

      default:
        return baseTemplate;
    }
  }
}

/**
 * Utility functions
 */
export function createAnalyticsService(config?: Partial<AnalyticsConfig>): AnalyticsService | AnalyticsMock | VercelAnalyticsService | GoogleAnalyticsService | PostHogService {
  if (config) {
    const fullConfig: AnalyticsConfig = {
      enabled: true,
      provider: 'mock',
      ...AnalyticsFactory.getRecommendedConfig(config.provider || 'mock'),
      ...config,
    };
    return AnalyticsFactory.create(fullConfig);
  }

  return AnalyticsFactory.createFromEnv();
}

export function isAnalyticsConfigured(): boolean {
  const provider = process.env.ANALYTICS_PROVIDER;
  if (!provider || provider === 'mock') {
    return false;
  }

  const service = AnalyticsFactory.createFromEnv();
  // Check if service has config property (AnalyticsMock has it)
  if ('config' in service) {
    const requirements = AnalyticsFactory.validateProviderRequirements((service as any).config as AnalyticsConfig);
    return requirements.valid;
  }
  
  // For other services, assume they're configured if they were created successfully
  return true;
}

export function getAnalyticsStatus(): {
  configured: boolean;
  provider: string;
  missing: string[];
  warnings: string[];
} {
  try {
    const service = AnalyticsFactory.createFromEnv();
    
    // Check if service has config property (AnalyticsMock has it)
    if ('config' in service) {
      const config = (service as any).config as AnalyticsConfig;
      const requirements = AnalyticsFactory.validateProviderRequirements(config);
      const validation = AnalyticsValidator.validateConfig(config);

      return {
        configured: requirements.valid,
        provider: config.provider,
        missing: requirements.missing,
        warnings: validation.warnings || [],
      };
    }
    
    // For other services, return basic status
    const provider = process.env.ANALYTICS_PROVIDER || 'unknown';
    return {
      configured: true,
      provider,
      missing: [],
      warnings: [],
    };
  } catch (error) {
    return {
      configured: false,
      provider: 'unknown',
      missing: ['Configuration error'],
      warnings: [error instanceof Error ? error.message : 'Unknown error'],
    };
  }
}

/**
 * Specific service factory methods
 */
export class AnalyticsServiceFactory {
  public static create(): AnalyticsService | AnalyticsMock | VercelAnalyticsService | GoogleAnalyticsService | PostHogService {
    return AnalyticsFactory.createFromEnv();
  }

  public static createMock(): AnalyticsMock {
    return new AnalyticsMock({
      enabled: true,
      provider: 'mock',
      enableAutoTracking: true,
      enableErrorTracking: true,
      enablePerformanceTracking: true,
      enableUserTracking: true,
      enablePageTracking: true,
      enableConversionTracking: true,
      enableCustomMetrics: true,
      batchSize: 5,
      flushInterval: 2000,
      enableDebug: true,
      enablePrivacyMode: false,
      cookieConsent: false,
      dataRetentionDays: 30,
    });
  }

  public static createVercel(projectId?: string): VercelAnalyticsService {
    return new VercelAnalyticsService(projectId);
  }

  public static createGoogle(trackingId: string): GoogleAnalyticsService {
    return new GoogleAnalyticsService(trackingId);
  }

  public static createPostHog(apiKey: string, host?: string): PostHogService {
    return new PostHogService(apiKey, host);
  }
}

// Export singleton instance
export const analyticsService = AnalyticsFactory.createFromEnv();