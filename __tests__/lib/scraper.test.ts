import { scrapeWebsite, analyzeWebsite, webScraper } from '../../lib/scraper'
import { chromium } from 'playwright'

// Mock playwright
jest.mock('playwright', () => ({
  chromium: {
    launch: jest.fn()
  }
}))

const mockChromium = chromium as jest.Mocked<typeof chromium>

describe('Scraper Service', () => {
  let mockBrowser: any
  let mockPage: any

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks()

    // Setup mock page
    mockPage = {
      setExtraHTTPHeaders: jest.fn().mockResolvedValue(undefined),
      goto: jest.fn().mockResolvedValue(undefined),
      waitForTimeout: jest.fn().mockResolvedValue(undefined),
      evaluate: jest.fn(),
      screenshot: jest.fn().mockResolvedValue(Buffer.from('mock-screenshot')),
      close: jest.fn().mockResolvedValue(undefined)
    }

    // Setup mock browser
    mockBrowser = {
      newPage: jest.fn().mockResolvedValue(mockPage),
      close: jest.fn().mockResolvedValue(undefined)
    }

    // Setup chromium mock
    mockChromium.launch.mockResolvedValue(mockBrowser)
  })

  afterEach(async () => {
    await webScraper.close()
  })

  describe('scrapeWebsite', () => {
    it('should successfully scrape a website', async () => {
      const mockEvaluateResult = {
        title: 'Test App',
        description: 'A test application',
        pricing: ['$10/month', '$50/month'],
        features: ['Feature 1', 'Feature 2', 'Feature 3'],
        metadata: {
          domain: 'testapp.com',
          favicon: 'https://testapp.com/favicon.ico',
          ogImage: 'https://testapp.com/og-image.jpg',
          keywords: ['test', 'app', 'saas']
        }
      }

      mockPage.evaluate.mockResolvedValue(mockEvaluateResult)

      const result = await scrapeWebsite('https://testapp.com')

      expect(mockChromium.launch).toHaveBeenCalledWith({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      })
      expect(mockPage.goto).toHaveBeenCalledWith('https://testapp.com', {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      })
      expect(mockPage.evaluate).toHaveBeenCalled()
      expect(mockPage.screenshot).toHaveBeenCalledWith({
        fullPage: false,
        clip: { x: 0, y: 0, width: 1200, height: 800 }
      })

      expect(result).toEqual({
        title: 'Test App',
        description: 'A test application',
        pricing: ['$10/month', '$50/month'],
        features: ['Feature 1', 'Feature 2', 'Feature 3'],
        technologies: expect.any(Array),
        screenshots: [expect.any(String)],
        metadata: {
          domain: 'testapp.com',
          favicon: 'https://testapp.com/favicon.ico',
          ogImage: 'https://testapp.com/og-image.jpg',
          keywords: ['test', 'app', 'saas']
        }
      })
    })

    it('should handle scraping errors and return mock data', async () => {
      mockPage.goto.mockRejectedValue(new Error('Network error'))

      const result = await scrapeWebsite('https://failedsite.com')

      expect(result).toEqual({
        title: 'Failedsite - Mock Data',
        description: 'Mock description for failedsite',
        pricing: ['$9/month', '$29/month', '$99/month'],
        features: ['Feature 1', 'Feature 2', 'Feature 3'],
        technologies: ['React', 'Node.js', 'PostgreSQL'],
        screenshots: [],
        metadata: {
          domain: 'failedsite.com',
          favicon: '',
          ogImage: '',
          keywords: ['failedsite', 'saas', 'productivity']
        }
      })
    })

    it('should detect technologies from content', async () => {
      const mockEvaluateResult = {
        title: 'React App with Stripe payments',
        description: 'Built with Next.js and deployed on Vercel',
        pricing: [],
        features: [],
        metadata: {
          domain: 'reactapp.com',
          favicon: '',
          ogImage: '',
          keywords: []
        }
      }

      mockPage.evaluate.mockResolvedValue(mockEvaluateResult)

      const result = await scrapeWebsite('https://reactapp.com')

      expect(result.technologies).toContain('React')
      expect(result.technologies).toContain('Stripe')
      expect(result.technologies).toContain('Vercel')
    })

    it('should handle browser initialization', async () => {
      await scrapeWebsite('https://testsite.com')
      
      // Should reuse the same browser for subsequent calls
      await scrapeWebsite('https://testsite2.com')
      
      expect(mockChromium.launch).toHaveBeenCalledTimes(1)
    })
  })

  describe('analyzeWebsite', () => {
    it('should analyze website and return simplified data', async () => {
      const mockEvaluateResult = {
        title: 'Analytics Dashboard',
        description: 'Business intelligence platform',
        pricing: ['$25/month'],
        features: ['Real-time analytics', 'Custom reports', 'API access'],
        metadata: {
          domain: 'analytics.com',
          favicon: '',
          ogImage: '',
          keywords: []
        }
      }

      mockPage.evaluate.mockResolvedValue(mockEvaluateResult)

      const result = await analyzeWebsite('https://analytics.com')

      expect(result).toEqual({
        title: 'Analytics Dashboard',
        description: 'Business intelligence platform',
        features: ['Real-time analytics', 'Custom reports', 'API access'],
        technology: expect.any(String)
      })
    })

    it('should handle unknown technology', async () => {
      const mockEvaluateResult = {
        title: 'Unknown App',
        description: 'Some description',
        pricing: [],
        features: [],
        metadata: {
          domain: 'unknown.com',
          favicon: '',
          ogImage: '',
          keywords: []
        }
      }

      mockPage.evaluate.mockResolvedValue(mockEvaluateResult)

      const result = await analyzeWebsite('https://unknown.com')

      expect(result.technology).toBe('Unknown')
    })
  })

  describe('WebScraper class', () => {
    it('should properly close browser', async () => {
      await scrapeWebsite('https://testsite.com')
      await webScraper.close()

      expect(mockBrowser.close).toHaveBeenCalled()
    })

    it('should handle multiple close calls safely', async () => {
      await webScraper.close()
      await webScraper.close() // Should not throw

      expect(mockBrowser.close).not.toHaveBeenCalled()
    })
  })

  describe('Technology Detection', () => {
    const testCases = [
      {
        content: 'Built with React and Next.js',
        expected: ['React']
      },
      {
        content: 'Vue.js application with Nuxt framework',
        expected: ['Vue']
      },
      {
        content: 'Angular frontend with Node.js backend',
        expected: ['Angular', 'Node.js']
      },
      {
        content: 'WordPress site with Stripe payments',
        expected: ['WordPress', 'Stripe']
      },
      {
        content: 'Deployed on AWS with Python Django',
        expected: ['Python', 'AWS']
      }
    ]

    testCases.forEach(({ content, expected }) => {
      it(`should detect ${expected.join(', ')} from content: "${content}"`, async () => {
        const mockEvaluateResult = {
          title: content,
          description: '',
          pricing: [],
          features: [],
          metadata: {
            domain: 'test.com',
            favicon: '',
            ogImage: '',
            keywords: []
          }
        }

        mockPage.evaluate.mockResolvedValue(mockEvaluateResult)

        const result = await scrapeWebsite('https://test.com')

        expected.forEach(tech => {
          expect(result.technologies).toContain(tech)
        })
      })
    })
  })
})