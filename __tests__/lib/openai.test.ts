import { OpenAIAnalyzer } from '@/lib/openai'

// Mock OpenAI
jest.mock('openai', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: jest.fn()
        }
      }
    }))
  }
})

describe('OpenAIAnalyzer', () => {
  let analyzer: OpenAIAnalyzer
  let mockOpenAI: any
  let mockCreate: jest.Mock

  beforeEach(() => {
    // Reset environment variables
    delete process.env.OPENAI_API_KEY
    
    // Get the mocked OpenAI constructor
    const OpenAI = require('openai').default
    
    // Create mock methods
    mockCreate = jest.fn()
    
    // Reset the mock implementation
    OpenAI.mockImplementation(() => ({
      chat: {
        completions: {
          create: mockCreate
        }
      }
    }))
    
    // Create new analyzer instance
    analyzer = new OpenAIAnalyzer()
    
    // Get mock OpenAI instance for reference
    mockOpenAI = {
      chat: {
        completions: {
          create: mockCreate
        }
      }
    }
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('constructor', () => {
    it('should initialize with demo key and not configure OpenAI client', () => {
      process.env.OPENAI_API_KEY = 'sk-demo-key-for-development'
      const analyzer = new OpenAIAnalyzer()
      
      expect(analyzer.isOpenAIConfigured()).toBe(false)
    })

    it('should initialize with valid API key and configure OpenAI client', () => {
      process.env.OPENAI_API_KEY = 'sk-valid-api-key-here'
      const analyzer = new OpenAIAnalyzer()
      
      expect(analyzer.isOpenAIConfigured()).toBe(true)
    })

    it('should not configure with invalid API key format', () => {
      process.env.OPENAI_API_KEY = 'invalid-key'
      const analyzer = new OpenAIAnalyzer()
      
      expect(analyzer.isOpenAIConfigured()).toBe(false)
    })
  })

  describe('analyzeApp', () => {
    const mockUrl = 'https://example.com'
    const mockScrapedData = {
      title: 'Example App',
      description: 'A test application',
      technology: 'React'
    }

    it('should return mock analysis when OpenAI is not configured', async () => {
      const result = await analyzer.analyzeApp(mockUrl, mockScrapedData)
      
      expect(result).toHaveProperty('score')
      expect(result).toHaveProperty('category')
      expect(result).toHaveProperty('painPoints')
      expect(result).toHaveProperty('opportunities')
      expect(result).toHaveProperty('cloneStrategy')
      expect(result).toHaveProperty('marketSize')
      expect(result).toHaveProperty('timeToMarket')
      expect(result).toHaveProperty('financialProjections')
      expect(result).toHaveProperty('techStack')
      
      expect(typeof result.score).toBe('number')
      expect(result.score).toBeGreaterThanOrEqual(0)
      expect(result.score).toBeLessThanOrEqual(10)
      expect(Array.isArray(result.painPoints)).toBe(true)
      expect(Array.isArray(result.opportunities)).toBe(true)
    })

    it('should use OpenAI when configured and API call succeeds', async () => {
      // Configure OpenAI
      process.env.OPENAI_API_KEY = 'sk-valid-api-key-here'
      const configuredAnalyzer = new OpenAIAnalyzer()
      
      // Mock successful OpenAI response
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              score: 8.5,
              category: 'productivity',
              painPoints: ['Complex interface', 'High pricing'],
              opportunities: ['Simplified UI', 'Lower pricing'],
              cloneStrategy: {
                name: 'SimpleApp',
                positioning: 'Easier alternative',
                pricing: '50% cheaper'
              },
              marketSize: '$5B',
              timeToMarket: '8-12 weeks',
              financialProjections: {
                developmentCost: '$20k-40k',
                monthlyRevenue: '$10k-30k MRR',
                breakEven: '6-10 months',
                roi: '400-800%'
              },
              techStack: {
                frontend: 'Next.js',
                backend: 'Node.js',
                database: 'PostgreSQL'
              }
            })
          }
        }]
      }
      
      mockCreate.mockResolvedValue(mockResponse)
      
      const result = await configuredAnalyzer.analyzeApp(mockUrl, mockScrapedData)
      
      expect(mockCreate).toHaveBeenCalledWith({
        model: 'gpt-4-turbo-preview',
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'system'
          }),
          expect.objectContaining({
            role: 'user',
            content: expect.stringContaining(mockUrl)
          })
        ]),
        temperature: 0.3,
        max_tokens: 2000,
        response_format: { type: 'json_object' }
      })
      
      expect(result.score).toBe(8.5)
      expect(result.category).toBe('productivity')
      expect(result.cloneStrategy.name).toBe('SimpleApp')
    })

    it('should fallback to mock data when OpenAI API fails', async () => {
      // Configure OpenAI
      process.env.OPENAI_API_KEY = 'sk-valid-api-key-here'
      const configuredAnalyzer = new OpenAIAnalyzer()
      
      // Mock API failure
      mockCreate.mockRejectedValue(new Error('API Error'))
      
      const result = await configuredAnalyzer.analyzeApp(mockUrl, mockScrapedData)
      
      expect(result).toHaveProperty('score')
      expect(result).toHaveProperty('category')
      expect(typeof result.score).toBe('number')
    })

    it('should handle rate limiting', async () => {
      // Configure OpenAI
      process.env.OPENAI_API_KEY = 'sk-valid-api-key-here'
      const configuredAnalyzer = new OpenAIAnalyzer()
      
      // Mock rate limit error
      const rateLimitError = new Error('Rate limit exceeded')
      rateLimitError.status = 429
      mockCreate.mockRejectedValue(rateLimitError)
      
      const result = await configuredAnalyzer.analyzeApp(mockUrl, mockScrapedData)
      
      // Should fallback to mock data
      expect(result).toHaveProperty('score')
      expect(typeof result.score).toBe('number')
    })

    it('should validate and enhance OpenAI results', async () => {
      // Configure OpenAI
      process.env.OPENAI_API_KEY = 'sk-valid-api-key-here'
      const configuredAnalyzer = new OpenAIAnalyzer()
      
      // Mock incomplete OpenAI response
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              score: 15, // Invalid score > 10
              category: 'productivity',
              // Missing required fields
            })
          }
        }]
      }
      
      mockCreate.mockResolvedValue(mockResponse)
      
      const result = await configuredAnalyzer.analyzeApp(mockUrl, mockScrapedData)
      
      // Should validate and fix the score
      expect(result.score).toBeLessThanOrEqual(10)
      expect(result.score).toBeGreaterThanOrEqual(0)
      
      // Should have all required fields
      expect(result).toHaveProperty('painPoints')
      expect(result).toHaveProperty('opportunities')
      expect(result).toHaveProperty('cloneStrategy')
      expect(result).toHaveProperty('marketSize')
      expect(result).toHaveProperty('timeToMarket')
      expect(result).toHaveProperty('financialProjections')
      expect(result).toHaveProperty('techStack')
    })
  })

  describe('getUsageStats', () => {
    it('should return usage statistics', () => {
      const stats = analyzer.getUsageStats()
      
      expect(stats).toHaveProperty('configured')
      expect(stats).toHaveProperty('dailyLimit')
      expect(stats).toHaveProperty('dailyUsed')
      expect(stats).toHaveProperty('minuteLimit')
      expect(stats).toHaveProperty('minuteUsed')
      
      expect(typeof stats.configured).toBe('boolean')
      expect(typeof stats.dailyLimit).toBe('number')
      expect(typeof stats.dailyUsed).toBe('number')
      expect(typeof stats.minuteLimit).toBe('number')
      expect(typeof stats.minuteUsed).toBe('number')
    })
  })

  describe('mock analysis generation', () => {
    it('should generate different mock data for different apps', async () => {
      const calendlyResult = await analyzer.analyzeApp('https://calendly.com', {})
      const notionResult = await analyzer.analyzeApp('https://notion.so', {})
      
      // Should have different characteristics
      expect(calendlyResult.category).not.toBe(notionResult.category)
      expect(calendlyResult.cloneStrategy.name).not.toBe(notionResult.cloneStrategy.name)
    })

    it('should infer category from scraped data', async () => {
      const scrapedData = {
        title: 'Task Manager Pro',
        description: 'Manage your tasks and projects efficiently'
      }
      
      const result = await analyzer.analyzeApp('https://example.com', scrapedData)
      
      expect(result.category).toBe('productivity')
    })

    it('should generate realistic financial projections', async () => {
      const result = await analyzer.analyzeApp('https://example.com', {})
      
      expect(result.financialProjections).toHaveProperty('developmentCost')
      expect(result.financialProjections).toHaveProperty('monthlyRevenue')
      expect(result.financialProjections).toHaveProperty('breakEven')
      expect(result.financialProjections).toHaveProperty('roi')
      
      expect(result.financialProjections.developmentCost).toMatch(/\$\d+k-\d+k/)
      expect(result.financialProjections.monthlyRevenue).toMatch(/\$\d+k-\d+k/)
    })
  })
})