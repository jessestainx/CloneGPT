import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getConfig, validateConfig, isIntegrationConfigured } from '@/lib/config/index'
import { prisma } from '@/lib/database'

export async function GET(request: NextRequest) {
  try {
    // Check authentication for detailed health info
    const token = await getToken({ req: request })
    const isAdmin = token && (token.role === 'admin' || token.email === 'demo@clonegpt.com')
    
    const config = getConfig()
    const validation = validateConfig(config)
    
    // Basic health info (always available)
    const basicHealth = {
      status: validation.valid ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      environment: config.app.environment,
      version: config.app.version
    }

    // Return basic info for non-admin users
    if (!isAdmin) {
      return NextResponse.json(basicHealth)
    }

    // Detailed health info for admin users
    const integrations = ['openai', 'stripe', 'github', 'vercel', 'email', 'analytics']
    const integrationStatus = integrations.map(integration => ({
      name: integration,
      configured: isIntegrationConfigured(integration as any),
      enabled: config.integrations[integration as keyof typeof config.integrations].enabled
    }))

    const configuredCount = integrationStatus.filter(i => i.configured).length

    // Check database connectivity
    let databaseHealth: { connected: boolean; error: string | null } = { connected: false, error: null }
    try {
      await prisma.$queryRaw`SELECT 1`
      databaseHealth.connected = true
    } catch (error) {
      databaseHealth.error = error instanceof Error ? error.message : 'Connection failed'
    }

    // Production readiness assessment
    const productionIssues = []
    
    if (config.app.environment === 'development') {
      productionIssues.push('Environment is set to development')
    }
    
    if (config.features.enableMocks) {
      productionIssues.push('Mock mode is enabled')
    }
    
    if (!config.security.enableRateLimit) {
      productionIssues.push('Rate limiting is disabled')
    }
    
    if (configuredCount < integrations.length / 2) {
      productionIssues.push('Less than half of integrations are configured')
    }
    
    if (config.database.url.includes('localhost')) {
      productionIssues.push('Using local database')
    }

    const detailedHealth = {
      ...basicHealth,
      validation: {
        valid: validation.valid,
        errors: validation.errors
      },
      database: databaseHealth,
      integrations: {
        total: integrations.length,
        configured: configuredCount,
        details: integrationStatus
      },
      features: {
        enableMocks: config.features.enableMocks,
        enableRateLimit: config.features.enableRateLimit,
        enableAnalytics: config.features.enableAnalytics,
        enableCaching: config.features.enableCaching
      },
      security: {
        enableRateLimit: config.security.enableRateLimit,
        rateLimitMax: config.security.rateLimitMax,
        rateLimitWindow: config.security.rateLimitWindow,
        enableCors: config.security.enableCors
      },
      productionReadiness: {
        ready: productionIssues.length === 0,
        issues: productionIssues
      }
    }

    return NextResponse.json(detailedHealth)
  } catch (error) {
    console.error('Config health check error:', error)
    return NextResponse.json(
      {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// POST endpoint for configuration validation
export async function POST(request: NextRequest) {
  try {
    const token = await getToken({ req: request })
    if (!token || (token.role !== 'admin' && token.email !== 'demo@clonegpt.com')) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { config: configToValidate } = body

    if (!configToValidate) {
      return NextResponse.json(
        { error: 'Configuration object is required' },
        { status: 400 }
      )
    }

    const validation = validateConfig(configToValidate)
    
    return NextResponse.json({
      valid: validation.valid,
      errors: validation.errors,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Config validation error:', error)
    return NextResponse.json(
      { error: 'Failed to validate configuration' },
      { status: 500 }
    )
  }
}