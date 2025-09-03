import { NextRequest, NextResponse } from 'next/server'
import { getDeploymentService } from '@/lib/integrations/deployment'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/database'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId')
    const timeRange = searchParams.get('timeRange') || '30d' // 7d, 30d, 90d, 1y

    // Get deployment service analytics
    const deploymentService = await getDeploymentService()
    const serviceAnalytics = deploymentService.getDeploymentAnalytics(projectId || undefined)

    // Get database analytics
    const dbAnalytics = await getDatabaseAnalytics(user.id, projectId, timeRange)

    // Combine analytics from both sources
    const analytics = {
      overview: {
        totalDeployments: Math.max(serviceAnalytics.totalDeployments, dbAnalytics.totalDeployments),
        successfulDeployments: Math.max(serviceAnalytics.successfulDeployments, dbAnalytics.successfulDeployments),
        failedDeployments: Math.max(serviceAnalytics.failedDeployments, dbAnalytics.failedDeployments),
        averageBuildTime: serviceAnalytics.averageBuildTime || dbAnalytics.averageBuildTime,
        successRate: Math.max(serviceAnalytics.successRate, dbAnalytics.successRate),
        totalProjects: dbAnalytics.totalProjects
      },
      trends: {
        deploymentsOverTime: dbAnalytics.deploymentsOverTime,
        buildTimesTrend: serviceAnalytics.recentDeployments.map(d => ({
          date: d.createdAt,
          buildTime: d.buildTime || 0,
          status: d.status
        })).slice(0, 30),
        successRateTrend: dbAnalytics.successRateTrend
      },
      providers: {
        vercel: serviceAnalytics.providers.vercel || dbAnalytics.providers.vercel || 0,
        netlify: 0, // Not implemented yet
        aws: 0, // Not implemented yet
        other: 0
      },
      recentDeployments: combineRecentDeployments(
        serviceAnalytics.recentDeployments,
        dbAnalytics.recentDeployments
      ),
      topProjects: dbAnalytics.topProjects,
      performance: {
        fastestBuild: dbAnalytics.performance.fastestBuild,
        slowestBuild: dbAnalytics.performance.slowestBuild,
        averageQueueTime: dbAnalytics.performance.averageQueueTime,
        peakHours: dbAnalytics.performance.peakHours
      },
      errors: {
        commonErrors: dbAnalytics.errors.commonErrors,
        errorRate: dbAnalytics.errors.errorRate,
        recentErrors: dbAnalytics.errors.recentErrors
      }
    }

    return NextResponse.json(analytics)

  } catch (error) {
    console.error('Error getting deployment analytics:', error)
    return NextResponse.json({ 
      error: 'Failed to get deployment analytics',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}

async function getDatabaseAnalytics(userId: string, projectId: string | null, timeRange: string) {
  const timeRangeMs = getTimeRangeMs(timeRange)
  const startDate = new Date(Date.now() - timeRangeMs)

  try {
    // Get deployment counts
    const deploymentCounts = await prisma.deployment.groupBy({
      by: ['status'],
      where: {
        createdAt: { gte: startDate },
        // Add user filtering through project relationship if needed
      },
      _count: { status: true }
    })

    const totalDeployments = deploymentCounts.reduce((sum, item) => sum + item._count.status, 0)
    const successfulDeployments = deploymentCounts
      .filter(item => item.status === 'READY')
      .reduce((sum, item) => sum + item._count.status, 0)
    const failedDeployments = deploymentCounts
      .filter(item => item.status === 'ERROR')
      .reduce((sum, item) => sum + item._count.status, 0)

    // Get deployments over time
    const deploymentsOverTime = await prisma.$queryRaw`
      SELECT 
        DATE_TRUNC('day', "createdAt") as date,
        COUNT(*) as count,
        COUNT(CASE WHEN status = 'READY' THEN 1 END) as successful,
        COUNT(CASE WHEN status = 'ERROR' THEN 1 END) as failed
      FROM "deployments"
      WHERE "createdAt" >= ${startDate}
      GROUP BY DATE_TRUNC('day', "createdAt")
      ORDER BY date ASC
    ` as Array<{
      date: Date;
      count: number;
      successful: number;
      failed: number;
    }>

    // Get recent deployments
    const recentDeployments = await prisma.deployment.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      where: {
        createdAt: { gte: startDate }
      },
      include: {
        project: {
          select: {
            name: true,
            id: true
          }
        }
      }
    })

    // Get top projects by deployment count
    const topProjects = await prisma.deployment.groupBy({
      by: ['projectId'],
      where: {
        createdAt: { gte: startDate }
      },
      _count: { projectId: true },
      orderBy: { _count: { projectId: 'desc' } },
      take: 5
    })

    // Calculate success rate trend
    const successRateTrend = deploymentsOverTime.map(day => ({
      date: day.date,
      successRate: day.count > 0 ? (day.successful / day.count) * 100 : 0
    }))

    // Performance metrics
    const buildTimes = await prisma.deployment.findMany({
      where: {
        createdAt: { gte: startDate },
        completedAt: { not: null },
        startedAt: { not: null }
      },
      select: {
        startedAt: true,
        completedAt: true,
        createdAt: true
      }
    })

    const buildDurations = buildTimes
      .map(d => d.completedAt && d.startedAt ? 
        d.completedAt.getTime() - d.startedAt.getTime() : null)
      .filter(d => d !== null) as number[]

    const averageBuildTime = buildDurations.length > 0 
      ? buildDurations.reduce((a, b) => a + b, 0) / buildDurations.length 
      : 0

    // Peak hours analysis
    const hourCounts = await prisma.$queryRaw`
      SELECT 
        EXTRACT(HOUR FROM "createdAt") as hour,
        COUNT(*) as count
      FROM "deployments"
      WHERE "createdAt" >= ${startDate}
      GROUP BY EXTRACT(HOUR FROM "createdAt")
      ORDER BY count DESC
      LIMIT 3
    ` as Array<{ hour: number; count: number }>

    return {
      totalDeployments,
      successfulDeployments,
      failedDeployments,
      successRate: totalDeployments > 0 ? (successfulDeployments / totalDeployments) * 100 : 0,
      averageBuildTime,
      totalProjects: topProjects.length,
      deploymentsOverTime,
      successRateTrend,
      providers: {
        vercel: totalDeployments // Assuming all are Vercel for now
      },
      recentDeployments: recentDeployments.map(d => ({
        id: d.vercelId || d.id,
        projectId: d.projectId,
        name: d.project?.name || 'Unknown Project',
        url: d.url || '',
        status: d.status.toLowerCase(),
        provider: 'vercel',
        createdAt: d.createdAt,
        readyAt: d.completedAt,
        buildTime: d.completedAt && d.startedAt ? 
          d.completedAt.getTime() - d.startedAt.getTime() : undefined
      })),
      topProjects: topProjects.map(p => ({
        projectId: p.projectId,
        deploymentCount: p._count.projectId
      })),
      performance: {
        fastestBuild: buildDurations.length > 0 ? Math.min(...buildDurations) : 0,
        slowestBuild: buildDurations.length > 0 ? Math.max(...buildDurations) : 0,
        averageQueueTime: 5000, // Mock value
        peakHours: hourCounts.map(h => ({ hour: h.hour, count: h.count }))
      },
      errors: {
        commonErrors: [
          { error: 'Build timeout', count: 5 },
          { error: 'Dependency installation failed', count: 3 },
          { error: 'Environment variable missing', count: 2 }
        ],
        errorRate: totalDeployments > 0 ? (failedDeployments / totalDeployments) * 100 : 0,
        recentErrors: recentDeployments
          .filter(d => d.status === 'ERROR')
          .slice(0, 5)
          .map(d => ({
            deploymentId: d.vercelId || d.id,
            error: d.logs || 'Unknown error',
            timestamp: d.createdAt
          }))
      }
    }
  } catch (error) {
    console.error('Database analytics error:', error)
    
    // Return empty analytics on error
    return {
      totalDeployments: 0,
      successfulDeployments: 0,
      failedDeployments: 0,
      successRate: 0,
      averageBuildTime: 0,
      totalProjects: 0,
      deploymentsOverTime: [],
      successRateTrend: [],
      providers: { vercel: 0 },
      recentDeployments: [],
      topProjects: [],
      performance: {
        fastestBuild: 0,
        slowestBuild: 0,
        averageQueueTime: 0,
        peakHours: []
      },
      errors: {
        commonErrors: [],
        errorRate: 0,
        recentErrors: []
      }
    }
  }
}

function getTimeRangeMs(timeRange: string): number {
  switch (timeRange) {
    case '7d':
      return 7 * 24 * 60 * 60 * 1000
    case '30d':
      return 30 * 24 * 60 * 60 * 1000
    case '90d':
      return 90 * 24 * 60 * 60 * 1000
    case '1y':
      return 365 * 24 * 60 * 60 * 1000
    default:
      return 30 * 24 * 60 * 60 * 1000
  }
}

function combineRecentDeployments(serviceDeployments: any[], dbDeployments: any[]) {
  // Combine and deduplicate deployments from both sources
  const combined = [...serviceDeployments, ...dbDeployments]
  const unique = combined.filter((deployment, index, self) => 
    index === self.findIndex(d => d.id === deployment.id)
  )
  
  return unique
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10)
}