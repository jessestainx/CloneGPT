import { logger } from './logger'

export interface MarketAnalysis {
  marketSize: string
  competition: CompetitionAnalysis
  trends: TrendAnalysis
  opportunity: OpportunityScore
  financialProjections: FinancialProjections
}

interface CompetitionAnalysis {
  directCompetitors: number
  indirectCompetitors: number
  marketLeaders: string[]
  entryBarriers: string[]
  competitiveAdvantage: string[]
}

interface TrendAnalysis {
  searchVolume: number
  growthRate: number
  socialMentions: number
  sentimentScore: number
  trendingKeywords: string[]
}

interface OpportunityScore {
  overall: number
  factors: {
    marketPotential: number
    technicalFeasibility: number
    competitiveLandscape: number
    timingScore: number
  }
}

interface FinancialProjections {
  developmentCost: string
  monthlyRevenue: string
  breakEven: string
  year1Revenue: string
  year2Revenue: string
  year3Revenue: string
}

export class MarketAnalyzer {
  
  async analyzeMarket(url: string, title: string, description: string, features: string[]): Promise<MarketAnalysis> {
    try {
      logger.info('Starting market analysis', { url, title })

      // Extract category and keywords from the app
      const category = this.categorizeApp(title, description, features)
      const keywords = this.extractKeywords(title, description, features)

      // Analyze different aspects in parallel
      const [
        competition,
        trends,
        marketSize,
        financialProjections
      ] = await Promise.all([
        this.analyzeCompetition(category, keywords),
        this.analyzeTrends(keywords),
        this.estimateMarketSize(category),
        this.projectFinancials(category, features.length)
      ])

      // Calculate opportunity score
      const opportunity = this.calculateOpportunityScore(competition, trends, marketSize)

      const analysis: MarketAnalysis = {
        marketSize,
        competition,
        trends,
        opportunity,
        financialProjections
      }

      logger.info('Market analysis completed', { url, category, opportunityScore: opportunity.overall })
      return analysis

    } catch (error) {
      logger.error('Market analysis failed', { url, error })
      throw error
    }
  }

  private categorizeApp(title: string, description: string, features: string[]): string {
    const text = `${title} ${description} ${features.join(' ')}`.toLowerCase()
    
    const categories = {
      'productivity': ['task', 'todo', 'project', 'manage', 'organize', 'workflow', 'team', 'collaboration'],
      'ecommerce': ['shop', 'store', 'buy', 'sell', 'cart', 'payment', 'product', 'marketplace'],
      'social': ['social', 'chat', 'message', 'community', 'network', 'friend', 'share'],
      'finance': ['money', 'finance', 'bank', 'payment', 'budget', 'invest', 'crypto', 'trading'],
      'education': ['learn', 'course', 'education', 'teach', 'student', 'training', 'skill'],
      'health': ['health', 'fitness', 'medical', 'doctor', 'wellness', 'exercise', 'diet'],
      'entertainment': ['game', 'music', 'video', 'movie', 'entertainment', 'fun', 'media'],
      'business': ['business', 'crm', 'sales', 'marketing', 'analytics', 'dashboard', 'report'],
      'design': ['design', 'creative', 'photo', 'image', 'graphic', 'art', 'visual'],
      'developer': ['code', 'developer', 'api', 'github', 'programming', 'software', 'tech']
    }

    let bestMatch = 'productivity'
    let maxScore = 0

    for (const [category, keywords] of Object.entries(categories)) {
      const score = keywords.reduce((sum, keyword) => {
        return sum + (text.includes(keyword) ? 1 : 0)
      }, 0)

      if (score > maxScore) {
        maxScore = score
        bestMatch = category
      }
    }

    return bestMatch
  }

  private extractKeywords(title: string, description: string, features: string[]): string[] {
    const text = `${title} ${description} ${features.join(' ')}`
    
    // Simple keyword extraction - remove common words and get meaningful terms
    const commonWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
      'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did',
      'will', 'would', 'could', 'should', 'may', 'might', 'can', 'must', 'shall',
      'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they'
    ])

    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !commonWords.has(word))

    // Get unique words and sort by frequency
    const wordCount = new Map<string, number>()
    words.forEach(word => {
      wordCount.set(word, (wordCount.get(word) || 0) + 1)
    })

    return Array.from(wordCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word)
  }

  private async analyzeCompetition(category: string, keywords: string[]): Promise<CompetitionAnalysis> {
    // Simulate competition analysis based on category
    const competitionData = {
      'productivity': {
        direct: 15,
        indirect: 50,
        leaders: ['Notion', 'Asana', 'Trello', 'Monday.com'],
        barriers: ['Network effects', 'Brand recognition', 'Integration ecosystem']
      },
      'ecommerce': {
        direct: 25,
        indirect: 100,
        leaders: ['Shopify', 'WooCommerce', 'BigCommerce', 'Magento'],
        barriers: ['Payment processing', 'Security compliance', 'Logistics network']
      },
      'social': {
        direct: 8,
        indirect: 30,
        leaders: ['Facebook', 'Twitter', 'Instagram', 'TikTok'],
        barriers: ['Network effects', 'Content moderation', 'Scale requirements']
      },
      'finance': {
        direct: 12,
        indirect: 40,
        leaders: ['Mint', 'YNAB', 'Personal Capital', 'Robinhood'],
        barriers: ['Regulatory compliance', 'Security requirements', 'Trust building']
      },
      'education': {
        direct: 20,
        indirect: 60,
        leaders: ['Coursera', 'Udemy', 'Khan Academy', 'Duolingo'],
        barriers: ['Content creation', 'Accreditation', 'Teacher acquisition']
      }
    }

    const data = competitionData[category as keyof typeof competitionData] || competitionData.productivity

    return {
      directCompetitors: data.direct,
      indirectCompetitors: data.indirect,
      marketLeaders: data.leaders,
      entryBarriers: data.barriers,
      competitiveAdvantage: [
        'Simplified user experience',
        'Lower pricing model',
        'Faster implementation',
        'Better mobile experience',
        'Niche market focus'
      ]
    }
  }

  private async analyzeTrends(keywords: string[]): Promise<TrendAnalysis> {
    // Simulate trend analysis - in production, this would use Google Trends API, social media APIs, etc.
    const baseSearchVolume = Math.floor(Math.random() * 50000) + 10000
    const growthRate = (Math.random() * 40) - 10 // -10% to +30%
    const socialMentions = Math.floor(Math.random() * 5000) + 500
    const sentimentScore = Math.random() * 0.4 + 0.6 // 0.6 to 1.0

    return {
      searchVolume: baseSearchVolume,
      growthRate: Math.round(growthRate * 10) / 10,
      socialMentions,
      sentimentScore: Math.round(sentimentScore * 100) / 100,
      trendingKeywords: keywords.slice(0, 5)
    }
  }

  private async estimateMarketSize(category: string): Promise<string> {
    const marketSizes = {
      'productivity': '$4.8B',
      'ecommerce': '$24.3B',
      'social': '$159B',
      'finance': '$26.5B',
      'education': '$350B',
      'health': '$43.5B',
      'entertainment': '$2.3T',
      'business': '$67.2B',
      'design': '$13.2B',
      'developer': '$26.9B'
    }

    return marketSizes[category as keyof typeof marketSizes] || '$5.2B'
  }

  private async projectFinancials(category: string, featureCount: number): Promise<FinancialProjections> {
    // Base development cost calculation
    const baseCost = featureCount * 2000 // $2k per feature
    const complexityMultiplier = Math.random() * 0.5 + 0.75 // 0.75 to 1.25
    const developmentCost = Math.round(baseCost * complexityMultiplier)

    // Revenue projections based on category and features
    const categoryMultipliers = {
      'productivity': 1.2,
      'ecommerce': 1.8,
      'social': 0.8,
      'finance': 2.2,
      'education': 1.0,
      'health': 1.5,
      'entertainment': 0.9,
      'business': 2.0,
      'design': 1.1,
      'developer': 1.6
    }

    const multiplier = categoryMultipliers[category as keyof typeof categoryMultipliers] || 1.0
    const baseMonthlyRevenue = Math.round((featureCount * 500 * multiplier))

    return {
      developmentCost: `$${developmentCost.toLocaleString()}`,
      monthlyRevenue: `$${baseMonthlyRevenue.toLocaleString()}`,
      breakEven: `${Math.ceil(developmentCost / baseMonthlyRevenue)} months`,
      year1Revenue: `$${(baseMonthlyRevenue * 8).toLocaleString()}`, // Ramp up over year
      year2Revenue: `$${(baseMonthlyRevenue * 12 * 1.5).toLocaleString()}`, // 50% growth
      year3Revenue: `$${(baseMonthlyRevenue * 12 * 2.2).toLocaleString()}` // 120% growth from year 1
    }
  }

  private calculateOpportunityScore(
    competition: CompetitionAnalysis,
    trends: TrendAnalysis,
    marketSize: string
  ): OpportunityScore {
    // Market potential (0-10)
    const marketSizeValue = parseFloat(marketSize.replace(/[$B]/g, ''))
    const marketPotential = Math.min(10, marketSizeValue / 10) // Scale based on market size

    // Technical feasibility (0-10) - higher competition = lower feasibility
    const technicalFeasibility = Math.max(2, 10 - (competition.directCompetitors / 5))

    // Competitive landscape (0-10) - fewer competitors = better score
    const competitiveLandscape = Math.max(2, 10 - (competition.directCompetitors / 3))

    // Timing score (0-10) - based on growth rate and sentiment
    const timingScore = Math.min(10, 
      (trends.growthRate > 0 ? 6 : 4) + 
      (trends.sentimentScore * 4)
    )

    const overall = (marketPotential + technicalFeasibility + competitiveLandscape + timingScore) / 4

    return {
      overall: Math.round(overall * 10) / 10,
      factors: {
        marketPotential: Math.round(marketPotential * 10) / 10,
        technicalFeasibility: Math.round(technicalFeasibility * 10) / 10,
        competitiveLandscape: Math.round(competitiveLandscape * 10) / 10,
        timingScore: Math.round(timingScore * 10) / 10
      }
    }
  }
}

// Singleton instance
let analyzerInstance: MarketAnalyzer | null = null

export function getMarketAnalyzer(): MarketAnalyzer {
  if (!analyzerInstance) {
    analyzerInstance = new MarketAnalyzer()
  }
  return analyzerInstance
}