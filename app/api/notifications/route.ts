import { NextRequest, NextResponse } from 'next/server'
import { emailService } from '@/lib/email'

export async function POST(request: NextRequest) {
  try {
    const { type, email, data } = await request.json()
    
    if (!type || !email) {
      return NextResponse.json({ error: 'Type and email required' }, { status: 400 })
    }

    let success = false

    switch (type) {
      case 'analysis_complete':
        // Use the analysis complete template
        const analysisTemplate = emailService.getAnalysisCompleteTemplate()
        const analysisData = {
          name: data.name || 'User',
          appName: data.appName || 'the app',
          score: data.score || '8',
          category: data.category || 'productivity',
          timeToMarket: data.timeToMarket || '6-8 weeks',
          analysisUrl: data.analysisUrl || '#'
        }
        const analysisResult = await emailService.sendEmail(email, analysisTemplate, analysisData)
        success = analysisResult.success
        break
      
      case 'welcome':
        // Use the welcome template
        const welcomeTemplate = emailService.getWelcomeTemplate()
        const welcomeData = {
          name: data.name || 'User',
          dashboardUrl: data.dashboardUrl || '/dashboard'
        }
        const welcomeResult = await emailService.sendEmail(email, welcomeTemplate, welcomeData)
        success = welcomeResult.success
        break
      
      case 'code_generated':
        // Use the deployment success template
        const deploymentTemplate = emailService.getDeploymentSuccessTemplate()
        const deploymentData = {
          name: data.name || 'User',
          appName: data.projectName || 'your app',
          deployUrl: data.deployUrl || '#',
          repoUrl: data.repoUrl || '#'
        }
        const deploymentResult = await emailService.sendEmail(email, deploymentTemplate, deploymentData)
        success = deploymentResult.success
        break
      
      default:
        return NextResponse.json({ error: 'Invalid notification type' }, { status: 400 })
    }

    return NextResponse.json({ success })
  } catch (error) {
    console.error('Notification error:', error)
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}