import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/integrations/database'

export async function GET(request: NextRequest) {
  try {
    const userId = request.nextUrl.searchParams.get('userId')
    
    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 })
    }

    const analyses = await db.getUserAnalyses(userId)
    return NextResponse.json(analyses)
  } catch (error) {
    console.error('Failed to fetch user analyses:', error)
    return NextResponse.json({ error: 'Failed to fetch analyses' }, { status: 500 })
  }
}