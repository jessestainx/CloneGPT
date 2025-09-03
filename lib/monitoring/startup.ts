import SystemMonitor from './monitor';
import AlertManager from './alerts';
import { initializeIntegrations } from '../integrations/startup';

let monitoringInitialized = false;

/**
 * Initialize monitoring system
 */
export async function initializeMonitoring(): Promise<void> {
  if (monitoringInitialized) {
    return;
  }

  try {
    console.log('🔍 Initializing monitoring system...');

    // Ensure integrations are initialized first
    await initializeIntegrations();

    // Initialize alert manager
    const alertManager = AlertManager.getInstance();
    console.log('✅ Alert manager initialized');

    // Initialize system monitor
    const monitor = SystemMonitor.getInstance({
      enabled: process.env.NODE_ENV === 'production' || process.env.ENABLE_MONITORING === 'true',
      interval: parseInt(process.env.MONITORING_INTERVAL || '30000'), // 30 seconds
      healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL || '300000'), // 5 minutes
      alertingEnabled: process.env.ALERTING_ENABLED !== 'false',
      metricsRetention: parseInt(process.env.METRICS_RETENTION_DAYS || '7'),
      logLevel: (process.env.LOG_LEVEL as any) || 'info',
    });

    // Start monitoring
    await monitor.start();
    console.log('✅ System monitor started');

    monitoringInitialized = true;
    console.log('✅ Monitoring system initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize monitoring system:', error);
    
    // In development, we can continue without monitoring
    if (process.env.NODE_ENV === 'development') {
      console.log('🔄 Continuing without monitoring in development mode');
      monitoringInitialized = true;
    } else {
      throw error;
    }
  }
}

/**
 * Shutdown monitoring system
 */
export async function shutdownMonitoring(): Promise<void> {
  if (!monitoringInitialized) {
    return;
  }

  try {
    console.log('🛑 Shutting down monitoring system...');

    const monitor = SystemMonitor.getInstance();
    await monitor.stop();

    monitoringInitialized = false;
    console.log('✅ Monitoring system shut down');
  } catch (error) {
    console.error('❌ Error shutting down monitoring system:', error);
  }
}

/**
 * Get monitoring status
 */
export function isMonitoringInitialized(): boolean {
  return monitoringInitialized;
}

/**
 * Initialize monitoring for Next.js app
 */
export async function initializeAppMonitoring(): Promise<void> {
  // Only initialize in server environment
  if (typeof window !== 'undefined') {
    return;
  }

  // Initialize monitoring system
  await initializeMonitoring();

  // Setup process handlers for graceful shutdown
  const shutdownHandler = async (signal: string) => {
    console.log(`📡 Received ${signal}, shutting down monitoring gracefully...`);
    await shutdownMonitoring();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdownHandler('SIGTERM'));
  process.on('SIGINT', () => shutdownHandler('SIGINT'));
  
  process.on('uncaughtException', async (error) => {
    console.error('💥 Uncaught exception:', error);
    
    // Try to send critical alert
    try {
      const alertManager = AlertManager.getInstance();
      await alertManager.evaluateRules({
        health: {} as any,
        metrics: {} as any,
        degradation: { isActive: true, affectedServices: [], activeStrategies: [], userImpact: 'severe' },
        healthCheck: { status: 'unhealthy' } as any,
        timestamp: new Date(),
      });
    } catch (alertError) {
      console.error('Failed to send critical alert:', alertError);
    }
    
    await shutdownMonitoring();
    process.exit(1);
  });
  
  process.on('unhandledRejection', async (reason, promise) => {
    console.error('💥 Unhandled rejection at:', promise, 'reason:', reason);
    
    // Try to send critical alert
    try {
      const alertManager = AlertManager.getInstance();
      await alertManager.evaluateRules({
        health: {} as any,
        metrics: {} as any,
        degradation: { isActive: true, affectedServices: [], activeStrategies: [], userImpact: 'severe' },
        healthCheck: { status: 'unhealthy' } as any,
        timestamp: new Date(),
      });
    } catch (alertError) {
      console.error('Failed to send critical alert:', alertError);
    }
    
    await shutdownMonitoring();
    process.exit(1);
  });
}

export default {
  initializeMonitoring,
  shutdownMonitoring,
  isMonitoringInitialized,
  initializeAppMonitoring,
};