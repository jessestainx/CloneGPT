import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/integrations/database'

export async function POST(request: NextRequest) {
  try {
    const userData = await request.json()
    
    await db.saveUser({
      id: userData.id || `user_${Date.now()}`,
      email: userData.email,
      name: userData.name,
      avatar: userData.avatar,
      plan: userData.plan || 'explorer'
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to save user' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const email = request.nextUrl.searchParams.get('email')
    
    if (email) {
      const user = await db.getUserByEmail(email)
      return NextResponse.json(user || null)
    }

    return NextResponse.json({ error: 'Email required' }, { status: 400 })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 })
  }
}