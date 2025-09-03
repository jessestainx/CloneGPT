import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { infrastructure } from '@/lib/infrastructure'
import { marketing } from '@/lib/marketing'
import { logger } from '@/lib/logger'

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.email !== 'demo@clonegpt.com') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { action } = await request.json()

    switch (action) {
      case 'deploy-production':
        const deploymentId = await infrastructure.setupProduction({
          environment: 'production',
          domain: 'clonegpt.com',
          ssl: true,
          cdn: true,
          loadBalancer: true,
          autoScaling: true
        })
        return NextResponse.json({ deploymentId, success: true })

      case 'launch-marketing':
        const campaigns = await Promise.all([
          marketing.launchProductHunt(),
          marketing.launchSocialCampaign('twitter', { text: '🚀 CloneGPT is live!' }),
          marketing.launchSocialCampaign('linkedin', { text: 'AI-powered app cloning platform launched!' })
        ])
        return NextResponse.json({ campaigns, success: true })

      case 'setup-seo':
        await marketing.optimizeSEO('https://clonegpt.com', {
          keywords: ['ai app cloning', 'app analysis', 'code generation', 'startup tools'],
          metaTitle: 'CloneGPT - AI-Powered App Cloning Platform',
          metaDescription: 'Turn any app into a $35k/month opportunity with AI analysis and code generation',
          canonicalUrl: 'https://clonegpt.com',
          structuredData: {}
        })
        return NextResponse.json({ success: true })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    logger.error('Launch API error', { error })
    return NextResponse.json({ error: 'Launch failed' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')

    switch (type) {
      case 'infrastructure':
        const status = await infrastructure.getInfrastructureStatus()
        return NextResponse.json(status)

      case 'campaigns':
        const metrics = marketing.getCampaignMetrics()
        return NextResponse.json(metrics)

      default:
        return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
    }
  } catch (error) {
    logger.error('Launch API GET error', { error })
    return NextResponse.json({ error: 'Failed to get launch data' }, { status: 500 })
  }
}