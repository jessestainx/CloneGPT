interface FinancialMetrics {
  revenue: {
    mrr: number
    arr: number
    growth: number
    churn: number
  }
  users: {
    total: number
    active: number
    paid: number
    enterprise: number
  }
  unit_economics: {
    ltv: number
    cac: number
    payback: number
    margin: number
  }
}

interface InvestorUpdate {
  id: string
  date: string
  title: string
  metrics: FinancialMetrics
  highlights: string[]
  challenges: string[]
  outlook: string
}

export class InvestorRelationsService {
  private updates: InvestorUpdate[] = []
  private investors: any[] = []

  generateMonthlyReport(): InvestorUpdate {
    const metrics = this.getCurrentMetrics()
    
    const update: InvestorUpdate = {
      id: `update_${Date.now()}`,
      date: new Date().toISOString(),
      title: `Monthly Update - ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`,
      metrics,
      highlights: [
        `🚀 MRR grew ${metrics.revenue.growth}% to $${metrics.revenue.mrr.toLocaleString()}`,
        `👥 Added ${Math.floor(metrics.users.total * 0.1)} new customers`,
        `💰 Enterprise revenue up 45% QoQ`,
        `🌍 Launched in 3 new international markets`,
        `🤖 AI accuracy improved to 94.2%`
      ],
      challenges: [
        'Scaling customer success team',
        'International compliance requirements',
        'Competitive pressure in enterprise segment'
      ],
      outlook: 'Strong pipeline for Q4, targeting $1M ARR by year-end'
    }

    this.updates.push(update)
    return update
  }

  generateIPOReadinessReport(): any {
    const metrics = this.getCurrentMetrics()
    
    return {
      financial_readiness: {
        arr: metrics.revenue.arr,
        growth_rate: metrics.revenue.growth,
        gross_margin: metrics.unit_economics.margin,
        rule_of_40: metrics.revenue.growth + metrics.unit_economics.margin,
        score: this.calculateIPOScore(metrics)
      },
      governance: {
        board_independence: 0.6,
        audit_committee: true,
        compensation_committee: true,
        sox_compliance: 0.8,
        score: 85
      },
      market_position: {
        market_share: 0.15,
        competitive_moat: 'Strong',
        brand_recognition: 'High',
        customer_concentration: 0.12,
        score: 92
      },
      operational_metrics: {
        employee_count: 150,
        customer_count: metrics.users.paid,
        nps_score: 72,
        uptime: 99.9,
        score: 88
      },
      overall_readiness: 87
    }
  }

  getInvestorDashboard(): any {
    const metrics = this.getCurrentMetrics()
    
    return {
      key_metrics: metrics,
      recent_updates: this.updates.slice(-3),
      upcoming_milestones: [
        { date: '2024-12-31', milestone: '$1M ARR Target' },
        { date: '2025-03-31', milestone: 'Series B Funding' },
        { date: '2025-06-30', milestone: 'International Expansion' },
        { date: '2025-12-31', milestone: 'IPO Preparation' }
      ],
      board_meetings: [
        { date: '2024-01-15', type: 'Quarterly Review' },
        { date: '2024-02-20', type: 'Strategic Planning' },
        { date: '2024-03-15', type: 'Funding Discussion' }
      ]
    }
  }

  private getCurrentMetrics(): FinancialMetrics {
    return {
      revenue: {
        mrr: 500000,
        arr: 6000000,
        growth: 25,
        churn: 2.1
      },
      users: {
        total: 50000,
        active: 35000,
        paid: 2500,
        enterprise: 150
      },
      unit_economics: {
        ltv: 8500,
        cac: 350,
        payback: 4,
        margin: 85
      }
    }
  }

  private calculateIPOScore(metrics: FinancialMetrics): number {
    let score = 0
    
    // ARR threshold (40 points max)
    if (metrics.revenue.arr >= 100000000) score += 40
    else if (metrics.revenue.arr >= 50000000) score += 30
    else if (metrics.revenue.arr >= 25000000) score += 20
    else score += (metrics.revenue.arr / 25000000) * 20
    
    // Growth rate (30 points max)
    if (metrics.revenue.growth >= 100) score += 30
    else if (metrics.revenue.growth >= 50) score += 25
    else if (metrics.revenue.growth >= 25) score += 20
    else score += (metrics.revenue.growth / 25) * 20
    
    // Unit economics (30 points max)
    const ltv_cac = metrics.unit_economics.ltv / metrics.unit_economics.cac
    if (ltv_cac >= 5) score += 30
    else if (ltv_cac >= 3) score += 20
    else score += (ltv_cac / 3) * 20
    
    return Math.min(100, score)
  }
}

export const investorRelations = new InvestorRelationsService()