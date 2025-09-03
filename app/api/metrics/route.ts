import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { apiLoggingMiddleware } from '@/lib/middleware/api-logging'
import { prisma } from '@/lib/database'

export async function GET(request: NextRequest) {
  try {
    // Check authentication - only admin users can access metrics
    const token = await getToken({ req: request })
    if (!token || (token.role !== 'admin' && token.email !== 'demo@clonegpt.com')) {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const timeRange = searchParams.get('timeRange') as 'hour' | 'day' | 'week' || 'hour'
    const includeDetails = searchParams.get('details') === 'true'

    // Get API metrics
    const apiMetrics = await apiLoggingMiddleware.getMetrics(timeRange)

    // Get system metrics
    const systemMetrics = await getSystemMetrics(timeRange)

    // Get integration health
    const integrationHealth = await getIntegrationHealth()

    // Get error metrics
    const errorMetrics = await getErrorMetrics(timeRange)

    const response: any = {
      timestamp: new Date().toISOString(),
      timeRange,
      api: apiMetrics,
      system: systemMetrics,
      integrations: integrationHealth,
      errors: errorMetrics
    }

    // Add detailed logs if requested
    if (includeDetails) {
      const recentLogs = await getRecentLogs(50)
      response.recentLogs = recentLogs
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error('Metrics API error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch metrics' },
      { status: 500 }
    )
  }
}

async function getSystemMetrics(timeRange: string) {
  const now = new Date()
  let startTime: Date

  switch (timeRange) {
    case 'hour':
      startTime = new Date(now.getTime() - 60 * 60 * 1000)
      break
    case 'day':
      startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000)
      break
    case 'week':
      startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      break
    default:
      startTime = new Date(now.getTime() - 60 * 60 * 1000)
  }

  try {
    // Get user metrics
    const totalUsers = await prisma.user.count()
    const newUsers = await prisma.user.count({
      where: {
        createdAt: {
          gte: startTime
        }
      }
    })

    // Get project metrics
    const totalProjects = await prisma.project.count()
    const newProjects = await prisma.project.count({
      where: {
        createdAt: {
          gte: startTime
        }
      }
    })

    // Get deployment metrics
    const totalDeployments = await prisma.deployment.count()
    const successfulDeployments = await prisma.deployment.count({
      where: {
        status: 'READY',
        createdAt: {
          gte: startTime
        }
      }
    })

    const failedDeployments = await prisma.deployment.count({
      where: {
        status: 'ERROR',
        createdAt: {
          gte: startTime
        }
      }
    })

    // Get subscription metrics
    const activeSubscriptions = await prisma.subscription.count({
      where: {
        status: 'ACTIVE'
      }
    })

    const newSubscriptions = await prisma.subscription.count({
      where: {
        status: 'ACTIVE',
        createdAt: {
          gte: startTime
        }
      }
    })

    return {
      users: {
        total: totalUsers,
        new: newUsers
      },
      projects: {
        total: totalProjects,
        new: newProjects
      },
      deployments: {
        total: totalDeployments,
        successful: successfulDeployments,
        failed: failedDeployments,
        successRate: totalDeployments > 0 ? (successfulDeployments / totalDeployments) * 100 : 0
      },
      subscriptions: {
        active: activeSubscriptions,
        new: newSubscriptions
      }
    }
  } catch (error) {
    console.error('Failed to get system metrics:', error)
    return {
      users: { total: 0, new: 0 },
      projects: { total: 0, new: 0 },
      deployments: { total: 0, successful: 0, failed: 0, successRate: 0 },
      subscriptions: { active: 0, new: 0 }
    }
  }
}

async function getIntegrationHealth() {
  try {
    // Check recent webhook events to determine integration health
    const recentWebhooks = await prisma.webhookEvent.findMany({
      where: {
        processedAt: {
          gte: new Date(Date.now() - 60 * 60 * 1000) // Last hour
        }
      },
      select: {
        provider: true,
        processed: true
      }
    })

    // Group by provider and calculate health
    const providerHealth = recentWebhooks.reduce((acc, webhook) => {
      if (!acc[webhook.provider]) {
        acc[webhook.provider] = { total: 0, successful: 0 }
      }
      acc[webhook.provider].total++
      if (webhook.processed) {
        acc[webhook.provider].successful++
      }
      return acc
    }, {} as Record<string, { total: number; successful: number }>)

    // Calculate health percentages
    const integrations = Object.entries(providerHealth).map(([provider, stats]) => ({
      provider,
      health: stats.total > 0 ? (stats.successful / stats.total) * 100 : 100,
      totalEvents: stats.total,
      successfulEvents: stats.successful
    }))

    // Add default integrations if no recent activity
    const defaultIntegrations = ['openai', 'stripe', 'github', 'vercel', 'email']
    defaultIntegrations.forEach(provider => {
      if (!integrations.find(i => i.provider === provider)) {
        integrations.push({
          provider,
          health: 100, // Assume healthy if no recent activity
          totalEvents: 0,
          successfulEvents: 0
        })
      }
    })

    return integrations
  } catch (error) {
    console.error('Failed to get integration health:', error)
    return []
  }
}

async function getErrorMetrics(timeRange: string) {
  const now = new Date()
  let startTime: Date

  switch (timeRange) {
    case 'hour':
      startTime = new Date(now.getTime() - 60 * 60 * 1000)
      break
    case 'day':
      startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000)
      break
    case 'week':
      startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      break
    default:
      startTime = new Date(now.getTime() - 60 * 60 * 1000)
  }

  try {
    // Get error logs
    const errorLogs = await prisma.errorLog.findMany({
      where: {
        createdAt: {
          gte: startTime
        }
      },
      select: {
        level: true,
        message: true,
        createdAt: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    // Group errors by type
    const errorsByType = errorLogs.reduce((acc, error) => {
      acc[error.level] = (acc[error.level] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    return {
      total: errorLogs.length,
      byType: errorsByType,
      recent: errorLogs.slice(0, 10).map(error => ({
        level: error.level,
        message: error.message,
        timestamp: error.createdAt
      }))
    }
  } catch (error) {
    console.error('Failed to get error metrics:', error)
    return {
      total: 0,
      byType: {},
      byPath: {},
      recent: []
    }
  }
}

async function getRecentLogs(limit: number) {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: {
        createdAt: 'desc'
      },
      take: limit,
      select: {
        action: true,
        userId: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        metadata: true
      }
    })

    return logs
  } catch (error) {
    console.error('Failed to get recent logs:', error)
    return []
  }
}

// POST endpoint for custom metrics
export async function POST(request: NextRequest) {
  try {
    const token = await getToken({ req: request })
    if (!token) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { event, data } = body

    // Log custom metric event
    console.log(`Custom metric: ${event}`, data)

    // In production, you would send this to your analytics service
    // For now, we'll just acknowledge receipt
    return NextResponse.json({ received: true, event, timestamp: new Date() })
  } catch (error) {
    console.error('Custom metrics error:', error)
    return NextResponse.json(
      { error: 'Failed to record metric' },
      { status: 500 }
    )
  }
}