import { NextRequest, NextResponse } from 'next/server'
import { abTesting } from '@/lib/ab-testing'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')
    const testId = searchParams.get('testId')
    const userId = searchParams.get('userId')

    switch (action) {
      case 'get_variant':
        if (!testId || !userId) {
          return NextResponse.json({ error: 'testId and userId required' }, { status: 400 })
        }
        const variant = abTesting.getVariant(testId, userId)
        return NextResponse.json({ variant })

      case 'get_tests':
        // Get all test IDs from the service
        const testIds = Array.from(abTesting['tests'].keys())
        const tests = testIds.map(id => abTesting.getResults(id)).filter(Boolean)
        return NextResponse.json({ tests })

      case 'get_results':
        if (!testId) {
          return NextResponse.json({ error: 'testId required' }, { status: 400 })
        }
        const results = abTesting.getResults(testId)
        return NextResponse.json({ results })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    console.error('A/B test API error:', error)
    return NextResponse.json({ error: 'A/B test API failed' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { action, testId, userId, revenue, variantId } = await request.json()

    switch (action) {
      case 'track_conversion':
        if (!testId || !userId || !variantId) {
          return NextResponse.json({ error: 'testId, userId, and variantId required' }, { status: 400 })
        }
        abTesting.recordConversion(testId, variantId, revenue || 0)
        return NextResponse.json({ success: true })

      case 'start_test':
        if (!testId) {
          return NextResponse.json({ error: 'testId required' }, { status: 400 })
        }
        // For demo purposes, return success
        return NextResponse.json({ success: true })

      case 'stop_test':
        if (!testId) {
          return NextResponse.json({ error: 'testId required' }, { status: 400 })
        }
        // For demo purposes, return success
        return NextResponse.json({ success: true })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    console.error('A/B test API error:', error)
    return NextResponse.json({ error: 'A/B test API failed' }, { status: 500 })
  }
}