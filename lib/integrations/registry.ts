import { getConfig, isIntegrationConfigured } from '@/lib/config/index'

// Base interface for all integration services
export interface IntegrationService {
  name: string
  enabled: boolean
  configured: boolean
  initialize(): Promise<void>
  healthCheck(): Promise<{ healthy: boolean; message: string; responseTime?: number }>
  shutdown(): Promise<void>
}

// Health status interface
export interface ServiceHealth {
  name: string
  healthy: boolean
  message: string
  responseTime?: number
  lastChecked: Date
  uptime?: number
  errorCount?: number
}

// Service registry class
export class IntegrationServiceRegistry {
  private services = new Map<string, IntegrationService>()
  private healthStatus = new Map<string, ServiceHealth>()
  private initializationPromises = new Map<string, Promise<void>>()
  private healthCheckInterval: NodeJS.Timeout | null = null
  private isShuttingDown = false

  constructor() {
    // Setup graceful shutdown
    process.on('SIGTERM', () => this.gracefulShutdown())
    process.on('SIGINT', () => this.gracefulShutdown())
    process.on('beforeExit', () => this.gracefulShutdown())
  }

  // Register a service
  register(service: IntegrationService): void {
    console.log(`📝 Registering integration service: ${service.name}`)
    this.services.set(service.name, service)
    
    // Initialize health status
    this.healthStatus.set(service.name, {
      name: service.name,
      healthy: false,
      message: 'Not initialized',
      lastChecked: new Date(),
      errorCount: 0
    })
  }

  // Get a service by name
  get<T extends IntegrationService>(name: string): T | null {
    return (this.services.get(name) as T) || null
  }

  // Get all registered services
  getAll(): IntegrationService[] {
    return Array.from(this.services.values())
  }

  // Get all service names
  getServiceNames(): string[] {
    return Array.from(this.services.keys())
  }

  // Initialize all services
  async initializeAll(): Promise<void> {
    console.log('🚀 Initializing all integration services...')
    
    const services = Array.from(this.services.values())
    const enabledServices = services.filter(service => service.enabled)
    
    console.log(`   Found ${services.length} services, ${enabledServices.length} enabled`)

    // Initialize services in parallel with error handling
    const initPromises = enabledServices.map(async (service) => {
      try {
        console.log(`   Initializing ${service.name}...`)
        const startTime = Date.now()
        
        await service.initialize()
        
        const responseTime = Date.now() - startTime
        console.log(`   ✅ ${service.name} initialized (${responseTime}ms)`)
        
        // Update health status
        this.healthStatus.set(service.name, {
          name: service.name,
          healthy: true,
          message: 'Initialized successfully',
          responseTime,
          lastChecked: new Date(),
          uptime: 100,
          errorCount: 0
        })
      } catch (error) {
        console.error(`   ❌ Failed to initialize ${service.name}:`, error)
        
        // Update health status with error
        this.healthStatus.set(service.name, {
          name: service.name,
          healthy: false,
          message: error instanceof Error ? error.message : 'Initialization failed',
          lastChecked: new Date(),
          uptime: 0,
          errorCount: 1
        })
      }
    })

    await Promise.allSettled(initPromises)
    
    const healthyServices = Array.from(this.healthStatus.values()).filter(h => h.healthy).length
    console.log(`✅ Service initialization complete: ${healthyServices}/${enabledServices.length} services healthy`)

    // Start health monitoring
    this.startHealthMonitoring()
  }

  // Initialize a specific service
  async initializeService(name: string): Promise<void> {
    const service = this.services.get(name)
    if (!service) {
      throw new Error(`Service ${name} not found`)
    }

    if (!service.enabled) {
      console.log(`⚠️  Service ${name} is disabled, skipping initialization`)
      return
    }

    // Check if already initializing
    const existingPromise = this.initializationPromises.get(name)
    if (existingPromise) {
      return existingPromise
    }

    // Create initialization promise
    const initPromise = this.doInitializeService(service)
    this.initializationPromises.set(name, initPromise)

    try {
      await initPromise
    } finally {
      this.initializationPromises.delete(name)
    }
  }

  private async doInitializeService(service: IntegrationService): Promise<void> {
    try {
      console.log(`🔄 Initializing ${service.name}...`)
      const startTime = Date.now()
      
      await service.initialize()
      
      const responseTime = Date.now() - startTime
      console.log(`✅ ${service.name} initialized successfully (${responseTime}ms)`)
      
      // Update health status
      this.healthStatus.set(service.name, {
        name: service.name,
        healthy: true,
        message: 'Initialized successfully',
        responseTime,
        lastChecked: new Date(),
        uptime: 100,
        errorCount: 0
      })
    } catch (error) {
      console.error(`❌ Failed to initialize ${service.name}:`, error)
      
      // Update health status with error
      this.healthStatus.set(service.name, {
        name: service.name,
        healthy: false,
        message: error instanceof Error ? error.message : 'Initialization failed',
        lastChecked: new Date(),
        uptime: 0,
        errorCount: 1
      })
      
      throw error
    }
  }

  // Health check for all services
  async healthCheckAll(): Promise<ServiceHealth[]> {
    const services = Array.from(this.services.values())
    const healthPromises = services.map(async (service) => {
      try {
        const startTime = Date.now()
        const health = await service.healthCheck()
        const responseTime = Date.now() - startTime
        
        const serviceHealth: ServiceHealth = {
          name: service.name,
          healthy: health.healthy,
          message: health.message,
          responseTime: health.responseTime || responseTime,
          lastChecked: new Date(),
          uptime: health.healthy ? 100 : 0,
          errorCount: health.healthy ? 0 : 1
        }
        
        // Update stored health status
        const currentHealth = this.healthStatus.get(service.name)
        if (currentHealth) {
          serviceHealth.errorCount = health.healthy ? 0 : (currentHealth.errorCount || 0) + 1
          serviceHealth.uptime = this.calculateUptime(service.name, health.healthy)
        }
        
        this.healthStatus.set(service.name, serviceHealth)
        return serviceHealth
      } catch (error) {
        console.error(`Health check failed for ${service.name}:`, error)
        
        const errorHealth: ServiceHealth = {
          name: service.name,
          healthy: false,
          message: error instanceof Error ? error.message : 'Health check failed',
          lastChecked: new Date(),
          uptime: 0,
          errorCount: (this.healthStatus.get(service.name)?.errorCount || 0) + 1
        }
        
        this.healthStatus.set(service.name, errorHealth)
        return errorHealth
      }
    })

    return Promise.all(healthPromises)
  }

  // Health check for specific service
  async healthCheck(name: string): Promise<ServiceHealth | null> {
    const service = this.services.get(name)
    if (!service) {
      return null
    }

    try {
      const startTime = Date.now()
      const health = await service.healthCheck()
      const responseTime = Date.now() - startTime
      
      const serviceHealth: ServiceHealth = {
        name: service.name,
        healthy: health.healthy,
        message: health.message,
        responseTime: health.responseTime || responseTime,
        lastChecked: new Date(),
        uptime: health.healthy ? 100 : 0,
        errorCount: health.healthy ? 0 : 1
      }
      
      this.healthStatus.set(service.name, serviceHealth)
      return serviceHealth
    } catch (error) {
      console.error(`Health check failed for ${name}:`, error)
      
      const errorHealth: ServiceHealth = {
        name: service.name,
        healthy: false,
        message: error instanceof Error ? error.message : 'Health check failed',
        lastChecked: new Date(),
        uptime: 0,
        errorCount: (this.healthStatus.get(service.name)?.errorCount || 0) + 1
      }
      
      this.healthStatus.set(service.name, errorHealth)
      return errorHealth
    }
  }

  // Get current health status for all services
  getHealthStatus(): ServiceHealth[] {
    return Array.from(this.healthStatus.values())
  }

  // Get health status for specific service
  getServiceHealth(name: string): ServiceHealth | null {
    return this.healthStatus.get(name) || null
  }

  // Start periodic health monitoring
  startHealthMonitoring(intervalMs = 60000): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
    }

    console.log(`🔍 Starting health monitoring (${intervalMs / 1000}s interval)`)
    
    this.healthCheckInterval = setInterval(async () => {
      if (this.isShuttingDown) return
      
      try {
        await this.healthCheckAll()
        
        // Log unhealthy services
        const unhealthyServices = Array.from(this.healthStatus.values())
          .filter(h => !h.healthy)
        
        if (unhealthyServices.length > 0) {
          console.warn(`⚠️  ${unhealthyServices.length} unhealthy services:`, 
            unhealthyServices.map(s => s.name).join(', '))
        }
      } catch (error) {
        console.error('Health monitoring error:', error)
      }
    }, intervalMs)
  }

  // Stop health monitoring
  stopHealthMonitoring(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = null
      console.log('🔍 Health monitoring stopped')
    }
  }

  // Graceful shutdown of all services
  async gracefulShutdown(): Promise<void> {
    if (this.isShuttingDown) return
    
    this.isShuttingDown = true
    console.log('🔄 Shutting down integration services...')
    
    // Stop health monitoring
    this.stopHealthMonitoring()

    // Shutdown all services
    const services = Array.from(this.services.values())
    const shutdownPromises = services.map(async (service) => {
      try {
        console.log(`   Shutting down ${service.name}...`)
        await service.shutdown()
        console.log(`   ✅ ${service.name} shutdown complete`)
      } catch (error) {
        console.error(`   ❌ Error shutting down ${service.name}:`, error)
      }
    })

    await Promise.allSettled(shutdownPromises)
    console.log('✅ All services shutdown complete')
  }

  // Calculate uptime percentage for a service
  private calculateUptime(serviceName: string, currentlyHealthy: boolean): number {
    const currentHealth = this.healthStatus.get(serviceName)
    if (!currentHealth) return currentlyHealthy ? 100 : 0
    
    // Simple uptime calculation (in production, you'd use more sophisticated tracking)
    const errorCount = currentHealth.errorCount || 0
    const totalChecks = errorCount + (currentlyHealthy ? 1 : 0)
    
    if (totalChecks === 0) return 100
    
    const successfulChecks = totalChecks - errorCount
    return (successfulChecks / totalChecks) * 100
  }

  // Get overall system health
  getOverallHealth(): {
    healthy: boolean
    totalServices: number
    healthyServices: number
    unhealthyServices: number
    averageResponseTime: number
    averageUptime: number
  } {
    const allHealth = Array.from(this.healthStatus.values())
    const healthyServices = allHealth.filter(h => h.healthy)
    const unhealthyServices = allHealth.filter(h => !h.healthy)
    
    const averageResponseTime = allHealth.length > 0
      ? allHealth.reduce((sum, h) => sum + (h.responseTime || 0), 0) / allHealth.length
      : 0
    
    const averageUptime = allHealth.length > 0
      ? allHealth.reduce((sum, h) => sum + (h.uptime || 0), 0) / allHealth.length
      : 0

    return {
      healthy: unhealthyServices.length === 0 && healthyServices.length > 0,
      totalServices: allHealth.length,
      healthyServices: healthyServices.length,
      unhealthyServices: unhealthyServices.length,
      averageResponseTime: Math.round(averageResponseTime),
      averageUptime: Math.round(averageUptime * 100) / 100
    }
  }

  // Restart a specific service
  async restartService(name: string): Promise<void> {
    const service = this.services.get(name)
    if (!service) {
      throw new Error(`Service ${name} not found`)
    }

    console.log(`🔄 Restarting service: ${name}`)
    
    try {
      // Shutdown first
      await service.shutdown()
      
      // Wait a moment
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      // Initialize again
      await service.initialize()
      
      console.log(`✅ Service ${name} restarted successfully`)
    } catch (error) {
      console.error(`❌ Failed to restart service ${name}:`, error)
      throw error
    }
  }

  // Enable/disable a service
  async toggleService(name: string, enabled: boolean): Promise<void> {
    const service = this.services.get(name)
    if (!service) {
      throw new Error(`Service ${name} not found`)
    }

    service.enabled = enabled
    
    if (enabled) {
      await this.initializeService(name)
    } else {
      await service.shutdown()
      this.healthStatus.set(name, {
        name: service.name,
        healthy: false,
        message: 'Service disabled',
        lastChecked: new Date(),
        uptime: 0,
        errorCount: 0
      })
    }
  }

  // Get service statistics
  getStatistics(): {
    totalServices: number
    enabledServices: number
    configuredServices: number
    healthyServices: number
    averageResponseTime: number
    totalErrors: number
  } {
    const services = Array.from(this.services.values())
    const healthStatuses = Array.from(this.healthStatus.values())
    
    return {
      totalServices: services.length,
      enabledServices: services.filter(s => s.enabled).length,
      configuredServices: services.filter(s => s.configured).length,
      healthyServices: healthStatuses.filter(h => h.healthy).length,
      averageResponseTime: healthStatuses.length > 0
        ? Math.round(healthStatuses.reduce((sum, h) => sum + (h.responseTime || 0), 0) / healthStatuses.length)
        : 0,
      totalErrors: healthStatuses.reduce((sum, h) => sum + (h.errorCount || 0), 0)
    }
  }
}

// Singleton registry instance
export const integrationRegistry = new IntegrationServiceRegistry()

// Service factory for creating integration services
export class IntegrationServiceFactory {
  static async createService(name: string): Promise<IntegrationService | null> {
    const config = getConfig()
    const isConfigured = isIntegrationConfigured(name as any)
    
    switch (name) {
      case 'openai':
        const { OpenAIService } = await import('@/lib/integrations/openai/OpenAIService')
        return new OpenAIService({
          enabled: config.integrations.openai.enabled,
          configured: isConfigured,
          apiKey: config.integrations.openai.apiKey,
          model: config.integrations.openai.model,
          maxTokens: config.integrations.openai.maxTokens,
          temperature: config.integrations.openai.temperature
        })

      case 'stripe':
        const { StripeService } = await import('@/lib/integrations/stripe/StripeService')
        return new StripeService({
          enabled: config.integrations.stripe.enabled,
          configured: isConfigured,
          secretKey: config.integrations.stripe.secretKey,
          publishableKey: config.integrations.stripe.publishableKey,
          webhookSecret: config.integrations.stripe.webhookSecret
        })

      case 'github':
        const { GitHubService } = await import('@/lib/integrations/github/GitHubService')
        return new GitHubService({
          enabled: config.integrations.github.enabled,
          configured: isConfigured,
          token: config.integrations.github.token,
          webhookSecret: config.integrations.github.webhookSecret,
          defaultOrg: config.integrations.github.defaultOrg
        })

      case 'vercel':
        const { VercelService } = await import('@/lib/integrations/vercel/VercelService')
        return new VercelService({
          enabled: config.integrations.vercel.enabled,
          configured: isConfigured,
          token: config.integrations.vercel.token,
          webhookSecret: config.integrations.vercel.webhookSecret,
          teamId: config.integrations.vercel.teamId
        })

      case 'email':
        const { EmailService } = await import('@/lib/integrations/email/EmailService')
        return new EmailService({
          enabled: config.integrations.email.enabled,
          configured: isConfigured,
          provider: config.integrations.email.provider,
          apiKey: config.integrations.email.apiKey,
          fromEmail: config.integrations.email.fromEmail,
          fromName: config.integrations.email.fromName
        })

      case 'analytics':
        const { AnalyticsService } = await import('@/lib/integrations/analytics/AnalyticsService')
        return new AnalyticsService({
          enabled: config.integrations.analytics.enabled,
          configured: isConfigured,
          provider: config.integrations.analytics.provider,
          apiKey: config.integrations.analytics.apiKey,
          projectId: config.integrations.analytics.projectId
        })

      default:
        console.warn(`Unknown integration service: ${name}`)
        return null
    }
  }

  static async createAllServices(): Promise<IntegrationService[]> {
    const serviceNames = ['openai', 'stripe', 'github', 'vercel', 'email', 'analytics']
    const services: IntegrationService[] = []

    for (const name of serviceNames) {
      try {
        const service = await this.createService(name)
        if (service) {
          services.push(service)
        }
      } catch (error) {
        console.error(`Failed to create service ${name}:`, error)
      }
    }

    return services
  }
}

// Initialize all services and register them
export async function initializeIntegrationServices(): Promise<void> {
  try {
    console.log('🔧 Setting up integration services...')
    
    // Create all services
    const services = await IntegrationServiceFactory.createAllServices()
    
    // Register services
    services.forEach(service => {
      integrationRegistry.register(service)
    })
    
    // Initialize all services
    await integrationRegistry.initializeAll()
    
    console.log('✅ Integration services setup complete')
  } catch (error) {
    console.error('❌ Failed to initialize integration services:', error)
    throw error
  }
}

// Get service from registry with type safety
export function getIntegrationService<T extends IntegrationService>(name: string): T | null {
  return integrationRegistry.get<T>(name)
}

// Export registry for direct access
export { integrationRegistry as registry }