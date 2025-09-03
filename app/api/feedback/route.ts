import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { type, rating, message, analysisId } = await request.json()

    if (!type || !rating) {
      return NextResponse.json({ error: 'Type and rating required' }, { status: 400 })
    }

    const feedback = {
      id: `feedback_${Date.now()}`,
      userId: 'demo-user',
      type,
      rating,
      message,
      analysisId,
      timestamp: new Date().toISOString()
    }

    console.log('Feedback received (demo):', feedback)

    return NextResponse.json({ success: true, id: feedback.id })
  } catch (error) {
    console.error('Feedback error:', error)
    return NextResponse.json({ error: 'Failed to submit feedback' }, { status: 500 })
  }
}

export async function GET() {
  const mockFeedback = [
    {
      id: '1',
      type: 'analysis',
      rating: 5,
      message: 'Amazing analysis quality!',
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    }
  ]

  return NextResponse.json(mockFeedback)
}