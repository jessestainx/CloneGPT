import { NextRequest, NextResponse } from 'next/server'
import { getDeploymentService } from '@/lib/integrations/deployment'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/database'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const deploymentId = params.id

    // Get deployment service
    const deploymentService = await getDeploymentService()
    
    // Get deployment status from Vercel
    const status = await deploymentService.getDeploymentStatus(deploymentId)

    if (!status.success || !status.data) {
      return NextResponse.json({ 
        error: 'Deployment not found',
        deploymentId 
      }, { status: 404 })
    }

    // Update database record if exists
    try {
      await prisma.deployment.updateMany({
        where: { vercelId: deploymentId },
        data: {
          status: status.data.status === 'ready' ? 'READY' : 
                 status.data.status === 'error' ? 'ERROR' : 
                 status.data.status === 'building' ? 'BUILDING' : 'PENDING',
          url: status.data.url,
          completedAt: status.data.readyAt,
          updatedAt: new Date()
        }
      })
    } catch (dbError) {
      console.warn('Failed to update deployment in database:', dbError)
    }

    // Return enhanced status information
    const response = {
      id: status.data.id,
      status: status.data.status,
      url: status.data.url,
      provider: status.data.provider,
      createdAt: status.data.createdAt,
      readyAt: status.data.readyAt,
      buildTime: status.data.buildTime,
      error: status.data.error,
      progress: calculateProgress(status.data.status),
      estimatedTimeRemaining: estimateTimeRemaining(status.data.status, status.data.createdAt),
      nextCheck: new Date(Date.now() + 5000) // Next check in 5 seconds
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error('Error getting deployment status:', error)
    return NextResponse.json({ 
      error: 'Failed to get deployment status',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}

function calculateProgress(status: string): number {
  switch (status) {
    case 'pending':
      return 10
    case 'building':
      return 60
    case 'ready':
      return 100
    case 'error':
    case 'canceled':
      return 0
    default:
      return 5
  }
}

function estimateTimeRemaining(status: string, createdAt: Date): number | null {
  if (status === 'ready' || status === 'error' || status === 'canceled') {
    return 0
  }

  const elapsed = Date.now() - createdAt.getTime()
  const averageBuildTime = 120000 // 2 minutes average

  switch (status) {
    case 'pending':
      return averageBuildTime
    case 'building':
      return Math.max(0, averageBuildTime - elapsed)
    default:
      return null
  }
}