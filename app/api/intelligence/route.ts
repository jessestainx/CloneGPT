import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { businessIntelligence } from '@/lib/business-intelligence'
import { logger } from '@/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.email !== 'demo@clonegpt.com') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')

    switch (type) {
      case 'financial':
        const period = searchParams.get('period') as 'monthly' | 'quarterly' | 'yearly' || 'monthly'
        const report = await businessIntelligence.generateFinancialReport(period)
        return NextResponse.json(report)

      case 'investor':
        const dashboard = await businessIntelligence.generateInvestorDashboard()
        return NextResponse.json(dashboard)

      case 'churn':
        const churnAnalysis = await businessIntelligence.generateChurnAnalysis()
        return NextResponse.json(churnAnalysis)

      case 'growth':
        const months = parseInt(searchParams.get('months') || '12')
        const projections = await businessIntelligence.generateGrowthProjections(months)
        return NextResponse.json(projections)

      case 'competitive':
        const competitive = await businessIntelligence.generateCompetitiveAnalysis()
        return NextResponse.json(competitive)

      case 'metrics':
        const metrics = businessIntelligence.getBusinessMetrics()
        return NextResponse.json(metrics)

      default:
        return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
    }
  } catch (error) {
    logger.error('Intelligence API error', { error })
    return NextResponse.json({ error: 'Intelligence API failed' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { action } = body

    switch (action) {
      case 'track-kpi':
        await businessIntelligence.trackKPI(body.metric, body.value, body.tags)
        return NextResponse.json({ success: true })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    logger.error('Intelligence API POST error', { error })
    return NextResponse.json({ error: 'Intelligence API failed' }, { status: 500 })
  }
}