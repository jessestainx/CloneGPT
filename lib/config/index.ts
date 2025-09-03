import { z } from 'zod'

// Configuration schema for validation
const ConfigSchema = z.object({
  app: z.object({
    name: z.string(),
    version: z.string(),
    environment: z.enum(['development', 'production', 'test']),
    url: z.string().url(),
  }),
  database: z.object({
    url: z.string().url(),
    maxConnections: z.number().min(1).max(100),
    connectionTimeout: z.number().min(1000).max(60000),
  }),
  integrations: z.object({
    openai: z.object({
      enabled: z.boolean(),
      apiKey: z.string().refine(key => key.startsWith('sk-') || key === 'sk-demo-key-for-development', {
        message: 'OpenAI API key must start with "sk-"'
      }),
      model: z.string(),
      maxTokens: z.number().min(1).max(4000),
      temperature: z.number().min(0).max(2),
    }),
    stripe: z.object({
      enabled: z.boolean(),
      secretKey: z.string().refine(key => key.startsWith('sk_') || key === 'sk_test_demo', {
        message: 'Stripe secret key must start with "sk_"'
      }),
      publishableKey: z.string().refine(key => key.startsWith('pk_') || key === 'pk_test_demo', {
        message: 'Stripe publishable key must start with "pk_"'
      }),
      webhookSecret: z.string(),
    }),
    github: z.object({
      enabled: z.boolean(),
      token: z.string(),
      webhookSecret: z.string(),
      defaultOrg: z.string().optional(),
    }),
    vercel: z.object({
      enabled: z.boolean(),
      token: z.string(),
      webhookSecret: z.string(),
      teamId: z.string().optional(),
    }),
    email: z.object({
      enabled: z.boolean(),
      provider: z.enum(['resend', 'sendgrid', 'mock']),
      apiKey: z.string(),
      fromEmail: z.string().email(),
      fromName: z.string(),
    }),
    analytics: z.object({
      enabled: z.boolean(),
      provider: z.enum(['vercel', 'google', 'posthog', 'mixpanel', 'mock']),
      apiKey: z.string(),
      projectId: z.string().optional(),
    }),
    storage: z.object({
      enabled: z.boolean(),
      provider: z.enum(['vercel', 'aws', 's3', 'local', 'mock']),
      bucket: z.string().optional(),
      region: z.string().optional(),
      vercelToken: z.string().optional(),
    }),
  }),
  features: z.object({
    enableMocks: z.boolean(),
    enableRateLimit: z.boolean(),
    enableAnalytics: z.boolean(),
    enableCaching: z.boolean(),
  }),
  security: z.object({
    enableRateLimit: z.boolean(),
    rateLimitWindow: z.number().min(1000),
    rateLimitMax: z.number().min(1),
    enableCors: z.boolean(),
    corsOrigins: z.array(z.string()),
  }),
})

export type Config = z.infer<typeof ConfigSchema>

let cachedConfig: Config | null = null

export function getConfig(): Config {
  if (cachedConfig) {
    return cachedConfig
  }

  const environment = process.env.NODE_ENV || 'development'
  const isDev = environment === 'development'
  const isProd = environment === 'production'

  const config: Config = {
    app: {
      name: 'CloneGPT',
      version: process.env.npm_package_version || '1.0.0',
      environment: environment as any,
      url: process.env.NEXTAUTH_URL || 'http://localhost:3000',
    },
    database: {
      url: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/clonegpt',
      maxConnections: parseInt(process.env.DATABASE_MAX_CONNECTIONS || '10'),
      connectionTimeout: parseInt(process.env.DATABASE_CONNECTION_TIMEOUT || '10000'),
    },
    integrations: {
      openai: {
        enabled: true,
        apiKey: process.env.OPENAI_API_KEY || 'sk-demo-key-for-development',
        model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
        maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '2000'),
        temperature: parseFloat(process.env.OPENAI_TEMPERATURE || '0.3'),
      },
      stripe: {
        enabled: true,
        secretKey: process.env.STRIPE_SECRET_KEY || 'sk_test_demo',
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_demo',
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_demo',
      },
      github: {
        enabled: true,
        token: process.env.GITHUB_TOKEN || 'ghp_demo',
        webhookSecret: process.env.GITHUB_WEBHOOK_SECRET || 'demo-secret',
        defaultOrg: process.env.GITHUB_DEFAULT_ORG,
      },
      vercel: {
        enabled: true,
        token: process.env.VERCEL_TOKEN || 'demo-token',
        webhookSecret: process.env.VERCEL_WEBHOOK_SECRET || 'demo-secret',
        teamId: process.env.VERCEL_TEAM_ID,
      },
      email: {
        enabled: true,
        provider: (process.env.EMAIL_PROVIDER as any) || 'mock',
        apiKey: process.env.RESEND_API_KEY || process.env.SENDGRID_API_KEY || 'demo-key',
        fromEmail: process.env.EMAIL_FROM || 'noreply@clonegpt.com',
        fromName: process.env.EMAIL_FROM_NAME || 'CloneGPT',
      },
      analytics: {
        enabled: true,
        provider: (process.env.ANALYTICS_PROVIDER as any) || 'mock',
        apiKey: process.env.VERCEL_ANALYTICS_ID || process.env.GOOGLE_ANALYTICS_ID || process.env.MIXPANEL_TOKEN || 'demo-key',
        projectId: process.env.ANALYTICS_PROJECT_ID,
      },
      storage: {
        enabled: true,
        provider: (process.env.STORAGE_PROVIDER as any) || 'mock',
        bucket: process.env.STORAGE_BUCKET,
        region: process.env.STORAGE_REGION,
        vercelToken: process.env.VERCEL_TOKEN,
      },
    },
    features: {
      enableMocks: isDev,
      enableRateLimit: isProd,
      enableAnalytics: true,
      enableCaching: true,
    },
    security: {
      enableRateLimit: isProd,
      rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW || '900000'), // 15 minutes
      rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '100'),
      enableCors: true,
      corsOrigins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    },
  }

  // Cache the config
  cachedConfig = config
  return config
}

export function validateConfig(config: any): { valid: boolean; errors: string[] } {
  try {
    ConfigSchema.parse(config)
    return { valid: true, errors: [] }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        valid: false,
        errors: error.issues.map(err => `${err.path.join('.')}: ${err.message}`)
      }
    }
    return {
      valid: false,
      errors: ['Unknown validation error']
    }
  }
}

export function isDevelopment(): boolean {
  return getConfig().app.environment === 'development'
}

export function isProduction(): boolean {
  return getConfig().app.environment === 'production'
}

export function isTest(): boolean {
  return getConfig().app.environment === 'test'
}

// Utility functions for checking integration configuration
export function isIntegrationConfigured(integration: keyof Config['integrations']): boolean {
  const config = getConfig()
  const integrationConfig = config.integrations[integration]
  
  if (!integrationConfig.enabled) {
    return false
  }

  switch (integration) {
    case 'openai': {
      const openaiConfig = integrationConfig as Config['integrations']['openai']
      return openaiConfig.apiKey !== 'sk-demo-key-for-development' && 
             openaiConfig.apiKey.startsWith('sk-')
    }
    
    case 'stripe': {
      const stripeConfig = integrationConfig as Config['integrations']['stripe']
      return stripeConfig.secretKey !== 'sk_test_demo' && 
             stripeConfig.secretKey.startsWith('sk_')
    }
    
    case 'github': {
      const githubConfig = integrationConfig as Config['integrations']['github']
      return githubConfig.token !== 'ghp_demo' && 
             githubConfig.token.startsWith('ghp_')
    }
    
    case 'vercel': {
      const vercelConfig = integrationConfig as Config['integrations']['vercel']
      return vercelConfig.token !== 'demo-token' && 
             vercelConfig.token.length > 10
    }
    
    case 'email': {
      const emailConfig = integrationConfig as Config['integrations']['email']
      return emailConfig.provider !== 'mock' && 
             emailConfig.apiKey !== 'demo-key'
    }
    
    case 'analytics': {
      const analyticsConfig = integrationConfig as Config['integrations']['analytics']
      return analyticsConfig.provider !== 'mock' && 
             analyticsConfig.apiKey !== 'demo-key'
    }
    
    case 'storage': {
      const storageConfig = integrationConfig as Config['integrations']['storage']
      return storageConfig.provider !== 'mock' && 
             storageConfig.bucket !== undefined
    }
    
    default:
      return false
  }
}

// Reset cached config (useful for testing)
export function resetConfigCache(): void {
  cachedConfig = null
}

// Get configuration for a specific integration
export function getIntegrationConfig<T extends keyof Config['integrations']>(
  integration: T
): Config['integrations'][T] {
  return getConfig().integrations[integration]
}

// Check if we're in mock mode for a specific integration
export function isIntegrationInMockMode(integration: keyof Config['integrations']): boolean {
  return getConfig().features.enableMocks || !isIntegrationConfigured(integration)
}

// Default export for backward compatibility
export const config = getConfig()
export default config