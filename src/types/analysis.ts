export interface AppAnalysis {
  targetUrl: string;
  score: CloneScore;
  features: AppFeature[];
  market: MarketAnalysis;
  technical: TechnicalAnalysis;
  recommendations: Recommendation[];
}

export interface CloneScore {
  overall: number;
  factors: {
    marketPotential: number; 
    technicalFeasibility: number;
    competitiveAdvantage: number;
    profitPotential: number;
    timeToMarket: number;
  };
}

export interface AppFeature {
  name: string;
  description: string;
  complexity: 1 | 2 | 3 | 4 | 5;
  priority: 'must-have' | 'should-have' | 'nice-to-have';
  estimatedEffort: number; // In developer days
  dependencies?: string[];
}

export interface MarketAnalysis {
  size: {
    tam: number; // Total Addressable Market
    sam: number; // Serviceable Addressable Market
    som: number; // Serviceable Obtainable Market
  };
  competition: {
    direct: Competitor[];
    indirect: Competitor[];
    strengths: string[];
    weaknesses: string[];
  };
  trends: {
    growth: number;
    searchVolume: SearchVolumeTrend[];
    sentiment: SentimentAnalysis;
  };
  segments: MarketSegment[];
}

export interface Competitor {
  name: string;
  url: string;
  pricing: PricingTier[];
  strengths: string[];
  weaknesses: string[];
  marketShare?: number;
}

export interface PricingTier {
  name: string;
  price: number;
  billingFrequency: 'monthly' | 'yearly' | 'one-time';
  features: string[];
}

export interface SearchVolumeTrend {
  term: string;
  volume: number;
  trend: 'increasing' | 'stable' | 'decreasing';
}

export interface SentimentAnalysis {
  score: number; // -1 to 1
  sources: {
    twitter: number;
    reddit: number;
    productHunt: number;
  };
}

export interface MarketSegment {
  name: string;
  size: number;
  characteristics: string[];
  painPoints: string[];
  willingness_to_pay: number;
}

export interface TechnicalAnalysis {
  stack: TechStack;
  complexity: ComplexityAnalysis;
  security: SecurityAnalysis;
  scalability: ScalabilityAnalysis;
  estimatedCosts: CostEstimate;
}

export interface TechStack {
  frontend: Technology[];
  backend: Technology[];
  database: Technology[];
  infrastructure: Technology[];
  thirdPartyServices: Service[];
}

export interface Technology {
  name: string;
  version: string;
  purpose: string;
  alternatives: string[];
}

export interface Service {
  name: string;
  purpose: string;
  pricing: string;
  apiComplexity: 'low' | 'medium' | 'high';
}

export interface ComplexityAnalysis {
  score: number;
  factors: {
    codebase: number;
    infrastructure: number;
    integrations: number;
    dataModel: number;
  };
}

export interface SecurityAnalysis {
  score: number;
  vulnerabilities: Vulnerability[];
  recommendations: string[];
}

export interface Vulnerability {
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  mitigation: string;
}

export interface ScalabilityAnalysis {
  score: number;
  bottlenecks: string[];
  recommendations: string[];
  maxCapacity: {
    users: number;
    transactions: number;
    storage: number;
  };
}

export interface CostEstimate {
  development: {
    initial: number;
    monthly: number;
  };
  infrastructure: {
    initial: number;
    monthly: number;
  };
  services: {
    monthly: number;
  };
  total: {
    initial: number;
    monthly: number;
  };
}

export interface Recommendation {
  type: 'feature' | 'market' | 'technical' | 'business';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  impact: number;
  effort: number;
  roi: number;
  timeline: string;
}
