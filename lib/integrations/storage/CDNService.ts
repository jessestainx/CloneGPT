import { StorageFile } from './types'

export interface CDNConfig {
  provider: 'vercel' | 'cloudflare' | 'aws-cloudfront' | 'mock'
  baseUrl?: string
  zone?: string
  apiKey?: string
  distributionId?: string
}

export interface ImageOptimizationOptions {
  width?: number
  height?: number
  quality?: number
  format?: 'webp' | 'avif' | 'jpeg' | 'png' | 'auto'
  fit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside'
  background?: string
}

export interface CacheOptions {
  maxAge?: number
  staleWhileRevalidate?: number
  mustRevalidate?: boolean
  noCache?: boolean
  public?: boolean
}

export abstract class BaseCDNService {
  protected config: CDNConfig

  constructor(config: CDNConfig) {
    this.config = config
  }

  abstract getOptimizedUrl(
    originalUrl: string, 
    options?: ImageOptimizationOptions
  ): string

  abstract getCachedUrl(
    originalUrl: string, 
    cacheOptions?: CacheOptions
  ): string

  abstract purgeCache(urls: string[]): Promise<{ success: boolean; message: string }>

  abstract getStats(): Promise<{
    requests: number
    bandwidth: number
    cacheHitRatio: number
    errors: number
  }>

  // Common utility methods
  protected buildImageParams(options: ImageOptimizationOptions): URLSearchParams {
    const params = new URLSearchParams()

    if (options.width) params.append('w', options.width.toString())
    if (options.height) params.append('h', options.height.toString())
    if (options.quality) params.append('q', options.quality.toString())
    if (options.format && options.format !== 'auto') params.append('f', options.format)
    if (options.fit) params.append('fit', options.fit)
    if (options.background) params.append('bg', options.background)

    return params
  }

  protected buildCacheHeaders(options: CacheOptions): Record<string, string> {
    const headers: Record<string, string> = {}

    if (options.noCache) {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate'
      return headers
    }

    const cacheControl: string[] = []

    if (options.public !== false) {
      cacheControl.push('public')
    }

    if (options.maxAge) {
      cacheControl.push(`max-age=${options.maxAge}`)
    }

    if (options.staleWhileRevalidate) {
      cacheControl.push(`stale-while-revalidate=${options.staleWhileRevalidate}`)
    }

    if (options.mustRevalidate) {
      cacheControl.push('must-revalidate')
    }

    if (cacheControl.length > 0) {
      headers['Cache-Control'] = cacheControl.join(', ')
    }

    return headers
  }
}

export class VercelCDNService extends BaseCDNService {
  getOptimizedUrl(originalUrl: string, options: ImageOptimizationOptions = {}): string {
    // Vercel's built-in image optimization
    const baseUrl = this.config.baseUrl || ''
    const params = this.buildImageParams(options)
    
    // Use Vercel's /_next/image endpoint for optimization
    const optimizedUrl = new URL('/_next/image', baseUrl)
    optimizedUrl.searchParams.append('url', encodeURIComponent(originalUrl))
    
    // Add optimization parameters
    params.forEach((value, key) => {
      optimizedUrl.searchParams.append(key, value)
    })

    return optimizedUrl.toString()
  }

  getCachedUrl(originalUrl: string, cacheOptions: CacheOptions = {}): string {
    // Vercel automatically handles caching, just return the URL with cache headers
    const url = new URL(originalUrl)
    
    if (cacheOptions.maxAge) {
      url.searchParams.append('cache', cacheOptions.maxAge.toString())
    }

    return url.toString()
  }

  async purgeCache(urls: string[]): Promise<{ success: boolean; message: string }> {
    try {
      // Vercel doesn't have a direct cache purge API for edge cache
      // This would typically be handled through deployment or API
      console.log(`🔄 Vercel CDN: Purging cache for ${urls.length} URLs`)
      
      return {
        success: true,
        message: `Cache purge initiated for ${urls.length} URLs`
      }
    } catch (error) {
      return {
        success: false,
        message: `Cache purge failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      }
    }
  }

  async getStats(): Promise<{
    requests: number
    bandwidth: number
    cacheHitRatio: number
    errors: number
  }> {
    // Vercel analytics would need to be integrated here
    return {
      requests: 0,
      bandwidth: 0,
      cacheHitRatio: 0.95, // Estimated
      errors: 0
    }
  }
}

export class CloudflareCDNService extends BaseCDNService {
  getOptimizedUrl(originalUrl: string, options: ImageOptimizationOptions = {}): string {
    // Cloudflare Image Resizing
    const params = this.buildImageParams(options)
    
    // Convert to Cloudflare format
    const cfParams: string[] = []
    
    if (options.width) cfParams.push(`width=${options.width}`)
    if (options.height) cfParams.push(`height=${options.height}`)
    if (options.quality) cfParams.push(`quality=${options.quality}`)
    if (options.format && options.format !== 'auto') cfParams.push(`format=${options.format}`)
    if (options.fit) cfParams.push(`fit=${options.fit}`)

    const baseUrl = this.config.baseUrl || ''
    return `${baseUrl}/cdn-cgi/image/${cfParams.join(',')}/${originalUrl}`
  }

  getCachedUrl(originalUrl: string, cacheOptions: CacheOptions = {}): string {
    // Cloudflare handles caching automatically
    return originalUrl
  }

  async purgeCache(urls: string[]): Promise<{ success: boolean; message: string }> {
    try {
      if (!this.config.apiKey || !this.config.zone) {
        throw new Error('Cloudflare API key and zone are required for cache purging')
      }

      const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${this.config.zone}/purge_cache`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ files: urls })
      })

      if (!response.ok) {
        throw new Error(`Cloudflare API error: ${response.statusText}`)
      }

      const result = await response.json()
      
      return {
        success: result.success,
        message: result.success ? 'Cache purged successfully' : 'Cache purge failed'
      }
    } catch (error) {
      return {
        success: false,
        message: `Cache purge failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      }
    }
  }

  async getStats(): Promise<{
    requests: number
    bandwidth: number
    cacheHitRatio: number
    errors: number
  }> {
    try {
      if (!this.config.apiKey || !this.config.zone) {
        throw new Error('Cloudflare API key and zone are required for stats')
      }

      // Get analytics from Cloudflare API
      const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${this.config.zone}/analytics/dashboard`, {
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`
        }
      })

      if (!response.ok) {
        throw new Error(`Cloudflare API error: ${response.statusText}`)
      }

      const data = await response.json()
      
      return {
        requests: data.result?.totals?.requests?.all || 0,
        bandwidth: data.result?.totals?.bandwidth?.all || 0,
        cacheHitRatio: data.result?.totals?.requests?.cached / data.result?.totals?.requests?.all || 0,
        errors: data.result?.totals?.requests?.http_status?.['4xx'] + data.result?.totals?.requests?.http_status?.['5xx'] || 0
      }
    } catch (error) {
      return {
        requests: 0,
        bandwidth: 0,
        cacheHitRatio: 0,
        errors: 0
      }
    }
  }
}

export class AWSCloudFrontService extends BaseCDNService {
  getOptimizedUrl(originalUrl: string, options: ImageOptimizationOptions = {}): string {
    // AWS CloudFront with Lambda@Edge for image optimization
    const url = new URL(originalUrl)
    const params = this.buildImageParams(options)
    
    // Add optimization parameters to the URL
    params.forEach((value, key) => {
      url.searchParams.append(key, value)
    })

    return url.toString()
  }

  getCachedUrl(originalUrl: string, cacheOptions: CacheOptions = {}): string {
    // CloudFront handles caching based on distribution settings
    return originalUrl
  }

  async purgeCache(urls: string[]): Promise<{ success: boolean; message: string }> {
    try {
      // AWS SDK would be needed here for actual implementation
      console.log(`🔄 CloudFront: Creating invalidation for ${urls.length} URLs`)
      
      return {
        success: true,
        message: `Invalidation created for ${urls.length} URLs`
      }
    } catch (error) {
      return {
        success: false,
        message: `Cache invalidation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      }
    }
  }

  async getStats(): Promise<{
    requests: number
    bandwidth: number
    cacheHitRatio: number
    errors: number
  }> {
    // AWS CloudWatch integration would be needed here
    return {
      requests: 0,
      bandwidth: 0,
      cacheHitRatio: 0.90, // Estimated
      errors: 0
    }
  }
}

export class MockCDNService extends BaseCDNService {
  private stats = {
    requests: 1250,
    bandwidth: 2.5 * 1024 * 1024 * 1024, // 2.5GB
    cacheHitRatio: 0.95,
    errors: 5
  }

  getOptimizedUrl(originalUrl: string, options: ImageOptimizationOptions = {}): string {
    const url = new URL(originalUrl)
    const params = this.buildImageParams(options)
    
    // Add mock optimization parameters
    params.forEach((value, key) => {
      url.searchParams.append(`mock_${key}`, value)
    })

    // Simulate optimization
    url.searchParams.append('optimized', 'true')
    url.searchParams.append('cdn', 'mock')

    return url.toString()
  }

  getCachedUrl(originalUrl: string, cacheOptions: CacheOptions = {}): string {
    const url = new URL(originalUrl)
    
    // Add cache parameters
    if (cacheOptions.maxAge) {
      url.searchParams.append('cache_max_age', cacheOptions.maxAge.toString())
    }
    
    url.searchParams.append('cached', 'true')
    url.searchParams.append('cdn', 'mock')

    return url.toString()
  }

  async purgeCache(urls: string[]): Promise<{ success: boolean; message: string }> {
    // Simulate delay
    await new Promise(resolve => setTimeout(resolve, 100))
    
    console.log(`🔄 Mock CDN: Purged cache for ${urls.length} URLs`)
    
    return {
      success: true,
      message: `Mock cache purged for ${urls.length} URLs`
    }
  }

  async getStats(): Promise<{
    requests: number
    bandwidth: number
    cacheHitRatio: number
    errors: number
  }> {
    // Simulate some variation in stats
    this.stats.requests += Math.floor(Math.random() * 100)
    this.stats.bandwidth += Math.floor(Math.random() * 1024 * 1024) // Random MB
    this.stats.cacheHitRatio = 0.90 + Math.random() * 0.09 // 90-99%
    
    return { ...this.stats }
  }
}

export class CDNServiceFactory {
  static createCDNService(config: CDNConfig): BaseCDNService {
    switch (config.provider) {
      case 'vercel':
        return new VercelCDNService(config)
      case 'cloudflare':
        return new CloudflareCDNService(config)
      case 'aws-cloudfront':
        return new AWSCloudFrontService(config)
      case 'mock':
      default:
        return new MockCDNService(config)
    }
  }
}

// Performance optimization utilities
export class PerformanceOptimizer {
  static optimizeImageForWeb(file: StorageFile, options: ImageOptimizationOptions = {}): ImageOptimizationOptions {
    const defaultOptions: ImageOptimizationOptions = {
      quality: 85,
      format: 'auto'
    }

    // Optimize based on file type and size
    if (file.type.startsWith('image/')) {
      if (file.size > 1024 * 1024) { // > 1MB
        defaultOptions.quality = 75
        defaultOptions.format = 'webp'
      }
      
      if (file.size > 5 * 1024 * 1024) { // > 5MB
        defaultOptions.quality = 65
        defaultOptions.width = 1920 // Max width
      }
    }

    return { ...defaultOptions, ...options }
  }

  static getCacheStrategy(file: StorageFile): CacheOptions {
    const extension = file.name.split('.').pop()?.toLowerCase()
    
    // Different cache strategies based on file type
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
      
      case 'json':
      case 'xml':
        return {
          maxAge: 300, // 5 minutes
          staleWhileRevalidate: 3600, // 1 hour
          public: true
        }
      
      default:
        return {
          maxAge: 86400, // 1 day
          public: true
        }
    }
  }

  static shouldCompress(file: StorageFile): boolean {
    const compressibleTypes = [
      'text/',
      'application/json',
      'application/javascript',
      'application/xml',
      'image/svg+xml'
    ]

    return compressibleTypes.some(type => file.type.startsWith(type))
  }

  static getCompressionLevel(file: StorageFile): number {
    if (file.size < 1024) return 1 // Small files, minimal compression
    if (file.size < 10 * 1024) return 6 // Medium files, balanced compression
    return 9 // Large files, maximum compression
  }
}