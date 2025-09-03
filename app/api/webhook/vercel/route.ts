import { NextRequest, NextResponse } from 'next/server'
import { headers } from 'next/headers'
import crypto from 'crypto'
import { prisma } from '@/lib/database'
import { getConfig } from '@/lib/config/index'

const config = getConfig()

export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const signature = headers().get('x-vercel-signature')
    const event = headers().get('x-vercel-event')

    // Verify webhook signature
    if (!verifySignature(body, signature)) {
      console.error('Vercel webhook signature verification failed')
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const payload = JSON.parse(body)
    
    console.log(`Vercel webhook received: ${event}`)

    // Handle different Vercel events
    switch (event) {
      case 'deployment.created':
        await handleDeploymentCreated(payload)
        break
      case 'deployment.ready':
        await handleDeploymentReady(payload)
        break
      case 'deployment.succeeded':
        await handleDeploymentSucceeded(payload)
        break
      case 'deployment.failed':
        await handleDeploymentFailed(payload)
        break
      case 'deployment.canceled':
        await handleDeploymentCanceled(payload)
        break
      case 'project.created':
        await handleProjectCreated(payload)
        break
      case 'project.removed':
        await handleProjectRemoved(payload)
        break
      case 'domain.created':
        await handleDomainCreated(payload)
        break
      case 'domain.deleted':
        await handleDomainDeleted(payload)
        break
      default:
        console.log(`Unhandled Vercel event: ${event}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Vercel webhook error:', error)
    return NextResponse.json({ error: 'Webhook failed' }, { status: 500 })
  }
}

function verifySignature(body: string, signature: string | null): boolean {
  if (!signature) return false
  
  const webhookSecret = config.integrations.vercel.webhookSecret
  if (!webhookSecret || webhookSecret === 'demo-secret') {
    // In demo mode, skip signature verification
    return true
  }

  const expectedSignature = crypto
    .createHmac('sha1', webhookSecret)
    .update(body)
    .digest('hex')

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  )
}

async function handleDeploymentCreated(payload: any) {
  const { deployment, project, team } = payload
  
  try {
    // Find the project associated with this Vercel project
    const projectRecord = await prisma.project.findFirst({
      where: {
        vercelProjectId: project.id
      }
    })

    if (!projectRecord) {
      console.log(`No project found for Vercel project: ${project.name}`)
      return
    }

    // Create deployment record
    await prisma.deployment.create({
      data: {
        projectId: projectRecord.id,
        vercelId: deployment.id,
        status: 'BUILDING',
        environment: deployment.target || 'production',
        githubCommit: deployment.meta?.githubCommitSha || null,
        url: `https://${deployment.url}`,
        startedAt: new Date(deployment.createdAt)
      }
    })

    // Update project status
    await prisma.project.update({
      where: { id: projectRecord.id },
      data: {
        status: 'DEPLOYING',
        updatedAt: new Date()
      }
    })

    // Log the deployment event
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'deployment.created',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Deployment created for project: ${projectRecord.name}`)
  } catch (error) {
    console.error('Error handling deployment created event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'deployment.created',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleDeploymentReady(payload: any) {
  const { deployment, project } = payload
  
  try {
    // Update deployment status
    const deploymentRecord = await prisma.deployment.findFirst({
      where: {
        vercelId: deployment.id
      }
    })

    if (deploymentRecord) {
      await prisma.deployment.update({
        where: { id: deploymentRecord.id },
        data: {
          status: 'READY',
          url: `https://${deployment.url}`,
          completedAt: new Date()
        }
      })

      // Log the deployment event
      await prisma.webhookEvent.create({
        data: {
          provider: 'vercel',
          eventType: 'deployment.ready',
          payload: JSON.stringify(payload),
          processed: true,
          processedAt: new Date()
        }
      })

      console.log(`Deployment ready: ${deployment.id}`)
    }
  } catch (error) {
    console.error('Error handling deployment ready event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'deployment.ready',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleDeploymentSucceeded(payload: any) {
  const { deployment, project } = payload
  
  try {
    // Update deployment status
    const deploymentRecord = await prisma.deployment.findFirst({
      where: {
        vercelId: deployment.id
      }
    })

    if (deploymentRecord) {
      await prisma.deployment.update({
        where: { id: deploymentRecord.id },
        data: {
          status: 'READY',
          url: `https://${deployment.url}`,
          completedAt: new Date()
        }
      })

      // Update project status and URL
      await prisma.project.update({
        where: { id: deploymentRecord.projectId },
        data: {
          status: 'DEPLOYED',
          vercelUrl: `https://${deployment.url}`
        }
      })

      // Log the deployment event
      await prisma.webhookEvent.create({
        data: {
          provider: 'vercel',
          eventType: 'deployment.succeeded',
          payload: JSON.stringify(payload),
          processed: true,
          processedAt: new Date()
        }
      })

      console.log(`Deployment succeeded: ${deployment.id}`)
    }
  } catch (error) {
    console.error('Error handling deployment succeeded event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'deployment.succeeded',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleDeploymentFailed(payload: any) {
  const { deployment, project } = payload
  
  try {
    // Update deployment status
    const deploymentRecord = await prisma.deployment.findFirst({
      where: {
        vercelId: deployment.id
      }
    })

    if (deploymentRecord) {
      await prisma.deployment.update({
        where: { id: deploymentRecord.id },
        data: {
          status: 'ERROR',
          logs: deployment.errorMessage || 'Deployment failed',
          completedAt: new Date()
        }
      })

      // Update project status
      await prisma.project.update({
        where: { id: deploymentRecord.projectId },
        data: {
          status: 'FAILED'
        }
      })

      // Log the deployment event
      await prisma.webhookEvent.create({
        data: {
          provider: 'vercel',
          eventType: 'deployment.failed',
          payload: JSON.stringify(payload),
          processed: true,
          processedAt: new Date()
        }
      })

      console.log(`Deployment failed: ${deployment.id}`)
    }
  } catch (error) {
    console.error('Error handling deployment failed event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'deployment.failed',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleDeploymentCanceled(payload: any) {
  const { deployment, project } = payload
  
  try {
    // Update deployment status
    const deploymentRecord = await prisma.deployment.findFirst({
      where: {
        vercelId: deployment.id
      }
    })

    if (deploymentRecord) {
      await prisma.deployment.update({
        where: { id: deploymentRecord.id },
        data: {
          status: 'CANCELLED',
          completedAt: new Date()
        }
      })

      // Log the deployment event
      await prisma.webhookEvent.create({
        data: {
          provider: 'vercel',
          eventType: 'deployment.canceled',
          payload: JSON.stringify(payload),
          processed: true,
          processedAt: new Date()
        }
      })

      console.log(`Deployment canceled: ${deployment.id}`)
    }
  } catch (error) {
    console.error('Error handling deployment canceled event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'deployment.canceled',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleProjectCreated(payload: any) {
  const { project, team } = payload
  
  try {
    // Update project with Vercel project ID
    const projectRecord = await prisma.project.findFirst({
      where: {
        name: project.name
      }
    })

    if (projectRecord) {
      await prisma.project.update({
        where: { id: projectRecord.id },
        data: {
          vercelProjectId: project.id,
          status: 'CREATED'
        }
      })
    }

    // Log the project event
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'project.created',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Vercel project created: ${project.name}`)
  } catch (error) {
    console.error('Error handling project created event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'project.created',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleProjectRemoved(payload: any) {
  const { project, team } = payload
  
  try {
    // Update project status
    const projectRecord = await prisma.project.findFirst({
      where: {
        vercelProjectId: project.id
      }
    })

    if (projectRecord) {
      await prisma.project.update({
        where: { id: projectRecord.id },
        data: {
          status: 'CANCELLED'
        }
      })
    }

    // Log the project event
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'project.removed',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Vercel project removed: ${project.name}`)
  } catch (error) {
    console.error('Error handling project removed event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'project.removed',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleDomainCreated(payload: any) {
  const { domain, project } = payload
  
  try {
    // Update project with custom domain
    const projectRecord = await prisma.project.findFirst({
      where: {
        vercelProjectId: project.id
      }
    })

    // Note: customDomain field not available in Project model
    // Domain information is logged in webhook events

    // Log the domain event
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'domain.created',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Domain created: ${domain.name}`)
  } catch (error) {
    console.error('Error handling domain created event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'domain.created',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleDomainDeleted(payload: any) {
  const { domain, project } = payload
  
  try {
    // Find project by Vercel project ID
    const projectRecord = await prisma.project.findFirst({
      where: {
        vercelProjectId: project.id
      }
    })

    // Note: customDomain field not available in Project model
    // Domain deletion is logged in webhook events

    // Log the domain event
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'domain.deleted',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Domain deleted: ${domain.name}`)
  } catch (error) {
    console.error('Error handling domain deleted event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'vercel',
        eventType: 'domain.deleted',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}