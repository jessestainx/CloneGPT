import { analyzeApp, scrapeWebsite } from '../../lib/analyzer'
import { openaiAnalyzer } from '../../lib/openai'
import { webScraper } from '../../lib/scraper'

// Mock dependencies
jest.mock('../../lib/openai')
jest.mock('../../lib/scraper')

const mockOpenaiAnalyzer = openaiAnalyzer as jest.Mocked<typeof openaiAnalyzer>
const mockWebScraper = webScraper as jest.Mocked<typeof webScraper>

describe('Analyzer Service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('analyzeApp', () => {
    const mockUrl = 'https://example.com'
    const mockScrapedData = {
      title: 'Example App',
      description: 'A sample application',
      features: ['Feature 1', 'Feature 2'],
      technologies: ['React', 'Node.js'],
      pricing: ['$10/month', '$50/month'],
      screenshots: ['screenshot1.jpg'],
      metadata: {
        domain: 'example.com',
        favicon: 'favicon.ico',
        ogImage: 'og-image.jpg',
        keywords: ['example', 'app']
      }
    }

    const mockAnalysis = {
      id: 'analysis-123',
      url: mockUrl,
      title: 'Example App',
      description: 'A sample application',
      score: 85,
      marketScore: 80,
      technicalScore: 90,
      features: {
        core: ['User authentication', 'Dashboard'],
        advanced: ['Analytics', 'API integration'],
        missing: ['Mobile app', 'Offline support']
      },
      technologies: {
        frontend: ['React', 'TypeScript'],
        backend: ['Node.js', 'Express'],
        database: ['PostgreSQL'],
        deployment: ['Vercel']
      },
      marketAnalysis: {
        competitors: ['Competitor 1', 'Competitor 2'],
        marketSize: 'Large',
        difficulty: 'Medium',
        opportunities: ['Mobile expansion', 'Enterprise features']
      },
      recommendations: {
        immediate: ['Improve mobile responsiveness'],
        shortTerm: ['Add API documentation'],
        longTerm: ['Develop mobile app']
      },
      codeGeneration: {
        components: ['Header', 'Dashboard', 'UserProfile'],
        apis: ['auth', 'users', 'analytics'],
        database: ['users', 'sessions', 'analytics']
      }
    }

    it('should successfully analyze an app', async () => {
      mockWebScraper.scrapeApp.mockResolvedValue(mockScrapedData)
      mockOpenaiAnalyzer.analyzeApp.mockResolvedValue(mockAnalysis)

      const result = await analyzeApp(mockUrl)

      expect(mockWebScraper.scrapeApp).toHaveBeenCalledWith(mockUrl)
      expect(mockOpenaiAnalyzer.analyzeApp).toHaveBeenCalledWith(mockUrl, mockScrapedData)

      expect(result).toEqual({
        ...mockAnalysis,
        scrapedData: mockScrapedData,
        analysisDate: expect.any(String),
        processingTime: expect.any(Number)
      })

      // Verify processing time is within expected range (15-45 seconds)
      expect(result.processingTime).toBeGreaterThanOrEqual(15)
      expect(result.processingTime).toBeLessThanOrEqual(45)

      // Verify analysis date is a valid ISO string
      expect(() => new Date(result.analysisDate)).not.toThrow()
    })

    it('should handle scraping errors', async () => {
      const scrapingError = new Error('Failed to scrape website')
      mockWebScraper.scrapeApp.mockRejectedValue(scrapingError)

      await expect(analyzeApp(mockUrl)).rejects.toThrow('Failed to analyze app')

      expect(mockWebScraper.scrapeApp).toHaveBeenCalledWith(mockUrl)
      expect(mockOpenaiAnalyzer.analyzeApp).not.toHaveBeenCalled()
    })

    it('should handle AI analysis errors', async () => {
      const analysisError = new Error('AI analysis failed')
      mockWebScraper.scrapeApp.mockResolvedValue(mockScrapedData)
      mockOpenaiAnalyzer.analyzeApp.mockRejectedValue(analysisError)

      await expect(analyzeApp(mockUrl)).rejects.toThrow('Failed to analyze app')

      expect(mockWebScraper.scrapeApp).toHaveBeenCalledWith(mockUrl)
      expect(mockOpenaiAnalyzer.analyzeApp).toHaveBeenCalledWith(mockUrl, mockScrapedData)
    })

    it('should include scraped data in the result', async () => {
      mockWebScraper.scrapeApp.mockResolvedValue(mockScrapedData)
      mockOpenaiAnalyzer.analyzeApp.mockResolvedValue(mockAnalysis)

      const result = await analyzeApp(mockUrl)

      expect(result.scrapedData).toEqual(mockScrapedData)
      expect(result.scrapedData.title).toBe('Example App')
      expect(result.scrapedData.features).toHaveLength(2)
      expect(result.scrapedData.technologies).toContain('React')
    })

    it('should generate consistent analysis metadata', async () => {
      mockWebScraper.scrapeApp.mockResolvedValue(mockScrapedData)
      mockOpenaiAnalyzer.analyzeApp.mockResolvedValue(mockAnalysis)

      const result1 = await analyzeApp(mockUrl)
      
      // Add small delay to ensure different timestamps
      await new Promise(resolve => setTimeout(resolve, 1))
      
      const result2 = await analyzeApp(mockUrl)

      // Analysis dates should be different (called at different times)
      expect(result1.analysisDate).not.toBe(result2.analysisDate)
      
      // Processing times should be within valid range
      expect(result1.processingTime).toBeGreaterThanOrEqual(15)
      expect(result2.processingTime).toBeGreaterThanOrEqual(15)
      expect(result1.processingTime).toBeLessThanOrEqual(45)
      expect(result2.processingTime).toBeLessThanOrEqual(45)
    })
  })

  describe('scrapeWebsite', () => {
    it('should delegate to webScraper.scrapeApp', async () => {
      const mockUrl = 'https://test.com'
      const mockData = {
        title: 'Test Site',
        description: 'Test description',
        features: ['Test feature'],
        technologies: ['React'],
        pricing: ['$5/month'],
        screenshots: [],
        metadata: {
          domain: 'test.com',
          favicon: '',
          ogImage: '',
          keywords: []
        }
      }

      mockWebScraper.scrapeApp.mockResolvedValue(mockData)

      const result = await scrapeWebsite(mockUrl)

      expect(mockWebScraper.scrapeApp).toHaveBeenCalledWith(mockUrl)
      expect(result).toEqual(mockData)
    })

    it('should handle scraping errors', async () => {
      const mockUrl = 'https://invalid.com'
      const error = new Error('Scraping failed')
      
      mockWebScraper.scrapeApp.mockRejectedValue(error)

      await expect(scrapeWebsite(mockUrl)).rejects.toThrow('Scraping failed')
    })
  })

  describe('Integration', () => {
    it('should properly chain scraping and analysis operations', async () => {
      const mockUrl = 'https://integration-test.com'
      const mockScrapedData = {
        title: 'Integration Test App',
        description: 'Testing integration',
        features: ['Integration feature'],
        technologies: ['Vue.js'],
        pricing: ['Free'],
        screenshots: [],
        metadata: {
          domain: 'integration-test.com',
          favicon: '',
          ogImage: '',
          keywords: ['integration', 'test']
        }
      }

      const mockAnalysis = {
        id: 'integration-analysis',
        url: mockUrl,
        title: 'Integration Test App',
        description: 'Testing integration',
        score: 75,
        marketScore: 70,
        technicalScore: 80,
        features: { core: [], advanced: [], missing: [] },
        technologies: { frontend: [], backend: [], database: [], deployment: [] },
        marketAnalysis: { competitors: [], marketSize: 'Medium', difficulty: 'Easy', opportunities: [] },
        recommendations: { immediate: [], shortTerm: [], longTerm: [] },
        codeGeneration: { components: [], apis: [], database: [] }
      }

      mockWebScraper.scrapeApp.mockResolvedValue(mockScrapedData)
      mockOpenaiAnalyzer.analyzeApp.mockResolvedValue(mockAnalysis)

      const result = await analyzeApp(mockUrl)

      // Verify the chain of operations
      expect(mockWebScraper.scrapeApp).toHaveBeenCalledWith(mockUrl)
      expect(mockOpenaiAnalyzer.analyzeApp).toHaveBeenCalledWith(mockUrl, mockScrapedData)
      
      // Verify the combined result
      expect(result).toMatchObject({
        ...mockAnalysis,
        scrapedData: mockScrapedData,
        analysisDate: expect.any(String),
        processingTime: expect.any(Number)
      })
    })
  })
})