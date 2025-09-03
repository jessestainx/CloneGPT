import { NextRequest, NextResponse } from 'next/server'
import { getDeploymentService } from '@/lib/integrations/deployment'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/database'

export async function POST(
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
    
    // Attempt rollback
    const result = await deploymentService.rollbackDeployment(deploymentId)

    if (!result.success || !result.data) {
      return NextResponse.json({ 
        error: 'Failed to rollback deployment',
        details: result.error?.message || 'Rollback not available'
      }, { status: 400 })
    }

    // Create new deployment record for the rollback
    try {
      await prisma.deployment.create({
        data: {
          projectId: 'rollback', // Would need proper project mapping
          vercelId: result.data.id,
          githubCommit: 'rollback',
          url: result.data.url,
          status: 'READY',
          framework: 'nextjs',
          buildCommand: 'rollback',
          environment: {},
          startedAt: result.data.createdAt,
          completedAt: result.data.readyAt || new Date()
        }
      })

      // Update original deployment to indicate it was rolled back
      await prisma.deployment.updateMany({
        where: { vercelId: deploymentId },
        data: {
          status: 'CANCELLED',
          logs: 'Deployment was rolled back',
          updatedAt: new Date()
        }
      })
    } catch (dbError) {
      console.warn('Failed to update deployment records in database:', dbError)
    }

    console.log(`🔄 Deployment rolled back: ${deploymentId} -> ${result.data.id}`)

    return NextResponse.json({
      success: true,
      originalDeploymentId: deploymentId,
      rollbackDeploymentId: result.data.id,
      rollbackUrl: result.data.url,
      status: result.data.status,
      message: 'Deployment rolled back successfully',
      rolledBackAt: new Date().toISOString(),
      buildTime: result.data.metrics.totalTime,
      healthCheck: result.data.healthCheck
    })

  } catch (error) {
    console.error('Error rolling back deployment:', error)
    return NextResponse.json({ 
      error: 'Failed to rollback deployment',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}