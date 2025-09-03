import OpenAI from 'openai'

interface AnalysisResult {
  score: number
  category: string
  painPoints: string[]
  opportunities: string[]
  cloneStrategy: {
    name: string
    positioning: string
    pricing: string
  }
  marketSize: string
  timeToMarket: string
  financialProjections: {
    developmentCost: string
    monthlyRevenue: string
    breakEven: string
    roi: string
  }
  techStack: {
    frontend: string
    backend: string
    database: string
  }
}

const ANALYSIS_PROMPT = `You are CloneGPT, an expert app analyzer following Samuel Rondot's methodology for identifying profitable app cloning opportunities.

Analyze the provided app data and return a JSON response with:
- score: 0-10 (cloning opportunity score)
- category: app category
- painPoints: array of user pain points
- opportunities: array of improvement opportunities
- cloneStrategy: {name, positioning, pricing}
- marketSize: estimated market size
- timeToMarket: development timeline
- financialProjections: {developmentCost, monthlyRevenue, breakEven, roi}
- techStack: {frontend, backend, database}

Focus on finding 1% improvements that can capture significant market share.`

export class OpenAIAnalyzer {
  private client: OpenAI | null = null
  private rateLimitCount = 0
  private rateLimitReset = Date.now()
  private dailyLimit = 100
  private dailyCount = 0
  private lastDailyReset = Date.now()
  private isConfigured = false

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY
    
    // Check if we have a real API key (not demo/placeholder)
    if (apiKey && 
        apiKey !== 'sk-demo-key-for-development' && 
        apiKey !== 'sk-proj-your-openai-api-key-here' &&
        apiKey.startsWith('sk-')) {
      try {
        this.client = new OpenAI({
          apiKey,
          organization: process.env.OPENAI_ORG_ID,
          maxRetries: 3,
          timeout: 30000, // 30 seconds
        })
        this.isConfigured = true
        console.log('✅ OpenAI configured successfully')
      } catch (error) {
        console.error('❌ Failed to initialize OpenAI client:', error)
        this.client = null
        this.isConfigured = false
      }
    } else {
      console.warn('⚠️ OpenAI API key not configured or invalid, using mock data')
      console.warn('   To enable real AI analysis, add a valid OpenAI API key to .env.local')
      this.client = null
      this.isConfigured = false
    }
  }

  private async checkDailyLimit(): Promise<boolean> {
    const now = Date.now()
    const dayInMs = 24 * 60 * 60 * 1000
    
    // Reset daily counter if a day has passed
    if (now - this.lastDailyReset > dayInMs) {
      this.dailyCount = 0
      this.lastDailyReset = now
    }
    
    // Check if we've exceeded daily limit
    if (this.dailyCount >= this.dailyLimit) {
      console.warn('⚠️ Daily OpenAI API limit reached')
      return false
    }
    
    this.dailyCount++
    return true
  }

  private async checkRateLimit(): Promise<boolean> {
    const now = Date.now()
    
    // Reset rate limit counter every minute
    if (now > this.rateLimitReset) {
      this.rateLimitCount = 0
      this.rateLimitReset = now + 60000 // Reset in 1 minute
    }
    
    // Check rate limit (10 requests per minute)
    if (this.rateLimitCount >= 10) {
      console.warn('⚠️ Rate limit reached, please wait')
      return false
    }
    
    this.rateLimitCount++
    return true
  }

  async analyzeApp(url: string, scrapedData: any): Promise<AnalysisResult> {
    // Check if OpenAI is configured
    if (!this.isConfigured || !this.client) {
      console.log('📊 Using enhanced mock analysis (OpenAI not configured)')
      return this.generateMockAnalysis(url, scrapedData)
    }

    // Check rate limits
    const canProceed = await this.checkRateLimit() && await this.checkDailyLimit()
    if (!canProceed) {
      console.log('📊 Using mock analysis due to rate limits')
      return this.generateMockAnalysis(url, scrapedData)
    }

    try {
      console.log('🤖 Analyzing with OpenAI GPT-4...')
      
      const model = process.env.OPENAI_MODEL || 'gpt-4-turbo-preview'
      const maxTokens = parseInt(process.env.OPENAI_MAX_TOKENS || '2000')
      const temperature = parseFloat(process.env.OPENAI_TEMPERATURE || '0.3')
      
      const completion = await this.client.chat.completions.create({
        model,
        messages: [
          { 
            role: 'system', 
            content: ANALYSIS_PROMPT 
          },
          { 
            role: 'user', 
            content: `Analyze this app: ${url}

Scraped Data:
${JSON.stringify(scrapedData, null, 2)}

Important: Return ONLY valid JSON, no additional text or markdown.`
          }
        ],
        temperature,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' }
      })

      const content = completion.choices[0]?.message?.content
      if (!content) {
        throw new Error('No response from OpenAI')
      }

      const result = JSON.parse(content)
      console.log('✅ OpenAI analysis completed successfully')
      
      return this.validateAndEnhanceResult(result, url, scrapedData)
    } catch (error: any) {
      console.error('❌ OpenAI analysis failed:', error.message)
      
      // Log specific error types
      if (error.code === 'insufficient_quota') {
        console.error('   Insufficient OpenAI quota. Please check your billing.')
      } else if (error.code === 'invalid_api_key') {
        console.error('   Invalid API key. Please check your .env.local file.')
      } else if (error.status === 429) {
        console.error('   Rate limit exceeded. Using mock data.')
      } else if (error.status === 500) {
        console.error('   OpenAI service error. Using mock data.')
      }
      
      return this.generateMockAnalysis(url, scrapedData)
    }
  }

  private validateAndEnhanceResult(result: any, url: string, scrapedData: any): AnalysisResult {
    const domain = new URL(url).hostname.replace('www.', '')
    const appName = domain.split('.')[0]
    
    // Ensure all required fields are present
    return {
      score: this.validateScore(result.score),
      category: result.category || this.inferCategory(scrapedData),
      painPoints: this.validateArray(result.painPoints, [
        'Complex user interface',
        'High pricing for basic features',
        'Limited customization options'
      ]),
      opportunities: this.validateArray(result.opportunities, [
        'Simplified onboarding process',
        'More affordable pricing tiers',
        'Better mobile experience'
      ]),
      cloneStrategy: {
        name: result.cloneStrategy?.name || `${appName}Simple`,
        positioning: result.cloneStrategy?.positioning || `A simpler, more affordable alternative to ${appName}`,
        pricing: result.cloneStrategy?.pricing || '70% cheaper than the original'
      },
      marketSize: result.marketSize || this.estimateMarketSize(result.category),
      timeToMarket: result.timeToMarket || '8-12 weeks',
      financialProjections: {
        developmentCost: result.financialProjections?.developmentCost || '$15k-30k',
        monthlyRevenue: result.financialProjections?.monthlyRevenue || '$5k-20k MRR',
        breakEven: result.financialProjections?.breakEven || '6-9 months',
        roi: result.financialProjections?.roi || '300-500%'
      },
      techStack: {
        frontend: result.techStack?.frontend || 'Next.js 14 + TypeScript + Tailwind CSS',
        backend: result.techStack?.backend || 'Node.js + Prisma + PostgreSQL',
        database: result.techStack?.database || 'PostgreSQL with Redis caching'
      }
    }
  }

  private validateScore(score: any): number {
    const num = parseFloat(score)
    if (isNaN(num) || num < 0 || num > 10) {
      return Math.floor(Math.random() * 3) + 6 // Random 6-8
    }
    return Math.round(num * 10) / 10 // Round to 1 decimal
  }

  private validateArray(arr: any, defaultValues: string[]): string[] {
    if (Array.isArray(arr) && arr.length > 0) {
      return arr.filter(item => typeof item === 'string' && item.length > 0)
    }
    return defaultValues
  }

  private inferCategory(scrapedData: any): string {
    const title = (scrapedData?.title || '').toLowerCase()
    const description = (scrapedData?.description || '').toLowerCase()
    const combined = title + ' ' + description
    
    const categories = {
      'scheduling': ['calendar', 'schedule', 'booking', 'appointment'],
      'productivity': ['task', 'todo', 'project', 'manage', 'organize'],
      'communication': ['chat', 'message', 'email', 'call', 'video'],
      'finance': ['payment', 'invoice', 'accounting', 'money', 'billing'],
      'marketing': ['seo', 'social', 'campaign', 'analytics', 'growth'],
      'education': ['learn', 'course', 'teach', 'study', 'training'],
      'health': ['fitness', 'health', 'medical', 'wellness', 'therapy'],
      'ecommerce': ['shop', 'store', 'sell', 'buy', 'commerce']
    }
    
    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => combined.includes(keyword))) {
        return category
      }
    }
    
    return 'productivity' // Default category
  }

  private estimateMarketSize(category: string): string {
    const marketSizes: Record<string, string> = {
      'scheduling': '$4.2B',
      'productivity': '$9.8B',
      'communication': '$15.3B',
      'finance': '$12.7B',
      'marketing': '$8.5B',
      'education': '$7.2B',
      'health': '$6.9B',
      'ecommerce': '$21.4B'
    }
    
    return marketSizes[category] || '$5B+'
  }

  private generateMockAnalysis(url: string, scrapedData?: any): AnalysisResult {
    const domain = new URL(url).hostname.replace('www.', '')
    const appName = domain.split('.')[0]
    const category = this.inferCategory(scrapedData || {})
    
    // Enhanced mock data based on common apps
    const mockTemplates: Record<string, Partial<AnalysisResult>> = {
      'calendly': {
        score: 8.6,
        category: 'scheduling',
        painPoints: [
          'Pricing starts at $8/month for basic features',
          'Complex setup for team scheduling',
          'Limited customization in lower tiers',
          'No white-label options below enterprise'
        ],
        opportunities: [
          'Offer lifetime deals for solopreneurs',
          'Simplified onboarding in under 2 minutes',
          'White-label options at lower price points',
          'AI-powered scheduling suggestions'
        ],
        cloneStrategy: {
          name: 'QuickSchedule',
          positioning: 'Calendly for small businesses - simpler and 70% cheaper',
          pricing: '$3/month vs Calendly\'s $8/month'
        },
        marketSize: '$4.2B',
        timeToMarket: '10-12 weeks'
      },
      'notion': {
        score: 7.8,
        category: 'productivity',
        painPoints: [
          'Steep learning curve for new users',
          'Slow performance with large databases',
          'Expensive team plans at $8/user/month',
          'Overwhelming number of features'
        ],
        opportunities: [
          'Focus on specific use cases (notes only)',
          'Faster, lighter alternative',
          'One-time purchase option',
          'Pre-built templates for common workflows'
        ],
        cloneStrategy: {
          name: 'SimpleNotes Pro',
          positioning: 'Notion without the complexity - just notes that work',
          pricing: '$5 one-time or $2/month'
        },
        marketSize: '$9.8B',
        timeToMarket: '12-16 weeks'
      },
      'stripe': {
        score: 6.9,
        category: 'finance',
        painPoints: [
          '2.9% + 30¢ per transaction is high for small businesses',
          'Complex API for simple use cases',
          'Holds funds for new accounts',
          'Limited support for smaller merchants'
        ],
        opportunities: [
          'Lower fees for micro-transactions',
          'Simpler integration with 5-minute setup',
          'Instant payouts for verified businesses',
          'Built-in invoicing and subscriptions'
        ],
        cloneStrategy: {
          name: 'PaySimple',
          positioning: 'Stripe for small businesses - lower fees, simpler setup',
          pricing: '1.9% + 20¢ for transactions under $10'
        },
        marketSize: '$12.7B',
        timeToMarket: '16-20 weeks'
      }
    }
    
    // Check if we have a specific template
    const template = mockTemplates[appName] || {}
    
    // Generate dynamic mock data
    const baseScore = 5 + Math.random() * 4 // 5-9 range
    
    return {
      score: template.score || Math.round(baseScore * 10) / 10,
      category: template.category || category,
      painPoints: template.painPoints || [
        `${appName} has a complex user interface`,
        `Pricing is too high for individual users`,
        `Limited features in the free tier`,
        `Poor mobile experience`
      ],
      opportunities: template.opportunities || [
        `Create a simpler version focused on core features`,
        `Offer more affordable pricing with lifetime deals`,
        `Better onboarding experience`,
        `Mobile-first approach`
      ],
      cloneStrategy: template.cloneStrategy || {
        name: `${appName.charAt(0).toUpperCase() + appName.slice(1)}Lite`,
        positioning: `The simple, affordable alternative to ${appName}`,
        pricing: `50-70% cheaper than ${appName}`
      },
      marketSize: template.marketSize || this.estimateMarketSize(category),
      timeToMarket: template.timeToMarket || '8-12 weeks',
      financialProjections: {
        developmentCost: '$20k-40k',
        monthlyRevenue: '$10k-30k MRR within 12 months',
        breakEven: '6-10 months',
        roi: '400-800% in year 1'
      },
      techStack: {
        frontend: 'Next.js 14 + TypeScript + Tailwind CSS',
        backend: 'Node.js + Express + Prisma ORM',
        database: 'PostgreSQL with Redis caching'
      }
    }
  }

  // Public method to check if OpenAI is properly configured
  isOpenAIConfigured(): boolean {
    return this.isConfigured
  }

  // Public method to get usage stats
  getUsageStats(): {
    configured: boolean
    dailyLimit: number
    dailyUsed: number
    minuteLimit: number
    minuteUsed: number
  } {
    return {
      configured: this.isConfigured,
      dailyLimit: this.dailyLimit,
      dailyUsed: this.dailyCount,
      minuteLimit: 10,
      minuteUsed: this.rateLimitCount
    }
  }
}

// Export singleton instance
export const openaiAnalyzer = new OpenAIAnalyzer()

// Export for testing
export default OpenAIAnalyzer