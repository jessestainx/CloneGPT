import { NextRequest, NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { prisma } from '@/lib/database'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const event = headers().get('x-webhook-event')
    const provider = headers().get('x-webhook-provider') || 'unknown'
    const signature = headers().get('x-webhook-signature')
    
    console.log(`Generic webhook received: ${provider}/${event}`, body)
    
    // Log all webhook events for debugging and monitoring
    await prisma.webhookEvent.create({
      data: {
        provider,
        eventType: event || 'unknown',
        payload: JSON.stringify(body),
        processed: false,
        processedAt: new Date()
      }
    })
    
    // Process webhook event based on provider
    switch (provider) {
      case 'github':
        return NextResponse.redirect(new URL('/api/webhook/github', request.url))
      case 'vercel':
        return NextResponse.redirect(new URL('/api/webhook/vercel', request.url))
      case 'stripe':
        return NextResponse.redirect(new URL('/api/webhook/stripe', request.url))
      default:
        // Generic webhook processing
        await processGenericWebhook(provider, event, body)
    }
    
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Generic webhook error:', error)
    
    // Log failed webhook
    try {
      await prisma.webhookEvent.create({
        data: {
          provider: 'unknown',
          eventType: 'error',
          payload: JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
          processed: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          processedAt: new Date()
        }
      })
    } catch (logError) {
      console.error('Failed to log webhook error:', logError)
    }
    
    return NextResponse.json({ error: 'Webhook failed' }, { status: 500 })
  }
}

async function processGenericWebhook(provider: string, event: string | null, payload: any) {
  try {
    // Handle custom webhook events
    switch (event) {
      case 'test':
        console.log(`Test webhook from ${provider}:`, payload)
        break
      case 'health':
        console.log(`Health check webhook from ${provider}`)
        break
      case 'notification':
        await handleNotificationWebhook(provider, payload)
        break
      default:
        console.log(`Unhandled webhook event: ${provider}/${event}`)
    }
    
    // Update webhook event status
    await prisma.webhookEvent.updateMany({
      where: {
        provider,
        eventType: event || 'unknown',
        processed: false
      },
      data: {
        processed: true,
        processedAt: new Date()
      }
    })
  } catch (error) {
    console.error(`Error processing generic webhook ${provider}/${event}:`, error)
    
    // Update webhook event status to failed
    await prisma.webhookEvent.updateMany({
      where: {
        provider,
        eventType: event || 'unknown',
        processed: false
      },
      data: {
        processed: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processedAt: new Date()
      }
    })
  }
}

async function handleNotificationWebhook(provider: string, payload: any) {
  // Handle notification webhooks from various providers
  const { type, message, data } = payload
  
  console.log(`Notification from ${provider}: ${type} - ${message}`)
  
  // You can add logic here to:
  // - Send emails
  // - Update user notifications
  // - Trigger other actions
  
  // For now, just log the notification
  await prisma.webhookEvent.create({
    data: {
      provider,
      eventType: 'notification_processed',
      payload: JSON.stringify({ type, message, processedAt: new Date() }),
      processed: true,
      processedAt: new Date()
    }
  })
}

// GET endpoint for webhook health check
export async function GET(request: NextRequest) {
  try {
    // Return webhook health status
    const recentWebhooks = await prisma.webhookEvent.findMany({
      where: {
        processedAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
        }
      },
      orderBy: {
        processedAt: 'desc'
      },
      take: 10
    })
    
    const webhookStats = await prisma.webhookEvent.groupBy({
      by: ['provider', 'processed'],
      where: {
        processedAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
        }
      },
      _count: {
        id: true
      }
    })
    
    return NextResponse.json({
      status: 'healthy',
      recentWebhooks: recentWebhooks.length,
      stats: webhookStats,
      lastWebhook: recentWebhooks[0]?.processedAt || null
    })
  } catch (error) {
    console.error('Webhook health check error:', error)
    return NextResponse.json(
      { 
        status: 'unhealthy', 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 
      { status: 500 }
    )
  }
}