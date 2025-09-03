import { NextRequest, NextResponse } from 'next/server'
import { createRepository } from '@/lib/github'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/database'
import { getDeploymentService, DeploymentIntegrationService } from '@/lib/integrations/deployment'

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { codeId, projectName, deploymentOptions } = await request.json()
    
    if (!codeId || !projectName) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Get generated code
    const generatedCode = await prisma.codeGeneration.findUnique({
      where: { id: codeId },
      include: { analysis: true }
    })

    if (!generatedCode || generatedCode.analysis.userId !== user.id) {
      return NextResponse.json({ error: 'Generated code not found' }, { status: 404 })
    }

    // Create GitHub repository first
    console.log('📁 Creating GitHub repository...')
    const repository = await createRepository(
      projectName,
      generatedCode.files as Record<string, string>,
      user.id
    )

    // Get deployment service
    const deploymentService = await getDeploymentService()

    // Create deployment configuration
    const deploymentConfig = DeploymentIntegrationService.createDeploymentConfig({
      name: projectName,
      gitUrl: repository.html_url,
      framework: 'nextjs', // Default to Next.js
      environmentVariables: {
        NODE_ENV: 'production',
        NEXTAUTH_URL: `https://${projectName}.vercel.app`,
        NEXTAUTH_SECRET: 'your-secret-here-change-in-production'
      },
      domains: deploymentOptions?.customDomain ? [deploymentOptions.customDomain] : undefined,
      target: deploymentOptions?.target || 'production'
    })

    // Validate deployment configuration
    const validation = DeploymentIntegrationService.validateDeploymentConfig(deploymentConfig)
    if (!validation.valid) {
      return NextResponse.json({ 
        error: 'Invalid deployment configuration', 
        details: validation.errors 
      }, { status: 400 })
    }

    // Start deployment
    console.log('🚀 Starting deployment...')
    const deploymentResult = await deploymentService.deployProject(deploymentConfig, {
      enableMonitoring: true,
      enableHealthCheck: true,
      enableNotifications: deploymentOptions?.enableNotifications !== false,
      maxWaitTime: 600000 // 10 minutes
    })

    if (!deploymentResult.success || !deploymentResult.data) {
      throw new Error('Deployment failed to start')
    }

    // Create deployment record in database
    const deployment = await prisma.deployment.create({
      data: {
        projectId: generatedCode.analysis.id, // Using analysis ID as project reference
        vercelId: deploymentResult.data.id,
        githubCommit: 'main', // Default branch
        url: deploymentResult.data.url,
        status: deploymentResult.data.status === 'ready' ? 'READY' : 
               deploymentResult.data.status === 'error' ? 'ERROR' : 'BUILDING',
        framework: 'nextjs',
        buildCommand: 'npm run build',
        environment: deploymentConfig.environmentVariables,
        startedAt: new Date()
      }
    })

    // Update code generation with deployment info
    await prisma.codeGeneration.update({
      where: { id: codeId },
      data: {
        files: Object.assign(
          generatedCode.files || {},
          {
            deploymentInfo: JSON.stringify({
              deploymentId: deploymentResult.data.id,
              repositoryUrl: repository.html_url,
              deploymentUrl: deploymentResult.data.url,
              status: deploymentResult.data.status,
              deployedAt: new Date().toISOString(),
              buildTime: deploymentResult.data.metrics.totalTime,
              rollbackAvailable: deploymentResult.data.rollback?.available || false
            })
          }
        )
      }
    })

    // Set up real-time updates for deployment progress
    const responseData = {
      deploymentId: deploymentResult.data.id,
      repositoryUrl: repository.html_url,
      deploymentUrl: deploymentResult.data.url,
      cloneUrl: repository.clone_url,
      status: deploymentResult.data.status,
      buildTime: deploymentResult.data.metrics.totalTime,
      healthCheck: deploymentResult.data.healthCheck,
      rollback: deploymentResult.data.rollback,
      message: 'Deployment started successfully',
      statusUrl: `/api/deploy/${deploymentResult.data.id}/status`,
      logsUrl: `/api/deploy/${deploymentResult.data.id}/logs`,
      cancelUrl: `/api/deploy/${deploymentResult.data.id}/cancel`
    }

    console.log('✅ Deployment initiated successfully')
    return NextResponse.json(responseData)

  } catch (error) {
    console.error('❌ Deployment error:', error)
    
    // Return detailed error information
    const errorMessage = error instanceof Error ? error.message : 'Unknown deployment error'
    
    return NextResponse.json({ 
      error: 'Deployment failed',
      details: errorMessage,
      timestamp: new Date().toISOString()
    }, { status: 500 })
  }
}

// Get deployment status
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const deploymentId = searchParams.get('id')
    
    if (!deploymentId) {
      return NextResponse.json({ error: 'Deployment ID is required' }, { status: 400 })
    }

    const deploymentService = await getDeploymentService()
    const status = await deploymentService.getDeploymentStatus(deploymentId)

    if (!status.success) {
      return NextResponse.json({ error: 'Failed to get deployment status' }, { status: 500 })
    }

    return NextResponse.json(status.data)

  } catch (error) {
    console.error('Error getting deployment status:', error)
    return NextResponse.json({ error: 'Failed to get deployment status' }, { status: 500 })
  }
}

async function generateDeployConfig(analysis: any, platform: string) {
  return {
    name: analysis.cloneStrategy?.name?.toLowerCase().replace(/\s+/g, '-') || 'myapp',
    framework: 'nextjs',
    buildCommand: 'npm run build',
    outputDirectory: '.next',
    installCommand: 'npm install',
    envVars: {
      NEXTAUTH_URL: 'https://your-app.vercel.app',
      NEXTAUTH_SECRET: 'your-secret-here'
    }
  }
}

async function mockDeploy(config: any): Promise<string> {
  // Simulate deployment delay
  await new Promise(resolve => setTimeout(resolve, 2000))
  
  // Return mock deployment URL
  return `https://${config.name}-demo.vercel.app`
}