import { getConfig, validateConfig, isDevelopment, isProduction } from './index';
import { validateFullConfig, getIntegrationStatus, areRequiredIntegrationsConfigured } from './validation';

export interface InitializationResult {
  success: boolean;
  config: any;
  errors: string[];
  warnings: string[];
  integrationStatuses: any[];
}

/**
 * Initialize and validate the application configuration
 */
export async function initializeConfig(): Promise<InitializationResult> {
  console.log('🔧 Initializing CloneGPT configuration...');
  
  const result: InitializationResult = {
    success: false,
    config: null,
    errors: [],
    warnings: [],
    integrationStatuses: []
  };

  try {
    // Load and validate configuration
    const config = getConfig();
    const validation = validateFullConfig();
    const integrationStatuses = getIntegrationStatus();

    result.config = config;
    result.integrationStatuses = integrationStatuses;
    result.errors = validation.errors;
    result.warnings = validation.warnings;

    // Log configuration summary
    logConfigurationSummary(config, integrationStatuses);

    // Check if we can proceed
    if (validation.errors && validation.errors.length > 0) {
      console.error('❌ Configuration validation failed:');
      validation.errors.forEach(error => console.error(`  - ${error}`));
      
      if (isProduction()) {
        result.success = false;
        return result;
      } else {
        console.warn('⚠️  Continuing with mock services in development mode...');
      }
    }

    // Log warnings
    if (validation.warnings && validation.warnings.length > 0) {
      console.warn('⚠️  Configuration warnings:');
      validation.warnings.forEach(warning => console.warn(`  - ${warning}`));
    }

    // Log missing optional configurations
    if (validation.missingOptional && validation.missingOptional.length > 0 && isDevelopment()) {
      console.info('ℹ️  Optional configurations not set (using mocks):');
      validation.missingOptional.forEach(missing => console.info(`  - ${missing}`));
    }

    result.success = true;
    console.log('✅ Configuration initialized successfully');
    
    return result;

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Failed to initialize configuration:', errorMessage);
    
    result.errors.push(errorMessage);
    result.success = false;
    
    return result;
  }
}

/**
 * Log configuration summary
 */
function logConfigurationSummary(config: any, integrationStatuses: any[]): void {
  console.log('\n📋 Configuration Summary:');
  console.log(`  Environment: ${config.app.environment}`);
  console.log(`  App URL: ${config.app.url}`);
  console.log(`  Mocks Enabled: ${config.features.enableMocks}`);
  
  console.log('\n🔌 Integration Status:');
  if (integrationStatuses && Array.isArray(integrationStatuses)) {
    integrationStatuses.forEach(status => {
      const icon = getStatusIcon(status.status);
      const requiredText = status.required ? ' (required)' : '';
      console.log(`  ${icon} ${status.name}${requiredText}: ${status.status} - ${status.message}`);
    });
  }
}

/**
 * Get status icon for logging
 */
function getStatusIcon(status: string): string {
  switch (status) {
    case 'connected': return '✅';
    case 'mock': return '🔧';
    case 'disconnected': return '⚠️';
    case 'error': return '❌';
    default: return '❓';
  }
}

/**
 * Validate configuration on startup
 */
export function validateStartupConfig(): void {
  const config = getConfig();
  const validation = validateConfig(config);
  
  if (!validation.valid) {
    console.error('❌ Configuration validation failed on startup:');
    if (validation.errors && Array.isArray(validation.errors)) {
      validation.errors.forEach(error => console.error(`  - ${error}`));
    }
    
    if (isProduction()) {
      console.error('🚫 Cannot start in production with invalid configuration');
      process.exit(1);
    } else {
      console.warn('⚠️  Starting with mock configuration in development mode');
    }
  }

  // Check required integrations in production
  if (isProduction() && !areRequiredIntegrationsConfigured()) {
    console.error('🚫 Required integrations not configured for production');
    process.exit(1);
  }
}

/**
 * Create a configuration health check endpoint data
 */
export function getHealthCheckData() {
  const config = getConfig();
  const validation = validateFullConfig();
  const integrationStatuses = getIntegrationStatus();

  return {
    status: validation.valid ? 'healthy' : 'unhealthy',
    environment: config.app.environment,
    timestamp: new Date().toISOString(),
    version: config.app.version,
    integrations: integrationStatuses.reduce((acc, status) => {
      acc[status.name.toLowerCase()] = {
        status: status.status,
        required: status.required,
        message: status.message
      };
      return acc;
    }, {} as Record<string, any>),
    features: config.features,
    errors: validation.errors,
    warnings: validation.warnings
  };
}

/**
 * Environment-specific initialization
 */
export async function initializeEnvironment(): Promise<void> {
  const config = getConfig();
  
  console.log(`🌍 Initializing ${config.app.environment} environment...`);
  
  switch (config.app.environment) {
    case 'development':
      await initializeDevelopment();
      break;
    case 'test':
      await initializeDevelopment(); // Use same setup as development for test
      break;
    case 'production':
      await initializeProduction();
      break;
  }
}

/**
 * Development environment initialization
 */
async function initializeDevelopment(): Promise<void> {
  console.log('🔧 Setting up development environment...');
  
  // Enable verbose logging in development
  if (typeof window === 'undefined') {
    process.env.DEBUG = 'clonegpt:*';
  }
  
  // Warn about mock services
  const config = getConfig();
  if (config.features.enableMocks) {
    console.log('🎭 Mock services enabled for development');
  }
}



/**
 * Production environment initialization
 */
async function initializeProduction(): Promise<void> {
  console.log('🚀 Setting up production environment...');
  
  // Strict validation for production
  const validation = validateFullConfig();
  if (!validation.valid) {
    console.error('❌ Production environment validation failed');
    throw new Error('Invalid production configuration');
  }
  
  // Ensure no mock services in production
  const config = getConfig();
  if (config.features.enableMocks) {
    console.error('🚫 Mock services should not be enabled in production');
    throw new Error('Mock services enabled in production');
  }
  
  console.log('✅ Production environment validated');
}

/**
 * Graceful shutdown handler
 */
export function setupGracefulShutdown(): void {
  const shutdown = (signal: string) => {
    console.log(`\n🛑 Received ${signal}, shutting down gracefully...`);
    
    // Add any cleanup logic here
    // For example: close database connections, stop background jobs, etc.
    
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

/**
 * Configuration change handler (for hot reloading in development)
 */
export function watchConfigChanges(): void {
  if (isDevelopment() && typeof window === 'undefined') {
    // In development, watch for .env file changes
    const fs = require('fs');
    const path = require('path');
    
    const envFiles = ['.env.local', '.env'];
    
    envFiles.forEach(file => {
      const filePath = path.join(process.cwd(), file);
      
      if (fs.existsSync(filePath)) {
        fs.watchFile(filePath, () => {
          console.log(`🔄 ${file} changed, configuration may need restart`);
        });
      }
    });
  }
}