import { NextRequest, NextResponse } from 'next/server'
import { headers } from 'next/headers'
import Stripe from 'stripe'
import { prisma } from '@/lib/database'
import { getConfig } from '@/lib/config'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2023-10-16',
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const headersList = headers()
    const signature = headersList.get('stripe-signature')

    if (!signature) {
      console.error('❌ Stripe webhook: Missing signature')
      return NextResponse.json(
        { error: 'Missing signature' },
        { status: 400 }
      )
    }

    const config = getConfig()
    const webhookSecret = config.integrations.stripe.webhookSecret

    if (!webhookSecret || webhookSecret === 'whsec_mock') {
      console.log('🔄 Stripe webhook: Mock mode - processing event without verification')
      
      // In mock mode, parse the body as JSON and process
      try {
        const event = JSON.parse(body)
        await processStripeEvent(event)
        return NextResponse.json({ received: true })
      } catch (error) {
        console.error('❌ Mock webhook processing failed:', error)
        return NextResponse.json(
          { error: 'Mock webhook processing failed' },
          { status: 400 }
        )
      }
    }

    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    } catch (error) {
      console.error('❌ Stripe webhook signature verification failed:', error)
      return NextResponse.json(
        { error: 'Invalid signature' },
        { status: 400 }
      )
    }

    console.log(`📨 Stripe webhook received: ${event.type}`)

    // Process the event
    await processStripeEvent(event)

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('❌ Stripe webhook error:', error)
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    )
  }
}

async function processStripeEvent(event: Stripe.Event) {
  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutSessionCompleted(event.data.object as Stripe.Checkout.Session)
        break

      case 'customer.subscription.created':
        await handleSubscriptionCreated(event.data.object as Stripe.Subscription)
        break

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription)
        break

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription)
        break

      case 'invoice.payment_succeeded':
        await handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice)
        break

      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice)
        break

      case 'customer.created':
        await handleCustomerCreated(event.data.object as Stripe.Customer)
        break

      case 'customer.updated':
        await handleCustomerUpdated(event.data.object as Stripe.Customer)
        break

      case 'payment_method.attached':
        await handlePaymentMethodAttached(event.data.object as Stripe.PaymentMethod)
        break

      default:
        console.log(`🔄 Unhandled Stripe event type: ${event.type}`)
    }

    // Log the event for audit purposes
    await logWebhookEvent('stripe', event.type, event.id, 'success', undefined, event)
  } catch (error) {
    console.error(`❌ Error processing Stripe event ${event.type}:`, error)
    await logWebhookEvent('stripe', event.type, event.id, 'error', error, event)
    throw error
  }
}

async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  console.log(`✅ Checkout session completed: ${session.id}`)

  const userId = session.metadata?.userId
  if (!userId) {
    console.error('❌ No userId in checkout session metadata')
    return
  }

  try {
    // Update user subscription status
    const user = await prisma.user.findUnique({
      where: { id: userId }
    })

    if (!user) {
      console.error(`❌ User not found: ${userId}`)
      return
    }

    // Create or update subscription record
    if (session.subscription) {
      const subscription = await stripe.subscriptions.retrieve(session.subscription as string)
      
      await prisma.subscription.upsert({
        where: { 
          userId: userId 
        },
        update: {
          stripeSubscriptionId: subscription.id,
          stripeCustomerId: subscription.customer as string,
          status: subscription.status.toUpperCase() as any,
          plan: getPlanFromPriceId(subscription.items.data[0]?.price?.id),
          currentPeriodStart: new Date(subscription.current_period_start * 1000),
          currentPeriodEnd: new Date(subscription.current_period_end * 1000)
        },
        create: {
          userId: userId,
          stripeSubscriptionId: subscription.id,
          stripeCustomerId: subscription.customer as string,
          status: subscription.status.toUpperCase() as any,
          plan: getPlanFromPriceId(subscription.items.data[0]?.price?.id),
          price: (subscription.items.data[0]?.price?.unit_amount || 0) / 100,
          currentPeriodStart: new Date(subscription.current_period_start * 1000),
          currentPeriodEnd: new Date(subscription.current_period_end * 1000),
          createdAt: new Date()
        }
      })

      console.log(`✅ Subscription created/updated for user ${userId}`)
    }

    // Send welcome email or notification
    await sendSubscriptionNotification(userId, 'subscription_created', {
      sessionId: session.id,
      plan: getPlanFromPriceId(session.line_items?.data?.[0]?.price?.id)
    })

  } catch (error) {
    console.error('❌ Error handling checkout session completed:', error)
    throw error
  }
}

async function handleSubscriptionCreated(subscription: Stripe.Subscription) {
  console.log(`✅ Subscription created: ${subscription.id}`)

  try {
    const customer = await stripe.customers.retrieve(subscription.customer as string)
    
    if ('email' in customer && customer.email) {
      const user = await prisma.user.findUnique({
        where: { email: customer.email }
      })

      if (user) {
        await prisma.subscription.upsert({
          where: { userId: user.id },
          update: {
            stripeSubscriptionId: subscription.id,
            status: subscription.status.toUpperCase() as any,
            plan: getPlanFromPriceId(subscription.items.data[0]?.price?.id),
            currentPeriodStart: new Date(subscription.current_period_start * 1000),
            currentPeriodEnd: new Date(subscription.current_period_end * 1000)
          },
          create: {
            userId: user.id,
            stripeSubscriptionId: subscription.id,
            stripeCustomerId: subscription.customer as string,
            status: subscription.status.toUpperCase() as any,
            plan: getPlanFromPriceId(subscription.items.data[0]?.price?.id),
            price: (subscription.items.data[0]?.price?.unit_amount || 0) / 100,
            currentPeriodStart: new Date(subscription.current_period_start * 1000),
            currentPeriodEnd: new Date(subscription.current_period_end * 1000),
            createdAt: new Date()
          }
        })
      }
    }
  } catch (error) {
    console.error('❌ Error handling subscription created:', error)
    throw error
  }
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  console.log(`🔄 Subscription updated: ${subscription.id}`)

  try {
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: subscription.status.toUpperCase() as any,
        plan: getPlanFromPriceId(subscription.items.data[0]?.price?.id),
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000)
      }
    })

    // Notify user of subscription changes
    const dbSubscription = await prisma.subscription.findFirst({
      where: { stripeSubscriptionId: subscription.id },
      include: { user: true }
    })

    if (dbSubscription) {
      await sendSubscriptionNotification(dbSubscription.userId, 'subscription_updated', {
        subscriptionId: subscription.id,
        status: subscription.status,
        plan: getPlanFromPriceId(subscription.items.data[0]?.price?.id)
      })
    }
  } catch (error) {
    console.error('❌ Error handling subscription updated:', error)
    throw error
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  console.log(`❌ Subscription deleted: ${subscription.id}`)

  try {
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: 'CANCELLED'
      }
    })

    // Notify user of cancellation
    const dbSubscription = await prisma.subscription.findFirst({
      where: { stripeSubscriptionId: subscription.id },
      include: { user: true }
    })

    if (dbSubscription) {
      await sendSubscriptionNotification(dbSubscription.userId, 'subscription_canceled', {
        subscriptionId: subscription.id,
        canceledAt: new Date()
      })
    }
  } catch (error) {
    console.error('❌ Error handling subscription deleted:', error)
    throw error
  }
}

async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
  console.log(`✅ Invoice payment succeeded: ${invoice.id}`)

  try {
    if (invoice.subscription) {
      await prisma.subscription.updateMany({
        where: { stripeSubscriptionId: invoice.subscription as string },
        data: {
          status: 'ACTIVE'
        }
      })

      // Log successful payment
      const dbSubscription = await prisma.subscription.findFirst({
        where: { stripeSubscriptionId: invoice.subscription as string }
      })

      if (dbSubscription) {
        await sendSubscriptionNotification(dbSubscription.userId, 'payment_succeeded', {
          invoiceId: invoice.id,
          amount: invoice.amount_paid,
          currency: invoice.currency
        })
      }
    }
  } catch (error) {
    console.error('❌ Error handling invoice payment succeeded:', error)
    throw error
  }
}

async function handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
  console.log(`❌ Invoice payment failed: ${invoice.id}`)

  try {
    if (invoice.subscription) {
      await prisma.subscription.updateMany({
        where: { stripeSubscriptionId: invoice.subscription as string },
        data: {
          status: 'PAST_DUE'
        }
      })

      // Notify user of payment failure
      const dbSubscription = await prisma.subscription.findFirst({
        where: { stripeSubscriptionId: invoice.subscription as string }
      })

      if (dbSubscription) {
        await sendSubscriptionNotification(dbSubscription.userId, 'payment_failed', {
          invoiceId: invoice.id,
          amount: invoice.amount_due,
          currency: invoice.currency,
          nextPaymentAttempt: invoice.next_payment_attempt
        })
      }
    }
  } catch (error) {
    console.error('❌ Error handling invoice payment failed:', error)
    throw error
  }
}

async function handleCustomerCreated(customer: Stripe.Customer) {
  console.log(`👤 Customer created: ${customer.id}`)
  
  // Update user record with Stripe customer ID if needed
  if (customer.email) {
    try {
      await prisma.user.updateMany({
        where: { email: customer.email },
        data: { stripeCustomerId: customer.id }
      })
    } catch (error) {
      console.error('❌ Error updating user with Stripe customer ID:', error)
    }
  }
}

async function handleCustomerUpdated(customer: Stripe.Customer) {
  console.log(`👤 Customer updated: ${customer.id}`)
  
  // Update user information if needed
  if (customer.email) {
    try {
      await prisma.user.updateMany({
        where: { stripeCustomerId: customer.id },
        data: { 
          email: customer.email,
          name: customer.name || undefined
        }
      })
    } catch (error) {
      console.error('❌ Error updating user from Stripe customer:', error)
    }
  }
}

async function handlePaymentMethodAttached(paymentMethod: Stripe.PaymentMethod) {
  console.log(`💳 Payment method attached: ${paymentMethod.id}`)
  
  // Could store payment method information if needed
  // For now, just log the event
}

// Helper functions
function getPlanFromPriceId(priceId?: string): string {
  if (!priceId) return 'EXPLORER'
  
  const config = getConfig()
  
  // Map price IDs to plan names
  const priceIdMap: Record<string, string> = {
    [process.env.STRIPE_FOUNDER_PRICE_ID || 'price_founder']: 'FOUNDER',
    [process.env.STRIPE_AGENCY_PRICE_ID || 'price_agency']: 'AGENCY',
    [process.env.STRIPE_ENTERPRISE_PRICE_ID || 'price_enterprise']: 'ENTERPRISE'
  }
  
  return priceIdMap[priceId] || 'EXPLORER'
}

async function sendSubscriptionNotification(
  userId: string, 
  type: string, 
  data: any
): Promise<void> {
  try {
    // This would integrate with your email service
    console.log(`📧 Sending ${type} notification to user ${userId}:`, data)
    
    // Example: Send email notification
    // await emailService.sendSubscriptionEmail(userId, type, data)
    
    // Example: Create in-app notification
    // await prisma.notification.create({
    //   data: {
    //     userId,
    //     type,
    //     title: getNotificationTitle(type),
    //     message: getNotificationMessage(type, data),
    //     data: JSON.stringify(data)
    //   }
    // })
  } catch (error) {
    console.error('❌ Error sending subscription notification:', error)
  }
}

async function logWebhookEvent(
  provider: string,
  eventType: string,
  eventId: string,
  status: 'success' | 'error',
  error?: any,
  payload?: any
): Promise<void> {
  try {
    await prisma.webhookEvent.create({
      data: {
        provider,
        eventType,
        eventId,
        payload: payload || {},
        processed: status === 'success',
        error: error ? JSON.stringify({
          message: error.message,
          stack: error.stack
        }) : null,
        processedAt: new Date()
      }
    })
  } catch (dbError) {
    console.error('❌ Error logging webhook event:', dbError)
  }
}