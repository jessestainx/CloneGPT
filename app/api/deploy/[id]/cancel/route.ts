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
    
    // Cancel the deployment
    const result = await deploymentService.cancelDeployment(deploymentId)

    if (!result.success) {
      return NextResponse.json({ 
        error: 'Failed to cancel deployment',
        details: result.error?.message || 'Unknown error'
      }, { status: 500 })
    }

    // Update database record
    try {
      await prisma.deployment.updateMany({
        where: { vercelId: deploymentId },
        data: {
          status: 'CANCELLED',
          completedAt: new Date(),
          updatedAt: new Date()
        }
      })
    } catch (dbError) {
      console.warn('Failed to update deployment in database:', dbError)
    }

    console.log(`🛑 Deployment canceled: ${deploymentId}`)

    return NextResponse.json({
      success: true,
      deploymentId,
      status: 'canceled',
      message: 'Deployment canceled successfully',
      canceledAt: new Date().toISOString()
    })

  } catch (error) {
    console.error('Error canceling deployment:', error)
    return NextResponse.json({ 
      error: 'Failed to cancel deployment',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}