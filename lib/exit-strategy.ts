interface ExitScenario {
  type: 'ipo' | 'acquisition' | 'merger'
  timeline: string
  valuation: number
  probability: number
  requirements: string[]
  risks: string[]
}

interface Acquirer {
  name: string
  type: 'strategic' | 'financial'
  synergies: string[]
  valuation_multiple: number
  likelihood: number
}

export class ExitStrategyService {
  private scenarios: ExitScenario[] = [
    {
      type: 'ipo',
      timeline: '36-48 months',
      valuation: 2000000000, // $2B
      probability: 0.65,
      requirements: [
        '$100M+ ARR',
        '40%+ growth rate',
        'Rule of 40 > 40',
        'Strong unit economics',
        'Market leadership position',
        'Experienced management team'
      ],
      risks: [
        'Market volatility',
        'Regulatory changes',
        'Competition intensification',
        'Economic downturn'
      ]
    },
    {
      type: 'acquisition',
      timeline: '18-24 months',
      valuation: 1500000000, // $1.5B
      probability: 0.75,
      requirements: [
        '$50M+ ARR',
        'Strategic value to acquirer',
        'Strong technology moat',
        'Proven scalability',
        'Clean cap table'
      ],
      risks: [
        'Integration challenges',
        'Cultural mismatch',
        'Key talent retention',
        'Customer churn'
      ]
    },
    {
      type: 'merger',
      timeline: '24-30 months',
      valuation: 1200000000, // $1.2B
      probability: 0.45,
      requirements: [
        'Complementary business model',
        'Similar scale and growth',
        'Synergy opportunities',
        'Aligned vision'
      ],
      risks: [
        'Execution complexity',
        'Regulatory approval',
        'Shareholder alignment',
        'Market timing'
      ]
    }
  ]

  private potentialAcquirers: Acquirer[] = [
    {
      name: 'Microsoft',
      type: 'strategic',
      synergies: ['Azure integration', 'GitHub ecosystem', 'Developer tools'],
      valuation_multiple: 15,
      likelihood: 0.8
    },
    {
      name: 'Google',
      type: 'strategic',
      synergies: ['Cloud platform', 'AI capabilities', 'Developer ecosystem'],
      valuation_multiple: 12,
      likelihood: 0.7
    },
    {
      name: 'Salesforce',
      type: 'strategic',
      synergies: ['Platform ecosystem', 'Enterprise customers', 'AppExchange'],
      valuation_multiple: 10,
      likelihood: 0.6
    },
    {
      name: 'Atlassian',
      type: 'strategic',
      synergies: ['Developer tools', 'Team collaboration', 'Marketplace'],
      valuation_multiple: 8,
      likelihood: 0.75
    },
    {
      name: 'KKR',
      type: 'financial',
      synergies: ['Growth capital', 'Operational expertise', 'Exit experience'],
      valuation_multiple: 6,
      likelihood: 0.5
    }
  ]

  getExitScenarios(): ExitScenario[] {
    return this.scenarios.sort((a, b) => b.probability - a.probability)
  }

  getPotentialAcquirers(): Acquirer[] {
    return this.potentialAcquirers.sort((a, b) => b.likelihood - a.likelihood)
  }

  calculateOptimalExit(currentMetrics: any): any {
    const currentARR = currentMetrics.revenue?.arr || 6000000
    const growthRate = currentMetrics.revenue?.growth || 25
    const ruleOf40 = growthRate + (currentMetrics.unit_economics?.margin || 85)

    const ipoReadiness = this.assessIPOReadiness(currentARR, growthRate, ruleOf40)
    const acquisitionValue = this.calculateAcquisitionValue(currentARR)
    
    const recommendation = ipoReadiness.score > 80 ? 'ipo' : 'acquisition'
    
    return {
      recommendation,
      timeline: recommendation === 'ipo' ? '36-48 months' : '18-24 months',
      estimated_valuation: recommendation === 'ipo' ? 2000000000 : acquisitionValue,
      readiness_score: ipoReadiness.score,
      key_milestones: this.getKeyMilestones(recommendation),
      next_steps: this.getNextSteps(recommendation),
      risk_factors: this.getRiskFactors(recommendation)
    }
  }

  generateExitPlan(): any {
    return {
      executive_summary: {
        primary_strategy: 'IPO with strategic acquisition backup',
        target_timeline: '36 months',
        estimated_valuation: '$1.5-2.0B',
        probability_of_success: '70%'
      },
      scenarios: this.getExitScenarios(),
      potential_acquirers: this.getPotentialAcquirers(),
      preparation_roadmap: {
        'Year 1': [
          'Achieve $25M ARR',
          'Expand international presence',
          'Build enterprise sales team',
          'Strengthen IP portfolio'
        ],
        'Year 2': [
          'Reach $50M ARR',
          'Complete Series B funding',
          'Establish market leadership',
          'Build strategic partnerships'
        ],
        'Year 3': [
          'Scale to $100M ARR',
          'IPO preparation or acquisition process',
          'Optimize unit economics',
          'Complete management team'
        ]
      },
      value_drivers: [
        'AI-powered differentiation',
        'Network effects and data moat',
        'High-margin SaaS model',
        'Large addressable market',
        'Strong unit economics'
      ],
      risk_mitigation: [
        'Diversify revenue streams',
        'Build competitive moats',
        'Retain key talent',
        'Maintain growth trajectory',
        'Ensure regulatory compliance'
      ]
    }
  }

  private assessIPOReadiness(arr: number, growth: number, ruleOf40: number): any {
    let score = 0
    
    // ARR threshold (30 points)
    if (arr >= 100000000) score += 30
    else if (arr >= 50000000) score += 20
    else score += (arr / 50000000) * 20
    
    // Growth rate (25 points)
    if (growth >= 50) score += 25
    else if (growth >= 25) score += 20
    else score += (growth / 25) * 20
    
    // Rule of 40 (25 points)
    if (ruleOf40 >= 40) score += 25
    else score += (ruleOf40 / 40) * 25
    
    // Market position (20 points)
    score += 18 // Assuming strong market position
    
    return {
      score: Math.min(100, score),
      arr_score: Math.min(30, (arr / 100000000) * 30),
      growth_score: Math.min(25, (growth / 50) * 25),
      efficiency_score: Math.min(25, (ruleOf40 / 40) * 25),
      market_score: 18
    }
  }

  private calculateAcquisitionValue(arr: number): number {
    const averageMultiple = 10 // 10x ARR multiple
    return arr * averageMultiple
  }

  private getKeyMilestones(strategy: string): string[] {
    if (strategy === 'ipo') {
      return [
        'Achieve $100M ARR',
        'Maintain 40%+ growth',
        'Complete SOX compliance',
        'Build public company team',
        'File S-1 registration'
      ]
    } else {
      return [
        'Reach $50M ARR',
        'Demonstrate strategic value',
        'Clean up cap table',
        'Prepare data room',
        'Engage investment bankers'
      ]
    }
  }

  private getNextSteps(strategy: string): string[] {
    if (strategy === 'ipo') {
      return [
        'Hire CFO with public company experience',
        'Implement financial controls',
        'Build investor relations function',
        'Strengthen board composition',
        'Prepare for regulatory scrutiny'
      ]
    } else {
      return [
        'Identify strategic acquirers',
        'Build relationships with buyers',
        'Prepare acquisition materials',
        'Optimize business metrics',
        'Engage M&A advisors'
      ]
    }
  }

  private getRiskFactors(strategy: string): string[] {
    if (strategy === 'ipo') {
      return [
        'Market volatility affecting valuations',
        'Regulatory changes in tech sector',
        'Competition from larger players',
        'Economic downturn impact'
      ]
    } else {
      return [
        'Integration challenges post-acquisition',
        'Key talent retention issues',
        'Customer churn during transition',
        'Cultural mismatch with acquirer'
      ]
    }
  }
}

export const exitStrategy = new ExitStrategyService()