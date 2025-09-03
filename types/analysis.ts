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

export interface CloneStrategy {
  name: string
  description: string
  positioning: string
  mvpFeatures: string[]
  differentiators: string[]
}

export interface FinancialProjections {
  developmentCost: string
  monthlyRevenue: string
  breakEven: string
  year1Revenue: string
  year2Revenue: string
  year3Revenue: string
}

export interface TechStack {
  frontend: string
  backend: string
  database: string
  deployment: string
  thirdPartyServices: string[]
}

export interface Feature {
  name: string
  description: string
  complexity: number
  marketValue: number
}

export interface MarketAnalysis {
  marketSize: string
  competition: CompetitionAnalysis
  trends: TrendAnalysis
  opportunity: OpportunityScore
  financialProjections: FinancialProjections
}

export interface CompetitionAnalysis {
  directCompetitors: number
  indirectCompetitors: number
  marketLeaders: string[]
  entryBarriers: string[]
  competitiveAdvantage: string[]
}

export interface TrendAnalysis {
  searchVolume: number
  growthRate: number
  socialMentions: number
  sentimentScore: number
  trendingKeywords: string[]
}

export interface OpportunityScore {
  overall: number
  factors: {
    marketPotential: number
    technicalFeasibility: number
    competitiveLandscape: number
    timingScore: number
  }
}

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

export interface PricingInfo {
  plan: string
  price: string
  features: string[]
}

export interface PageMetadata {
  metaTags: Record<string, string>
  structuredData: any[]
  socialTags: Record<string, string>
}

export interface PerformanceMetrics {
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

export interface CloneScore {
  overall: number
  market: number
  technical: number
  business: number
}

export interface AppFeature {
  name: string
  description: string
  complexity: number
  marketValue: number
}