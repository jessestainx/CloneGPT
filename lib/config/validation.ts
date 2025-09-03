import { getConfig, validateConfig } from './index';
import type { Config } from './index';

export interface ConfigValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  missingOptional: string[];
}

export interface IntegrationStatus {
  name: string;
  status: 'connected' | 'disconnected' | 'error' | 'mock';
  message?: string;
  required: boolean;
}

/**
 * Comprehensive configuration validation
 */
export function validateFullConfig(): ConfigValidationResult {
  const result: ConfigValidationResult = {
    valid: true,
    errors: [],
    warnings: [],
    missingOptional: []
  };

  try {
    const config = getConfig();
    const basicValidation = validateConfig(config);
    
    if (!basicValidation.valid) {
      result.valid = false;
      result.errors.push(...basicValidation.errors);
    }

    // Check critical integrations
    validateCriticalIntegrations(config, result);
    
    // Check optional integrations
    validateOptionalIntegrations(config, result);
    
    // Check environment-specific requirements
    validateEnvironmentRequirements(config, result);
    
  } catch (error) {
    result.valid = false;
    result.errors.push(`Configuration loading failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  return result;
}

/**
 * Validate critical integrations that are required for core functionality
 */
function validateCriticalIntegrations(config: Config, result: ConfigValidationResult): void {
  // Database is always required
  if (!config.database.url) {
    result.errors.push('Database URL is required');
    result.valid = false;
  }

  // In production, certain integrations are required
  if (config.app.environment === 'production') {
    if (!config.integrations.openai.apiKey || config.integrations.openai.apiKey === 'sk-demo-key-for-development') {
      result.errors.push('OpenAI API key is required in production');
      result.valid = false;
    }

    if (!config.integrations.stripe.secretKey || config.integrations.stripe.secretKey === 'sk_test_demo') {
      result.errors.push('Stripe secret key is required in production');
      result.valid = false;
    }
  }
}

/**
 * Validate optional integrations and provide warnings
 */
function validateOptionalIntegrations(config: Config, result: ConfigValidationResult): void {
  // GitHub integration
  if (!config.integrations.github.token || config.integrations.github.token === 'ghp_demo') {
    if (config.app.environment === 'production') {
      result.warnings.push('GitHub integration not configured - repository creation will be disabled');
    } else {
      result.missingOptional.push('GitHub token');
    }
  }

  // Vercel integration
  if (!config.integrations.vercel.token || config.integrations.vercel.token === 'demo-token') {
    if (config.app.environment === 'production') {
      result.warnings.push('Vercel integration not configured - auto-deployment will be disabled');
    } else {
      result.missingOptional.push('Vercel deployment token');
    }
  }

  // Email integration
  if (config.integrations.email.provider === 'mock' || !config.integrations.email.apiKey || config.integrations.email.apiKey === 'demo-key') {
    if (config.app.environment === 'production') {
      result.warnings.push('Email service not configured - notifications will be disabled');
    } else {
      result.missingOptional.push('Email service credentials');
    }
  }

  // Analytics integration
  if (config.integrations.analytics.provider === 'mock' || !config.integrations.analytics.apiKey || config.integrations.analytics.apiKey === 'demo-key') {
    result.missingOptional.push('Analytics tracking configuration');
  }
}

/**
 * Validate environment-specific requirements
 */
function validateEnvironmentRequirements(config: Config, result: ConfigValidationResult): void {
  switch (config.app.environment) {
    case 'production':
      // Production-specific validations
      if (config.app.url.includes('localhost')) {
        result.errors.push('Production environment should not use localhost URL');
        result.valid = false;
      }

      if (config.features.enableMocks) {
        result.warnings.push('Mock services are enabled in production');
      }
      break;

    case 'development':
      // Development-specific validations
      if (!config.features.enableMocks) {
        result.warnings.push('Mock services disabled in development - ensure all integrations are configured');
      }
      break;
  }
}

/**
 * Get integration status for all services
 */
export function getIntegrationStatus(): IntegrationStatus[] {
  const config = getConfig();
  const statuses: IntegrationStatus[] = [];

  // OpenAI
  statuses.push({
    name: 'OpenAI',
    status: getServiceStatus(config.integrations.openai.apiKey, 'sk-demo-key-for-development'),
    required: config.app.environment === 'production',
    message: config.integrations.openai.apiKey ? `Model: ${config.integrations.openai.model}` : 'API key not configured'
  });

  // Stripe
  statuses.push({
    name: 'Stripe',
    status: getServiceStatus(config.integrations.stripe.secretKey, 'sk_test_demo'),
    required: config.app.environment === 'production',
    message: config.integrations.stripe.secretKey ? 'Configured' : 'Secret key not configured'
  });

  // GitHub
  statuses.push({
    name: 'GitHub',
    status: getServiceStatus(config.integrations.github.token, 'ghp_demo'),
    required: false,
    message: config.integrations.github.token ? 'Token configured' : 'Token not configured'
  });

  // Vercel
  statuses.push({
    name: 'Vercel',
    status: getServiceStatus(config.integrations.vercel.token, 'demo-token'),
    required: false,
    message: config.integrations.vercel.token ? 'Deployment token configured' : 'Token not configured'
  });

  // Database
  statuses.push({
    name: 'Database',
    status: config.database.url ? 'connected' : 'error',
    required: true,
    message: config.database.url ? 'Connection configured' : 'URL not configured'
  });

  // Email
  statuses.push({
    name: 'Email',
    status: config.integrations.email.provider === 'mock' ? 'mock' : (config.integrations.email.apiKey ? 'connected' : 'disconnected'),
    required: false,
    message: `Provider: ${config.integrations.email.provider}`
  });

  // Analytics
  statuses.push({
    name: 'Analytics',
    status: config.integrations.analytics.provider === 'mock' ? 'mock' : (config.integrations.analytics.apiKey ? 'connected' : 'disconnected'),
    required: false,
    message: `Provider: ${config.integrations.analytics.provider}`
  });

  return statuses;
}

/**
 * Helper function to determine service status
 */
function getServiceStatus(value: string | undefined, mockValue: string): 'connected' | 'disconnected' | 'mock' {
  if (!value) return 'disconnected';
  if (value === mockValue) return 'mock';
  return 'connected';
}

/**
 * Check if all required integrations are properly configured
 */
export function areRequiredIntegrationsConfigured(): boolean {
  const statuses = getIntegrationStatus();
  return statuses
    .filter(status => status.required)
    .every(status => status.status === 'connected');
}

/**
 * Get configuration summary for debugging
 */
export function getConfigSummary(): Record<string, any> {
  const config = getConfig();
  
  return {
    app: config.app,
    integrations: {
      openai: {
        configured: !!config.integrations.openai.apiKey && config.integrations.openai.apiKey !== 'sk-demo-key-for-development',
        model: config.integrations.openai.model
      },
      stripe: {
        configured: !!config.integrations.stripe.secretKey && config.integrations.stripe.secretKey !== 'sk_test_demo'
      },
      github: {
        configured: !!config.integrations.github.token && config.integrations.github.token !== 'ghp_demo'
      },
      vercel: {
        configured: !!config.integrations.vercel.token && config.integrations.vercel.token !== 'demo-token'
      },
      database: {
        configured: !!config.database.url,
        provider: config.database.url?.includes('postgresql') ? 'postgresql' : 
                  config.database.url?.includes('mysql') ? 'mysql' : 'sqlite'
      },
      email: {
        provider: config.integrations.email.provider,
        configured: config.integrations.email.provider !== 'mock' && !!config.integrations.email.apiKey
      },
      analytics: {
        provider: config.integrations.analytics.provider,
        configured: config.integrations.analytics.provider !== 'mock' && !!config.integrations.analytics.apiKey
      }
    },
    features: config.features
  };
}