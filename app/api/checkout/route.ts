import { NextRequest, NextResponse } from 'next/server'
import { createCheckoutSession, PLANS } from '@/lib/stripe'
import { getCurrentUser } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { plan } = await request.json()
    if (!plan || !PLANS[plan as keyof typeof PLANS]) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 })
    }

    const planConfig = PLANS[plan as keyof typeof PLANS]
    const session = await createCheckoutSession({
      priceId: planConfig.priceId,
      userId: user.id,
      userEmail: user.email,
      successUrl: `${process.env.NEXTAUTH_URL}/dashboard?success=true&plan=${plan}`,
      cancelUrl: `${process.env.NEXTAUTH_URL}/pricing?canceled=true`
    })

    return NextResponse.json({ 
      sessionId: session.id,
      url: session.url 
    })
  } catch (error) {
    console.error('Checkout error:', error)
    return NextResponse.json({ error: 'Failed to create checkout' }, { status: 500 })
  }
}