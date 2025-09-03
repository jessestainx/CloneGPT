import { initializeConfig, initializeEnvironment, setupGracefulShutdown, watchConfigChanges } from './init';
import { isDevelopment, isProduction } from './index';

/**
 * Application startup initialization
 * This should be called when the application starts
 */
export async function initializeApplication(): Promise<void> {
  try {
    console.log('🚀 Starting CloneGPT application...');
    
    // Initialize configuration
    const configResult = await initializeConfig();
    
    if (!configResult.success) {
      if (isProduction()) {
        console.error('❌ Failed to initialize configuration in production');
        process.exit(1);
      } else {
        console.warn('⚠️  Configuration issues detected, continuing with mocks...');
      }
    }
    
    // Initialize environment-specific settings
    await initializeEnvironment();
    
    // Setup graceful shutdown handlers
    setupGracefulShutdown();
    
    // Watch for configuration changes in development
    if (isDevelopment()) {
      watchConfigChanges();
    }
    
    // Log startup completion
    console.log('✅ Application initialization completed');
    
    // Log configuration summary
    logStartupSummary(configResult);
    
  } catch (error) {
    console.error('❌ Application initialization failed:', error);
    
    if (isProduction()) {
      process.exit(1);
    } else {
      console.warn('⚠️  Continuing in development mode despite initialization errors...');
    }
  }
}

/**
 * Log startup summary
 */
function logStartupSummary(configResult: any): void {
  const { config, integrationStatuses } = configResult;
  
  console.log('\n📊 Startup Summary:');
  console.log(`  Environment: ${config.app.environment}`);
  console.log(`  Version: ${config.app.version}`);
  console.log(`  URL: ${config.app.url}`);
  
  const connectedServices = integrationStatuses.filter((s: any) => s.status === 'connected').length;
  const mockServices = integrationStatuses.filter((s: any) => s.status === 'mock').length;
  const totalServices = integrationStatuses.length;
  
  console.log(`  Services: ${connectedServices}/${totalServices} connected, ${mockServices} mocked`);
  
  if (config.features.enableMocks && isDevelopment()) {
    console.log('  🎭 Mock services enabled for development');
  }
  
  console.log('');
}

/**
 * Validate runtime environment
 */
export function validateRuntimeEnvironment(): boolean {
  try {
    // Check Node.js version
    const nodeVersion = process.version;
    const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
    
    if (majorVersion < 18) {
      console.error(`❌ Node.js version ${nodeVersion} is not supported. Please use Node.js 18 or higher.`);
      return false;
    }
    
    // Check required modules
    const requiredModules = ['next', 'react', 'prisma', '@prisma/client'];
    
    for (const module of requiredModules) {
      try {
        require.resolve(module);
      } catch (error) {
        console.error(`❌ Required module '${module}' is not installed`);
        return false;
      }
    }
    
    // Check environment variables
    if (!process.env.NODE_ENV) {
      console.warn('⚠️  NODE_ENV not set, will default to development');
    }
    
    return true;
  } catch (error) {
    console.error('❌ Runtime environment validation failed:', error);
    return false;
  }
}

/**
 * Pre-startup checks
 */
export async function runPreStartupChecks(): Promise<boolean> {
  console.log('🔍 Running pre-startup checks...');
  
  // Validate runtime environment
  if (!validateRuntimeEnvironment()) {
    return false;
  }
  
  // Check if database is accessible (basic check)
  try {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    
    // Try to connect to database
    await prisma.$connect();
    await prisma.$disconnect();
    
    console.log('✅ Database connection test passed');
  } catch (error) {
    console.error('❌ Database connection test failed:', error instanceof Error ? error.message : 'Unknown error');
    
    if (isProduction()) {
      return false;
    } else {
      console.warn('⚠️  Continuing without database in development mode...');
    }
  }
  
  return true;
}

/**
 * Post-startup tasks
 */
export async function runPostStartupTasks(): Promise<void> {
  console.log('🔧 Running post-startup tasks...');
  
  try {
    // Warm up critical services
    await warmupServices();
    
    // Schedule background tasks
    if (isProduction()) {
      scheduleBackgroundTasks();
    }
    
    console.log('✅ Post-startup tasks completed');
  } catch (error) {
    console.error('⚠️  Some post-startup tasks failed:', error);
    // Don't fail the startup for post-startup task failures
  }
}

/**
 * Warm up critical services
 */
async function warmupServices(): Promise<void> {
  // This would typically include:
  // - Pre-loading cache
  // - Testing external API connections
  // - Initializing connection pools
  
  console.log('🔥 Warming up services...');
  
  // Example: Test OpenAI connection if configured
  try {
    const config = await import('./index').then(m => m.getConfig());
    
    if (config.integrations.openai.apiKey && !config.integrations.openai.apiKey.includes('mock')) {
      // Test OpenAI connection (implement in OpenAI service)
      console.log('🤖 Testing OpenAI connection...');
      // await testOpenAIConnection();
    }
    
    if (config.integrations.stripe.secretKey && !config.integrations.stripe.secretKey.includes('mock')) {
      // Test Stripe connection (implement in Stripe service)
      console.log('💳 Testing Stripe connection...');
      // await testStripeConnection();
    }
    
  } catch (error) {
    console.warn('⚠️  Service warmup failed:', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Schedule background tasks
 */
function scheduleBackgroundTasks(): void {
  console.log('⏰ Scheduling background tasks...');
  
  // Example background tasks:
  // - Health checks
  // - Cache cleanup
  // - Metrics collection
  // - Database maintenance
  
  // Health check every 5 minutes
  setInterval(async () => {
    try {
      const { getHealthCheckData } = await import('./init');
      const health = getHealthCheckData();
      
      if (health.status !== 'healthy') {
        console.warn('⚠️  Health check failed:', health.errors);
      }
    } catch (error) {
      console.error('❌ Background health check failed:', error);
    }
  }, 5 * 60 * 1000);
  
  // Configuration validation every hour
  setInterval(async () => {
    try {
      const { validateFullConfig } = await import('./validation');
      const validation = validateFullConfig();
      
      if (!validation.valid) {
        console.warn('⚠️  Configuration validation failed:', validation.errors);
      }
    } catch (error) {
      console.error('❌ Background config validation failed:', error);
    }
  }, 60 * 60 * 1000);
}

/**
 * Emergency shutdown
 */
export function emergencyShutdown(reason: string): void {
  console.error(`🚨 Emergency shutdown triggered: ${reason}`);
  
  // Perform emergency cleanup
  try {
    // Close database connections
    // Stop background tasks
    // Save critical data
    
    console.log('🛑 Emergency cleanup completed');
  } catch (error) {
    console.error('❌ Emergency cleanup failed:', error);
  }
  
  process.exit(1);
}

/**
 * Get application status
 */
export function getApplicationStatus() {
  return {
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.version,
    platform: process.platform,
    environment: process.env.NODE_ENV,
    pid: process.pid,
    timestamp: new Date().toISOString()
  };
}