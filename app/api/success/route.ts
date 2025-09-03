import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { customerSuccess } from '@/lib/customer-success'
import { logger } from '@/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')

    switch (action) {
      case 'onboarding':
        const steps = await customerSuccess.createOnboardingFlow(user.id)
        return NextResponse.json(steps)

      case 'health':
        const health = await customerSuccess.calculateUserHealth(user.id)
        return NextResponse.json(health)

      case 'docs':
        const docs = await customerSuccess.generateHelpDocumentation()
        return NextResponse.json(docs)

      case 'metrics':
        const metrics = customerSuccess.getSuccessMetrics()
        return NextResponse.json(metrics)

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    logger.error('Success API error', { error })
    return NextResponse.json({ error: 'Success API failed' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { action } = body

    switch (action) {
      case 'complete-step':
        await customerSuccess.updateOnboardingProgress(user.id, body.stepId)
        return NextResponse.json({ success: true })

      case 'create-ticket':
        const ticketId = await customerSuccess.createSupportTicket(
          user.id,
          body.subject,
          body.message,
          body.priority
        )
        return NextResponse.json({ ticketId, success: true })

      case 'feedback':
        await customerSuccess.trackUserFeedback(user.id, body.rating, body.comment)
        return NextResponse.json({ success: true })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    logger.error('Success API POST error', { error })
    return NextResponse.json({ error: 'Success API failed' }, { status: 500 })
  }
}