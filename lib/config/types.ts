// Import types from main config file
import type { Config } from './index';

// Re-export for convenience
export type { Config };

// Additional types for configuration management
export interface ConfigurationError {
  field: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

export interface ServiceConfiguration {
  name: string;
  enabled: boolean;
  configured: boolean;
  required: boolean;
  provider?: string;
  status: 'connected' | 'disconnected' | 'error' | 'mock';
  lastChecked?: Date;
  error?: string;
}

export interface EnvironmentInfo {
  name: 'development' | 'staging' | 'production';
  version: string;
  nodeVersion: string;
  platform: string;
  uptime: number;
  memoryUsage: NodeJS.MemoryUsage;
}

export interface ConfigurationHealth {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  services: ServiceConfiguration[];
  errors: ConfigurationError[];
  warnings: ConfigurationError[];
  lastUpdated: Date;
}

// Provider-specific configuration types
export interface EmailProviderConfig {
  resend?: {
    apiKey: string;
    from: string;
  };
  sendgrid?: {
    apiKey: string;
    from: string;
    templateId?: string;
  };
  smtp?: {
    host: string;
    port: number;
    secure: boolean;
    auth: {
      user: string;
      pass: string;
    };
  };
}

export interface AnalyticsProviderConfig {
  vercel?: {
    projectId: string;
  };
  google?: {
    trackingId: string;
    measurementId?: string;
  };
  posthog?: {
    apiKey: string;
    host?: string;
  };
}

export interface StorageProviderConfig {
  aws?: {
    accessKeyId: string;
    secretAccessKey: string;
    region: string;
    bucket: string;
  };
  vercel?: {
    token: string;
  };
  local?: {
    path: string;
    maxSize: number;
  };
}

export interface MonitoringProviderConfig {
  sentry?: {
    dsn: string;
    environment: string;
    tracesSampleRate?: number;
  };
  datadog?: {
    apiKey: string;
    service: string;
    env: string;
  };
}

// Configuration validation schemas
export interface ValidationRule {
  field: string;
  required: boolean;
  type: 'string' | 'number' | 'boolean' | 'url' | 'email';
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  validator?: (value: any) => boolean | string;
}

export interface EnvironmentValidation {
  development: ValidationRule[];
  staging: ValidationRule[];
  production: ValidationRule[];
}

// Integration-specific types
export interface OpenAIModels {
  'gpt-4-turbo-preview': {
    maxTokens: number;
    costPer1kTokens: number;
  };
  'gpt-4': {
    maxTokens: number;
    costPer1kTokens: number;
  };
  'gpt-3.5-turbo': {
    maxTokens: number;
    costPer1kTokens: number;
  };
}

export interface StripeProducts {
  free: {
    priceId: string;
    features: string[];
  };
  pro: {
    priceId: string;
    features: string[];
  };
  enterprise: {
    priceId: string;
    features: string[];
  };
}

export interface GitHubPermissions {
  repos: boolean;
  user: boolean;
  workflow: boolean;
}

export interface VercelRegions {
  'us-east-1': string;
  'us-west-2': string;
  'eu-west-1': string;
  'ap-southeast-1': string;
}

// Configuration factory types
export interface ConfigurationFactory {
  createConfig(environment: string): Config;
  validateConfig(config: Config): ConfigurationError[];
  mergeConfigs(base: Config, override: Partial<Config>): Config;
}

// Mock configuration types
export interface MockConfiguration {
  enabled: boolean;
  services: {
    openai: boolean;
    stripe: boolean;
    github: boolean;
    vercel: boolean;
    email: boolean;
    analytics: boolean;
    storage: boolean;
    monitoring: boolean;
  };
  responses: {
    realistic: boolean;
    delay: number;
    errorRate: number;
  };
}

// Configuration events
export interface ConfigurationEvent {
  type: 'loaded' | 'validated' | 'error' | 'changed';
  timestamp: Date;
  data?: any;
  error?: Error;
}

export type ConfigurationEventHandler = (event: ConfigurationEvent) => void;

// Runtime configuration
export interface RuntimeConfig {
  startTime: Date;
  environment: string;
  version: string;
  features: Record<string, boolean>;
  integrations: Record<string, ServiceConfiguration>;
  performance: {
    memoryUsage: NodeJS.MemoryUsage;
    uptime: number;
    requestCount: number;
    errorCount: number;
  };
}

// Configuration presets
export interface ConfigurationPreset {
  name: string;
  description: string;
  environment: 'development' | 'staging' | 'production';
  config: Partial<Config>;
}

export const CONFIGURATION_PRESETS: ConfigurationPreset[] = [
  {
    name: 'development-full',
    description: 'Full development setup with all integrations',
    environment: 'development',
    config: {
      features: {
        enableMocks: false,
        enableAnalytics: true,
        enableRateLimit: false,
        enableCaching: true,
      }
    }
  },
  {
    name: 'development-minimal',
    description: 'Minimal development setup with mocks',
    environment: 'development',
    config: {
      features: {
        enableMocks: true,
        enableAnalytics: false,
        enableRateLimit: false,
        enableCaching: false,
      }
    }
  },
  {
    name: 'production',
    description: 'Production environment configuration',
    environment: 'production',
    config: {
      features: {
        enableMocks: false,
        enableAnalytics: true,
        enableRateLimit: true,
        enableCaching: true,
      }
    }
  }
];