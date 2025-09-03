export interface AppAnalysis {
  url: string
  title: string
  score: number
  category: string
  painPoints: string[]
  opportunities: string[]
  cloneStrategy: {
    name: string
    positioning: string
    pricing: string
    differentiation: string
  }
  marketSize: string
  complexity: number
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
    deployment: string
  }
}

export interface CodeGeneration {
  files: GeneratedFile[]
  instructions: string
  deployUrl?: string
}

export interface GeneratedFile {
  path: string
  content: string
  type: 'component' | 'api' | 'config' | 'style'
}