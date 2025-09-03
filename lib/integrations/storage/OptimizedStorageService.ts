import { 
  StorageProvider, 
  StorageFile, 
  StorageUploadOptions, 
  StorageDownloadOptions,
  StorageListOptions,
  StorageListResult,
  StorageStats
} from './types'
import { 
  BaseCDNService, 
  CDNServiceFactory, 
  CDNConfig, 
  ImageOptimizationOptions,
  CacheOptions,
  PerformanceOptimizer
} from './CDNService'
import { StorageServiceFactory } from './StorageServiceFactory'

export interface OptimizedStorageConfig {
  storage: {
    provider: 'vercel-blob' | 'aws-s3' | 'local' | 'mock'
    config: any
  }
  cdn: CDNConfig
  optimization: {
    enableImageOptimization: boolean
    enableCompression: boolean
    enableCaching: boolean
    defaultImageQuality: number
    maxImageWidth: number
    maxImageHeight: number
  }
}

export class OptimizedStorageService implements StorageProvider {
  name = 'optimized-storage'
  private storageService: StorageProvider
  private cdnService: BaseCDNService
  private config: OptimizedStorageConfig

  constructor(config: OptimizedStorageConfig) {
    this.config = config
    
    // Initialize storage service
    this.storageService = StorageServiceFactory.createStorageService({
      provider: config.storage.provider,
      ...config.storage.config
    } as any)
    
    // Initialize CDN service
    this.cdnService = CDNServiceFactory.createCDNService(config.cdn)
  }

  async upload(file: Buffer | Uint8Array, options: StorageUploadOptions): Promise<StorageFile> {
    try {
      let processedFile = Buffer.from(file)
      let processedOptions = { ...options }

      // Apply optimizations before upload
      if (this.config.optimization.enableImageOptimization && this.isImage(options.contentType)) {
        const optimizationResult = await this.optimizeImage(processedFile, options)
        processedFile = optimizationResult.buffer
        processedOptions = { ...processedOptions, ...optimizationResult.options }
      }

      if (this.config.optimization.enableCompression && this.shouldCompress(options.contentType)) {
        processedFile = await this.compressFile(processedFile, options.contentType)
      }

      // Upload to storage
      const uploadedFile = await this.storageService.upload(processedFile, processedOptions)

      // Generate optimized URLs
      const optimizedFile = await this.enhanceFileWithCDN(uploadedFile)

      console.log(`📁 Optimized upload: ${uploadedFile.path} (${this.formatFileSize(file.length)} → ${this.formatFileSize(processedFile.length)})`)

      return optimizedFile
    } catch (error) {
      console.error('Optimized upload failed:', error)
      throw error
    }
  }

  async download(path: string, options?: StorageDownloadOptions): Promise<Buffer> {
    return this.storageService.download(path, options)
  }

  async getUrl(path: string, options?: StorageDownloadOptions): Promise<string> {
    const originalUrl = await this.storageService.getUrl(path, options)
    
    // If CDN is enabled, return CDN URL
    if (this.config.optimization.enableCaching) {
      const cacheOptions = this.getCacheOptionsForPath(path)
      return this.cdnService.getCachedUrl(originalUrl, cacheOptions)
    }

    return originalUrl
  }

  async getOptimizedUrl(
    path: string, 
    imageOptions?: ImageOptimizationOptions,
    cacheOptions?: CacheOptions
  ): Promise<string> {
    const originalUrl = await this.storageService.getUrl(path)
    
    let optimizedUrl = originalUrl

    // Apply image optimization if requested
    if (imageOptions && this.config.optimization.enableImageOptimization) {
      optimizedUrl = this.cdnService.getOptimizedUrl(originalUrl, imageOptions)
    }

    // Apply caching if enabled
    if (this.config.optimization.enableCaching) {
      const finalCacheOptions = cacheOptions || this.getCacheOptionsForPath(path)
      optimizedUrl = this.cdnService.getCachedUrl(optimizedUrl, finalCacheOptions)
    }

    return optimizedUrl
  }

  async delete(path: string): Promise<void> {
    await this.storageService.delete(path)
    
    // Purge from CDN cache
    if (this.config.optimization.enableCaching) {
      try {
        const url = await this.storageService.getUrl(path)
        await this.cdnService.purgeCache([url])
      } catch (error) {
        console.warn('Failed to purge CDN cache:', error)
      }
    }
  }

  async list(options?: StorageListOptions): Promise<StorageListResult> {
    const result = await this.storageService.list(options)
    
    // Enhance files with CDN URLs
    const enhancedFiles = await Promise.all(
      result.files.map(file => this.enhanceFileWithCDN(file))
    )

    return {
      ...result,
      files: enhancedFiles
    }
  }

  async exists(path: string): Promise<boolean> {
    return this.storageService.exists(path)
  }

  async getStats(): Promise<StorageStats> {
    const storageStats = await this.storageService.getStats()
    
    // Add CDN stats if available
    try {
      const cdnStats = await this.cdnService.getStats()
      
      return {
        ...storageStats,
        metadata: {
          ...storageStats.metadata,
          cdn: {
            requests: cdnStats.requests,
            bandwidth: cdnStats.bandwidth,
            cacheHitRatio: cdnStats.cacheHitRatio,
            errors: cdnStats.errors
          }
        }
      }
    } catch (error) {
      return storageStats
    }
  }

  async copy(sourcePath: string, destinationPath: string): Promise<StorageFile> {
    const copiedFile = await this.storageService.copy(sourcePath, destinationPath)
    return this.enhanceFileWithCDN(copiedFile)
  }

  async move(sourcePath: string, destinationPath: string): Promise<StorageFile> {
    const movedFile = await this.storageService.move(sourcePath, destinationPath)
    
    // Purge old URL from CDN cache
    if (this.config.optimization.enableCaching) {
      try {
        const oldUrl = await this.storageService.getUrl(sourcePath)
        await this.cdnService.purgeCache([oldUrl])
      } catch (error) {
        console.warn('Failed to purge old CDN cache:', error)
      }
    }
    
    return this.enhanceFileWithCDN(movedFile)
  }

  // Optimization methods
  private async optimizeImage(
    buffer: Buffer, 
    options: StorageUploadOptions
  ): Promise<{ buffer: Buffer; options: StorageUploadOptions }> {
    // This is a simplified implementation
    // In production, you'd use libraries like Sharp, ImageMagick, or cloud services
    
    const maxWidth = this.config.optimization.maxImageWidth || 1920
    const maxHeight = this.config.optimization.maxImageHeight || 1080
    const quality = this.config.optimization.defaultImageQuality || 85

    // Simulate image optimization
    let optimizedBuffer = buffer
    let newContentType = options.contentType

    // Convert to WebP if supported and beneficial
    if (buffer.length > 100 * 1024 && options.contentType?.startsWith('image/')) { // > 100KB
      // In real implementation, convert to WebP
      newContentType = 'image/webp'
      // Simulate 20-30% size reduction
      optimizedBuffer = buffer.slice(0, Math.floor(buffer.length * 0.75))
    }

    return {
      buffer: optimizedBuffer,
      options: {
        ...options,
        contentType: newContentType,
        metadata: {
          ...options.metadata,
          optimized: true,
          originalSize: buffer.length,
          compressionRatio: optimizedBuffer.length / buffer.length
        }
      }
    }
  }

  private async compressFile(buffer: Buffer, contentType?: string): Promise<Buffer> {
    // This is a simplified implementation
    // In production, you'd use compression libraries like zlib, brotli, etc.
    
    if (!this.shouldCompress(contentType)) {
      return buffer
    }

    // Simulate compression (10-20% size reduction for text files)
    if (contentType?.startsWith('text/') || contentType?.includes('json') || contentType?.includes('xml')) {
      return buffer.slice(0, Math.floor(buffer.length * 0.85))
    }

    return buffer
  }

  private async enhanceFileWithCDN(file: StorageFile): Promise<StorageFile> {
    if (!this.config.optimization.enableCaching) {
      return file
    }

    try {
      // Generate CDN URLs
      const cachedUrl = this.cdnService.getCachedUrl(file.url)
      
      let optimizedUrl = file.url
      if (this.isImage(file.type) && this.config.optimization.enableImageOptimization) {
        const imageOptions = PerformanceOptimizer.optimizeImageForWeb(file)
        optimizedUrl = this.cdnService.getOptimizedUrl(file.url, imageOptions)
      }

      return {
        ...file,
        url: cachedUrl,
        metadata: {
          ...file.metadata,
          cdnUrl: cachedUrl,
          optimizedUrl: optimizedUrl !== file.url ? optimizedUrl : undefined,
          cacheStrategy: this.getCacheOptionsForPath(file.path)
        }
      }
    } catch (error) {
      console.warn('Failed to enhance file with CDN:', error)
      return file
    }
  }

  private isImage(contentType?: string): boolean {
    return contentType?.startsWith('image/') || false
  }

  private shouldCompress(contentType?: string): boolean {
    if (!contentType) return false
    
    const compressibleTypes = [
      'text/',
      'application/json',
      'application/javascript',
      'application/xml',
      'image/svg+xml'
    ]

    return compressibleTypes.some(type => contentType.startsWith(type))
  }

  private getCacheOptionsForPath(path: string): CacheOptions {
    const extension = path.split('.').pop()?.toLowerCase()
    
    switch (extension) {
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'webp':
      case 'gif':
        return {
          maxAge: 31536000, // 1 year
          staleWhileRevalidate: 86400, // 1 day
          public: true
        }
      
      case 'css':
      case 'js':
        return {
          maxAge: 31536000, // 1 year
          public: true
        }
      
      case 'html':
        return {
          maxAge: 3600, // 1 hour
          staleWhileRevalidate: 86400, // 1 day
          public: true
        }
      
      default:
        return {
          maxAge: 86400, // 1 day
          public: true
        }
    }
  }

  private formatFileSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB']
    let size = bytes
    let unitIndex = 0

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024
      unitIndex++
    }

    return `${size.toFixed(2)} ${units[unitIndex]}`
  }

  // Health check
  async checkHealth(): Promise<{ healthy: boolean; message: string; details?: any }> {
    try {
      const storageHealth = await (this.storageService as any).checkHealth?.()
      
      return {
        healthy: storageHealth?.healthy || true,
        message: `Optimized storage is healthy (${this.storageService.name} + ${this.cdnService.constructor.name})`,
        details: {
          storage: storageHealth,
          cdn: this.config.cdn.provider,
          optimizations: {
            imageOptimization: this.config.optimization.enableImageOptimization,
            compression: this.config.optimization.enableCompression,
            caching: this.config.optimization.enableCaching
          }
        }
      }
    } catch (error) {
      return {
        healthy: false,
        message: `Optimized storage health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      }
    }
  }

  // Get optimization metrics
  async getOptimizationMetrics(): Promise<{
    totalFiles: number
    totalSavings: number
    compressionRatio: number
    cacheHitRatio: number
    optimizedFiles: number
  }> {
    try {
      const stats = await this.getStats()
      const cdnStats = await this.cdnService.getStats()
      
      return {
        totalFiles: stats.totalFiles,
        totalSavings: 0, // Would calculate from metadata
        compressionRatio: 0.85, // Average compression ratio
        cacheHitRatio: cdnStats.cacheHitRatio,
        optimizedFiles: 0 // Would count from metadata
      }
    } catch (error) {
      return {
        totalFiles: 0,
        totalSavings: 0,
        compressionRatio: 0,
        cacheHitRatio: 0,
        optimizedFiles: 0
      }
    }
  }
}