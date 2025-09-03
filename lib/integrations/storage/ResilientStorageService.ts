import { 
  StorageProvider, 
  StorageFile, 
  StorageUploadOptions, 
  StorageDownloadOptions,
  StorageListOptions,
  StorageListResult,
  StorageStats,
  StorageError,
  STORAGE_ERRORS
} from './types'
import { 
  StorageErrorHandler, 
  StorageErrorHandlerConfig,
  createStorageErrorHandler,
  DEFAULT_ERROR_HANDLER_CONFIG
} from './StorageErrorHandler'

export interface ResilientStorageConfig {
  primaryProvider: StorageProvider
  fallbackProviders?: StorageProvider[]
  errorHandler?: StorageErrorHandlerConfig
  healthCheck?: {
    enabled: boolean
    interval: number
    timeout: number
  }
  monitoring?: {
    enabled: boolean
    metricsInterval: number
  }
}

export interface StorageMetrics {
  operations: {
    upload: { success: number; failure: number; avgDuration: number }
    download: { success: number; failure: number; avgDuration: number }
    delete: { success: number; failure: number; avgDuration: number }
    list: { success: number; failure: number; avgDuration: number }
  }
  errors: {
    total: number
    byType: Record<string, number>
    lastError?: { message: string; timestamp: Date }
  }
  health: {
    isHealthy: boolean
    lastCheck: Date
    uptime: number
  }
}

export class ResilientStorageService implements StorageProvider {
  name = 'resilient-storage'
  private primaryProvider: StorageProvider
  private fallbackProviders: StorageProvider[]
  private errorHandler: StorageErrorHandler
  private config: ResilientStorageConfig
  private metrics: StorageMetrics
  private healthCheckInterval?: NodeJS.Timeout
  private metricsInterval?: NodeJS.Timeout
  private startTime: Date

  constructor(config: ResilientStorageConfig) {
    this.config = config
    this.primaryProvider = config.primaryProvider
    this.fallbackProviders = config.fallbackProviders || []
    this.startTime = new Date()
    
    // Initialize error handler
    const errorHandlerConfig = {
      ...DEFAULT_ERROR_HANDLER_CONFIG,
      ...config.errorHandler,
      fallbackProviders: this.fallbackProviders
    }
    this.errorHandler = createStorageErrorHandler(errorHandlerConfig)
    
    // Initialize metrics
    this.metrics = this.initializeMetrics()
    
    // Start health checks and monitoring
    this.startHealthChecks()
    this.startMetricsCollection()
    
    console.log(`🛡️ Resilient storage initialized with ${this.fallbackProviders.length} fallback providers`)
  }

  async upload(file: Buffer | Uint8Array, options: StorageUploadOptions): Promise<StorageFile> {
    const startTime = Date.now()
    
    try {
      const result = await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.upload(file, options),
        'upload',
        { fileSize: file.length, filename: options.filename }
      )
      
      this.recordSuccess('upload', Date.now() - startTime)
      return result
    } catch (error) {
      this.recordFailure('upload', error, Date.now() - startTime)
      throw error
    }
  }

  async download(path: string, options?: StorageDownloadOptions): Promise<Buffer> {
    const startTime = Date.now()
    
    try {
      const result = await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.download(path, options),
        'download',
        { path }
      )
      
      this.recordSuccess('download', Date.now() - startTime)
      return result
    } catch (error) {
      this.recordFailure('download', error, Date.now() - startTime)
      throw error
    }
  }

  async getUrl(path: string, options?: StorageDownloadOptions): Promise<string> {
    const startTime = Date.now()
    
    try {
      const result = await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.getUrl(path, options),
        'getUrl',
        { path }
      )
      
      this.recordSuccess('getUrl', Date.now() - startTime)
      return result
    } catch (error) {
      this.recordFailure('getUrl', error, Date.now() - startTime)
      throw error
    }
  }

  async delete(path: string): Promise<void> {
    const startTime = Date.now()
    
    try {
      await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.delete(path),
        'delete',
        { path }
      )
      
      this.recordSuccess('delete', Date.now() - startTime)
    } catch (error) {
      this.recordFailure('delete', error, Date.now() - startTime)
      throw error
    }
  }

  async list(options?: StorageListOptions): Promise<StorageListResult> {
    const startTime = Date.now()
    
    try {
      const result = await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.list(options),
        'list',
        { options }
      )
      
      this.recordSuccess('list', Date.now() - startTime)
      return result
    } catch (error) {
      this.recordFailure('list', error, Date.now() - startTime)
      throw error
    }
  }

  async exists(path: string): Promise<boolean> {
    const startTime = Date.now()
    
    try {
      const result = await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.exists(path),
        'exists',
        { path }
      )
      
      this.recordSuccess('exists', Date.now() - startTime)
      return result
    } catch (error) {
      this.recordFailure('exists', error, Date.now() - startTime)
      
      // For exists, we can return false instead of throwing
      console.warn(`Storage exists check failed for ${path}, returning false:`, error)
      return false
    }
  }

  async getStats(): Promise<StorageStats> {
    const startTime = Date.now()
    
    try {
      const result = await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.getStats(),
        'getStats',
        {}
      )
      
      this.recordSuccess('getStats', Date.now() - startTime)
      
      // Enhance with resilience metrics
      return {
        ...result,
        metadata: {
          ...result.metadata,
          resilience: {
            primaryProvider: this.primaryProvider.name,
            fallbackProviders: this.fallbackProviders.map(p => p.name),
            errorHandler: this.errorHandler.getErrorStats(),
            metrics: this.metrics
          }
        }
      }
    } catch (error) {
      this.recordFailure('getStats', error, Date.now() - startTime)
      
      // Return basic stats even if primary fails
      return {
        totalFiles: 0,
        totalSize: 0,
        usedQuota: 0,
        availableQuota: 0,
        metadata: {
          error: 'Failed to get stats from storage providers',
          resilience: {
            primaryProvider: this.primaryProvider.name,
            fallbackProviders: this.fallbackProviders.map(p => p.name),
            errorHandler: this.errorHandler.getErrorStats(),
            metrics: this.metrics
          }
        }
      }
    }
  }

  async copy(sourcePath: string, destinationPath: string): Promise<StorageFile> {
    const startTime = Date.now()
    
    try {
      const result = await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.copy(sourcePath, destinationPath),
        'copy',
        { sourcePath, destinationPath }
      )
      
      this.recordSuccess('copy', Date.now() - startTime)
      return result
    } catch (error) {
      this.recordFailure('copy', error, Date.now() - startTime)
      throw error
    }
  }

  async move(sourcePath: string, destinationPath: string): Promise<StorageFile> {
    const startTime = Date.now()
    
    try {
      const result = await this.errorHandler.executeWithFallback(
        () => this.primaryProvider.move(sourcePath, destinationPath),
        'move',
        { sourcePath, destinationPath }
      )
      
      this.recordSuccess('move', Date.now() - startTime)
      return result
    } catch (error) {
      this.recordFailure('move', error, Date.now() - startTime)
      throw error
    }
  }

  // Health check methods
  async checkHealth(): Promise<{ healthy: boolean; message: string; details?: any }> {
    try {
      const primaryHealth = await this.checkProviderHealth(this.primaryProvider)
      const fallbackHealths = await Promise.all(
        this.fallbackProviders.map(provider => this.checkProviderHealth(provider))
      )
      
      const isHealthy = primaryHealth.healthy || fallbackHealths.some(h => h.healthy)
      const errorHandlerHealthy = this.errorHandler.isHealthy()
      
      this.metrics.health.isHealthy = isHealthy && errorHandlerHealthy
      this.metrics.health.lastCheck = new Date()
      
      return {
        healthy: this.metrics.health.isHealthy,
        message: this.metrics.health.isHealthy 
          ? 'Resilient storage is healthy'
          : 'Resilient storage has issues',
        details: {
          primary: primaryHealth,
          fallbacks: fallbackHealths,
          errorHandler: {
            healthy: errorHandlerHealthy,
            stats: this.errorHandler.getErrorStats()
          },
          metrics: this.metrics
        }
      }
    } catch (error) {
      this.metrics.health.isHealthy = false
      this.metrics.health.lastCheck = new Date()
      
      return {
        healthy: false,
        message: `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      }
    }
  }

  private async checkProviderHealth(provider: StorageProvider): Promise<{ healthy: boolean; message: string }> {
    try {
      // Try to call health check method if available
      if ('checkHealth' in provider && typeof provider.checkHealth === 'function') {
        return await (provider as any).checkHealth()
      }
      
      // Fallback: try a simple operation
      await provider.exists('health-check-test')
      return { healthy: true, message: `${provider.name} is healthy` }
    } catch (error) {
      return { 
        healthy: false, 
        message: `${provider.name} health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      }
    }
  }

  // Metrics and monitoring
  getMetrics(): StorageMetrics {
    return { ...this.metrics }
  }

  getDetailedMetrics(): {
    storage: StorageMetrics
    errorHandler: ReturnType<StorageErrorHandler['getErrorStats']>
    uptime: number
  } {
    return {
      storage: this.getMetrics(),
      errorHandler: this.errorHandler.getErrorStats(),
      uptime: Date.now() - this.startTime.getTime()
    }
  }

  resetMetrics(): void {
    this.metrics = this.initializeMetrics()
    this.errorHandler.resetStats()
  }

  // Provider management
  addFallbackProvider(provider: StorageProvider): void {
    this.fallbackProviders.push(provider)
    console.log(`➕ Added fallback provider: ${provider.name}`)
  }

  removeFallbackProvider(providerName: string): boolean {
    const index = this.fallbackProviders.findIndex(p => p.name === providerName)
    if (index !== -1) {
      this.fallbackProviders.splice(index, 1)
      console.log(`➖ Removed fallback provider: ${providerName}`)
      return true
    }
    return false
  }

  getFallbackProviders(): StorageProvider[] {
    return [...this.fallbackProviders]
  }

  // Private methods
  private initializeMetrics(): StorageMetrics {
    return {
      operations: {
        upload: { success: 0, failure: 0, avgDuration: 0 },
        download: { success: 0, failure: 0, avgDuration: 0 },
        delete: { success: 0, failure: 0, avgDuration: 0 },
        list: { success: 0, failure: 0, avgDuration: 0 }
      },
      errors: {
        total: 0,
        byType: {}
      },
      health: {
        isHealthy: true,
        lastCheck: new Date(),
        uptime: 0
      }
    }
  }

  private recordSuccess(operation: keyof StorageMetrics['operations'], duration: number): void {
    const opMetrics = this.metrics.operations[operation]
    const totalOps = opMetrics.success + opMetrics.failure
    
    opMetrics.success++
    opMetrics.avgDuration = (opMetrics.avgDuration * totalOps + duration) / (totalOps + 1)
  }

  private recordFailure(operation: keyof StorageMetrics['operations'], error: unknown, duration: number): void {
    const opMetrics = this.metrics.operations[operation]
    const totalOps = opMetrics.success + opMetrics.failure
    
    opMetrics.failure++
    opMetrics.avgDuration = (opMetrics.avgDuration * totalOps + duration) / (totalOps + 1)
    
    // Record error details
    this.metrics.errors.total++
    
    if (error instanceof StorageError) {
      const errorType = error.code
      this.metrics.errors.byType[errorType] = (this.metrics.errors.byType[errorType] || 0) + 1
      this.metrics.errors.lastError = {
        message: error.message,
        timestamp: new Date()
      }
    } else if (error instanceof Error) {
      this.metrics.errors.byType['UNKNOWN_ERROR'] = (this.metrics.errors.byType['UNKNOWN_ERROR'] || 0) + 1
      this.metrics.errors.lastError = {
        message: error.message,
        timestamp: new Date()
      }
    }
  }

  private startHealthChecks(): void {
    if (!this.config.healthCheck?.enabled) return
    
    const interval = this.config.healthCheck.interval || 30000 // 30 seconds
    
    this.healthCheckInterval = setInterval(async () => {
      try {
        await this.checkHealth()
      } catch (error) {
        console.error('Health check failed:', error)
      }
    }, interval)
  }

  private startMetricsCollection(): void {
    if (!this.config.monitoring?.enabled) return
    
    const interval = this.config.monitoring.metricsInterval || 60000 // 1 minute
    
    this.metricsInterval = setInterval(() => {
      this.metrics.health.uptime = Date.now() - this.startTime.getTime()
      
      // Log metrics periodically
      console.log('📊 Storage metrics:', {
        operations: this.metrics.operations,
        errors: this.metrics.errors.total,
        health: this.metrics.health.isHealthy,
        uptime: Math.round(this.metrics.health.uptime / 1000) + 's'
      })
    }, interval)
  }

  // Cleanup
  destroy(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
    }
    
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval)
    }
    
    console.log('🛡️ Resilient storage service destroyed')
  }
}