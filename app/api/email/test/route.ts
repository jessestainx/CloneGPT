import { NextRequest, NextResponse } from 'next/server'
import { getEmailService } from '@/lib/integrations/injection'
import { getConfig } from '@/lib/config'

export async function POST(request: NextRequest) {
  try {
    console.log('📧 Email test endpoint called')
    const { to, subject, template, data } = await request.json()
    console.log('📧 Request data:', { to, template })
    
    if (!to || !template) {
      return NextResponse.json(
        { error: 'Email recipient and template are required' },
        { status: 400 }
      )
    }

    console.log('📧 Getting email service...')
    const emailService = await getEmailService()
    console.log('📧 Email service obtained')
    const config = getConfig()
    console.log('📧 Config obtained')
    
    // Test email data
    const emailData = {
      name: data?.name || 'Test User',
      dashboardUrl: data?.dashboardUrl || '/dashboard',
      appName: data?.appName || 'Test App',
      score: data?.score || 8.5,
      category: data?.category || 'productivity',
      timeToMarket: data?.timeToMarket || '6-8 weeks',
      analysisUrl: data?.analysisUrl || '/analysis/test',
      generateUrl: data?.generateUrl || '/generate/test',
      supportEmail: 'support@clonegpt.com',
      planName: data?.planName || 'Pro',
      features: data?.features || ['Advanced AI Analysis', 'Priority Support', 'Custom Templates'],
      billingAmount: data?.billingAmount || 29.99,
      nextBillingDate: data?.nextBillingDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString()
    }

    let result
    
    switch (template) {
      case 'welcome':
        result = await emailService.sendWelcomeEmail(
          to,
          emailData.name,
          emailData.dashboardUrl
        )
        break
        
      case 'analysis_complete':
        result = await emailService.sendAnalysisCompleteEmail(
          to,
          emailData.name,
          emailData.appName,
          emailData.score,
          emailData.category,
          emailData.timeToMarket,
          emailData.analysisUrl,
          emailData.generateUrl
        )
        break
        
      case 'subscriptionWelcome':
        result = await emailService.sendSubscriptionWelcomeEmail(
          to,
          emailData.name,
          emailData.planName,
          emailData.features,
          emailData.billingAmount,
          emailData.nextBillingDate,
          emailData.dashboardUrl
        )
        break
        
      default:
        return NextResponse.json(
          { error: 'Invalid template. Use "welcome", "analysis_complete", or "subscriptionWelcome"' },
          { status: 400 }
        )
    }

    return NextResponse.json({
      success: result.success,
      message: result.success ? 'Email sent successfully' : 'Failed to send email',
      provider: config.integrations.email.provider,
      configured: config.integrations.email.provider !== 'mock',
      error: result.error || null
    })
    
  } catch (error) {
    console.error('Email test error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const config = getConfig()
    const emailService = await getEmailService()
    
    return NextResponse.json({
      success: true,
      provider: config.integrations.email.provider,
      configured: config.integrations.email.provider !== 'mock',
      fromEmail: config.integrations.email.fromEmail,
      fromName: config.integrations.email.fromName,
      templates: ['welcome', 'analysis_complete'],
      status: 'Email service is ready'
    })
    
  } catch (error) {
    console.error('Email service status error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}