import Stripe from 'stripe'
import { prisma } from './database'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_demo', {
  apiVersion: '2023-10-16',
  typescript: true,
})

export const PLANS = {
  explorer: {
    name: 'Explorer',
    price: 0,
    priceId: 'price_explorer_free',
    features: ['3 analyses/month', 'Basic reports', 'Community support'],
    limits: { analyses: 3 }
  },
  founder: {
    name: 'Founder',
    price: 2900,
    priceId: process.env.STRIPE_FOUNDER_PRICE_ID || 'price_founder_demo',
    features: ['50 analyses/month', 'Full reports', 'Code generation', 'Priority support'],
    limits: { analyses: 50 }
  },
  agency: {
    name: 'Agency',
    price: 9700,
    priceId: process.env.STRIPE_AGENCY_PRICE_ID || 'price_agency_demo',
    features: ['200 analyses/month', 'White-label', 'API access', 'Team features'],
    limits: { analyses: 200 }
  },
  enterprise: {
    name: 'Enterprise',
    price: 99700,
    priceId: process.env.STRIPE_ENTERPRISE_PRICE_ID || 'price_enterprise_demo',
    features: ['Unlimited analyses', 'Custom deployment', 'Dedicated support'],
    limits: { analyses: -1 }
  }
}

export async function createCheckoutSession({
  priceId,
  userId,
  userEmail,
  successUrl,
  cancelUrl
}: {
  priceId: string
  userId: string
  userEmail: string
  successUrl: string
  cancelUrl: string
}) {
  if (process.env.STRIPE_SECRET_KEY === 'sk_test_demo') {
    return {
      id: `cs_demo_${Date.now()}`,
      url: `${successUrl}?demo=true`,
      customer_email: userEmail
    }
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      customer_email: userEmail,
      metadata: { userId },
      subscription_data: { metadata: { userId } }
    })
    
    return session
  } catch (error) {
    console.error('Stripe checkout error:', error)
    throw error
  }
}

export async function handleWebhook(event: Stripe.Event) {
  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        const userId = session.metadata?.userId
        
        if (userId && session.subscription) {
          await prisma.subscription.create({
            data: {
              userId,
              plan: getPlanFromPriceId(session.line_items?.data[0]?.price?.id || ''),
              status: 'active',
              stripeSubscriptionId: session.subscription as string,
              stripeCustomerId: session.customer as string,
              currentPeriodStart: new Date(),
              currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              price: session.amount_total || 0,
              created: new Date()
            }
          })
        }
        break
      }
      
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice
        if (invoice.subscription) {
          await prisma.subscription.updateMany({
            where: { stripeSubscriptionId: invoice.subscription as string },
            data: { status: 'active' }
          })
        }
        break
      }
      
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice
        if (invoice.subscription) {
          await prisma.subscription.updateMany({
            where: { stripeSubscriptionId: invoice.subscription as string },
            data: { status: 'past_due' }
          })
        }
        break
      }
    }
  } catch (error) {
    console.error('Webhook error:', error)
    throw error
  }
}

function getPlanFromPriceId(priceId: string): string {
  const planMap: Record<string, string> = {
    [PLANS.founder.priceId]: 'founder',
    [PLANS.agency.priceId]: 'agency',
    [PLANS.enterprise.priceId]: 'enterprise'
  }
  return planMap[priceId] || 'explorer'
}

export async function cancelSubscription(subscriptionId: string) {
  if (process.env.STRIPE_SECRET_KEY === 'sk_test_demo') {
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscriptionId },
      data: { status: 'canceled' }
    })
    return true
  }

  try {
    await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true
    })
    
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscriptionId },
      data: { status: 'canceled' }
    })
    
    return true
  } catch (error) {
    console.error('Cancel subscription error:', error)
    return false
  }
}

export default stripe