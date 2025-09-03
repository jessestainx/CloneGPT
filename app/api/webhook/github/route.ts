import { NextRequest, NextResponse } from 'next/server'
import { headers } from 'next/headers'
import crypto from 'crypto'
import { prisma } from '@/lib/database'
import { getConfig } from '@/lib/config/index'

const config = getConfig()

export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const signature = headers().get('x-hub-signature-256')
    const event = headers().get('x-github-event')
    const delivery = headers().get('x-github-delivery')

    // Verify webhook signature
    if (!verifySignature(body, signature)) {
      console.error('GitHub webhook signature verification failed')
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const payload = JSON.parse(body)
    
    console.log(`GitHub webhook received: ${event} (${delivery})`)

    // Handle different GitHub events
    switch (event) {
      case 'push':
        await handlePushEvent(payload)
        break
      case 'repository':
        await handleRepositoryEvent(payload)
        break
      case 'deployment':
        await handleDeploymentEvent(payload)
        break
      case 'deployment_status':
        await handleDeploymentStatusEvent(payload)
        break
      case 'workflow_run':
        await handleWorkflowRunEvent(payload)
        break
      case 'ping':
        console.log('GitHub webhook ping received')
        break
      default:
        console.log(`Unhandled GitHub event: ${event}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('GitHub webhook error:', error)
    return NextResponse.json({ error: 'Webhook failed' }, { status: 500 })
  }
}

function verifySignature(body: string, signature: string | null): boolean {
  if (!signature) return false
  
  const webhookSecret = config.integrations.github.webhookSecret
  if (!webhookSecret || webhookSecret === 'demo-secret') {
    // In demo mode, skip signature verification
    return true
  }

  const expectedSignature = `sha256=${crypto
    .createHmac('sha256', webhookSecret)
    .update(body)
    .digest('hex')}`

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  )
}

async function handlePushEvent(payload: any) {
  const { repository, commits, pusher, ref } = payload
  
  try {
    // Find the project associated with this repository
    const project = await prisma.project.findFirst({
      where: {
        githubRepo: repository.html_url
      }
    })

    if (!project) {
      console.log(`No project found for repository: ${repository.full_name}`)
      return
    }

    // Update project with latest commit info
    await prisma.project.update({
      where: { id: project.id },
      data: {
        githubRepoId: payload.after,
        updatedAt: new Date()
      }
    })

    // Log webhook event
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'push',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Push event processed for project: ${project.name}`)
  } catch (error) {
    console.error('Error handling push event:', error)
    
    // Log failed webhook event
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'push',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleRepositoryEvent(payload: any) {
  const { action, repository } = payload
  
  try {
    if (action === 'created') {
      // Repository was created - update project status
      const project = await prisma.project.findFirst({
        where: {
          githubRepo: repository.html_url
        }
      })

      if (project) {
        await prisma.project.update({
          where: { id: project.id },
          data: {
            status: 'CREATED',
            githubRepoId: repository.id.toString(),
            updatedAt: new Date()
          }
        })
      }
    } else if (action === 'deleted') {
      // Repository was deleted - update project status
      const project = await prisma.project.findFirst({
        where: {
          githubRepo: repository.html_url
        }
      })

      if (project) {
        await prisma.project.update({
          where: { id: project.id },
          data: {
            status: 'CANCELLED',
            updatedAt: new Date()
          }
        })
      }
    }

    // Log the repository event
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'repository',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Repository ${action} event processed for: ${repository.full_name}`)
  } catch (error) {
    console.error('Error handling repository event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'repository',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleDeploymentEvent(payload: any) {
  const { deployment, repository } = payload
  
  try {
    // Find the project associated with this repository
    const project = await prisma.project.findFirst({
      where: {
        githubRepo: repository.html_url
      }
    })

    if (!project) {
      console.log(`No project found for repository: ${repository.full_name}`)
      return
    }

    // Create or update deployment record
    const existingDeployment = await prisma.deployment.findFirst({
      where: {
        projectId: project.id,
        githubCommit: deployment.sha
      }
    })

    if (existingDeployment) {
      await prisma.deployment.update({
        where: { id: existingDeployment.id },
        data: {
          status: 'PENDING',
          updatedAt: new Date()
        }
      })
    } else {
      await prisma.deployment.create({
        data: {
          projectId: project.id,
          githubCommit: deployment.sha,
          status: 'PENDING',
          url: deployment.payload?.web_url || null
        }
      })
    }

    // Log the deployment event
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'deployment',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Deployment event processed for project: ${project.name}`)
  } catch (error) {
    console.error('Error handling deployment event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'deployment',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleDeploymentStatusEvent(payload: any) {
  const { deployment_status, deployment, repository } = payload
  
  try {
    // Find the deployment record
    const deploymentRecord = await prisma.deployment.findFirst({
      where: {
        githubCommit: deployment.sha
      }
    })

    if (!deploymentRecord) {
      console.log(`No deployment found for GitHub deployment: ${deployment.id}`)
      return
    }

    // Map GitHub deployment status to our status
    let status: 'PENDING' | 'BUILDING' | 'READY' | 'ERROR' | 'CANCELLED'
    switch (deployment_status.state) {
      case 'success':
        status = 'READY'
        break
      case 'failure':
      case 'error':
        status = 'ERROR'
        break
      case 'pending':
      case 'in_progress':
        status = 'BUILDING'
        break
      default:
        status = 'PENDING'
    }

    // Update deployment status
    await prisma.deployment.update({
      where: { id: deploymentRecord.id },
      data: {
        status,
        url: deployment_status.target_url || deploymentRecord.url,
        logs: deployment_status.description || null,
        ...(status === 'READY' && { completedAt: new Date() }),
        ...(status === 'BUILDING' && { startedAt: new Date() })
      }
    })

    // Update project status if this is the main deployment
    if (deployment_status.environment === 'production') {
      const project = await prisma.project.findUnique({
        where: { id: deploymentRecord.projectId }
      })

      if (project) {
        let projectStatus: 'CREATED' | 'ANALYZING' | 'ANALYZED' | 'GENERATING_CODE' | 'CODE_GENERATED' | 'DEPLOYING' | 'DEPLOYED' | 'FAILED' | 'CANCELLED'
        switch (status) {
          case 'READY':
            projectStatus = 'DEPLOYED'
            break
          case 'ERROR':
            projectStatus = 'FAILED'
            break
          default:
            projectStatus = 'DEPLOYING'
        }

        await prisma.project.update({
          where: { id: project.id },
          data: {
            status: projectStatus,
            vercelUrl: deployment_status.target_url || project.vercelUrl
          }
        })
      }
    }

    // Log the deployment status event
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'deployment_status',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Deployment status updated: ${deployment.id} -> ${status}`)
  } catch (error) {
    console.error('Error handling deployment status event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'deployment_status',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleWorkflowRunEvent(payload: any) {
  const { workflow_run, repository } = payload
  
  try {
    // Find the project associated with this repository
    const project = await prisma.project.findFirst({
      where: {
        githubRepo: repository.html_url
      }
    })

    if (!project) {
      console.log(`No project found for repository: ${repository.full_name}`)
      return
    }

    // Update project with workflow run info
    await prisma.project.update({
      where: { id: project.id },
      data: {
        githubRepoId: workflow_run.id.toString()
      }
    })

    // Log the workflow run event
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'workflow_run',
        payload: JSON.stringify(payload),
        processed: true,
        processedAt: new Date()
      }
    })

    console.log(`Workflow run event processed: ${workflow_run.name} (${workflow_run.conclusion})`)
  } catch (error) {
    console.error('Error handling workflow run event:', error)
    
    await prisma.webhookEvent.create({
      data: {
        provider: 'github',
        eventType: 'workflow_run',
        payload: JSON.stringify(payload),
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}