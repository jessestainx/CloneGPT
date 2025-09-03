import { NextRequest, NextResponse } from 'next/server'
import { headers } from 'next/headers'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_demo', {
  apiVersion: '2023-10-16',
})

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_demo'

export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const signature = headers().get('stripe-signature')

    if (process.env.STRIPE_SECRET_KEY === 'sk_test_demo') {
      console.log('Demo webhook received')
      return NextResponse.json({ received: true })
    }

    if (!signature) {
      return NextResponse.json({ error: 'No signature' }, { status: 400 })
    }

    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    } catch (err) {
      console.error('Webhook signature verification failed:', err)
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    await handleWebhook(event)
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Webhook error:', error)
    return NextResponse.json({ error: 'Webhook failed' }, { status: 500 })
  }
}

async function handleWebhook(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
      await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session)
      break
    case 'customer.subscription.updated':
      await handleSubscriptionUpdated(event.data.object as Stripe.Subscription)
      break
    case 'customer.subscription.deleted':
      await handleSubscriptionDeleted(event.data.object as Stripe.Subscription)
      break
    default:
      console.log(`Unhandled event type: ${event.type}`)
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  // Get subscription details from the session
  const subscriptionId = session.subscription as string
  let plan = 'explorer'
  let amount = 0

  if (subscriptionId) {
    try {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId)
      plan = getPlanFromPriceId(subscription.items.data[0].price.id)
      amount = (subscription.items.data[0].price.unit_amount || 0) / 100
    } catch (error) {
      console.error('Failed to retrieve subscription:', error)
    }
  }

  const subscriptionData = {
    userId: session.client_reference_id || 'demo-user',
    plan,
    status: 'ACTIVE' as const,
    price: amount,
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    created: new Date(),
    stripeSubscriptionId: subscriptionId,
    stripeCustomerId: session.customer as string,
    stripePriceId: session.line_items?.data?.[0]?.price?.id,
    quantity: 1,
    endedAt: null,
    cancelAt: null,
    canceledAt: null,
    trialStart: null,
    trialEnd: null
  }

  await prisma.subscription.create({
    data: subscriptionData
  })
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const subscriptionData = {
    userId: subscription.metadata?.userId || 'demo-user',
    plan: getPlanFromPriceId(subscription.items.data[0].price.id),
    status: mapStripeStatusToSubscriptionStatus(subscription.status),
    price: (subscription.items.data[0].price.unit_amount || 0) / 100,
    currentPeriodStart: new Date(subscription.current_period_start * 1000),
    currentPeriodEnd: new Date(subscription.current_period_end * 1000),
    created: new Date(subscription.created * 1000),
    stripeSubscriptionId: subscription.id,
    stripeCustomerId: subscription.customer as string,
    stripePriceId: subscription.items.data[0].price.id,
    quantity: subscription.items.data[0].quantity || 1,
    endedAt: subscription.ended_at ? new Date(subscription.ended_at * 1000) : null,
    cancelAt: subscription.cancel_at ? new Date(subscription.cancel_at * 1000) : null,
    canceledAt: subscription.canceled_at ? new Date(subscription.canceled_at * 1000) : null,
    trialStart: subscription.trial_start ? new Date(subscription.trial_start * 1000) : null,
    trialEnd: subscription.trial_end ? new Date(subscription.trial_end * 1000) : null
  }

  await prisma.subscription.upsert({
    where: { stripeSubscriptionId: subscription.id },
    update: subscriptionData,
    create: subscriptionData
  })
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const subscriptionData = {
    userId: subscription.metadata?.userId || 'demo-user',
    plan: 'explorer',
    status: 'CANCELLED' as const,
    price: 0,
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date(),
    created: new Date(subscription.created * 1000),
    stripeSubscriptionId: subscription.id,
    stripeCustomerId: subscription.customer as string,
    stripePriceId: subscription.items.data[0].price.id,
    quantity: 0,
    endedAt: new Date(),
    cancelAt: null,
    canceledAt: new Date(),
    trialStart: null,
    trialEnd: null
  }

  await prisma.subscription.upsert({
    where: { stripeSubscriptionId: subscription.id },
    update: subscriptionData,
    create: subscriptionData
  })
}

function getPlanFromPriceId(priceId: string): string {
  const planMap: Record<string, string> = {
    'price_demo_founder': 'founder',
    'price_demo_agency': 'agency',
    'price_demo_enterprise': 'enterprise'
  }
  
  return planMap[priceId] || 'explorer'
}

function mapStripeStatusToSubscriptionStatus(stripeStatus: string): 'ACTIVE' | 'CANCELLED' | 'PAST_DUE' | 'UNPAID' | 'INCOMPLETE' | 'INCOMPLETE_EXPIRED' | 'TRIALING' | 'PAUSED' {
  const statusMap: Record<string, 'ACTIVE' | 'CANCELLED' | 'PAST_DUE' | 'UNPAID' | 'INCOMPLETE' | 'INCOMPLETE_EXPIRED' | 'TRIALING' | 'PAUSED'> = {
    'active': 'ACTIVE',
    'canceled': 'CANCELLED',
    'incomplete': 'INCOMPLETE',
    'incomplete_expired': 'INCOMPLETE_EXPIRED',
    'past_due': 'PAST_DUE',
    'trialing': 'TRIALING',
    'unpaid': 'UNPAID',
    'paused': 'PAUSED'
  }
  
  return statusMap[stripeStatus] || 'ACTIVE'
}