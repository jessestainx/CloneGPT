import type {
  PaymentIntegration,
  IntegrationResponse,
  BaseIntegrationConfig,
  ValidationResult
} from '../base/types';
import type {
  StripeCustomer,
  StripeSubscription,
  StripeCheckoutSession,
  StripePaymentIntent,
  StripeWebhookEvent
} from './StripeService';

/**
 * Mock Stripe service for development and testing
 */
export class StripeMockService implements PaymentIntegration {
  private status: 'connected' | 'disconnected' | 'error' = 'connected';
  private requestCount = 0;
  private errorCount = 0;
  private customers: Map<string, StripeCustomer> = new Map();
  private subscriptions: Map<string, StripeSubscription> = new Map();
  private paymentIntents: Map<string, StripePaymentIntent> = new Map();

  constructor() {
    console.log('💳 Stripe Mock Service initialized');
    this.initializeMockData();
  }

  private initializeMockData(): void {
    // Add some mock customers
    const mockCustomer: StripeCustomer = {
      id: 'cus_mock_customer_1',
      email: 'test@example.com',
      name: 'Test Customer',
      created: new Date(),
      metadata: { source: 'mock' }
    };
    this.customers.set(mockCustomer.id, mockCustomer);

    // Add mock subscription
    const mockSubscription: StripeSubscription = {
      id: 'sub_mock_subscription_1',
      customerId: mockCustomer.id,
      status: 'active',
      priceId: 'price_mock_monthly',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      metadata: { plan: 'pro' }
    };
    this.subscriptions.set(mockSubscription.id, mockSubscription);
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.status = 'connected';
    console.log('✅ Stripe Mock Service connected');
  }

  public validateConfig(config: BaseIntegrationConfig): ValidationResult {
    return {
      valid: true,
      errors: []
    };
  }

  public getStatus(): 'connected' | 'disconnected' | 'error' {
    return this.status;
  }

  public async createCustomer(data: {
    email: string;
    name?: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<StripeCustomer>> {
    this.requestCount++;
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 500));

    const customer: StripeCustomer = {
      id: `cus_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      email: data.email,
      name: data.name,
      created: new Date(),
      metadata: data.metadata
    };

    this.customers.set(customer.id, customer);

    return {
      success: true,
      data: customer,
      metadata: {
        requestId: `mock-customer-${Date.now()}`,
        timestamp: new Date(),
        provider: 'stripe-mock'
      }
    };
  }

  public async getCustomer(customerId: string): Promise<IntegrationResponse<StripeCustomer>> {
    this.requestCount++;
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 200 + Math.random() * 300));

    const customer = this.customers.get(customerId);
    if (!customer) {
      throw new Error(`Customer ${customerId} not found`);
    }

    return {
      success: true,
      data: customer,
      metadata: {
        requestId: `mock-get-customer-${Date.now()}`,
        timestamp: new Date(),
        provider: 'stripe-mock'
      }
    };
  }

  public async updateCustomer(
    customerId: string,
    data: {
      email?: string;
      name?: string;
      metadata?: Record<string, string>;
    }
  ): Promise<IntegrationResponse<StripeCustomer>> {
    this.requestCount++;
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 250 + Math.random() * 400));

    const customer = this.customers.get(customerId);
    if (!customer) {
      throw new Error(`Customer ${customerId} not found`);
    }

    const updatedCustomer: StripeCustomer = {
      ...customer,
      email: data.email || customer.email,
      name: data.name !== undefined ? data.name : customer.name,
      metadata: data.metadata || customer.metadata
    };

    this.customers.set(customerId, updatedCustomer);

    return {
      success: true,
      data: updatedCustomer,
      metadata: {
        requestId: `mock-update-customer-${Date.now()}`,
        timestamp: new Date(),
        provider: 'stripe-mock'
      }
    };
  }

  public async createSubscription(data: {
    customerId: string;
    priceId: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<StripeSubscription>> {
    this.requestCount++;
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 400 + Math.random() * 600));

    const customer = this.customers.get(data.customerId);
    if (!customer) {
      throw new Error(`Customer ${data.customerId} not found`);
    }

    const subscription: StripeSubscription = {
      id: `sub_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      customerId: data.customerId,
      status: 'active',
      priceId: data.priceId,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      metadata: data.metadata
    };

    this.subscriptions.set(subscription.id, subscription);

    return {
      success: true,
      data: subscription,
      metadata: {
        requestId: `mock-subscription-${Date.now()}`,
        timestamp: new Date(),
        provider: 'stripe-mock'
      }
    };
  }

  public async cancelSubscription(subscriptionId: string): Promise<IntegrationResponse<StripeSubscription>> {
    this.requestCount++;
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 500));

    const subscription = this.subscriptions.get(subscriptionId);
    if (!subscription) {
      throw new Error(`Subscription ${subscriptionId} not found`);
    }

    const canceledSubscription: StripeSubscription = {
      ...subscription,
      status: 'canceled',
      cancelAtPeriodEnd: true
    };

    this.subscriptions.set(subscriptionId, canceledSubscription);

    return {
      success: true,
      data: canceledSubscription,
      metadata: {
        requestId: `mock-cancel-subscription-${Date.now()}`,
        timestamp: new Date(),
        provider: 'stripe-mock'
      }
    };
  }

  public async createCheckoutSession(data: {
    customerId?: string;
    priceId: string;
    successUrl: string;
    cancelUrl: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<StripeCheckoutSession>> {
    this.requestCount++;
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 700));

    const session: StripeCheckoutSession = {
      id: `cs_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      url: `https://checkout.stripe.com/mock/${Date.now()}`,
      customerId: data.customerId,
      paymentStatus: 'unpaid',
      metadata: data.metadata
    };

    return {
      success: true,
      data: session,
      metadata: {
        requestId: `mock-checkout-${Date.now()}`,
        timestamp: new Date(),
        provider: 'stripe-mock'
      }
    };
  }

  public async createPaymentIntent(data: {
    amount: number;
    currency: string;
    customerId?: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<StripePaymentIntent>> {
    this.requestCount++;
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 400 + Math.random() * 600));

    const paymentIntent: StripePaymentIntent = {
      id: `pi_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount: data.amount,
      currency: data.currency,
      status: 'requires_payment_method',
      clientSecret: `pi_mock_${Date.now()}_secret_${Math.random().toString(36).substr(2, 9)}`,
      customerId: data.customerId,
      metadata: data.metadata
    };

    this.paymentIntents.set(paymentIntent.id, paymentIntent);

    return {
      success: true,
      data: paymentIntent,
      metadata: {
        requestId: `mock-payment-intent-${Date.now()}`,
        timestamp: new Date(),
        provider: 'stripe-mock'
      }
    };
  }

  public async processWebhook(
    payload: string,
    signature: string
  ): Promise<IntegrationResponse<StripeWebhookEvent>> {
    this.requestCount++;
    
    // Simulate webhook processing
    await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));

    const event: StripeWebhookEvent = {
      id: `evt_mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: 'pi_mock_webhook_test',
          amount: 2000,
          currency: 'usd',
          status: 'succeeded'
        }
      },
      created: new Date(),
      livemode: false
    };

    return {
      success: true,
      data: event,
      metadata: {
        requestId: `mock-webhook-${Date.now()}`,
        timestamp: new Date(),
        provider: 'stripe-mock'
      }
    };
  }

  public getMetrics() {
    return {
      requestCount: this.requestCount,
      errorCount: this.errorCount,
      avgResponseTime: 350 + Math.random() * 300,
      lastRequest: new Date()
    };
  }

  public async healthCheck(): Promise<boolean> {
    return true;
  }

  public destroy(): void {
    this.status = 'disconnected';
    this.customers.clear();
    this.subscriptions.clear();
    this.paymentIntents.clear();
    console.log('💳 Stripe Mock Service destroyed');
  }
}

export default StripeMockService;