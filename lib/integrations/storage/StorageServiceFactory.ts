import { StorageProvider, StorageConfig, StorageProviderType } from './types'
import { VercelBlobService } from './VercelBlobService'
import { AWSS3Service } from './AWSS3Service'
import { LocalStorageService } from './LocalStorageService'
import { StorageMockService } from './StorageMockService'
import { ResilientStorageService } from './ResilientStorageService'
import { getConfig } from '@/lib/config'

export class StorageServiceFactory {
  private static instance: StorageProvider | null = null
  private static currentProvider: StorageProviderType | null = null

  static getStorageService(resilient = true): StorageProvider {
    const config = getConfig()
    const storageConfig = config.storage

    // Return existing instance if provider hasn't changed
    if (this.instance && this.currentProvider === storageConfig.provider) {
      return this.instance
    }

    // Create new instance based on provider
    this.currentProvider = storageConfig.provider
    
    if (resilient) {
      this.instance = this.createResilientStorageService(storageConfig)
    } else {
      this.instance = this.createStorageService(storageConfig)
    }

    return this.instance
  }

  static createStorageService(config: StorageConfig): StorageProvider {
    switch (config.provider) {
      case 'vercel-blob':
        if (!config.vercelBlob?.token) {
          console.warn('⚠️ Vercel Blob token not configured, falling back to mock storage')
          return new StorageMockService({ enabled: true })
        }
        return new VercelBlobService(config.vercelBlob)

      case 'aws-s3':
        if (!config.awsS3?.accessKeyId || !config.awsS3?.secretAccessKey || !config.awsS3?.bucket) {
          console.warn('⚠️ AWS S3 credentials not configured, falling back to mock storage')
          return new StorageMockService({ enabled: true })
        }
        return new AWSS3Service(config.awsS3)

      case 'local':
        if (!config.local?.basePath || !config.local?.baseUrl) {
          console.warn('⚠️ Local storage configuration incomplete, falling back to mock storage')
          return new StorageMockService({ enabled: true })
        }
        return new LocalStorageService(config.local)

      case 'mock':
      default:
        return new StorageMockService(config.mock || { enabled: true })
    }
  }

  private static createResilientStorageService(config: StorageConfig): ResilientStorageService {
    const primaryProvider = this.createStorageService(config)
    
    // Create fallback providers
    const fallbackProviders: StorageProvider[] = []
    
    // Always add mock as ultimate fallback
    if (config.provider !== 'mock') {
      fallbackProviders.push(new StorageMockService({ enabled: true }))
    }
    
    // Add local storage as fallback if not primary and configured
    if (config.provider !== 'local' && config.local?.basePath) {
      try {
        fallbackProviders.unshift(new LocalStorageService(config.local))
      } catch (error) {
        console.warn('Failed to create local storage fallback:', error)
      }
    }
    
    return new ResilientStorageService({
      primaryProvider,
      fallbackProviders,
      healthCheck: {
        enabled: true,
        interval: 30000, // 30 seconds
        timeout: 5000    // 5 seconds
      },
      monitoring: {
        enabled: true,
        metricsInterval: 60000 // 1 minute
      }
    })
  }

  static async testStorageService(provider: StorageProviderType, config: any): Promise<{
    success: boolean
    message: string
    details?: any
  }> {
    try {
      let service: StorageProvider

      switch (provider) {
        case 'vercel-blob':
          service = new VercelBlobService(config)
          break
        case 'aws-s3':
          service = new AWSS3Service(config)
          break
        case 'local':
          service = new LocalStorageService(config)
          break
        case 'mock':
          service = new StorageMockService(config)
          break
        default:
          throw new Error(`Unknown storage provider: ${provider}`)
      }

      const healthCheck = await service.checkHealth()
      
      return {
        success: healthCheck.healthy,
        message: healthCheck.message,
        details: healthCheck.details
      }
    } catch (error) {
      return {
        success: false,
        message: `Storage test failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      }
    }
  }

  static getAvailableProviders(): { provider: StorageProviderType; name: string; description: string }[] {
    return [
      {
        provider: 'vercel-blob',
        name: 'Vercel Blob',
        description: 'Vercel\'s managed blob storage service'
      },
      {
        provider: 'aws-s3',
        name: 'AWS S3',
        description: 'Amazon S3 cloud storage service'
      },
      {
        provider: 'local',
        name: 'Local Storage',
        description: 'Local file system storage (development only)'
      },
      {
        provider: 'mock',
        name: 'Mock Storage',
        description: 'In-memory mock storage for testing'
      }
    ]
  }

  static async getStorageMetrics(): Promise<{
    provider: string
    healthy: boolean
    metrics: Record<string, any>
  }> {
    try {
      const service = this.getStorageService()
      const healthCheck = await service.checkHealth()
      const metrics = await service.getMetrics()

      return {
        provider: service.name,
        healthy: healthCheck.healthy,
        metrics
      }
    } catch (error) {
      return {
        provider: 'unknown',
        healthy: false,
        metrics: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  }

  static resetInstance(): void {
    this.instance = null
    this.currentProvider = null
  }
}

// Export singleton instance
export const storageService = StorageServiceFactory.getStorageService()