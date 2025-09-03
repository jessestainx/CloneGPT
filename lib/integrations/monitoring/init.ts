import { monitoringManager } from './MonitoringManager';
import { MonitoringConfigManager } from './config';
import { integrationLogger } from './IntegrationLogger';
import type { IntegrationProvider } from '../base/types';

/**
 * Initialize monitoring for the CloneGPT application
 */
export async function initializeMonitoring(): Promise<void> {
  try {
    integrationLogger.info('monitoring', 'Initializing monitoring system...');

    // Initialize the monitoring manager
    const globalConfig = MonitoringConfigManager.createFromEnv();
    await monitoringManager.initialize(globalConfig);

    // Register monitoring services for each integration
    const providerConfigs = MonitoringConfigManager.createMultiProviderConfig();
    
    for (const [provider, config] of Object.entries(providerConfigs)) {
      try {
        await monitoringManager.registerService(provider as IntegrationProvider, config);
        integrationLogger.info('monitoring', `Monitoring registered for ${provider}`);
      } catch (error) {
        integrationLogger.error('monitoring', `Failed to register monitoring for ${provider}`, error);
        // Continue with other providers even if one fails
      }
    }

    // Setup default alert rules
    await setupDefaultAlertRules();

    // Setup global error handlers
    setupGlobalErrorHandlers();

    integrationLogger.info('monitoring', 'Monitoring system initialized successfully');
  } catch (error) {
    integrationLogger.error('monitoring', 'Failed to initialize monitoring system', error);
    throw error;
  }
}

/**
 * Setup default alert rules for all registered providers
 */
async function setupDefaultAlertRules(): Promise<void> {
  try {
    const services = monitoringManager.getServices();
    
    for (const provider of services.keys()) {
      const defaultRules = MonitoringConfigManager.getDefaultAlertRules(provider);
      
      for (const rule of defaultRules) {
        try {
          await monitoringManager.createAlertRule(rule);
          integrationLogger.info('monitoring', `Created alert rule: ${rule.name} for ${provider}`);
        } catch (error) {
          integrationLogger.error('monitoring', `Failed to create alert rule: ${rule.name}`, error);
        }
      }
    }
  } catch (error) {
    integrationLogger.error('monitoring', 'Failed to setup default alert rules', error);
  }
}

/**
 * Setup global error handlers
 */
function setupGlobalErrorHandlers(): void {
  // Node.js error handlers
  if (typeof process !== 'undefined') {
    process.on('uncaughtException', (error) => {
      integrationLogger.error('monitoring', 'Uncaught exception', error);
      monitoringManager.captureError(error, {
        level: 'error',
        tags: { type: 'uncaught_exception' }
      });
    });

    process.on('unhandledRejection', (reason, promise) => {
      const error = reason instanceof Error ? reason : new Error(String(reason));
      integrationLogger.error('monitoring', 'Unhandled promise rejection', error);
      monitoringManager.captureError(error, {
        level: 'error',
        tags: { type: 'unhandled_rejection' }
      });
    });

    process.on('warning', (warning) => {
      integrationLogger.warn('monitoring', 'Process warning', warning);
      monitoringManager.captureError(new Error(warning.message), {
        level: 'warning',
        tags: { type: 'process_warning', name: warning.name }
      });
    });
  }

  // Browser error handlers
  if (typeof window !== 'undefined') {
    window.addEventListener('error', (event) => {
      integrationLogger.error('monitoring', 'Window error', event.error);
      monitoringManager.captureError(event.error || new Error(event.message), {
        level: 'error',
        tags: { 
          type: 'window_error',
          filename: event.filename,
          lineno: event.lineno?.toString(),
          colno: event.colno?.toString()
        }
      });
    });

    window.addEventListener('unhandledrejection', (event) => {
      const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
      integrationLogger.error('monitoring', 'Unhandled promise rejection', error);
      monitoringManager.captureError(error, {
        level: 'error',
        tags: { type: 'unhandled_rejection' }
      });
    });
  }
}

/**
 * Shutdown monitoring system
 */
export async function shutdownMonitoring(): Promise<void> {
  try {
    integrationLogger.info('monitoring', 'Shutting down monitoring system...');
    await monitoringManager.shutdown();
    integrationLogger.info('monitoring', 'Monitoring system shutdown complete');
  } catch (error) {
    integrationLogger.error('monitoring', 'Error during monitoring shutdown', error);
  }
}

/**
 * Health check for monitoring system
 */
export async function checkMonitoringHealth(): Promise<{
  healthy: boolean;
  services: Record<string, { status: string; error?: string }>;
}> {
  const services: Record<string, { status: string; error?: string }> = {};
  let healthy = true;

  try {
    const registeredServices = monitoringManager.getServices();
    
    for (const [provider, service] of registeredServices.entries()) {
      try {
        const health = await service.getHealth();
        services[provider] = { status: health.status };
        
        if (health.status !== 'connected') {
          healthy = false;
        }
      } catch (error) {
        services[provider] = { 
          status: 'error', 
          error: error instanceof Error ? error.message : 'Unknown error' 
        };
        healthy = false;
      }
    }
  } catch (error) {
    healthy = false;
    services.manager = { 
      status: 'error', 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }

  return { healthy, services };
}

/**
 * Capture application startup metrics
 */
export async function captureStartupMetrics(): Promise<void> {
  try {
    const startTime = Date.now();
    
    // Capture startup event
    await monitoringManager.captureError(new Error('Application started'), {
      level: 'info',
      tags: { 
        type: 'application_startup',
        environment: process.env.NODE_ENV || 'unknown',
        version: process.env.APP_VERSION || 'unknown'
      }
    });

    // Capture startup metrics
    await monitoringManager.captureMetric('global', {
      name: 'application_startup',
      value: 1,
      tags: {
        environment: process.env.NODE_ENV || 'unknown',
        version: process.env.APP_VERSION || 'unknown'
      }
    });

    // Capture startup time
    const startupTime = Date.now() - startTime;
    await monitoringManager.captureMetric('global', {
      name: 'startup_time',
      value: startupTime,
      unit: 'ms',
      tags: {
        environment: process.env.NODE_ENV || 'unknown'
      }
    });

    integrationLogger.info('monitoring', `Application startup metrics captured (${startupTime}ms)`);
  } catch (error) {
    integrationLogger.error('monitoring', 'Failed to capture startup metrics', error);
  }
}

/**
 * Monitor integration health periodically
 */
export function startHealthMonitoring(intervalMs: number = 300000): NodeJS.Timeout {
  return setInterval(async () => {
    try {
      const health = await checkMonitoringHealth();
      
      if (!health.healthy) {
        integrationLogger.warn('monitoring', 'Monitoring health check failed', health.services);
        
        // Capture health check failure
        await monitoringManager.captureError(new Error('Monitoring health check failed'), {
          level: 'warning',
          tags: { type: 'health_check_failure' },
          extra: { services: health.services }
        });
      } else {
        integrationLogger.debug('monitoring', 'Monitoring health check passed');
      }
    } catch (error) {
      integrationLogger.error('monitoring', 'Health monitoring error', error);
    }
  }, intervalMs);
}

/**
 * Create monitoring breadcrumb for important application events
 */
export function addApplicationBreadcrumb(
  message: string,
  category: string,
  level: 'error' | 'warning' | 'info' | 'debug' = 'info',
  data?: Record<string, any>
): void {
  monitoringManager.addBreadcrumb({
    message,
    category,
    level,
    data,
    type: 'default'
  });
}

/**
 * Capture integration-specific error with context
 */
export async function captureIntegrationError(
  provider: IntegrationProvider,
  error: Error,
  operation: string,
  context?: Record<string, any>
): Promise<void> {
  await monitoringManager.captureError(error, {
    provider,
    level: 'error',
    tags: {
      integration: provider,
      operation,
      ...context?.tags
    },
    extra: {
      operation,
      ...context
    }
  });
}

/**
 * Start performance transaction for integration operations
 */
export function startIntegrationTransaction(
  provider: IntegrationProvider,
  operation: string,
  metadata?: Record<string, string>
): string | null {
  return monitoringManager.startTransaction(
    provider,
    `${provider}.${operation}`,
    operation,
    {
      integration: provider,
      operation,
      ...metadata
    }
  );
}

/**
 * Finish performance transaction for integration operations
 */
export async function finishIntegrationTransaction(
  provider: IntegrationProvider,
  transactionId: string,
  success: boolean,
  metadata?: Record<string, string>
): Promise<void> {
  await monitoringManager.finishTransaction(
    provider,
    transactionId,
    success ? 'ok' : 'error',
    {
      success: success.toString(),
      ...metadata
    }
  );
}

// Export monitoring utilities for use throughout the application
export {
  monitoringManager,
  integrationLogger,
  MonitoringConfigManager
};