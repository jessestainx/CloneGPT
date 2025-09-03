import type { MonitoringConfig } from './types';
import { MonitoringService } from './service';
import { MonitoringMock } from './mock';
import { SentryService } from './sentry';
import { DatadogService } from './datadog';
import { CustomMonitoringService } from './custom';
import { integrationLogger } from './IntegrationLogger';

/**
 * Factory for creating monitoring service instances
 */
export class MonitoringFactory {
  /**
   * Create a monitoring service instance based on configuration
   */
  static create(config: MonitoringConfig): MonitoringService | MonitoringMock | SentryService | DatadogService | CustomMonitoringService {
    integrationLogger.info('monitoring', `Creating monitoring service: ${config.provider}`);

    // Use mock service in development or when explicitly configured
    if (config.provider === 'mock' || (process.env.NODE_ENV === 'development' && !config.dsn && !config.apiKey)) {
      return new MonitoringMock(config);
    }

    // Create provider-specific services
    switch (config.provider) {
      case 'sentry':
        if (!config.dsn) {
          throw new Error('Sentry DSN is required');
        }
        integrationLogger.info('monitoring', 'Using Sentry monitoring service');
        return new SentryService(config.dsn, config.environment);

      case 'datadog':
        if (!config.apiKey) {
          throw new Error('Datadog API key is required');
        }
        integrationLogger.info('monitoring', 'Using Datadog monitoring service');
        return new DatadogService(
          config.apiKey,
          process.env.DATADOG_APP_KEY || '',
          process.env.DATADOG_SITE || 'datadoghq.com',
          config.tags?.service || 'clonegpt',
          config.environment
        );

      case 'custom':
        integrationLogger.info('monitoring', 'Using custom monitoring service');
        return new CustomMonitoringService(
          config.tags?.service || 'clonegpt',
          config.environment,
          {
            logDir: process.env.MONITORING_LOG_DIR,
            enableFileLogging: process.env.MONITORING_FILE_LOGGING !== 'false',
            enableConsoleLogging: process.env.MONITORING_CONSOLE_LOGGING !== 'false',
          }
        );

      default:
        // Fallback to generic service
        integrationLogger.info('monitoring', `Using generic monitoring service: ${config.provider}`);
        return new MonitoringService(config);
    }
  }

  /**
   * Create monitoring service from environment variables
   */
  static createFromEnv(): MonitoringService | MonitoringMock {
    const config: MonitoringConfig = {
      provider: (process.env.MONITORING_PROVIDER as any) || 'mock',
      environment: process.env.NODE_ENV || 'development',
      dsn: process.env.SENTRY_DSN,
      apiKey: process.env.MONITORING_API_KEY,
      release: process.env.APP_VERSION,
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
        environment: process.env.NODE_ENV || 'development'
      }
    };

    return this.create(config);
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

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

/**
 * Specific service factory methods
 */
export class MonitoringServiceFactory {
  public static create(): MonitoringService | MonitoringMock | SentryService | DatadogService | CustomMonitoringService {
    return MonitoringFactory.createFromEnv();
  }

  public static createMock(): MonitoringMock {
    return new MonitoringMock({
      provider: 'mock',
      environment: 'development',
      enableErrorTracking: true,
      enablePerformanceMonitoring: true,
      enableCustomMetrics: true,
      enableAlerts: false,
      enableUptime: false,
      enableRealUserMonitoring: false,
      enableSessionReplay: false,
      enableProfiler: false,
      enableDebug: true,
      sampleRate: 1.0,
      tags: {
        service: 'clonegpt',
        version: 'mock',
        environment: 'development',
      },
    });
  }

  public static createSentry(dsn: string, environment?: string): SentryService {
    return new SentryService(dsn, environment);
  }

  public static createDatadog(apiKey: string, appKey: string, site?: string, service?: string, environment?: string): DatadogService {
    return new DatadogService(apiKey, appKey, site, service, environment);
  }

  public static createCustom(service?: string, environment?: string, options?: any): CustomMonitoringService {
    return new CustomMonitoringService(service, environment, options);
  }
}

// Export simplified factory
export const MonitoringService = MonitoringServiceFactory;