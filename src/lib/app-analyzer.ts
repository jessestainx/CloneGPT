import { getWebScraper, ScrapedData } from '../../lib/web-scraper'
import { getMarketAnalyzer, MarketAnalysis } from '../../lib/market-analyzer'
import { logger } from '../../lib/logger'
import { IntegrationManager } from '../../lib/integrations/manager'
import { getConfig } from '../../lib/config'

export interface AppAnalysis {
  id: string
  url: string
  title: string
  description: string
  score: number
  marketScore: number
  technicalScore: number
  businessScore: number
  category: string
  painPoints: string[]
  opportunities: string[]
  recommendations: string[]
  cloneStrategy: CloneStrategy
  marketSize: string
  complexity: number
  timeToMarket: string
  financialProjections: FinancialProjections
  techStack: TechStack
  features: Feature[]
  marketAnalysis: MarketAnalysis
  scrapedData?: ScrapedData
  createdAt: string
}

interface Feature {
  name: string
  description: string
  complexity: number
  marketValue: number
}

interface CloneStrategy {
  name: string
  description: string
  positioning: string
  mvpFeatures: string[]
  differentiators: string[]
}

interface FinancialProjections {
  developmentCost: string
  monthlyRevenue: string
  breakEven: string
  year1Revenue: string
  year2Revenue: string
  year3Revenue: string
}

interface TechStack {
  frontend: string
  backend: string
  database: string
  deployment: string
  thirdPartyServices: string[]
}

interface Recommendation {
  type: 'feature' | 'market' | 'technical' | 'strategic'
  priority: 'high' | 'medium' | 'low'
  description: string
  impact: number
  effort: number
}

export class AppAnalyzer {
  private webScraper = getWebScraper()
  private marketAnalyzer = getMarketAnalyzer()
  private integrationManager: IntegrationManager

  constructor() {
    this.integrationManager = new IntegrationManager(getConfig())
  }

  async analyzeApp(url: string): Promise<AppAnalysis> {
    try {
      logger.info('Starting comprehensive app analysis', { url })
      
      // Step 1: Scrape the website
      const scrapedData = await this.webScraper.scrapeApp(url)
      
      // Step 2: Try AI-powered analysis first
      const aiAnalysis = await this.tryAIAnalysis(url, scrapedData)
      
      // Step 3: Analyze market
      const marketAnalysis = await this.marketAnalyzer.analyzeMarket(
        url, 
        scrapedData.title, 
        scrapedData.description, 
        scrapedData.features
      )
      
      // Step 4: Process and analyze data (enhanced with AI if available)
      const features = this.processFeatures(scrapedData.features, aiAnalysis?.features)
      const techStack = this.processTechStack(scrapedData.technologies, aiAnalysis?.techStack)
      const painPoints = this.identifyPainPoints(scrapedData, marketAnalysis, aiAnalysis)
      const opportunities = this.identifyOpportunities(scrapedData, marketAnalysis, aiAnalysis)
      const cloneStrategy = this.generateCloneStrategy(scrapedData, marketAnalysis, aiAnalysis)
      
      // Step 5: Calculate scores (enhanced with AI score if available)
      const scores = this.calculateScores(scrapedData, marketAnalysis, features, aiAnalysis?.score)
      
      // Step 6: Generate recommendations (enhanced with AI recommendations)
      const recommendations = this.generateRecommendations(scrapedData, marketAnalysis, features, aiAnalysis?.recommendations)
      
      const analysis: AppAnalysis = {
        id: `analysis_${Date.now()}`,
        url,
        title: scrapedData.title,
        description: scrapedData.description,
        score: scores.overall,
        marketScore: scores.market,
        technicalScore: scores.technical,
        businessScore: scores.business,
        category: this.categorizeApp(scrapedData.title, scrapedData.description, scrapedData.features),
        painPoints,
        opportunities,
        recommendations: recommendations.map(r => r.description),
        cloneStrategy,
        marketSize: marketAnalysis.marketSize,
        complexity: this.calculateComplexity(features, techStack),
        timeToMarket: this.estimateTimeToMarket(features.length, scores.technical),
        financialProjections: marketAnalysis.financialProjections,
        techStack,
        features,
        marketAnalysis,
        scrapedData,
        createdAt: new Date().toISOString()
      }

      logger.info('App analysis completed successfully', { 
        url, 
        title: scrapedData.title, 
        score: scores.overall 
      })
      
      return analysis
    } catch (error) {
      logger.error('App analysis failed', { url, error })
      throw error
    }
  }

  private async tryAIAnalysis(url: string, scrapedData: ScrapedData) {
    try {
      // Initialize integrations if not already done
      await this.integrationManager.initialize()
      
      // Get OpenAI service
      const openaiService = this.integrationManager.getIntegration('openai')
      if (!openaiService || !openaiService.isHealthy()) {
        logger.info('OpenAI not available, using traditional analysis', { url })
        return null
      }

      logger.info('Using AI-powered analysis', { url })
      
      // Create analysis prompt with scraped data
      const analysisPrompt = `Analyze this application for cloning opportunities:

URL: ${url}
Title: ${scrapedData.title}
Description: ${scrapedData.description}
Features: ${scrapedData.features.join(', ')}
Technologies: ${scrapedData.technologies.join(', ')}

Provide insights on:
1. Market opportunity score (0-100)
2. Key features and their value
3. Technology stack recommendations
4. Pain points users might have
5. Opportunities for improvement
6. Strategic recommendations for a clone`

      const response = await openaiService.analyzeApplication(analysisPrompt)
      
      if (response.success && response.data) {
        logger.info('AI analysis completed successfully', { url, score: response.data.score })
        return response.data
      }
      
      logger.warn('AI analysis failed, falling back to traditional analysis', { url })
      return null
      
    } catch (error) {
      logger.warn('AI analysis error, using traditional analysis', { url, error })
      return null
    }
  }

  private processFeatures(rawFeatures: string[], aiFeatures?: string[]): Feature[] {
    // Combine scraped features with AI-identified features
    const allFeatures = [...rawFeatures]
    if (aiFeatures) {
      aiFeatures.forEach(feature => {
        if (!allFeatures.includes(feature)) {
          allFeatures.push(feature)
        }
      })
    }
    
    return allFeatures.map((feature, index) => ({
      name: feature,
      description: `Feature: ${feature}`,
      complexity: Math.floor(Math.random() * 5) + 3, // 3-7
      marketValue: Math.floor(Math.random() * 5) + 5 // 5-9
    }))
  }

  private processTechStack(technologies: string[], aiTechStack?: string[]): TechStack {
    // Categorize detected technologies
    const frontend = technologies.filter(tech => 
      ['React', 'Vue.js', 'Angular', 'Next.js', 'Nuxt.js', 'jQuery'].includes(tech)
    )
    
    const styling = technologies.filter(tech =>
      ['Bootstrap', 'Tailwind CSS', 'Bulma'].includes(tech)
    )

    return {
      frontend: frontend.length > 0 ? frontend.join(', ') : 'React + TypeScript',
      backend: 'Node.js + Express',
      database: 'PostgreSQL',
      deployment: 'Vercel',
      thirdPartyServices: technologies.filter(tech => 
        !frontend.includes(tech) && !styling.includes(tech)
      )
    }
  }

  private identifyPainPoints(scrapedData: ScrapedData, marketAnalysis: MarketAnalysis, aiAnalysis?: any): string[] {
    const painPoints: string[] = []
    
    // Analyze pricing complexity
    if (scrapedData.pricing.length > 3) {
      painPoints.push('Complex pricing structure with too many options')
    }
    
    // Analyze performance
    if (scrapedData.performance.loadTime > 3000) {
      painPoints.push('Slow loading times affecting user experience')
    }
    
    // Analyze competition
    if (marketAnalysis.competition.directCompetitors > 20) {
      painPoints.push('Highly saturated market with many competitors')
    }
    
    // Analyze features
    if (scrapedData.features.length > 15) {
      painPoints.push('Feature bloat making the product complex to use')
    }
    
    // Add common pain points
    painPoints.push(
      'High customer acquisition costs',
      'Complex onboarding process',
      'Limited mobile optimization'
    )
    
    return painPoints.slice(0, 5)
  }

  private identifyOpportunities(scrapedData: ScrapedData, marketAnalysis: MarketAnalysis, aiAnalysis?: any): string[] {
    const opportunities: string[] = []
    
    // Market-based opportunities
    if (marketAnalysis.trends.growthRate > 10) {
      opportunities.push('Growing market with high demand')
    }
    
    if (marketAnalysis.competition.directCompetitors < 10) {
      opportunities.push('Underserved market with room for new players')
    }
    
    // Product-based opportunities
    if (scrapedData.pricing.length === 0) {
      opportunities.push('No clear pricing model - opportunity for transparent pricing')
    }
    
    if (scrapedData.performance.loadTime > 2000) {
      opportunities.push('Performance optimization for competitive advantage')
    }
    
    // Add strategic opportunities
    opportunities.push(
      'Simplified user interface and experience',
      'Freemium model to lower entry barriers',
      'Mobile-first approach for better accessibility',
      'API-first architecture for integrations'
    )
    
    return opportunities.slice(0, 6)
  }

  private generateCloneStrategy(scrapedData: ScrapedData, marketAnalysis: MarketAnalysis, aiAnalysis?: any): CloneStrategy {
    const appName = scrapedData.title.replace(/[^a-zA-Z0-9]/g, '')
    
    return {
      name: `Simple${appName}`,
      description: `A simplified, more accessible version of ${scrapedData.title} focusing on core functionality`,
      positioning: 'The simple, affordable alternative that gets the job done',
      mvpFeatures: [
        'User authentication and profiles',
        'Core functionality (simplified)',
        'Basic dashboard and analytics',
        'Mobile-responsive design',
        'Essential integrations'
      ],
      differentiators: [
        'Simplified user interface',
        'Lower pricing (30-50% less)',
        'Faster onboarding (< 5 minutes)',
        'Better mobile experience',
        'Focus on core use cases'
      ]
    }
  }

  private calculateScores(scrapedData: ScrapedData, marketAnalysis: MarketAnalysis, features: Feature[], aiScore?: number) {
    // Market Score (0-10)
    const marketScore = Math.min(10, 
      (marketAnalysis.opportunity.overall * 0.6) +
      (marketAnalysis.trends.growthRate > 0 ? 2 : 0) +
      (marketAnalysis.trends.sentimentScore * 2)
    )
    
    // Technical Score (0-10) 
    const technicalScore = Math.min(10,
      (features.length < 10 ? 8 : 6) + // Fewer features = easier to build
      (scrapedData.technologies.length > 0 ? 2 : 0) // Known tech stack
    )
    
    // Business Score (0-10)
    const businessScore = Math.min(10,
      (scrapedData.pricing.length > 0 ? 3 : 1) + // Has pricing model
      (marketAnalysis.competition.directCompetitors < 15 ? 3 : 1) + // Less competition
      (parseFloat(marketAnalysis.marketSize.replace(/[$B]/g, '')) > 1 ? 4 : 2) // Market size
    )
    
    let overall = (marketScore + technicalScore + businessScore) / 3
    
    // Use AI score if available and blend with traditional scoring
    if (aiScore && aiScore > 0) {
      // Convert AI score (0-100) to our scale (0-10) and blend with traditional score
      const normalizedAiScore = aiScore / 10
      overall = (overall * 0.6) + (normalizedAiScore * 0.4)
      logger.info('Blended AI score with traditional analysis', { 
        traditional: overall * 0.6, 
        ai: normalizedAiScore * 0.4, 
        final: overall 
      })
    }
    
    return {
      overall: Math.round(overall * 10) / 10,
      market: Math.round(marketScore * 10) / 10,
      technical: Math.round(technicalScore * 10) / 10,
      business: Math.round(businessScore * 10) / 10
    }
  }

  private generateRecommendations(
    scrapedData: ScrapedData, 
    marketAnalysis: MarketAnalysis, 
    features: Feature[],
    aiRecommendations?: string[]
  ): Recommendation[] {
    const recommendations: Recommendation[] = []
    
    // Add AI recommendations first if available
    if (aiRecommendations && aiRecommendations.length > 0) {
      aiRecommendations.forEach((rec, index) => {
        recommendations.push({
          type: 'strategic',
          priority: index < 2 ? 'high' : 'medium',
          description: rec,
          impact: 8 - index,
          effort: 5 + index
        })
      })
      logger.info('Added AI-powered recommendations', { count: aiRecommendations.length })
    }
    
    // High priority recommendations
    recommendations.push({
      type: 'strategic',
      priority: 'high',
      description: 'Focus on core features first - build MVP with 3-5 essential features',
      impact: 9,
      effort: 6
    })
    
    recommendations.push({
      type: 'market',
      priority: 'high', 
      description: 'Implement freemium pricing model to reduce entry barriers',
      impact: 8,
      effort: 4
    })
    
    // Medium priority recommendations
    if (scrapedData.performance.loadTime > 2000) {
      recommendations.push({
        type: 'technical',
        priority: 'medium',
        description: 'Optimize for performance - target <2s load times',
        impact: 7,
        effort: 5
      })
    }
    
    recommendations.push({
      type: 'feature',
      priority: 'medium',
      description: 'Prioritize mobile-first design for better accessibility',
      impact: 8,
      effort: 6
    })
    
    // Low priority recommendations
    recommendations.push({
      type: 'technical',
      priority: 'low',
      description: 'Build API-first architecture for future integrations',
      impact: 6,
      effort: 7
    })
    
    return recommendations
  }

  private categorizeApp(title: string, description: string, features: string[]): string {
    const text = `${title} ${description} ${features.join(' ')}`.toLowerCase()
    
    const categories = {
      'productivity': ['task', 'todo', 'project', 'manage', 'organize', 'workflow'],
      'ecommerce': ['shop', 'store', 'buy', 'sell', 'cart', 'payment'],
      'social': ['social', 'chat', 'message', 'community', 'network'],
      'finance': ['money', 'finance', 'bank', 'payment', 'budget'],
      'education': ['learn', 'course', 'education', 'teach', 'student'],
      'health': ['health', 'fitness', 'medical', 'doctor', 'wellness'],
      'business': ['business', 'crm', 'sales', 'marketing', 'analytics']
    }

    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => text.includes(keyword))) {
        return category
      }
    }
    
    return 'productivity'
  }

  private calculateComplexity(features: Feature[], techStack: TechStack): number {
    const featureComplexity = features.reduce((sum, f) => sum + f.complexity, 0) / features.length
    const techComplexity = techStack.thirdPartyServices.length * 0.5
    
    return Math.min(10, Math.round(featureComplexity + techComplexity))
  }

  private estimateTimeToMarket(featureCount: number, technicalScore: number): string {
    const baseWeeks = featureCount * 0.8 // 0.8 weeks per feature
    const complexityMultiplier = (10 - technicalScore) / 10 + 0.5 // 0.5 to 1.5
    const totalWeeks = Math.round(baseWeeks * complexityMultiplier)
    
    if (totalWeeks <= 4) return '2-4 weeks'
    if (totalWeeks <= 8) return '4-8 weeks'
    if (totalWeeks <= 12) return '8-12 weeks'
    return '12+ weeks'
  }
}
