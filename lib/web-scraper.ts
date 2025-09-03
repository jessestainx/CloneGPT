import { chromium, Browser, Page } from 'playwright'
import { logger } from './logger'

export interface ScrapedData {
  title: string
  description: string
  features: string[]
  technologies: string[]
  pricing: PricingInfo[]
  screenshots: string[]
  metadata: PageMetadata
  performance: PerformanceMetrics
}

interface PricingInfo {
  plan: string
  price: string
  features: string[]
}

interface PageMetadata {
  metaTags: Record<string, string>
  structuredData: any[]
  socialTags: Record<string, string>
}

interface PerformanceMetrics {
  loadTime: number
  pageSize: number
  requests: number
  lighthouse?: {
    performance: number
    accessibility: number
    bestPractices: number
    seo: number
  }
}

export class WebScraper {
  private browser: Browser | null = null

  async initialize(): Promise<void> {
    try {
      this.browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      })
      logger.info('Web scraper initialized')
    } catch (error) {
      logger.error('Failed to initialize web scraper', error)
      throw error
    }
  }

  async scrapeApp(url: string): Promise<ScrapedData> {
    if (!this.browser) {
      await this.initialize()
    }

    const page = await this.browser!.newPage()
    
    try {
      logger.info('Starting to scrape app', { url })
      
      // Set user agent to avoid bot detection
      await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      })
      
      const startTime = Date.now()
      
      // Navigate to the page
      const response = await page.goto(url, { 
        waitUntil: 'networkidle',
        timeout: 30000 
      })
      
      if (!response || !response.ok()) {
        throw new Error(`Failed to load page: ${response?.status()}`)
      }

      // Extract basic information
      const title = await this.extractTitle(page)
      const description = await this.extractDescription(page)
      const features = await this.extractFeatures(page)
      const technologies = await this.detectTechnologies(page)
      const pricing = await this.extractPricing(page)
      const metadata = await this.extractMetadata(page)
      
      // Take screenshot
      const screenshots = await this.takeScreenshots(page)
      
      // Measure performance
      const loadTime = Date.now() - startTime
      const performance = await this.measurePerformance(page, loadTime)

      const scrapedData: ScrapedData = {
        title,
        description,
        features,
        technologies,
        pricing,
        screenshots,
        metadata,
        performance
      }

      logger.info('App scraping completed', { url, title })
      return scrapedData

    } catch (error) {
      logger.error('App scraping failed', { url, error })
      throw error
    } finally {
      await page.close()
    }
  }

  private async extractTitle(page: Page): Promise<string> {
    try {
      // Try multiple selectors for title
      const titleSelectors = [
        'h1',
        '[data-testid="hero-title"]',
        '.hero-title',
        '.main-title',
        'title'
      ]

      for (const selector of titleSelectors) {
        const element = await page.$(selector)
        if (element) {
          const text = await element.textContent()
          if (text && text.trim().length > 0) {
            return text.trim()
          }
        }
      }

      // Fallback to page title
      return await page.title()
    } catch (error) {
      logger.warn('Failed to extract title', error)
      return 'Unknown App'
    }
  }

  private async extractDescription(page: Page): Promise<string> {
    try {
      const descriptionSelectors = [
        '[name="description"]',
        '[property="og:description"]',
        '.hero-description',
        '.subtitle',
        'p:first-of-type'
      ]

      for (const selector of descriptionSelectors) {
        const element = await page.$(selector)
        if (element) {
          const content = selector.includes('[') 
            ? await element.getAttribute('content')
            : await element.textContent()
          
          if (content && content.trim().length > 0) {
            return content.trim()
          }
        }
      }

      return 'No description available'
    } catch (error) {
      logger.warn('Failed to extract description', error)
      return 'No description available'
    }
  }

  private async extractFeatures(page: Page): Promise<string[]> {
    try {
      const features: string[] = []
      
      // Look for feature lists
      const featureSelectors = [
        '.feature',
        '.features li',
        '[data-testid="feature"]',
        '.benefit',
        '.capability'
      ]

      for (const selector of featureSelectors) {
        const elements = await page.$$(selector)
        for (const element of elements) {
          const text = await element.textContent()
          if (text && text.trim().length > 0) {
            features.push(text.trim())
          }
        }
      }

      // Look for navigation items as features
      const navItems = await page.$$('nav a, .nav a, .menu a')
      for (const item of navItems) {
        const text = await item.textContent()
        if (text && text.trim().length > 0 && !text.includes('Login') && !text.includes('Sign')) {
          features.push(text.trim())
        }
      }

      return Array.from(new Set(features)).slice(0, 10) // Remove duplicates and limit
    } catch (error) {
      logger.warn('Failed to extract features', error)
      return []
    }
  }

  private async detectTechnologies(page: Page): Promise<string[]> {
    try {
      const technologies: string[] = []

      // Check for common frameworks and libraries
      const techChecks = [
        { name: 'React', check: () => page.evaluate(() => !!(window as any).React) },
        { name: 'Vue.js', check: () => page.evaluate(() => !!(window as any).Vue) },
        { name: 'Angular', check: () => page.evaluate(() => !!(window as any).ng) },
        { name: 'jQuery', check: () => page.evaluate(() => !!(window as any).jQuery) },
        { name: 'Next.js', check: () => page.evaluate(() => !!(window as any).__NEXT_DATA__) },
        { name: 'Nuxt.js', check: () => page.evaluate(() => !!(window as any).__NUXT__) }
      ]

      for (const tech of techChecks) {
        try {
          const detected = await tech.check()
          if (detected) {
            technologies.push(tech.name)
          }
        } catch (e) {
          // Ignore individual check failures
        }
      }

      // Check meta tags for generators
      const generator = await page.$eval('meta[name="generator"]', el => el.getAttribute('content')).catch(() => null)
      if (generator) {
        technologies.push(generator)
      }

      // Check for CSS frameworks
      const stylesheets = await page.$$eval('link[rel="stylesheet"]', links => 
        links.map(link => (link as HTMLLinkElement).href)
      )

      for (const href of stylesheets) {
        if (href.includes('bootstrap')) technologies.push('Bootstrap')
        if (href.includes('tailwind')) technologies.push('Tailwind CSS')
        if (href.includes('bulma')) technologies.push('Bulma')
      }

      return Array.from(new Set(technologies))
    } catch (error) {
      logger.warn('Failed to detect technologies', error)
      return []
    }
  }

  private async extractPricing(page: Page): Promise<PricingInfo[]> {
    try {
      const pricing: PricingInfo[] = []
      
      // Look for pricing sections
      const pricingSelectors = [
        '.pricing-card',
        '.price-card',
        '.plan',
        '[data-testid="pricing"]'
      ]

      for (const selector of pricingSelectors) {
        const elements = await page.$$(selector)
        
        for (const element of elements) {
          try {
            const planName = await element.$eval('h3, .plan-name, .title', el => el.textContent?.trim()).catch(() => 'Unknown Plan')
            const price = await element.$eval('.price, .cost, [class*="price"]', el => el.textContent?.trim()).catch(() => 'Contact for pricing')
            
            const featureElements = await element.$$('li, .feature')
            const features = []
            
            for (const featureEl of featureElements) {
              const featureText = await featureEl.textContent()
              if (featureText?.trim()) {
                features.push(featureText.trim())
              }
            }

            pricing.push({
              plan: planName || 'Unknown Plan',
              price: price || 'Contact for pricing',
              features: features.slice(0, 5) // Limit features per plan
            })
          } catch (e) {
            // Skip this pricing card if extraction fails
          }
        }
      }

      return pricing.slice(0, 4) // Limit to 4 plans
    } catch (error) {
      logger.warn('Failed to extract pricing', error)
      return []
    }
  }

  private async extractMetadata(page: Page): Promise<PageMetadata> {
    try {
      // Extract meta tags
      const metaTags = await page.evaluate(() => {
        const tags: Record<string, string> = {}
        const metaElements = document.querySelectorAll('meta')
        
        metaElements.forEach(meta => {
          const name = meta.getAttribute('name') || meta.getAttribute('property')
          const content = meta.getAttribute('content')
          
          if (name && content) {
            tags[name] = content
          }
        })
        
        return tags
      })

      // Extract structured data
      const structuredData = await page.evaluate(() => {
        const scripts = document.querySelectorAll('script[type="application/ld+json"]')
        const data: any[] = []
        
        scripts.forEach(script => {
          try {
            const json = JSON.parse(script.textContent || '')
            data.push(json)
          } catch (e) {
            // Ignore invalid JSON
          }
        })
        
        return data
      })

      // Extract social tags
      const socialTags: Record<string, string> = {}
      const socialSelectors = [
        'og:title', 'og:description', 'og:image', 'og:url',
        'twitter:title', 'twitter:description', 'twitter:image'
      ]

      for (const selector of socialSelectors) {
        const content = await page.$eval(`meta[property="${selector}"], meta[name="${selector}"]`, 
          el => el.getAttribute('content')
        ).catch(() => null)
        
        if (content) {
          socialTags[selector] = content
        }
      }

      return {
        metaTags,
        structuredData,
        socialTags
      }
    } catch (error) {
      logger.warn('Failed to extract metadata', error)
      return {
        metaTags: {},
        structuredData: [],
        socialTags: {}
      }
    }
  }

  private async takeScreenshots(page: Page): Promise<string[]> {
    try {
      // Take full page screenshot
      const screenshot = await page.screenshot({ 
        fullPage: true,
        type: 'png'
      })
      
      // Convert to base64 for storage
      const base64 = screenshot.toString('base64')
      
      return [`data:image/png;base64,${base64}`]
    } catch (error) {
      logger.warn('Failed to take screenshots', error)
      return []
    }
  }

  private async measurePerformance(page: Page, loadTime: number): Promise<PerformanceMetrics> {
    try {
      // Get basic performance metrics
      const performanceMetrics = await page.evaluate(() => {
        const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
        const resources = performance.getEntriesByType('resource')
        
        return {
          requests: resources.length,
          transferSize: resources.reduce((sum, resource: any) => sum + (resource.transferSize || 0), 0)
        }
      })

      return {
        loadTime,
        pageSize: performanceMetrics.transferSize,
        requests: performanceMetrics.requests
      }
    } catch (error) {
      logger.warn('Failed to measure performance', error)
      return {
        loadTime,
        pageSize: 0,
        requests: 0
      }
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close()
      this.browser = null
      logger.info('Web scraper closed')
    }
  }
}

// Singleton instance
let scraperInstance: WebScraper | null = null

export function getWebScraper(): WebScraper {
  if (!scraperInstance) {
    scraperInstance = new WebScraper()
  }
  return scraperInstance
}