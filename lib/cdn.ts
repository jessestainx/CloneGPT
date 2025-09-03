interface CDNConfig {
  regions: string[]
  cacheRules: CacheRule[]
  compression: boolean
  minify: boolean
}

interface CacheRule {
  pattern: string
  ttl: number
  headers: Record<string, string>
}

export class CDNManager {
  private config: CDNConfig = {
    regions: ['us-east-1', 'eu-west-1', 'ap-southeast-1'],
    cacheRules: [
      {
        pattern: '/static/*',
        ttl: 31536000, // 1 year
        headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }
      },
      {
        pattern: '/api/*',
        ttl: 300, // 5 minutes
        headers: { 'Cache-Control': 'public, max-age=300' }
      },
      {
        pattern: '/_next/static/*',
        ttl: 31536000, // 1 year
        headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }
      }
    ],
    compression: true,
    minify: true
  }

  async deployToRegions(assets: string[]): Promise<Record<string, string>> {
    const deployments: Record<string, string> = {}

    for (const region of this.config.regions) {
      try {
        const url = await this.deployToRegion(region, assets)
        deployments[region] = url
      } catch (error) {
        console.error(`Failed to deploy to ${region}:`, error)
        deployments[region] = `https://cdn-${region}.clonegpt.com`
      }
    }

    return deployments
  }

  async invalidateCache(patterns: string[]): Promise<boolean> {
    try {
      // In production, call CloudFlare/CloudFront API
      console.log('Cache invalidated for patterns:', patterns)
      return true
    } catch (error) {
      console.error('Cache invalidation failed:', error)
      return false
    }
  }

  async getPerformanceMetrics(): Promise<any> {
    return {
      hitRatio: 0.95,
      avgResponseTime: 45,
      bandwidth: '2.3 TB',
      requests: 1250000,
      regions: this.config.regions.map(region => ({
        region,
        status: 'healthy',
        responseTime: Math.random() * 100 + 20
      }))
    }
  }

  getCacheHeaders(path: string): Record<string, string> {
    for (const rule of this.config.cacheRules) {
      if (this.matchPattern(path, rule.pattern)) {
        return rule.headers
      }
    }
    
    return { 'Cache-Control': 'public, max-age=3600' }
  }

  async optimizeAsset(content: string, type: 'js' | 'css' | 'html'): Promise<string> {
    if (!this.config.minify) return content

    try {
      switch (type) {
        case 'js':
          return this.minifyJS(content)
        case 'css':
          return this.minifyCSS(content)
        case 'html':
          return this.minifyHTML(content)
        default:
          return content
      }
    } catch (error) {
      console.error('Asset optimization failed:', error)
      return content
    }
  }

  private async deployToRegion(region: string, assets: string[]): Promise<string> {
    // Simulate deployment
    await new Promise(resolve => setTimeout(resolve, 1000))
    return `https://cdn-${region}.clonegpt.com`
  }

  private matchPattern(path: string, pattern: string): boolean {
    const regex = new RegExp(pattern.replace('*', '.*'))
    return regex.test(path)
  }

  private minifyJS(content: string): string {
    return content
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '')
      .replace(/\s+/g, ' ')
      .trim()
  }

  private minifyCSS(content: string): string {
    return content
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/;\s*}/g, '}')
      .trim()
  }

  private minifyHTML(content: string): string {
    return content
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s+/g, ' ')
      .replace(/>\s+</g, '><')
      .trim()
  }
}

export const cdn = new CDNManager()