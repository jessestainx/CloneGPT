import { logger } from './logger'
import { cache } from './cache'

interface CompetitorData {
  name: string
  url: string
  pricing: string[]
  features: string[]
  marketShare: number
  strengths: string[]
  weaknesses: string[]
}

interface MarketTrend {
  keyword: string
  trend: 'rising' | 'stable' | 'declining'
  volume: number
  competition: 'low' | 'medium' | 'high'
}

interface MarketIntelligence {
  marketSize: string
  growthRate: string
  competitors: CompetitorData[]
  trends: MarketTrend[]
  opportunities: string[]
  threats: string[]
  recommendation: string
}

class MarketIntelligenceService {
  private competitorDatabase = new Map<string, CompetitorData[]>()
  private trendDatabase = new Map<string, MarketTrend[]>()

  constructor() {
    this.initializeData()
  }

  async analyzeMarket(category: string, keywords: string[]): Promise<MarketIntelligence> {
    const cacheKey = `market:${category}:${keywords.join(',')}`
    const cached = cache.get<MarketIntelligence>(cacheKey)
    
    if (cached) {
      logger.info('Market intelligence served from cache', { category, keywords })
      return cached
    }

    try {
      const competitors = await this.getCompetitors(category)
      const trends = await this.getTrends(keywords)
      const marketSize = this.calculateMarketSize(category, competitors)
      const opportunities = this.identifyOpportunities(competitors, trends)
      const threats = this.identifyThreats(competitors, trends)
      
      const intelligence: MarketIntelligence = {
        marketSize,
        growthRate: this.calculateGrowthRate(category),
        competitors: competitors.slice(0, 5), // Top 5 competitors
        trends,
        opportunities,
        threats,
        recommendation: this.generateRecommendation(competitors, trends, opportunities)
      }

      cache.set(cacheKey, intelligence, 3600) // Cache for 1 hour
      
      logger.info('Market intelligence generated', { 
        category, 
        keywords, 
        competitorCount: competitors.length,
        trendCount: trends.length 
      })

      return intelligence
    } catch (error) {
      logger.error('Market intelligence failed', { category, keywords, error })
      return this.getFallbackIntelligence(category)
    }
  }

  private async getCompetitors(category: string): Promise<CompetitorData[]> {
    const competitors = this.competitorDatabase.get(category) || []
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 100))
    
    return competitors
  }

  private async getTrends(keywords: string[]): Promise<MarketTrend[]> {
    const trends: MarketTrend[] = []
    
    for (const keyword of keywords) {
      const trend = this.trendDatabase.get(keyword) || []
      trends.push(...trend)
    }

    return trends.slice(0, 10) // Top 10 trends
  }

  private calculateMarketSize(category: string, competitors: CompetitorData[]): string {
    const baseSizes: Record<string, string> = {
      'saas': '$300B',
      'productivity': '$50B',
      'scheduling': '$2.3B',
      'design': '$15B',
      'marketing': '$400B',
      'finance': '$1.2T',
      'ecommerce': '$5.5T'
    }

    return baseSizes[category] || '$1B+'
  }

  private calculateGrowthRate(category: string): string {
    const growthRates: Record<string, string> = {
      'saas': '18% CAGR',
      'productivity': '12% CAGR',
      'scheduling': '25% CAGR',
      'design': '15% CAGR',
      'marketing': '14% CAGR',
      'finance': '8% CAGR',
      'ecommerce': '11% CAGR'
    }

    return growthRates[category] || '15% CAGR'
  }

  private identifyOpportunities(competitors: CompetitorData[], trends: MarketTrend[]): string[] {
    const opportunities: string[] = []

    // Price gap opportunities
    const avgPricing = this.calculateAveragePricing(competitors)
    if (avgPricing > 50) {
      opportunities.push('Price disruption opportunity - market has high average pricing')
    }

    // Feature gap opportunities
    const commonWeaknesses = this.findCommonWeaknesses(competitors)
    commonWeaknesses.forEach(weakness => {
      opportunities.push(`Address common weakness: ${weakness}`)
    })

    // Trend opportunities
    const risingTrends = trends.filter(t => t.trend === 'rising' && t.competition === 'low')
    risingTrends.forEach(trend => {
      opportunities.push(`Capitalize on rising trend: ${trend.keyword}`)
    })

    return opportunities.slice(0, 5)
  }

  private identifyThreats(competitors: CompetitorData[], trends: MarketTrend[]): string[] {
    const threats: string[] = []

    // Market saturation
    if (competitors.length > 10) {
      threats.push('Highly saturated market with many established players')
    }

    // Dominant players
    const dominantPlayers = competitors.filter(c => c.marketShare > 20)
    if (dominantPlayers.length > 0) {
      threats.push(`Market dominated by ${dominantPlayers[0].name} (${dominantPlayers[0].marketShare}% share)`)
    }

    // Declining trends
    const decliningTrends = trends.filter(t => t.trend === 'declining')
    if (decliningTrends.length > 0) {
      threats.push(`Declining interest in ${decliningTrends[0].keyword}`)
    }

    return threats.slice(0, 3)
  }

  private generateRecommendation(
    competitors: CompetitorData[], 
    trends: MarketTrend[], 
    opportunities: string[]
  ): string {
    if (opportunities.length === 0) {
      return 'Market appears saturated. Consider pivoting to adjacent markets.'
    }

    if (competitors.length < 3) {
      return 'Emerging market with low competition. Strong opportunity for first-mover advantage.'
    }

    if (opportunities.some(o => o.includes('price disruption'))) {
      return 'Focus on price disruption strategy with 50-70% cost reduction.'
    }

    return 'Differentiate through superior UX and targeted feature set for underserved segments.'
  }

  private calculateAveragePricing(competitors: CompetitorData[]): number {
    const prices = competitors.flatMap(c => 
      c.pricing.map(p => {
        const match = p.match(/\$(\d+)/)
        return match ? parseInt(match[1]) : 0
      })
    ).filter(p => p > 0)

    return prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0
  }

  private findCommonWeaknesses(competitors: CompetitorData[]): string[] {
    const weaknessCount = new Map<string, number>()
    
    competitors.forEach(c => {
      c.weaknesses.forEach(w => {
        weaknessCount.set(w, (weaknessCount.get(w) || 0) + 1)
      })
    })

    return Array.from(weaknessCount.entries())
      .filter(([_, count]) => count >= 2)
      .map(([weakness]) => weakness)
  }

  private getFallbackIntelligence(category: string): MarketIntelligence {
    return {
      marketSize: '$1B+',
      growthRate: '15% CAGR',
      competitors: [],
      trends: [],
      opportunities: ['Market research data unavailable - manual analysis recommended'],
      threats: ['Unable to assess competitive landscape'],
      recommendation: 'Conduct manual market research before proceeding'
    }
  }

  private initializeData() {
    // Initialize competitor database
    this.competitorDatabase.set('scheduling', [
      {
        name: 'Calendly',
        url: 'calendly.com',
        pricing: ['$8/month', '$12/month', '$16/month'],
        features: ['Calendar sync', 'Automated scheduling', 'Integrations'],
        marketShare: 35,
        strengths: ['Brand recognition', 'Integrations', 'Reliability'],
        weaknesses: ['Expensive for small teams', 'Complex setup', 'Limited customization']
      },
      {
        name: 'Acuity Scheduling',
        url: 'acuityscheduling.com',
        pricing: ['$14/month', '$23/month', '$45/month'],
        features: ['Advanced booking', 'Payment processing', 'Client management'],
        marketShare: 20,
        strengths: ['Feature rich', 'Payment integration', 'Customization'],
        weaknesses: ['Steep learning curve', 'Expensive', 'Overwhelming UI']
      }
    ])

    this.competitorDatabase.set('productivity', [
      {
        name: 'Notion',
        url: 'notion.so',
        pricing: ['$8/month', '$16/month', '$24/month'],
        features: ['Notes', 'Databases', 'Collaboration'],
        marketShare: 25,
        strengths: ['Flexibility', 'All-in-one', 'Community'],
        weaknesses: ['Complexity', 'Slow performance', 'Learning curve']
      }
    ])

    // Initialize trend database
    this.trendDatabase.set('scheduling', [
      { keyword: 'automated scheduling', trend: 'rising', volume: 50000, competition: 'medium' },
      { keyword: 'calendar booking', trend: 'stable', volume: 30000, competition: 'high' },
      { keyword: 'appointment software', trend: 'rising', volume: 25000, competition: 'low' }
    ])

    this.trendDatabase.set('productivity', [
      { keyword: 'note taking app', trend: 'stable', volume: 80000, competition: 'high' },
      { keyword: 'team collaboration', trend: 'rising', volume: 60000, competition: 'medium' },
      { keyword: 'project management', trend: 'declining', volume: 40000, competition: 'high' }
    ])
  }
}

export const marketIntelligence = new MarketIntelligenceService()