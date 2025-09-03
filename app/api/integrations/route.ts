import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getConfig } from '@/lib/config/index'
import IntegrationManager from '@/lib/integrations/manager'

const integrationManager = IntegrationManager.getInstance()

export async function GET(request: NextRequest) {
  try {
    // Check authentication - only authenticated users can access integration status
    const token = await getToken({ req: request })
    if (!token) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const includeConfig = searchParams.get('config') === 'true'
    const includeMetrics = searchParams.get('metrics') === 'true'

    // Get all integration statuses
    const healthStatus = integrationManager.getHealth()
    const metrics = includeMetrics ? integrationManager.getMetrics() : null
    
    // Convert health status to array format
    const integrations = Object.entries(healthStatus).map(([name, status]) => ({
      name,
      status,
      ...(metrics && { metrics: metrics[name as keyof typeof metrics] }),
      config: undefined as any // Will be populated if includeConfig is true
    }))

    // Add configuration info if requested (admin only)
    if (includeConfig && (token.role === 'admin' || token.email === 'demo@clonegpt.com')) {
      const config = getConfig()
      
      // Add configuration status for each integration
      integrations.forEach(integration => {
        switch (integration.name) {
          case 'openai':
            integration.config = {
              configured: !!config.integrations.openai.apiKey && 
                          config.integrations.openai.apiKey !== 'sk-demo-key-for-development',
              model: config.integrations.openai.model,
              maxTokens: config.integrations.openai.maxTokens
            }
            break
          case 'stripe':
            integration.config = {
              configured: !!config.integrations.stripe.secretKey && 
                          config.integrations.stripe.secretKey !== 'sk_test_demo',
              webhookConfigured: !!config.integrations.stripe.webhookSecret
            }
            break
          case 'github':
            integration.config = {
              configured: !!config.integrations.github.token && 
                          config.integrations.github.token !== 'ghp_demo',
              webhookConfigured: !!config.integrations.github.webhookSecret
            }
            break
          case 'vercel':
            integration.config = {
              configured: !!config.integrations.vercel.token && 
                          config.integrations.vercel.token !== 'demo-token',
              webhookConfigured: !!config.integrations.vercel.webhookSecret
            }
            break
          case 'email':
            integration.config = {
              configured: config.integrations.email.provider !== 'mock',
              provider: config.integrations.email.provider
            }
            break
          case 'analytics':
            integration.config = {
              configured: config.integrations.analytics.provider !== 'mock',
              provider: config.integrations.analytics.provider
            }
            break
        }
      })
    }

    return NextResponse.json({
      integrations,
      timestamp: new Date().toISOString(),
      totalIntegrations: integrations.length,
      connectedIntegrations: integrations.filter(i => i.status === 'connected').length,
      mockIntegrations: integrations.filter(i => i.status === 'mock').length,
      errorIntegrations: integrations.filter(i => i.status === 'error').length,
      disconnectedIntegrations: integrations.filter(i => i.status === 'disconnected').length
    })
  } catch (error) {
    console.error('Integration status API error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch integration status' },
      { status: 500 }
    )
  }
}

// Update integration configuration
export async function PUT(request: NextRequest) {
  try {
    const token = await getToken({ req: request })
    if (!token || (token.role !== 'admin' && token.email !== 'demo@clonegpt.com')) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { integration, config: newConfig } = body

    if (!integration || !newConfig) {
      return NextResponse.json(
        { error: 'Integration name and config are required' },
        { status: 400 }
      )
    }

    // TODO: Implement updateIntegrationConfig method in IntegrationManager
    // For now, return a placeholder response
    return NextResponse.json({
      success: false,
      integration,
      message: 'Integration configuration update not yet implemented'
    }, { status: 501 })
  } catch (error) {
    console.error('Integration config update error:', error)
    return NextResponse.json(
      { error: 'Failed to update integration configuration' },
      { status: 500 }
    )
  }
}