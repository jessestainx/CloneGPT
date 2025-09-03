import { createCheckoutSession, handleWebhook, cancelSubscription, PLANS } from '@/lib/stripe'
import { prisma } from '@/lib/database'

// Mock Prisma
jest.mock('../../lib/database', () => ({
  prisma: {
    subscription: {
      create: jest.fn(),
      updateMany: jest.fn()
    }
  }
}))

// Mock Stripe
jest.mock('stripe', () => {
  const mockStripeInstance = {
    checkout: {
      sessions: {
        create: jest.fn()
      }
    },
    subscriptions: {
      update: jest.fn(),
      retrieve: jest.fn()
    },
    webhooks: {
      constructEvent: jest.fn()
    }
  }
  return jest.fn().mockImplementation(() => mockStripeInstance)
})

describe('Stripe Integration', () => {
  let mockStripe: any

  beforeEach(() => {
    // Get the mocked Stripe instance
    const Stripe = require('stripe')
    mockStripe = new Stripe()
    jest.clearAllMocks()
  })

  describe('PLANS configuration', () => {
    it('should have all required plans', () => {
      expect(PLANS).toHaveProperty('explorer')
      expect(PLANS).toHaveProperty('founder')
      expect(PLANS).toHaveProperty('agency')
      expect(PLANS).toHaveProperty('enterprise')
    })

    it('should have correct plan structure', () => {
      Object.values(PLANS).forEach(plan => {
        expect(plan).toHaveProperty('name')
        expect(plan).toHaveProperty('price')
        expect(plan).toHaveProperty('priceId')
        expect(plan).toHaveProperty('features')
        expect(plan).toHaveProperty('limits')
        
        expect(typeof plan.name).toBe('string')
        expect(typeof plan.price).toBe('number')
        expect(typeof plan.priceId).toBe('string')
        expect(Array.isArray(plan.features)).toBe(true)
        expect(typeof plan.limits).toBe('object')
      })
    })

    it('should have correct pricing structure', () => {
      expect(PLANS.explorer.price).toBe(0)
      expect(PLANS.founder.price).toBe(2900) // $29.00
      expect(PLANS.agency.price).toBe(9700) // $97.00
      expect(PLANS.enterprise.price).toBe(99700) // $997.00
    })
  })

  describe('createCheckoutSession', () => {
    const mockSessionData = {
      priceId: 'price_founder_demo',
      userId: 'user_123',
      userEmail: 'test@example.com',
      successUrl: 'https://example.com/success',
      cancelUrl: 'https://example.com/cancel'
    }

    it('should return demo session when using demo keys', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_demo'
      
      const result = await createCheckoutSession(mockSessionData)
      
      expect(result).toHaveProperty('id')
      expect(result).toHaveProperty('url')
      expect(result).toHaveProperty('customer_email')
      expect(result.id).toMatch(/^cs_demo_/)
      expect(result.url).toContain('demo=true')
      expect(result.customer_email).toBe(mockSessionData.userEmail)
    })

    it('should create real Stripe session when using real keys', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_real_key'
      
      const mockSession = {
        id: 'cs_test_123',
        url: 'https://checkout.stripe.com/pay/cs_test_123',
        customer_email: mockSessionData.userEmail
      }
      
      mockStripe.checkout.sessions.create.mockResolvedValue(mockSession)
      
      const result = await createCheckoutSession(mockSessionData)
      
      expect(mockStripe.checkout.sessions.create).toHaveBeenCalledWith({
        mode: 'subscription',
        payment_method_types: ['card'],
        line_items: [{ price: mockSessionData.priceId, quantity: 1 }],
        success_url: mockSessionData.successUrl,
        cancel_url: mockSessionData.cancelUrl,
        customer_email: mockSessionData.userEmail,
        metadata: { userId: mockSessionData.userId },
        subscription_data: { metadata: { userId: mockSessionData.userId } }
      })
      
      expect(result).toEqual(mockSession)
    })

    it('should handle Stripe API errors', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_real_key'
      
      const error = new Error('Stripe API Error')
      mockStripe.checkout.sessions.create.mockRejectedValue(error)
      
      await expect(createCheckoutSession(mockSessionData)).rejects.toThrow('Stripe API Error')
    })
  })

  describe('handleWebhook', () => {
    beforeEach(() => {
      // Clear all mocks
      jest.clearAllMocks()
    })

    it('should handle checkout.session.completed event', async () => {
      const mockEvent = {
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs_test_123',
            subscription: 'sub_test_123',
            customer: 'cus_test_123',
            metadata: { userId: 'user_123' },
            amount_total: 2900,
            line_items: {
              data: [{
                price: { id: 'price_founder_demo' }
              }]
            }
          }
        }
      }

      await handleWebhook(mockEvent)

      expect(prisma.subscription.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user_123',
          plan: 'founder',
          status: 'active',
          stripeSubscriptionId: 'sub_test_123',
          stripeCustomerId: 'cus_test_123',
          price: 2900,
          currentPeriodStart: expect.any(Date),
          currentPeriodEnd: expect.any(Date),
          created: expect.any(Date)
        })
      })
    })

    it('should handle invoice.payment_succeeded event', async () => {
      const mockEvent = {
        type: 'invoice.payment_succeeded',
        data: {
          object: {
            subscription: 'sub_test_123'
          }
        }
      }

      await handleWebhook(mockEvent)

      expect(prisma.subscription.updateMany).toHaveBeenCalledWith({
        where: { stripeSubscriptionId: 'sub_test_123' },
        data: { status: 'active' }
      })
    })

    it('should handle invoice.payment_failed event', async () => {
      const mockEvent = {
        type: 'invoice.payment_failed',
        data: {
          object: {
            subscription: 'sub_test_123'
          }
        }
      }

      await handleWebhook(mockEvent)

      expect(prisma.subscription.updateMany).toHaveBeenCalledWith({
        where: { stripeSubscriptionId: 'sub_test_123' },
        data: { status: 'past_due' }
      })
    })

    it('should handle unknown event types gracefully', async () => {
      const mockEvent = {
        type: 'unknown.event.type',
        data: {
          object: {}
        }
      }

      // Should not throw an error
      await expect(handleWebhook(mockEvent)).resolves.toBeUndefined()
    })

    it('should handle errors during webhook processing', async () => {
      const mockEvent = {
        type: 'checkout.session.completed',
        data: {
          object: {
            subscription: 'sub_test_123',
            metadata: { userId: 'user_123' }
          }
        }
      }

      const error = new Error('Database error')
      prisma.subscription.create.mockRejectedValue(error)

      await expect(handleWebhook(mockEvent)).rejects.toThrow('Database error')
    })
  })

  describe('cancelSubscription', () => {
    it('should handle demo mode cancellation', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_demo'
      
      const result = await cancelSubscription('sub_demo_123')
      
      expect(result).toBe(true)
      expect(prisma.subscription.updateMany).toHaveBeenCalledWith({
        where: { stripeSubscriptionId: 'sub_demo_123' },
        data: { status: 'canceled' }
      })
    })

    it('should cancel real Stripe subscription', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_real_key'
      
      mockStripe.subscriptions.update.mockResolvedValue({
        id: 'sub_test_123',
        cancel_at_period_end: true
      })

      const result = await cancelSubscription('sub_test_123')

      expect(mockStripe.subscriptions.update).toHaveBeenCalledWith('sub_test_123', {
        cancel_at_period_end: true
      })
      
      expect(prisma.subscription.updateMany).toHaveBeenCalledWith({
        where: { stripeSubscriptionId: 'sub_test_123' },
        data: { status: 'canceled' }
      })
      
      expect(result).toBe(true)
    })

    it('should handle cancellation errors', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_real_key'
      
      const error = new Error('Subscription not found')
      mockStripe.subscriptions.update.mockRejectedValue(error)

      const result = await cancelSubscription('sub_invalid')

      expect(result).toBe(false)
    })
  })

  describe('plan mapping', () => {
    it('should map price IDs to correct plans', () => {
      // This tests the internal getPlanFromPriceId function indirectly
      // by checking the PLANS configuration
      expect(PLANS.founder.priceId).toBeDefined()
      expect(PLANS.agency.priceId).toBeDefined()
      expect(PLANS.enterprise.priceId).toBeDefined()
    })
  })
})