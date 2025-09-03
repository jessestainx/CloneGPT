import { MonitoringService } from '@/types/monitoring';

interface AiConfig {
  model: string;
  temperature: number;
  maxTokens: number;
  presencePenalty: number;
  frequencyPenalty: number;
}

interface MonitoringConfig {
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  metricCollectionInterval: number;
  enableMetrics: boolean;
  sentryDsn?: string;
}

interface ApiConfig {
  maxConcurrentAnalysis: number;
  analysisTimeoutSeconds: number;
  cacheTtlHours: number;
  rateLimitRequests: number;
  rateLimitWindowMinutes: number;
}

interface FeatureFlags {
  enableMarketResearch: boolean;
  enableCodeGeneration: boolean;
  enableAutoDeployment: boolean;
  enableMonitoring: boolean;
  enableCaching: boolean;
}

interface ApiKeys {
  openai: string;
  playwright: string;
  similarweb: string;
  googleTrends: string;
  productHunt: string;
  github: string;
  vercel: string;
}

interface DatabaseConfig {
  mongoUri: string;
  redisUrl: string;
}

interface EmailConfig {
  smtp: {
    host: string;
    port: number;
    user: string;
    pass: string;
  };
  from: string;
}

export interface Config {
  environment: 'development' | 'staging' | 'production';
  ai: AiConfig;
  monitoring: MonitoringConfig;
  api: ApiConfig;
  features: FeatureFlags;
  keys: ApiKeys;
  database: DatabaseConfig;
  email: EmailConfig;
}

class ConfigService {
  private config: Config;
  private monitoring: MonitoringService;

  constructor(monitoring: MonitoringService) {
    this.monitoring = monitoring;
    this.config = this.loadConfig();
  }

  private loadConfig(): Config {
    try {
      return {
        environment: (process.env.NODE_ENV as 'development' | 'staging' | 'production') || 'development',
        
        ai: {
          model: process.env.AI_MODEL || 'gpt-4-turbo',
          temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
          maxTokens: parseInt(process.env.AI_MAX_TOKENS || '4000'),
          presencePenalty: parseFloat(process.env.AI_PRESENCE_PENALTY || '0.6'),
          frequencyPenalty: parseFloat(process.env.AI_FREQUENCY_PENALTY || '0.6')
        },

        monitoring: {
          logLevel: (process.env.LOG_LEVEL as 'debug' | 'info' | 'warn' | 'error') || 'info',
          metricCollectionInterval: parseInt(process.env.METRIC_COLLECTION_INTERVAL || '60'),
          enableMetrics: process.env.ENABLE_MONITORING === 'true',
          sentryDsn: process.env.SENTRY_DSN
        },

        api: {
          maxConcurrentAnalysis: parseInt(process.env.MAX_CONCURRENT_ANALYSIS || '5'),
          analysisTimeoutSeconds: parseInt(process.env.ANALYSIS_TIMEOUT_SECONDS || '300'),
          cacheTtlHours: parseInt(process.env.CACHE_TTL_HOURS || '24'),
          rateLimitRequests: parseInt(process.env.RATE_LIMIT_REQUESTS || '100'),
          rateLimitWindowMinutes: parseInt(process.env.RATE_LIMIT_WINDOW_MINUTES || '60')
        },

        features: {
          enableMarketResearch: process.env.ENABLE_MARKET_RESEARCH === 'true',
          enableCodeGeneration: process.env.ENABLE_CODE_GENERATION === 'true',
          enableAutoDeployment: process.env.ENABLE_AUTO_DEPLOYMENT === 'true',
          enableMonitoring: process.env.ENABLE_MONITORING === 'true',
          enableCaching: process.env.ENABLE_CACHING === 'true'
        },

        keys: {
          openai: this.requireEnv('OPENAI_API_KEY'),
          playwright: this.requireEnv('PLAYWRIGHT_PROXY'),
          similarweb: this.requireEnv('SIMILARWEB_API_KEY'),
          googleTrends: this.requireEnv('GOOGLE_TRENDS_API_KEY'),
          productHunt: this.requireEnv('PRODUCT_HUNT_TOKEN'),
          github: this.requireEnv('GITHUB_TOKEN'),
          vercel: this.requireEnv('VERCEL_TOKEN')
        },

        database: {
          mongoUri: this.requireEnv('MONGODB_URI'),
          redisUrl: this.requireEnv('REDIS_URL')
        },

        email: {
          smtp: {
            host: this.requireEnv('SMTP_HOST'),
            port: parseInt(this.requireEnv('SMTP_PORT')),
            user: this.requireEnv('SMTP_USER'),
            pass: this.requireEnv('SMTP_PASS')
          },
          from: this.requireEnv('EMAIL_FROM')
        }
      };
    } catch (error) {
      this.monitoring.error('Failed to load configuration', error);
      throw error;
    }
  }

  private requireEnv(key: string): string {
    const value = process.env[key];
    if (!value) {
      throw new Error(`Required environment variable ${key} is missing`);
    }
    return value;
  }

  getConfig(): Config {
    return this.config;
  }

  isFeatureEnabled(feature: keyof FeatureFlags): boolean {
    return this.config.features[feature];
  }

  getApiKey(service: keyof ApiKeys): string {
    return this.config.keys[service];
  }

  getMonitoringConfig(): MonitoringConfig {
    return this.config.monitoring;
  }

  getAiConfig(): AiConfig {
    return this.config.ai;
  }

  getDatabaseConfig(): DatabaseConfig {
    return this.config.database;
  }

  getApiConfig(): ApiConfig {
    return this.config.api;
  }

  getEmailConfig(): EmailConfig {
    return this.config.email;
  }
}

let configInstance: ConfigService | null = null;

export function createConfigService(monitoring: MonitoringService): ConfigService {
  if (!configInstance) {
    configInstance = new ConfigService(monitoring);
  }
  return configInstance;
}
