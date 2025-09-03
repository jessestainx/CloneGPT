import { getConfig, isDevelopment, isProduction, validateConfig, resetConfigCache } from '@/lib/config/index'

describe('Configuration System', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = { ...originalEnv }
    resetConfigCache()
  })

  afterAll(() => {
    process.env = originalEnv
  })

  describe('environment detection', () => {
    it('should detect development environment', () => {
      process.env.NODE_ENV = 'development'
      expect(isDevelopment()).toBe(true)
      expect(isProduction()).toBe(false)
    })

    it('should detect production environment', () => {
      process.env.NODE_ENV = 'production'
      expect(isDevelopment()).toBe(false)
      expect(isProduction()).toBe(true)
    })

    it('should default to development when NODE_ENV is not set', () => {
      delete process.env.NODE_ENV
      expect(isDevelopment()).toBe(true)
      expect(isProduction()).toBe(false)
    })
  })

  describe('getConfig', () => {
    it('should return valid configuration object', () => {
      const config = getConfig()
      
      expect(config).toHaveProperty('app')
      expect(config).toHaveProperty('database')
      expect(config).toHaveProperty('integrations')
      expect(config).toHaveProperty('features')
      expect(config).toHaveProperty('security')
    })

    it('should have correct app configuration', () => {
      const config = getConfig()
      
      expect(config.app).toHaveProperty('name')
      expect(config.app).toHaveProperty('version')
      expect(config.app).toHaveProperty('environment')
      expect(config.app).toHaveProperty('url')
      
      expect(typeof config.app.name).toBe('string')
      expect(typeof config.app.version).toBe('string')
      expect(typeof config.app.environment).toBe('string')
      expect(typeof config.app.url).toBe('string')
    })

    it('should have correct database configuration', () => {
      const config = getConfig()
      
      expect(config.database).toHaveProperty('url')
      expect(config.database).toHaveProperty('maxConnections')
      expect(config.database).toHaveProperty('connectionTimeout')
      
      expect(typeof config.database.url).toBe('string')
      expect(typeof config.database.maxConnections).toBe('number')
      expect(typeof config.database.connectionTimeout).toBe('number')
    })

    it('should have correct integrations configuration', () => {
      const config = getConfig()
      
      expect(config.integrations).toHaveProperty('openai')
      expect(config.integrations).toHaveProperty('stripe')
      expect(config.integrations).toHaveProperty('github')
      expect(config.integrations).toHaveProperty('vercel')
      expect(config.integrations).toHaveProperty('email')
      expect(config.integrations).toHaveProperty('analytics')
      
      // Check OpenAI config structure
      expect(config.integrations.openai).toHaveProperty('enabled')
      expect(config.integrations.openai).toHaveProperty('apiKey')
      expect(config.integrations.openai).toHaveProperty('model')
      expect(config.integrations.openai).toHaveProperty('maxTokens')
      expect(config.integrations.openai).toHaveProperty('temperature')
      
      // Check Stripe config structure
      expect(config.integrations.stripe).toHaveProperty('enabled')
      expect(config.integrations.stripe).toHaveProperty('secretKey')
      expect(config.integrations.stripe).toHaveProperty('publishableKey')
      expect(config.integrations.stripe).toHaveProperty('webhookSecret')
    })

    it('should use environment variables when available', () => {
      process.env.OPENAI_API_KEY = 'sk-test-key'
      process.env.STRIPE_SECRET_KEY = 'sk_test_stripe'
      process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test'
      
      const config = getConfig()
      
      expect(config.integrations.openai.apiKey).toBe('sk-test-key')
      expect(config.integrations.stripe.secretKey).toBe('sk_test_stripe')
      expect(config.database.url).toBe('postgresql://test:test@localhost:5432/test')
    })

    it('should use fallback values when environment variables are not set', () => {
      delete process.env.OPENAI_API_KEY
      delete process.env.STRIPE_SECRET_KEY
      delete process.env.DATABASE_URL
      
      const config = getConfig()
      
      expect(config.integrations.openai.apiKey).toBe('sk-demo-key-for-development')
      expect(config.integrations.stripe.secretKey).toBe('sk_test_demo')
      expect(config.database.url).toContain('postgresql://')
    })

    it('should enable mocks in development', () => {
      process.env.NODE_ENV = 'development'
      
      const config = getConfig()
      
      expect(config.features.enableMocks).toBe(true)
    })

    it('should disable mocks in production', () => {
      process.env.NODE_ENV = 'production'
      
      const config = getConfig()
      
      expect(config.features.enableMocks).toBe(false)
    })

    it('should have correct security configuration', () => {
      const config = getConfig()
      
      expect(config.security).toHaveProperty('enableRateLimit')
      expect(config.security).toHaveProperty('rateLimitWindow')
      expect(config.security).toHaveProperty('rateLimitMax')
      expect(config.security).toHaveProperty('enableCors')
      expect(config.security).toHaveProperty('corsOrigins')
      
      expect(typeof config.security.enableRateLimit).toBe('boolean')
      expect(typeof config.security.rateLimitWindow).toBe('number')
      expect(typeof config.security.rateLimitMax).toBe('number')
      expect(typeof config.security.enableCors).toBe('boolean')
      expect(Array.isArray(config.security.corsOrigins)).toBe(true)
    })

    it('should cache configuration between calls', () => {
      const config1 = getConfig()
      const config2 = getConfig()
      
      expect(config1).toBe(config2) // Should be the same object reference
    })
  })

  describe('validateConfig', () => {
    it('should validate correct configuration', () => {
      const config = getConfig()
      const result = validateConfig(config)
      
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should detect missing required fields', () => {
      const invalidConfig = {
        app: {
          name: 'CloneGPT'
          // Missing other required fields
        }
      }
      
      const result = validateConfig(invalidConfig as any)
      
      expect(result.valid).toBe(false)
      expect(result.errors.length).toBeGreaterThan(0)
    })

    it('should validate database URL format', () => {
      const config = getConfig()
      config.database.url = 'invalid-url'
      
      const result = validateConfig(config)
      
      expect(result.valid).toBe(false)
      expect(result.errors.some(error => error.includes('database'))).toBe(true)
    })

    it('should validate OpenAI API key format', () => {
      const config = getConfig()
      config.integrations.openai.apiKey = 'invalid-key'
      
      const result = validateConfig(config)
      
      expect(result.valid).toBe(false)
      expect(result.errors.some(error => error.includes('OpenAI'))).toBe(true)
    })

    it('should validate Stripe key formats', () => {
      const config = getConfig()
      config.integrations.stripe.secretKey = 'invalid-secret'
      config.integrations.stripe.publishableKey = 'invalid-publishable'
      
      const result = validateConfig(config)
      
      expect(result.valid).toBe(false)
      expect(result.errors.some(error => error.includes('Stripe'))).toBe(true)
    })

    it('should validate numeric values', () => {
      const config = getConfig()
      config.database.maxConnections = -1
      config.integrations.openai.maxTokens = 0
      
      const result = validateConfig(config)
      
      expect(result.valid).toBe(false)
      expect(result.errors.length).toBeGreaterThan(0)
    })

    it('should validate email format', () => {
      const config = getConfig()
      config.integrations.email.fromEmail = 'invalid-email'
      
      const result = validateConfig(config)
      
      expect(result.valid).toBe(false)
      expect(result.errors.some(error => error.includes('email'))).toBe(true)
    })
  })

  describe('configuration types', () => {
    it('should have correct types for all configuration values', () => {
      const config = getConfig()
      
      // App config types
      expect(typeof config.app.name).toBe('string')
      expect(typeof config.app.version).toBe('string')
      expect(typeof config.app.environment).toBe('string')
      expect(typeof config.app.url).toBe('string')
      
      // Database config types
      expect(typeof config.database.url).toBe('string')
      expect(typeof config.database.maxConnections).toBe('number')
      expect(typeof config.database.connectionTimeout).toBe('number')
      
      // Features config types
      expect(typeof config.features.enableMocks).toBe('boolean')
      expect(typeof config.features.enableRateLimit).toBe('boolean')
      expect(typeof config.features.enableAnalytics).toBe('boolean')
      
      // Security config types
      expect(typeof config.security.enableRateLimit).toBe('boolean')
      expect(typeof config.security.rateLimitWindow).toBe('number')
      expect(typeof config.security.rateLimitMax).toBe('number')
      expect(typeof config.security.enableCors).toBe('boolean')
      expect(Array.isArray(config.security.corsOrigins)).toBe(true)
    })
  })

  describe('environment-specific behavior', () => {
    it('should use different defaults for development vs production', () => {
      // Test development
      process.env.NODE_ENV = 'development'
      resetConfigCache()
      const devConfig = getConfig()
      
      // Test production
      process.env.NODE_ENV = 'production'
      resetConfigCache()
      const prodConfig = getConfig()
      
      expect(devConfig.features.enableMocks).toBe(true)
      expect(prodConfig.features.enableMocks).toBe(false)
      
      expect(devConfig.security.enableRateLimit).toBe(false)
      expect(prodConfig.security.enableRateLimit).toBe(true)
    })
  })
})