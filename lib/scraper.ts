import { chromium, Browser, Page } from 'playwright'

interface ScrapedData {
  title: string
  description: string
  pricing: string[]
  features: string[]
  technologies: string[]
  screenshots: string[]
  metadata: {
    domain: string
    favicon: string
    ogImage: string
    keywords: string[]
  }
}

class WebScraper {
  private browser: Browser | null = null

  async initBrowser() {
    if (!this.browser) {
      this.browser = await chromium.launch({ 
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      })
    }
    return this.browser
  }

  async scrapeApp(url: string): Promise<ScrapedData> {
    try {
      const browser = await this.initBrowser()
      const page = await browser.newPage()
      
      await page.setExtraHTTPHeaders({
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      })
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      })

      await page.waitForTimeout(2000)
      
      const data = await page.evaluate(() => {
        const getText = (selector: string) => {
          const el = document.querySelector(selector)
          return el?.textContent?.trim() || ''
        }
        
        const getTexts = (selector: string) => {
          return Array.from(document.querySelectorAll(selector))
            .map(el => el.textContent?.trim() || '')
            .filter(text => text.length > 3)
        }
        
        return {
          title: document.title || '',
          description: getText('meta[name="description"]') || getText('meta[property="og:description"]') || '',
          pricing: getTexts('[class*="price"], [class*="cost"], [class*="plan"]').slice(0, 5),
          features: getTexts('li, .feature, [class*="feature"]').slice(0, 10),
          metadata: {
            domain: window.location.hostname,
            favicon: (document.querySelector('link[rel="icon"]') as HTMLLinkElement)?.href || '',
            ogImage: getText('meta[property="og:image"]'),
            keywords: getText('meta[name="keywords"]').split(',').map(k => k.trim())
          }
        }
      })
      
      const screenshot = await page.screenshot({ 
        fullPage: false,
        clip: { x: 0, y: 0, width: 1200, height: 800 }
      })
      
      await page.close()
      
      return {
        ...data,
        screenshots: [screenshot.toString('base64')],
        technologies: this.detectTechnologiesFromContent(data.title + ' ' + data.description)
      }
    } catch (error) {
      console.error('Scraping failed:', error)
      return this.generateMockData(url)
    }
  }

  private detectTechnologiesFromContent(content: string): string[] {
    const techKeywords = {
      'React': ['react', 'jsx', 'next.js'],
      'Vue': ['vue', 'nuxt'],
      'Angular': ['angular'],
      'Node.js': ['node', 'express'],
      'Python': ['python', 'django', 'flask'],
      'Ruby': ['ruby', 'rails'],
      'PHP': ['php', 'laravel'],
      'WordPress': ['wordpress', 'wp-'],
      'Shopify': ['shopify'],
      'Stripe': ['stripe', 'payment'],
      'AWS': ['aws', 'amazon web services'],
      'Google Cloud': ['google cloud', 'gcp'],
      'Vercel': ['vercel'],
      'Netlify': ['netlify']
    }
    
    const detected: string[] = []
    const lowerContent = content.toLowerCase()
    
    Object.entries(techKeywords).forEach(([tech, keywords]) => {
      if (keywords.some(keyword => lowerContent.includes(keyword))) {
        detected.push(tech)
      }
    })
    
    return detected.slice(0, 5)
  }

  private generateMockData(url: string): ScrapedData {
    const domain = new URL(url).hostname.replace('www.', '')
    const appName = domain.split('.')[0]
    
    return {
      title: `${appName.charAt(0).toUpperCase() + appName.slice(1)} - Mock Data`,
      description: `Mock description for ${appName}`,
      pricing: ['$9/month', '$29/month', '$99/month'],
      features: ['Feature 1', 'Feature 2', 'Feature 3'],
      technologies: ['React', 'Node.js', 'PostgreSQL'],
      screenshots: [],
      metadata: {
        domain,
        favicon: '',
        ogImage: '',
        keywords: [appName, 'saas', 'productivity']
      }
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close()
      this.browser = null
    }
  }
}

const webScraper = new WebScraper()

export async function scrapeWebsite(url: string): Promise<ScrapedData> {
  return await webScraper.scrapeApp(url)
}

export async function analyzeWebsite(url: string) {
  const data = await scrapeWebsite(url)
  return {
    title: data.title,
    description: data.description,
    features: data.features,
    technology: data.technologies[0] || 'Unknown'
  }
}

export { webScraper }