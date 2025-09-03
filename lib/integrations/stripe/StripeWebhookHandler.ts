import Stripe from 'stripe';
import { EventEmitter } from 'events';
import { prisma } from '@/lib/database';
import type { IntegrationProvider } from '../base/types';

export interface WebhookEventRecord {
  id: string;
  stripeEventId: string;
  type: string;
  data: any;
  processed: boolean;
  processedAt?: Date;
  error?: string;
  retryCount: number;
  createdAt: Date;
}

export interface WebhookHandlerConfig {
  maxRetries: number;
  retryDelay: number;
  enableDatabase: boolean;
  enableIdempotency: boolean;
}

/**
 * Stripe webhook handler with idempotency, retry logic, and database persistence
 */
export class StripeWebhookHandler extends EventEmitter {
  private provider: IntegrationProvider;
  private stripe: Stripe;
  private webhookSecret: string;
  private config: WebhookHandlerConfig;
  private processedEvents = new Set<string>();

  constructor(
    provider: IntegrationProvider,
    stripe: Stripe,
    webhookSecret: string,
    config?: Partial<WebhookHandlerConfig>
  ) {
    super();
    
    this.provider = provider;
    this.stripe = stripe;
    this.webhookSecret = webhookSecret;
    
    this.config = {
      maxRetries: 3,
      retryDelay: 1000,
      enableDatabase: true,
      enableIdempotency: true,
      ...config
    };
  }

  /**
   * Process a webhook payload
   */
  public async processWebhook(
    payload: string | Buffer,
    signature: string,
    options: {
      skipValidation?: boolean;
      forceReprocess?: boolean;
    } = {}
  ): Promise<{
    success: boolean;
    eventId: string;
    eventType: string;
    processed: boolean;
    error?: string;
  }> {
    let event: Stripe.Event;
    
    try {
      // Validate webhook signature
      if (!options.skipValidation) {
        event = this.stripe.webhooks.constructEvent(
          payload,
          signature,
          this.webhookSecret
        );
      } else {
        event = JSON.parse(payload.toString());
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Invalid signature';
      
      this.emit('webhook-validation-failed', {
        provider: this.provider,
        error: errorMessage,
        signature
      });
      
      return {
        success: false,
        eventId: 'unknown',
        eventType: 'unknown',
        processed: false,
        error: errorMessage
      };
    }

    // Check for duplicate processing
    if (this.config.enableIdempotency && !options.forceReprocess) {
      if (this.processedEvents.has(event.id)) {
        return {
          success: true,
          eventId: event.id,
          eventType: event.type,
          processed: true,
          error: 'Event already processed (idempotency)'
        };
      }

      // Check database for processed events
      if (this.config.enableDatabase) {
        const existingEvent = await this.getWebhookEvent(event.id);
        if (existingEvent && existingEvent.processed) {
          return {
            success: true,
            eventId: event.id,
            eventType: event.type,
            processed: true,
            error: 'Event already processed (database)'
          };
        }
      }
    }

    // Store event in database
    if (this.config.enableDatabase) {
      await this.storeWebhookEvent(event);
    }

    // Process the event
    try {
      await this.handleEvent(event);
      
      // Mark as processed
      this.processedEvents.add(event.id);
      
      if (this.config.enableDatabase) {
        await this.markEventProcessed(event.id);
      }
      
      this.emit('webhook-processed', {
        provider: this.provider,
        eventId: event.id,
        eventType: event.type
      });
      
      return {
        success: true,
        eventId: event.id,
        eventType: event.type,
        processed: true
      };
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Processing failed';
      
      // Store error in database
      if (this.config.enableDatabase) {
        await this.markEventError(event.id, errorMessage);
      }
      
      this.emit('webhook-processing-failed', {
        provider: this.provider,
        eventId: event.id,
        eventType: event.type,
        error: errorMessage
      });
      
      return {
        success: false,
        eventId: event.id,
        eventType: event.type,
        processed: false,
        error: errorMessage
      };
    }
  }

  /**
   * Handle a specific Stripe event
   */
  private async handleEvent(event: Stripe.Event): Promise<void> {
    this.emit('webhook-event-received', {
      provider: this.provider,
      eventId: event.id,
      eventType: event.type,
      livemode: event.livemode
    });

    switch (event.type) {
      // Customer events
      case 'customer.created':
        await this.handleCustomerCreated(event.data.object as Stripe.Customer);
        break;
      case 'customer.updated':
        await this.handleCustomerUpdated(event.data.object as Stripe.Customer);
        break;
      case 'customer.deleted':
        await this.handleCustomerDeleted(event.data.object as Stripe.Customer);
        break;

      // Subscription events
      case 'customer.subscription.created':
        await this.handleSubscriptionCreated(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.trial_will_end':
        await this.handleSubscriptionTrialWillEnd(event.data.object as Stripe.Subscription);
        break;

      // Invoice events
      case 'invoice.created':
        await this.handleInvoiceCreated(event.data.object as Stripe.Invoice);
        break;
      case 'invoice.payment_succeeded':
        await this.handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;
      case 'invoice.payment_failed':
        await this.handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
        break;
      case 'invoice.upcoming':
        await this.handleInvoiceUpcoming(event.data.object as Stripe.Invoice);
        break;

      // Payment events
      case 'payment_intent.succeeded':
        await this.handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent);
        break;
      case 'payment_intent.payment_failed':
        await this.handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent);
        break;

      // Checkout events
      case 'checkout.session.completed':
        await this.handleCheckoutSessionCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case 'checkout.session.expired':
        await this.handleCheckoutSessionExpired(event.data.object as Stripe.Checkout.Session);
        break;

      // Dispute events
      case 'charge.dispute.created':
        await this.handleDisputeCreated(event.data.object as Stripe.Dispute);
        break;

      default:
        console.log(`Unhandled Stripe webhook event: ${event.type}`);
        this.emit('webhook-event-unhandled', {
          provider: this.provider,
          eventId: event.id,
          eventType: event.type
        });
    }
  }

  // Event handlers

  private async handleCustomerCreated(customer: Stripe.Customer): Promise<void> {
    this.emit('customer-created', {
      provider: this.provider,
      customerId: customer.id,
      email: customer.email,
      created: new Date(customer.created * 1000)
    });

    // Update local database if needed
    if (customer.email) {
      try {
        await prisma.user.upsert({
          where: { email: customer.email },
          update: { stripeCustomerId: customer.id },
          create: {
            email: customer.email,
            name: customer.name || undefined,
            stripeCustomerId: customer.id
          }
        });
      } catch (error) {
        console.error('Failed to update user with Stripe customer ID:', error);
      }
    }
  }

  private async handleCustomerUpdated(customer: Stripe.Customer): Promise<void> {
    this.emit('customer-updated', {
      provider: this.provider,
      customerId: customer.id,
      email: customer.email
    });
  }

  private async handleCustomerDeleted(customer: Stripe.Customer): Promise<void> {
    this.emit('customer-deleted', {
      provider: this.provider,
      customerId: customer.id
    });
  }

  private async handleSubscriptionCreated(subscription: Stripe.Subscription): Promise<void> {
    this.emit('subscription-created', {
      provider: this.provider,
      subscriptionId: subscription.id,
      customerId: subscription.customer as string,
      status: subscription.status,
      priceId: subscription.items.data[0]?.price.id
    });

    // Update local database
    try {
      const user = await prisma.user.findFirst({
        where: { stripeCustomerId: subscription.customer as string }
      });

      if (user) {
        await prisma.subscription.upsert({
          where: { userId: user.id },
          update: {
            stripeSubscriptionId: subscription.id,
            status: this.mapSubscriptionStatus(subscription.status),
            currentPeriodStart: new Date(subscription.current_period_start * 1000),
            currentPeriodEnd: new Date(subscription.current_period_end * 1000)
          },
          create: {
            userId: user.id,
            stripeSubscriptionId: subscription.id,
            stripeCustomerId: subscription.customer as string,
            status: this.mapSubscriptionStatus(subscription.status),
            plan: 'pro', // Default plan
            price: 29.99, // Would get from price data
            currentPeriodStart: new Date(subscription.current_period_start * 1000),
            currentPeriodEnd: new Date(subscription.current_period_end * 1000)
          }
        });
      }
    } catch (error) {
      console.error('Failed to update subscription in database:', error);
    }
  }

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
    this.emit('subscription-updated', {
      provider: this.provider,
      subscriptionId: subscription.id,
      customerId: subscription.customer as string,
      status: subscription.status,
      cancelAtPeriodEnd: subscription.cancel_at_period_end
    });

    // Update local database
    try {
      await prisma.subscription.updateMany({
        where: { stripeSubscriptionId: subscription.id },
        data: {
          status: this.mapSubscriptionStatus(subscription.status),
          currentPeriodStart: new Date(subscription.current_period_start * 1000),
          currentPeriodEnd: new Date(subscription.current_period_end * 1000),
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
          canceledAt: subscription.canceled_at ? new Date(subscription.canceled_at * 1000) : null
        }
      });
    } catch (error) {
      console.error('Failed to update subscription in database:', error);
    }
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    this.emit('subscription-deleted', {
      provider: this.provider,
      subscriptionId: subscription.id,
      customerId: subscription.customer as string
    });

    // Update local database
    try {
      await prisma.subscription.updateMany({
        where: { stripeSubscriptionId: subscription.id },
        data: {
          status: 'CANCELLED',
          endedAt: new Date()
        }
      });
    } catch (error) {
      console.error('Failed to update subscription in database:', error);
    }
  }

  private async handleSubscriptionTrialWillEnd(subscription: Stripe.Subscription): Promise<void> {
    this.emit('subscription-trial-will-end', {
      provider: this.provider,
      subscriptionId: subscription.id,
      customerId: subscription.customer as string,
      trialEnd: new Date(subscription.trial_end! * 1000)
    });
  }

  private async handleInvoiceCreated(invoice: Stripe.Invoice): Promise<void> {
    this.emit('invoice-created', {
      provider: this.provider,
      invoiceId: invoice.id,
      customerId: invoice.customer as string,
      amount: invoice.amount_due,
      dueDate: invoice.due_date ? new Date(invoice.due_date * 1000) : null
    });
  }

  private async handleInvoicePaymentSucceeded(invoice: Stripe.Invoice): Promise<void> {
    this.emit('invoice-payment-succeeded', {
      provider: this.provider,
      invoiceId: invoice.id,
      customerId: invoice.customer as string,
      amount: invoice.amount_paid,
      subscriptionId: invoice.subscription as string
    });
  }

  private async handleInvoicePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    this.emit('invoice-payment-failed', {
      provider: this.provider,
      invoiceId: invoice.id,
      customerId: invoice.customer as string,
      amount: invoice.amount_due,
      subscriptionId: invoice.subscription as string,
      attemptCount: invoice.attempt_count
    });
  }

  private async handleInvoiceUpcoming(invoice: Stripe.Invoice): Promise<void> {
    this.emit('invoice-upcoming', {
      provider: this.provider,
      customerId: invoice.customer as string,
      amount: invoice.amount_due,
      periodStart: new Date(invoice.period_start * 1000),
      periodEnd: new Date(invoice.period_end * 1000)
    });
  }

  private async handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent): Promise<void> {
    this.emit('payment-intent-succeeded', {
      provider: this.provider,
      paymentIntentId: paymentIntent.id,
      customerId: paymentIntent.customer as string,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency
    });
  }

  private async handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent): Promise<void> {
    this.emit('payment-intent-failed', {
      provider: this.provider,
      paymentIntentId: paymentIntent.id,
      customerId: paymentIntent.customer as string,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      lastPaymentError: paymentIntent.last_payment_error
    });
  }

  private async handleCheckoutSessionCompleted(session: Stripe.Checkout.Session): Promise<void> {
    this.emit('checkout-session-completed', {
      provider: this.provider,
      sessionId: session.id,
      customerId: session.customer as string,
      subscriptionId: session.subscription as string,
      paymentStatus: session.payment_status,
      mode: session.mode
    });
  }

  private async handleCheckoutSessionExpired(session: Stripe.Checkout.Session): Promise<void> {
    this.emit('checkout-session-expired', {
      provider: this.provider,
      sessionId: session.id,
      customerId: session.customer as string
    });
  }

  private async handleDisputeCreated(dispute: Stripe.Dispute): Promise<void> {
    this.emit('dispute-created', {
      provider: this.provider,
      disputeId: dispute.id,
      chargeId: dispute.charge as string,
      amount: dispute.amount,
      reason: dispute.reason,
      status: dispute.status
    });
  }

  // Database operations

  private async storeWebhookEvent(event: Stripe.Event): Promise<void> {
    try {
      await prisma.webhookEvent.create({
        data: {
          provider: this.provider.toUpperCase(),
          eventType: event.type,
          eventId: event.id,
          payload: event as any,
          processed: false
        }
      });
    } catch (error) {
      console.error('Failed to store webhook event:', error);
    }
  }

  private async getWebhookEvent(eventId: string): Promise<WebhookEventRecord | null> {
    try {
      const event = await prisma.webhookEvent.findFirst({
        where: {
          eventId,
          provider: this.provider.toUpperCase()
        }
      });

      if (!event) return null;

      return {
        id: event.id,
        stripeEventId: event.eventId!,
        type: event.eventType,
        data: event.payload,
        processed: event.processed,
        processedAt: event.processedAt || undefined,
        error: event.error || undefined,
        retryCount: event.retryCount,
        createdAt: event.createdAt
      };
    } catch (error) {
      console.error('Failed to get webhook event:', error);
      return null;
    }
  }

  private async markEventProcessed(eventId: string): Promise<void> {
    try {
      await prisma.webhookEvent.updateMany({
        where: {
          eventId,
          provider: this.provider.toUpperCase()
        },
        data: {
          processed: true,
          processedAt: new Date()
        }
      });
    } catch (error) {
      console.error('Failed to mark event as processed:', error);
    }
  }

  private async markEventError(eventId: string, error: string): Promise<void> {
    try {
      await prisma.webhookEvent.updateMany({
        where: {
          eventId,
          provider: this.provider.toUpperCase()
        },
        data: {
          error,
          retryCount: { increment: 1 }
        }
      });
    } catch (error) {
      console.error('Failed to mark event error:', error);
    }
  }

  // Utility methods

  private mapSubscriptionStatus(stripeStatus: string): any {
    const statusMap: Record<string, any> = {
      'active': 'ACTIVE',
      'canceled': 'CANCELLED',
      'incomplete': 'INCOMPLETE',
      'incomplete_expired': 'INCOMPLETE_EXPIRED',
      'past_due': 'PAST_DUE',
      'trialing': 'TRIALING',
      'unpaid': 'UNPAID',
      'paused': 'PAUSED'
    };

    return statusMap[stripeStatus] || 'ACTIVE';
  }

  /**
   * Retry failed webhook events
   */
  public async retryFailedEvents(maxAge: number = 86400000): Promise<number> {
    try {
      const cutoff = new Date(Date.now() - maxAge);
      
      const failedEvents = await prisma.webhookEvent.findMany({
        where: {
          provider: this.provider.toUpperCase(),
          processed: false,
          retryCount: { lt: this.config.maxRetries },
          createdAt: { gte: cutoff }
        },
        orderBy: { createdAt: 'asc' },
        take: 50 // Limit batch size
      });

      let retriedCount = 0;

      for (const event of failedEvents) {
        try {
          await this.handleEvent(event.payload as Stripe.Event);
          await this.markEventProcessed(event.eventId!);
          retriedCount++;
        } catch (error) {
          await this.markEventError(event.eventId!, error instanceof Error ? error.message : 'Retry failed');
        }

        // Add delay between retries
        await new Promise(resolve => setTimeout(resolve, this.config.retryDelay));
      }

      return retriedCount;
    } catch (error) {
      console.error('Failed to retry webhook events:', error);
      return 0;
    }
  }

  /**
   * Get webhook statistics
   */
  public async getWebhookStats(): Promise<{
    total: number;
    processed: number;
    failed: number;
    pending: number;
    lastProcessed?: Date;
  }> {
    try {
      const [total, processed, failed] = await Promise.all([
        prisma.webhookEvent.count({
          where: { provider: this.provider.toUpperCase() }
        }),
        prisma.webhookEvent.count({
          where: { provider: this.provider.toUpperCase(), processed: true }
        }),
        prisma.webhookEvent.count({
          where: {
            provider: this.provider.toUpperCase(),
            processed: false,
            retryCount: { gte: this.config.maxRetries }
          }
        })
      ]);

      const lastProcessedEvent = await prisma.webhookEvent.findFirst({
        where: { provider: this.provider.toUpperCase(), processed: true },
        orderBy: { processedAt: 'desc' },
        select: { processedAt: true }
      });

      return {
        total,
        processed,
        failed,
        pending: total - processed - failed,
        lastProcessed: lastProcessedEvent?.processedAt || undefined
      };
    } catch (error) {
      console.error('Failed to get webhook stats:', error);
      return { total: 0, processed: 0, failed: 0, pending: 0 };
    }
  }
}

export default StripeWebhookHandler;