import { BaseIntegration } from '../base/BaseIntegration';
import type {
  PaymentIntegration,
  IntegrationResponse,
  BaseIntegrationConfig,
  ValidationResult,
  MockIntegration
} from '../base/types';
import type {
  StripeCustomer,
  StripeSubscription,
  StripeCheckoutSession,
  StripePaymentIntent
} from '../stripe/StripeService';

/**
 * Mock Stripe service for development and testing
 * Provides realistic payment processing simulation
 */
export class StripeMock extends BaseIntegration implements PaymentIntegration, MockIntegration {
  private mockResponses = new Map<string, any>();
  private mockErrors = new Map<string, Error>();
  private mockDelay = 300;
  private randomErrorRate = 0;
  private customers = new Map<string, StripeCustomer>();
  private subscriptions = new Map<string, StripeSubscription>();
  private checkoutSessions = new Map<string, StripeCheckoutSession>();
  private paymentIntents = new Map<string, StripePaymentIntent>();
  private idCounter = 1000;

  constructor(provider: 'stripe', config: BaseIntegrationConfig) {
    super(provider, config);
    this.setupMockData();
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.setStatus('mock');
    console.log('🎭 Stripe mock service initialized');
  }

  public validateConfig(config: BaseIntegrationConfig): ValidationResult {
    return { valid: true, errors: [] };
  }

  protected async performHealthCheck(): Promise<void> {
    await this.delay(50);
  }

  // Mock Interface Implementation
  public setMockResponse(operation: string, response: any): void {
    this.mockResponses.set(operation, response);
  }

  public setMockError(operation: string, error: Error): void {
    this.mockErrors.set(operation, error);
  }

  public setMockDelay(delay: number): void {
    this.mockDelay = delay;
  }

  public enableRandomErrors(rate: number): void {
    this.randomErrorRate = Math.max(0, Math.min(1, rate));
  }

  public resetMocks(): void {
    this.mockResponses.clear();
    this.mockErrors.clear();
    this.mockDelay = 300;
    this.randomErrorRate = 0;
    this.customers.clear();
    this.subscriptions.clear();
    this.checkoutSessions.clear();
    this.paymentIntents.clear();
    this.idCounter = 1000;
    this.setupMockData();
  }

  // Payment Integration Interface Implementation
  public async createCustomer(data: {
    email: string;
    name?: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<StripeCustomer>> {
    return this.executeMockOperation('createCustomer', async () => {
      const customerId = `cus_mock_${this.generateId()}`;
      
      const customer: StripeCustomer = {
        id: customerId,
        email: data.email,
        name: data.name,
        created: new Date(),
        metadata: data.metadata
      };
      
      this.customers.set(customerId, customer);
      return customer;
    }, { email: data.email });
  }

  public async getCustomer(customerId: string): Promise<IntegrationResponse<StripeCustomer>> {
    return this.executeMockOperation('getCustomer', async () => {
      const customer = this.customers.get(customerId);
      if (!customer) {
        throw new Error(`Customer ${customerId} not found`);
      }
      return customer;
    }, { customerId });
  }

  public async updateCustomer(
    customerId: string,
    data: { email?: string; name?: string; metadata?: Record<string, string> }
  ): Promise<IntegrationResponse<StripeCustomer>> {
    return this.executeMockOperation('updateCustomer', async () => {
      const customer = this.customers.get(customerId);
      if (!customer) {
        throw new Error(`Customer ${customerId} not found`);
      }
      
      const updatedCustomer = {
        ...customer,
        email: data.email || customer.email,
        name: data.name !== undefined ? data.name : customer.name,
        metadata: data.metadata || customer.metadata
      };
      
      this.customers.set(customerId, updatedCustomer);
      return updatedCustomer;
    }, { customerId });
  }

  public async createSubscription(
    customerId: string,
    priceId: string,
    options: {
      trialPeriodDays?: number;
      metadata?: Record<string, string>;
      coupon?: string;
    } = {}
  ): Promise<IntegrationResponse<StripeSubscription>> {
    return this.executeMockOperation('createSubscription', async () => {
      const customer = this.customers.get(customerId);
      if (!customer) {
        throw new Error(`Customer ${customerId} not found`);
      }

      const subscriptionId = `sub_mock_${this.generateId()}`;
      const now = new Date();
      const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

      const subscription: StripeSubscription = {
        id: subscriptionId,
        customerId,
        status: options.trialPeriodDays ? 'trialing' : 'active',
        priceId,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
        metadata: options.metadata
      };

      this.subscriptions.set(subscriptionId, subscription);
      return subscription;
    }, { customerId, priceId });
  }

  public async getSubscription(subscriptionId: string): Promise<IntegrationResponse<StripeSubscription>> {
    return this.executeMockOperation('getSubscription', async () => {
      const subscription = this.subscriptions.get(subscriptionId);
      if (!subscription) {
        throw new Error(`Subscription ${subscriptionId} not found`);
      }
      return subscription;
    }, { subscriptionId });
  }

  public async cancelSubscription(
    subscriptionId: string,
    options: { immediately?: boolean; reason?: string } = {}
  ): Promise<IntegrationResponse<StripeSubscription>> {
    return this.executeMockOperation('cancelSubscription', async () => {
      const subscription = this.subscriptions.get(subscriptionId);
      if (!subscription) {
        throw new Error(`Subscription ${subscriptionId} not found`);
      }

      const updatedSubscription = {
        ...subscription,
        status: options.immediately ? 'canceled' : subscription.status,
        cancelAtPeriodEnd: !options.immediately,
        metadata: {
          ...subscription.metadata,
          cancellation_reason: options.reason || 'User requested'
        }
      };

      this.subscriptions.set(subscriptionId, updatedSubscription);
      return updatedSubscription;
    }, { subscriptionId });
  }

  public async createCheckoutSession(params: {
    priceId: string;
    customerId?: string;
    successUrl: string;
    cancelUrl: string;
    metadata?: Record<string, string>;
    mode?: 'payment' | 'subscription' | 'setup';
    allowPromotionCodes?: boolean;
    trialPeriodDays?: number;
  }): Promise<IntegrationResponse<StripeCheckoutSession>> {
    return this.executeMockOperation('createCheckoutSession', async () => {
      const sessionId = `cs_mock_${this.generateId()}`;
      
      const session: StripeCheckoutSession = {
        id: sessionId,
        url: `https://checkout.stripe.com/pay/${sessionId}#fidkdWxOYHwnPyd1blpxYHZxWjA0VGxKfHFgS2BLaWxgNTVMNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJLNjVQPUhqYjVsYjdLNkZqNjJMock`,
        customerId: params.customerId,
        paymentStatus: 'unpaid',
        metadata: params.metadata
      };

      this.checkoutSessions.set(sessionId, session);
      return session;
    }, { priceId: params.priceId, mode: params.mode });
  }

  public async createPaymentIntent(params: {
    amount: number;
    currency: string;
    customerId?: string;
    metadata?: Record<string, string>;
    automaticPaymentMethods?: boolean;
  }): Promise<IntegrationResponse<StripePaymentIntent>> {
    return this.executeMockOperation('createPaymentIntent', async () => {
      const paymentIntentId = `pi_mock_${this.generateId()}`;
      
      const paymentIntent: StripePaymentIntent = {
        id: paymentIntentId,
        amount: params.amount,
        currency: params.currency,
        status: 'requires_payment_method',
        clientSecret: `${paymentIntentId}_secret_mock`,
        customerId: params.customerId,
        metadata: params.metadata
      };

      this.paymentIntents.set(paymentIntentId, paymentIntent);
      return paymentIntent;
    }, { amount: params.amount, currency: params.currency });
  }

  // Webhook handling
  public validateWebhook(payload: string, signature: string): boolean {
    // Mock always validates successfully
    return true;
  }

  public async processWebhook(payload: any): Promise<void> {
    await this.delay(this.mockDelay);
    
    // Simulate webhook processing
    this.emit('webhook-processed', {
      provider: this.provider,
      eventType: payload.type,
      eventId: payload.id
    });
  }

  public getWebhookUrl(): string {
    return '/api/webhooks/stripe';
  }

  // Utility methods
  public async listCustomers(options: {
    limit?: number;
    startingAfter?: string;
    email?: string;
  } = {}): Promise<IntegrationResponse<StripeCustomer[]>> {
    return this.executeMockOperation('listCustomers', async () => {
      let customers = Array.from(this.customers.values());
      
      if (options.email) {
        customers = customers.filter(c => c.email === options.email);
      }
      
      return customers.slice(0, options.limit || 10);
    }, options);
  }

  public async listSubscriptions(customerId?: string): Promise<IntegrationResponse<StripeSubscription[]>> {
    return this.executeMockOperation('listSubscriptions', async () => {
      let subscriptions = Array.from(this.subscriptions.values());
      
      if (customerId) {
        subscriptions = subscriptions.filter(s => s.customerId === customerId);
      }
      
      return subscriptions;
    }, { customerId });
  }

  public async getUsageStats(): Promise<IntegrationResponse<{
    totalCustomers: number;
    activeSubscriptions: number;
    totalRevenue: number;
    currency: string;
  }>> {
    return this.executeMockOperation('getUsageStats', async () => {
      const activeSubscriptions = Array.from(this.subscriptions.values())
        .filter(s => s.status === 'active').length;
      
      return {
        totalCustomers: this.customers.size,
        activeSubscriptions,
        totalRevenue: activeSubscriptions * 2999, // Mock revenue
        currency: 'usd'
      };
    });
  }

  public getPublishableKey(): string {
    return 'pk_test_mock_publishable_key';
  }

  public isTestMode(): boolean {
    return true;
  }

  // Private helper methods
  private async executeMockOperation<T>(
    operation: string,
    mockFunction: () => Promise<T>,
    context?: Record<string, any>
  ): Promise<IntegrationResponse<T>> {
    // Check for mock error
    const mockError = this.mockErrors.get(operation);
    if (mockError) {
      throw mockError;
    }

    // Check for random error
    if (this.randomErrorRate > 0 && Math.random() < this.randomErrorRate) {
      throw new Error(`Mock random error for ${operation}`);
    }

    // Add mock delay
    await this.delay(this.mockDelay);

    const result = await mockFunction();

    return {
      success: true,
      data: result,
      metadata: {
        timestamp: new Date(),
        latency: this.mockDelay,
        cached: false
      }
    };
  }

  private setupMockData(): void {
    // Create some default mock customers
    const mockCustomers = [
      {
        email: 'demo@clonegpt.com',
        name: 'Demo User',
        metadata: { source: 'demo' }
      },
      {
        email: 'test@example.com',
        name: 'Test User',
        metadata: { source: 'test' }
      }
    ];

    mockCustomers.forEach(customerData => {
      const customerId = `cus_mock_${this.generateId()}`;
      const customer: StripeCustomer = {
        id: customerId,
        email: customerData.email,
        name: customerData.name,
        created: new Date(),
        metadata: customerData.metadata
      };
      this.customers.set(customerId, customer);
    });
  }

  private generateId(): string {
    return (this.idCounter++).toString().padStart(6, '0');
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Mock webhook simulation methods
  public simulateWebhookEvent(eventType: string, data: any): void {
    const event = {
      id: `evt_mock_${this.generateId()}`,
      type: eventType,
      data: { object: data },
      created: Math.floor(Date.now() / 1000),
      livemode: false
    };

    setTimeout(() => {
      this.processWebhook(event);
    }, 100);
  }

  public simulateSuccessfulPayment(customerId: string, amount: number): void {
    this.simulateWebhookEvent('invoice.payment_succeeded', {
      id: `in_mock_${this.generateId()}`,
      customer: customerId,
      amount_paid: amount,
      status: 'paid'
    });
  }

  public simulateFailedPayment(customerId: string, amount: number): void {
    this.simulateWebhookEvent('invoice.payment_failed', {
      id: `in_mock_${this.generateId()}`,
      customer: customerId,
      amount_due: amount,
      status: 'open',
      attempt_count: 1
    });
  }

  public simulateSubscriptionCreated(customerId: string, priceId: string): void {
    const subscriptionId = `sub_mock_${this.generateId()}`;
    const subscription = {
      id: subscriptionId,
      customer: customerId,
      status: 'active',
      items: {
        data: [{ price: { id: priceId } }]
      },
      current_period_start: Math.floor(Date.now() / 1000),
      current_period_end: Math.floor((Date.now() + 30 * 24 * 60 * 60 * 1000) / 1000)
    };

    this.simulateWebhookEvent('customer.subscription.created', subscription);
  }
}

export default StripeMock;