import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { enterpriseService } from '@/lib/enterprise'
import { aiOrchestrator } from '@/lib/ai-orchestrator'
import { marketIntelligence } from '@/lib/market-intelligence'
import { logger } from '@/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')

    switch (action) {
      case 'features':
        return NextResponse.json(enterpriseService.getEnterpriseFeatures())
      
      case 'analytics':
        const timeRange = searchParams.get('timeRange') || '30d'
        const analytics = await enterpriseService.getAdvancedAnalytics(user.id, timeRange)
        return NextResponse.json(analytics)
      
      case 'ai-stats':
        const aiStats = aiOrchestrator.getModelStats()
        return NextResponse.json(aiStats)
      
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    logger.error('Enterprise API error', { error })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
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
      case 'create-white-label':
        const whiteLabelId = await enterpriseService.createWhiteLabel(user.id, body.config)
        return NextResponse.json({ whiteLabelId, success: true })
      
      case 'create-team':
        const teamId = await enterpriseService.createTeam(user.id, body.teamName)
        return NextResponse.json({ teamId, success: true })
      
      case 'invite-member':
        await enterpriseService.inviteTeamMember(body.teamId, body.email, body.role)
        return NextResponse.json({ success: true })
      
      case 'setup-integration':
        const integrationId = await enterpriseService.setupCustomIntegration(user.id, body.integration)
        return NextResponse.json({ integrationId, success: true })
      
      case 'generate-api-key':
        const apiKey = await enterpriseService.generateAPIKey(user.id, body.name)
        return NextResponse.json({ apiKey, success: true })
      
      case 'setup-sla':
        await enterpriseService.setupSLA(user.id, body.tier)
        return NextResponse.json({ success: true })
      
      case 'market-analysis':
        const marketData = await marketIntelligence.analyzeMarket(body.category, body.keywords)
        return NextResponse.json(marketData)
      
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    logger.error('Enterprise API POST error', { error })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}