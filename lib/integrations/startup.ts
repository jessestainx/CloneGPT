import IntegrationManager from './manager';
import { getConfig } from '../config';

let initializationPromise: Promise<void> | null = null;

/**
 * Initialize all integration services
 * This function ensures services are only initialized once
 */
export async function initializeIntegrations(): Promise<void> {
  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = performInitialization();
  return initializationPromise;
}

async function performInitialization(): Promise<void> {
  try {
    console.log('🚀 Starting CloneGPT integration services...');
    console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
    
    // Validate configuration
    validateConfiguration();
    
    // Initialize the integration manager
    const manager = IntegrationManager.getInstance();
    await manager.initialize();
    
    // Log final status
    const health = manager.getHealth();
    logInitializationStatus(health);
    
    console.log('✅ CloneGPT integration services ready!');
  } catch (error) {
    console.error('❌ Failed to initialize integration services:', error);
    
    // In development, we can continue with mock services
    if (process.env.NODE_ENV === 'development') {
      console.log('🔄 Continuing with available services in development mode');
    } else {
      throw error;
    }
  }
}

function validateConfiguration(): void {
  console.log('🔍 Validating configuration...');
  
  const requiredForProduction = [
    'DATABASE_URL',
    'NEXTAUTH_SECRET',
  ];
  
  const missingRequired = requiredForProduction.filter(
    key => !process.env[key] && process.env.NODE_ENV === 'production'
  );
  
  if (missingRequired.length > 0) {
    throw new Error(
      `Missing required environment variables for production: ${missingRequired.join(', ')}`
    );
  }
  
  // Log configuration status
  const configStatus = {
    database: !!config.database.url,
    openai: !!config.openai.apiKey && config.openai.apiKey !== 'mock',
    stripe: !!config.stripe.secretKey && config.stripe.secretKey !== 'mock',
    github: !!config.github.clientId && config.github.clientId !== 'mock',
    vercel: !!config.vercel.token && config.vercel.token !== 'mock',
    email: !!config.email.apiKey && config.email.apiKey !== 'mock',
    analytics: !!config.analytics.trackingId && config.analytics.trackingId !== 'mock',
    storage: config.storage.provider !== 'local' && config.storage.provider !== 'mock',
  };
  
  console.log('📋 Configuration status:', configStatus);
}

function logInitializationStatus(health: any): void {
  console.log('\n📊 Integration Services Status:');
  console.log('================================');
  
  const statusEmoji = {
    connected: '✅',
    mock: '🔧',
    error: '❌',
    disconnected: '⚠️'
  };
  
  Object.entries(health).forEach(([service, status]) => {
    const emoji = statusEmoji[status as keyof typeof statusEmoji] || '❓';
    const statusText = status.toUpperCase().padEnd(12);
    console.log(`${emoji} ${service.padEnd(12)} ${statusText}`);
  });
  
  console.log('================================\n');
  
  // Count services by status
  const statusCounts = Object.values(health).reduce((acc: any, status) => {
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});
  
  console.log('📈 Summary:');
  Object.entries(statusCounts).forEach(([status, count]) => {
    console.log(`   ${status}: ${count} services`);
  });
}

/**
 * Get the integration manager instance
 * Ensures services are initialized before returning
 */
export async function getIntegrationManager(): Promise<IntegrationManager> {
  await initializeIntegrations();
  return IntegrationManager.getInstance();
}

/**
 * Graceful shutdown of all services
 */
export async function shutdownIntegrations(): Promise<void> {
  try {
    const manager = IntegrationManager.getInstance();
    await manager.shutdown();
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
  }
}

// Handle process termination
if (typeof process !== 'undefined') {
  process.on('SIGTERM', async () => {
    console.log('📡 Received SIGTERM, shutting down gracefully...');
    await shutdownIntegrations();
    process.exit(0);
  });
  
  process.on('SIGINT', async () => {
    console.log('📡 Received SIGINT, shutting down gracefully...');
    await shutdownIntegrations();
    process.exit(0);
  });
  
  process.on('uncaughtException', async (error) => {
    console.error('💥 Uncaught exception:', error);
    await shutdownIntegrations();
    process.exit(1);
  });
  
  process.on('unhandledRejection', async (reason, promise) => {
    console.error('💥 Unhandled rejection at:', promise, 'reason:', reason);
    await shutdownIntegrations();
    process.exit(1);
  });
}

export default {
  initializeIntegrations,
  getIntegrationManager,
  shutdownIntegrations,
};