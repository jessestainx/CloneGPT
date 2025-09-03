export const APP_CONFIG = {
  name: 'CloneGPT',
  description: 'Turn any app into a $35k/month opportunity',
  url: 'https://clonegpt.com',
  version: '1.0.0'
}

export const PRICING_PLANS = {
  explorer: {
    name: 'Explorer',
    price: 0,
    analyses: 3,
    features: ['Basic analysis', 'Community support', 'Public results']
  },
  founder: {
    name: 'Founder',
    price: 97,
    analyses: 20,
    features: ['Complete analysis', 'Code generation', 'Priority support', 'Private results']
  },
  agency: {
    name: 'Agency',
    price: 297,
    analyses: 100,
    features: ['White-label', 'API access', 'Team collaboration', 'Custom branding']
  },
  enterprise: {
    name: 'Enterprise',
    price: 997,
    analyses: -1,
    features: ['Unlimited analyses', 'Custom AI models', 'Dedicated support', 'SLA guarantee']
  }
}

export const ANALYSIS_CATEGORIES = [
  'productivity',
  'scheduling',
  'design',
  'marketing',
  'finance',
  'communication',
  'education',
  'health',
  'entertainment',
  'ecommerce'
]

export const TECH_STACKS = {
  simple: {
    frontend: 'Next.js + TypeScript + Tailwind',
    backend: 'Next.js API + Prisma',
    database: 'PostgreSQL',
    deployment: 'Vercel'
  },
  intermediate: {
    frontend: 'Next.js + TypeScript + Tailwind + Framer Motion',
    backend: 'Next.js API + Prisma + Redis',
    database: 'PostgreSQL + Redis',
    deployment: 'Vercel + Edge Functions'
  },
  advanced: {
    frontend: 'Next.js + TypeScript + Tailwind + Framer Motion',
    backend: 'Node.js + Express + Prisma + Redis + Queue',
    database: 'PostgreSQL + Redis + S3',
    deployment: 'AWS + Docker + Kubernetes'
  }
}

export const SCORE_THRESHOLDS = {
  excellent: 9,
  high: 8,
  good: 7,
  medium: 6,
  low: 5
}

export const SCORE_LABELS = {
  9: 'EXCEPTIONAL OPPORTUNITY',
  8: 'HIGH OPPORTUNITY',
  7: 'GOOD OPPORTUNITY',
  6: 'MEDIUM OPPORTUNITY',
  5: 'LOW OPPORTUNITY',
  default: 'NOT RECOMMENDED'
}

export const API_LIMITS = {
  free: {
    analyses: 3,
    requests: 100
  },
  paid: {
    analyses: 20,
    requests: 1000
  },
  enterprise: {
    analyses: -1,
    requests: -1
  }
}

export const DEMO_DATA = {
  totalAnalyses: 2847,
  revenueGenerated: 2300000,
  mvpsLaunched: 847,
  activeUsers: 1234,
  conversionRate: 12.5,
  avgScore: 7.8
}