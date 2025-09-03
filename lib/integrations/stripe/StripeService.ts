import Stripe from 'stripe';
import { BaseIntegration } from '../base/BaseIntegration';
import type {
  PaymentIntegration,
  IntegrationResponse,
  BaseIntegrationConfig,
  ValidationResult,
  StripeConfig
} from '../base/types';

export interface StripeCustomer {
  id: string;
  email: string;
  name?: string;
  created: Date;
  metadata?: Record<string, string>;
}

export interface StripeSubscription {
  id: string;
  customerId: string;
  status: string;
  priceId: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  metadata?: Record<string, string>;
}

export interface StripeCheckoutSession {
  id: string;
  url: string;
  customerId?: string;
  subscriptionId?: string;
  paymentStatus: string;
  metadata?: Record<string, string>;
}

export interface StripePaymentIntent {
  id: string;
  amount: number;
  currency: string;
  status: string;
  clientSecret: string;
  customerId?: string;
  metadata?: Record<string, string>;
}

export interface StripeWebhookEvent {
  id: string;
  type: string;
  data: any;
  created: Date;
  livemode: boolean;
}

/**
 * Stripe payment integration service
 * Handles payments, subscriptions, customers, and webhooks
 */
export class StripeService extends BaseIntegration implements PaymentIntegration {
  private stripe: Stripe;
  private webhookSecret: string;
  private mode: 'test' | 'live';

  constructor(provider: 'stripe', config: StripeConfig) {
    super(provider, config);
    
    this.stripe = new Stripe(config.secretKey, {
      apiVersion: '2023-10-16',
      typescript: true,
      telemetry: false
    });
    
    this.webhookSecret = config.webhookSecret;
    this.mode = config.mode || 'test';
  }

  public async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.setStatus('disconnected');
    
    try {
      // Test the connection by retrieving account info
      await this.testConnection();
      
      this.setStatus('connected');
      console.log(`✅ Stripe service initialized successfully (${this.mode} mode)`);
      
    } catch (error) {
      this.setStatus('error');
      console.error('❌ Failed to initialize Stripe service:', error);
      throw error;
    }
  }

  public validateConfig(config: BaseIntegrationConfig): ValidationResult {
    const errors: Array<{ field: string; message: string }> = [];
    const stripeConfig = config as StripeConfig;

    if (!stripeConfig.secretKey) {
      errors.push({ field: 'secretKey', message: 'Stripe secret key is required' });
    } else if (!stripeConfig.secretKey.startsWith('sk_')) {
      errors.push({ field: 'secretKey', message: 'Invalid Stripe secret key format' });
    }

    if (!stripeConfig.publishableKey) {
      errors.push({ field: 'publishableKey', message: 'Stripe publishable key is required' });
    } else if (!stripeConfig.publishableKey.startsWith('pk_')) {
      errors.push({ field: 'publishableKey', message: 'Invalid Stripe publishable key format' });
    }

    if (!stripeConfig.webhookSecret) {
      errors.push({ field: 'webhookSecret', message: 'Stripe webhook secret is required' });
    } else if (!stripeConfig.webhookSecret.startsWith('whsec_')) {
      errors.push({ field: 'webhookSecret', message: 'Invalid Stripe webhook secret format' });
    }

    if (stripeConfig.mode && !['test', 'live'].includes(stripeConfig.mode)) {
      errors.push({ field: 'mode', message: 'Stripe mode must be "test" or "live"' });
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  protected async performHealthCheck(): Promise<void> {
    await this.testConnection();
  }

  private async testConnection(): Promise<void> {
    try {
      await this.stripe.accounts.retrieve();
    } catch (error: any) {
      if (error.type === 'StripeAuthenticationError') {
        throw new Error('Invalid Stripe API key');
      } else if (error.type === 'StripeConnectionError') {
        throw new Error('Cannot connect to Stripe API');
      }
      throw error;
    }
  }

  // Payment Integration Interface Implementation

  public async createCustomer(data: {
    email: string;
    name?: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<StripeCustomer>> {
    return this.executeWithRetry(async () => {
      const customer = await this.stripe.customers.create({
        email: data.email,
        name: data.name,
        metadata: data.metadata
      });

      return {
        id: customer.id,
        email: customer.email!,
        name: customer.name || undefined,
        created: new Date(customer.created * 1000),
        metadata: customer.metadata
      };
    }, 'createCustomer', { email: data.email });
  }

  public async getCustomer(customerId: string): Promise<IntegrationResponse<StripeCustomer>> {
    return this.executeWithRetry(async () => {
      const customer = await this.stripe.customers.retrieve(customerId);

      if (customer.deleted) {
        throw new Error('Customer has been deleted');
      }

      return {
        id: customer.id,
        email: customer.email!,
        name: customer.name || undefined,
        created: new Date(customer.created * 1000),
        metadata: customer.metadata
      };
    }, 'getCustomer', { customerId });
  }

  public async updateCustomer(
    customerId: string,
    data: {
      email?: string;
      name?: string;
      metadata?: Record<string, string>;
    }
  ): Promise<IntegrationResponse<StripeCustomer>> {
    return this.executeWithRetry(async () => {
      const customer = await this.stripe.customers.update(customerId, {
        email: data.email,
        name: data.name,
        metadata: data.metadata
      });

      return {
        id: customer.id,
        email: customer.email!,
        name: customer.name || undefined,
        created: new Date(customer.created * 1000),
        metadata: customer.metadata
      };
    }, 'updateCustomer', { customerId });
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
    return this.executeWithRetry(async () => {
      const subscription = await this.stripe.subscriptions.create({
        customer: customerId,
        items: [{ price: priceId }],
        trial_period_days: options.trialPeriodDays,
        metadata: options.metadata,
        coupon: options.coupon,
        payment_behavior: 'default_incomplete',
        payment_settings: { save_default_payment_method: 'on_subscription' },
        expand: ['latest_invoice.payment_intent']
      });

      return {
        id: subscription.id,
        customerId: subscription.customer as string,
        status: subscription.status,
        priceId,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        metadata: subscription.metadata
      };
    }, 'createSubscription', { customerId, priceId });
  }

  public async getSubscription(subscriptionId: string): Promise<IntegrationResponse<StripeSubscription>> {
    return this.executeWithRetry(async () => {
      const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);

      const priceId = subscription.items.data[0]?.price.id || '';

      return {
        id: subscription.id,
        customerId: subscription.customer as string,
        status: subscription.status,
        priceId,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        metadata: subscription.metadata
      };
    }, 'getSubscription', { subscriptionId });
  }

  public async cancelSubscription(
    subscriptionId: string,
    options: {
      immediately?: boolean;
      reason?: string;
    } = {}
  ): Promise<IntegrationResponse<StripeSubscription>> {
    return this.executeWithRetry(async () => {
      let subscription;
      
      if (options.immediately) {
        subscription = await this.stripe.subscriptions.cancel(subscriptionId);
      } else {
        subscription = await this.stripe.subscriptions.update(subscriptionId, {
          cancel_at_period_end: true,
          metadata: {
            cancellation_reason: options.reason || 'User requested'
          }
        });
      }

      const priceId = subscription.items.data[0]?.price.id || '';

      return {
        id: subscription.id,
        customerId: subscription.customer as string,
        status: subscription.status,
        priceId,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        metadata: subscription.metadata
      };
    }, 'cancelSubscription', { subscriptionId });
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
    return this.executeWithRetry(async () => {
      const sessionParams: Stripe.Checkout.SessionCreateParams = {
        mode: params.mode || 'subscription',
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        metadata: params.metadata,
        allow_promotion_codes: params.allowPromotionCodes
      };

      if (params.customerId) {
        sessionParams.customer = params.customerId;
      } else {
        sessionParams.customer_creation = 'always';
      }

      if (params.mode === 'subscription') {
        sessionParams.line_items = [{
          price: params.priceId,
          quantity: 1
        }];
        
        if (params.trialPeriodDays) {
          sessionParams.subscription_data = {
            trial_period_days: params.trialPeriodDays
          };
        }
      } else {
        sessionParams.line_items = [{
          price: params.priceId,
          quantity: 1
        }];
      }

      const session = await this.stripe.checkout.sessions.create(sessionParams);

      return {
        id: session.id,
        url: session.url!,
        customerId: session.customer as string || undefined,
        subscriptionId: session.subscription as string || undefined,
        paymentStatus: session.payment_status,
        metadata: session.metadata || undefined
      };
    }, 'createCheckoutSession', { priceId: params.priceId, mode: params.mode });
  }

  public async createPaymentIntent(params: {
    amount: number;
    currency: string;
    customerId?: string;
    metadata?: Record<string, string>;
    automaticPaymentMethods?: boolean;
  }): Promise<IntegrationResponse<StripePaymentIntent>> {
    return this.executeWithRetry(async () => {
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: params.amount,
        currency: params.currency,
        customer: params.customerId,
        metadata: params.metadata,
        automatic_payment_methods: params.automaticPaymentMethods ? { enabled: true } : undefined
      });

      return {
        id: paymentIntent.id,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency,
        status: paymentIntent.status,
        clientSecret: paymentIntent.client_secret!,
        customerId: paymentIntent.customer as string || undefined,
        metadata: paymentIntent.metadata
      };
    }, 'createPaymentIntent', { amount: params.amount, currency: params.currency });
  }

  // Webhook handling

  public validateWebhook(payload: string, signature: string): boolean {
    try {
      this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
      return true;
    } catch (error) {
      return false;
    }
  }

  public async processWebhook(payload: any): Promise<void> {
    const event = payload as Stripe.Event;
    
    this.emit('webhook-received', {
      provider: this.provider,
      eventType: event.type,
      eventId: event.id
    });

    try {
      await this.handleWebhookEvent(event);
      
      this.emit('webhook-processed', {
        provider: this.provider,
        eventType: event.type,
        eventId: event.id
      });
    } catch (error) {
      this.emit('webhook-error', {
        provider: this.provider,
        eventType: event.type,
        eventId: event.id,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  public getWebhookUrl(): string {
    // This would typically be configured based on your application's webhook endpoint
    return '/api/webhooks/stripe';
  }

  private async handleWebhookEvent(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case 'customer.subscription.created':
        await this.handleSubscriptionCreated(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      case 'invoice.payment_succeeded':
        await this.handlePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;
      case 'invoice.payment_failed':
        await this.handlePaymentFailed(event.data.object as Stripe.Invoice);
        break;
      case 'checkout.session.completed':
        await this.handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      default:
        console.log(`Unhandled webhook event type: ${event.type}`);
    }
  }

  private async handleSubscriptionCreated(subscription: Stripe.Subscription): Promise<void> {
    this.emit('subscription-created', {
      provider: this.provider,
      subscriptionId: subscription.id,
      customerId: subscription.customer as string,
      status: subscription.status
    });
  }

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
    this.emit('subscription-updated', {
      provider: this.provider,
      subscriptionId: subscription.id,
      customerId: subscription.customer as string,
      status: subscription.status
    });
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    this.emit('subscription-deleted', {
      provider: this.provider,
      subscriptionId: subscription.id,
      customerId: subscription.customer as string
    });
  }

  private async handlePaymentSucceeded(invoice: Stripe.Invoice): Promise<void> {
    this.emit('payment-succeeded', {
      provider: this.provider,
      invoiceId: invoice.id,
      customerId: invoice.customer as string,
      amount: invoice.amount_paid,
      subscriptionId: invoice.subscription as string
    });
  }

  private async handlePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    this.emit('payment-failed', {
      provider: this.provider,
      invoiceId: invoice.id,
      customerId: invoice.customer as string,
      amount: invoice.amount_due,
      subscriptionId: invoice.subscription as string
    });
  }

  private async handleCheckoutCompleted(session: Stripe.Checkout.Session): Promise<void> {
    this.emit('checkout-completed', {
      provider: this.provider,
      sessionId: session.id,
      customerId: session.customer as string,
      subscriptionId: session.subscription as string,
      paymentStatus: session.payment_status
    });
  }

  // Utility methods

  public async listCustomers(options: {
    limit?: number;
    startingAfter?: string;
    email?: string;
  } = {}): Promise<IntegrationResponse<StripeCustomer[]>> {
    return this.executeWithRetry(async () => {
      const customers = await this.stripe.customers.list({
        limit: options.limit || 10,
        starting_after: options.startingAfter,
        email: options.email
      });

      return customers.data.map(customer => ({
        id: customer.id,
        email: customer.email!,
        name: customer.name || undefined,
        created: new Date(customer.created * 1000),
        metadata: customer.metadata
      }));
    }, 'listCustomers', options);
  }

  public async listSubscriptions(customerId?: string): Promise<IntegrationResponse<StripeSubscription[]>> {
    return this.executeWithRetry(async () => {
      const subscriptions = await this.stripe.subscriptions.list({
        customer: customerId,
        limit: 100
      });

      return subscriptions.data.map(subscription => {
        const priceId = subscription.items.data[0]?.price.id || '';
        
        return {
          id: subscription.id,
          customerId: subscription.customer as string,
          status: subscription.status,
          priceId,
          currentPeriodStart: new Date(subscription.current_period_start * 1000),
          currentPeriodEnd: new Date(subscription.current_period_end * 1000),
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
          metadata: subscription.metadata
        };
      });
    }, 'listSubscriptions', { customerId });
  }

  public async getUsageStats(): Promise<IntegrationResponse<{
    totalCustomers: number;
    activeSubscriptions: number;
    totalRevenue: number;
    currency: string;
  }>> {
    return this.executeWithRetry(async () => {
      // Get basic stats (in a real implementation, you might cache these)
      const [customers, subscriptions] = await Promise.all([
        this.stripe.customers.list({ limit: 1 }),
        this.stripe.subscriptions.list({ status: 'active', limit: 1 })
      ]);

      // For revenue, you'd typically query invoices or use Stripe's reporting API
      return {
        totalCustomers: customers.total_count || 0,
        activeSubscriptions: subscriptions.total_count || 0,
        totalRevenue: 0, // Would calculate from invoices
        currency: 'usd'
      };
    }, 'getUsageStats');
  }

  public async createPrice(params: {
    productId: string;
    unitAmount: number;
    currency: string;
    recurring?: {
      interval: 'day' | 'week' | 'month' | 'year';
      intervalCount?: number;
    };
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<{ id: string; unitAmount: number; currency: string }>> {
    return this.executeWithRetry(async () => {
      const price = await this.stripe.prices.create({
        product: params.productId,
        unit_amount: params.unitAmount,
        currency: params.currency,
        recurring: params.recurring,
        metadata: params.metadata
      });

      return {
        id: price.id,
        unitAmount: price.unit_amount || 0,
        currency: price.currency
      };
    }, 'createPrice', { productId: params.productId, unitAmount: params.unitAmount });
  }

  public getPublishableKey(): string {
    return (this._config as StripeConfig).publishableKey;
  }

  public isTestMode(): boolean {
    return this.mode === 'test';
  }
}

export default StripeService;