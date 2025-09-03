import { AnalyticsEvent } from './types';
import { BaseIntegration } from '../base/BaseIntegration';
import type { AnalyticsIntegration, IntegrationResponse, ValidationResult, BaseIntegrationConfig } from '../base/interfaces';

export class GoogleAnalyticsService extends BaseIntegration implements AnalyticsIntegration {
  private trackingId: string;
  private isClient: boolean;
  private batchQueue: Array<{ id: string; operation: string; data: any }> = [];

  constructor(config?: BaseIntegrationConfig) {
    super('google-analytics', config || { enabled: true, provider: 'google-analytics' });
    this.trackingId = config?.apiKey || process.env.GOOGLE_ANALYTICS_ID || 'G-XXXXXXXXXX';
    this.isClient = typeof window !== 'undefined';
  }

  async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.trackingId = config.apiKey || process.env.GOOGLE_ANALYTICS_ID || 'G-XXXXXXXXXX';
    
    if (this.isClient && this.trackingId !== 'G-XXXXXXXXXX') {
      // Initialize Google Analytics in the browser
      const script = document.createElement('script');
      script.src = `https://www.googletagmanager.com/gtag/js?id=${this.trackingId}`;
      document.head.appendChild(script);
      
      // Initialize gtag
      (window as any).dataLayer = (window as any).dataLayer || [];
      (window as any).gtag = function() {
        (window as any).dataLayer.push(arguments);
      };
      (window as any).gtag('js', new Date());
      (window as any).gtag('config', this.trackingId);
    }
    
    this._status = 'connected';
  }

  async shutdown(): Promise<void> {
    this._status = 'disconnected';
  }

  validateConfig(config: BaseIntegrationConfig): ValidationResult {
    const errors: string[] = [];
    
    if (!config.apiKey && !process.env.GOOGLE_ANALYTICS_ID) {
      errors.push('Google Analytics tracking ID is required');
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
   }

   // BatchIntegration methods
   addToBatch(operation: string, data: any): string {
     const id = `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
     this.batchQueue.push({ id, operation, data });
     return id;
   }

   async processBatch(): Promise<Array<{ id: string; success: boolean; data?: any; error?: any }>> {
     const results = [];
     
     for (const item of this.batchQueue) {
       try {
         let result;
         switch (item.operation) {
           case 'trackEvent':
             result = await this.trackEvent(item.data);
             break;
           case 'trackPageView':
             result = await this.trackPageView(item.data);
             break;
           case 'trackConversion':
             result = await this.trackConversion(item.data);
             break;
           case 'identifyUser':
             result = await this.identifyUser(item.data);
             break;
           default:
             throw new Error(`Unknown operation: ${item.operation}`);
         }
         results.push({ id: item.id, success: true, data: result });
       } catch (error) {
         results.push({ id: item.id, success: false, error });
       }
     }
     
     this.clearBatch();
     return results;
   }

   clearBatch(): void {
     this.batchQueue = [];
   }

   getBatchSize(): number {
     return this.batchQueue.length;
   }

   async trackEvent(params: {
    event: string;
    userId?: string;
    properties?: Record<string, any>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>> {
    try {
      const event: AnalyticsEvent = {
        event: params.event,
        userId: params.userId,
        properties: params.properties,
        timestamp: params.timestamp || new Date(),
      };

      if (this.isClient) {
        // Client-side tracking using gtag
        if (typeof window !== 'undefined' && (window as any).gtag) {
          (window as any).gtag('event', event.event, {
            ...event.properties,
            custom_map: event.properties,
          });
        } else {
          // Fallback to Measurement Protocol
          await this.sendEventToGA(event);
        }
      } else {
        // Server-side tracking using Measurement Protocol
        await this.sendEventToGA(event);
      }

      return {
        success: true,
        data: undefined,
        metadata: {
          timestamp: new Date(),
          latency: 0,
        },
      };
    } catch (error) {
      console.error('Failed to track event with Google Analytics:', error);
      const integrationError = {
        name: 'GoogleAnalyticsError',
        message: error instanceof Error ? error.message : 'Unknown error',
        provider: 'google-analytics' as const,
        operation: 'trackEvent',
        retryable: true,
        originalError: error instanceof Error ? error : undefined,
      };
      return {
        success: false,
        error: integrationError,
        metadata: {
          timestamp: new Date(),
          latency: 0,
        },
      };
    }
  }

  async trackPageView(params: {
    page: string;
    userId?: string;
    properties?: Record<string, any>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>> {
    try {
      if (this.isClient && (window as any).gtag) {
        (window as any).gtag('config', this.trackingId, {
          page_path: params.page,
          user_id: params.userId,
        });
      } else {
        const event: AnalyticsEvent = {
          event: 'page_view',
          properties: {
            page_path: params.page,
            user_id: params.userId,
            page_title: this.isClient ? document.title : undefined,
            page_location: this.isClient ? window.location.href : undefined,
            ...params.properties,
          },
        };

        await this.sendEventToGA(event);
      }

      return {
        success: true,
        data: undefined,
        metadata: {
          timestamp: new Date(),
          latency: 0,
        },
      };
    } catch (error) {
      console.error('Failed to track page view with Google Analytics:', error);
      const integrationError = {
        name: 'GoogleAnalyticsError',
        message: error instanceof Error ? error.message : 'Unknown error',
        provider: 'google-analytics' as const,
        operation: 'trackPageView',
        retryable: true,
        originalError: error instanceof Error ? error : undefined,
      };
      return {
        success: false,
        error: integrationError,
        metadata: {
          timestamp: new Date(),
          latency: 0,
        },
      };
    }
  }

  async trackError(error: Error, context?: any): Promise<void> {
    try {
      await this.trackEvent({
        event: 'exception',
        properties: {
          description: error.message,
          fatal: false,
          error_name: error.name,
          error_stack: error.stack?.substring(0, 500), // Limit stack trace length
          context: context ? JSON.stringify(context).substring(0, 500) : undefined,
        },
      });
    } catch (trackingError) {
       console.error('Failed to track error with Google Analytics:', trackingError);
     }
   }

  async identifyUser(params: {
    userId: string;
    traits?: Record<string, any>;
  }): Promise<IntegrationResponse<void>> {
    try {
      if (this.isClient && (window as any).gtag) {
        // Set user properties in Google Analytics
        (window as any).gtag('config', this.trackingId, {
          user_id: params.userId,
          custom_map: params.traits || {},
        });
        
        // Track user identification event
        (window as any).gtag('event', 'user_identification', {
          user_id: params.userId,
          ...params.traits,
        });
      }

      return {
        success: true,
        data: undefined,
        metadata: {
          timestamp: new Date(),
          latency: 0,
        },
      };
    } catch (error) {
      console.error('Failed to identify user with Google Analytics:', error);
      const integrationError = {
        name: 'GoogleAnalyticsError',
        message: error instanceof Error ? error.message : 'Unknown error',
        provider: 'google-analytics' as const,
        operation: 'identifyUser',
        retryable: true,
        originalError: error instanceof Error ? error : undefined,
      };
      return {
        success: false,
        error: integrationError,
        metadata: {
          timestamp: new Date(),
          latency: 0,
        },
      };
    }
  }

  async trackConversion(params: {
    event: string;
    userId?: string;
    value?: number;
    currency?: string;
    properties?: Record<string, any>;
  }): Promise<IntegrationResponse<void>> {
    try {
      // Also track as a purchase event if it's a subscription
      if (params.event === 'subscription' && params.value) {
        await this.trackEvent({
          event: 'purchase',
          userId: params.userId,
          properties: {
            transaction_id: `conv_${Date.now()}`,
            value: params.value,
            currency: params.currency || 'USD',
            items: [{
              item_id: 'subscription',
              item_name: 'CloneGPT Subscription',
              category: 'subscription',
              quantity: 1,
              price: params.value,
            }],
            ...params.properties,
          },
        });
      }

      await this.trackEvent({
        event: 'conversion',
        userId: params.userId,
        properties: {
          event_category: 'conversion',
          event_label: params.event,
          value: params.value,
          currency: params.currency || 'USD',
          ...params.properties,
        },
      });

      return {
        success: true,
        data: undefined,
        metadata: {
          timestamp: new Date(),
          latency: 0,
        },
      };
    } catch (error) {
      console.error('Failed to track conversion with Google Analytics:', error);
      const integrationError = {
        name: 'GoogleAnalyticsError',
        message: error instanceof Error ? error.message : 'Unknown error',
        provider: 'google-analytics' as const,
        operation: 'trackConversion',
        retryable: true,
        originalError: error instanceof Error ? error : undefined,
      };
      return {
        success: false,
        error: integrationError,
        metadata: {
          timestamp: new Date(),
          latency: 0,
        },
      };
    }
  }

  async trackUserAction(action: string, userId: string, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: action,
        userId: userId,
        properties: {
          event_category: 'user_action',
          event_label: action,
          user_id: userId,
          ...properties,
        },
      });
    } catch (error) {
      console.error('Failed to track user action with Google Analytics:', error);
    }
  }

  async trackBusinessMetric(metric: string, value: number, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: 'business_metric',
        properties: {
          event_category: 'business',
          event_label: metric,
          value: value,
          metric_name: metric,
          ...properties,
        },
      });
    } catch (error) {
      console.error('Failed to track business metric with Google Analytics:', error);
    }
  }

  async trackPerformance(metric: string, value: number, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: 'timing_complete',
        properties: {
          name: metric,
          value: Math.round(value),
          event_category: 'performance',
          ...properties,
        },
      });
    } catch (error) {
      console.error('Failed to track performance metric with Google Analytics:', error);
    }
  }

  private async sendEventToGA(event: AnalyticsEvent): Promise<void> {
    try {
      // Use Google Analytics Measurement Protocol v4 (GA4)
      const measurementId = this.trackingId;
      const apiSecret = process.env.GA_MEASUREMENT_PROTOCOL_SECRET;

      if (!apiSecret) {
        console.warn('GA_MEASUREMENT_PROTOCOL_SECRET not set, skipping server-side tracking');
        return;
      }

      const clientId = this.generateClientId();
      
      const payload = {
        client_id: clientId,
        events: [{
          name: event.event,
          params: event.properties,
        }],
      };

      const response = await fetch(
        `https://www.google-analytics.com/mp/collect?measurement_id=${measurementId}&api_secret=${apiSecret}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        throw new Error(`Google Analytics API returned ${response.status}`);
      }
    } catch (error) {
      console.error('Failed to send event to Google Analytics:', error);
      throw error;
    }
  }

  private generateClientId(): string {
    // Generate a client ID for server-side tracking
    if (this.isClient && (window as any).gtag) {
      // Try to get the client ID from gtag
      return new Promise((resolve) => {
        (window as any).gtag('get', this.trackingId, 'client_id', (clientId: string) => {
          resolve(clientId);
        });
      }) as any;
    }

    // Generate a random client ID
    return `${Date.now()}.${Math.random().toString(36).substring(2, 15)}`;
  }

  async testConnection(): Promise<void> {
    try {
      // Test by sending a test event
      await this.trackEvent({
        event: 'connection_test',
        properties: {
          event_category: 'test',
          event_label: 'google_analytics',
          value: 1,
        },
      });
    } catch (error) {
      throw new Error(`Google Analytics connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<IntegrationHealth> {
    const startTime = Date.now();
    
    try {
      await this.testConnection();
      const latency = Date.now() - startTime;
      
      return {
        status: this._status,
        lastChecked: new Date(),
        latency,
        errorCount: this._metrics.errorCount,
        requestCount: this._metrics.requestCount,
        errorRate: this._metrics.requestCount > 0 
          ? (this._metrics.errorCount / this._metrics.requestCount) * 100 
          : 0,
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      
      return {
        status: 'error',
        lastChecked: new Date(),
        latency,
        errorCount: this._metrics.errorCount + 1,
        requestCount: this._metrics.requestCount + 1,
        errorRate: ((this._metrics.errorCount + 1) / (this._metrics.requestCount + 1)) * 100,
        lastError: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  // Google Analytics specific methods
  async trackSearch(searchTerm: string, results?: number): Promise<void> {
    try {
      await this.trackEvent({
        event: 'search',
        properties: {
          search_term: searchTerm,
          results: results,
        },
      });
    } catch (error) {
      console.error('Failed to track search with Google Analytics:', error);
    }
  }

  async trackLogin(method: string): Promise<void> {
    try {
      await this.trackEvent({
        event: 'login',
        properties: {
          method: method,
        },
      });
    } catch (error) {
      console.error('Failed to track login with Google Analytics:', error);
    }
  }

  async trackSignUp(method: string): Promise<void> {
    try {
      await this.trackEvent({
        event: 'sign_up',
        properties: {
          method: method,
        },
      });
    } catch (error) {
      console.error('Failed to track sign up with Google Analytics:', error);
    }
  }

  async trackShare(contentType: string, itemId: string): Promise<void> {
    try {
      await this.trackEvent({
        event: 'share',
        properties: {
          content_type: contentType,
          item_id: itemId,
        },
      });
    } catch (error) {
      console.error('Failed to track share with Google Analytics:', error);
    }
  }

  async setUserProperties(properties: Record<string, any>): Promise<void> {
    try {
      if (this.isClient && (window as any).gtag) {
        (window as any).gtag('config', this.trackingId, {
          custom_map: properties,
        });
      } else {
        // For server-side, we'll send as a user property event
        await this.trackEvent({
          event: 'user_properties',
          properties: {
            ...properties,
          },
        });
      }
    } catch (error) {
      console.error('Failed to set user properties with Google Analytics:', error);
    }
  }

  // Initialize client-side Google Analytics
  initializeClient(): void {
    if (!this.isClient) return;

    // Load Google Analytics script if not already loaded
    if (!(window as any).gtag) {
      // Load gtag script
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${this.trackingId}`;
      document.head.appendChild(script);

      // Initialize gtag
      (window as any).dataLayer = (window as any).dataLayer || [];
      function gtag(...args: any[]) {
        (window as any).dataLayer.push(args);
      }
      (window as any).gtag = gtag;

      gtag('js', new Date());
      gtag('config', this.trackingId, {
        send_page_view: false, // We'll handle page views manually
      });

      // Track initial page view
      this.trackPageView(window.location.pathname);
    }
  }

  // Enhanced ecommerce tracking
  async trackPurchase(transactionId: string, items: any[], value: number): Promise<void> {
    try {
      await this.trackEvent({
        event: 'purchase',
        properties: {
          transaction_id: transactionId,
          value: value,
          currency: 'USD',
          items: items,
        },
      });
    } catch (error) {
      console.error('Failed to track purchase with Google Analytics:', error);
    }
  }

  async trackAddToCart(item: any, value: number): Promise<void> {
    try {
      await this.trackEvent({
        event: 'add_to_cart',
        properties: {
          currency: 'USD',
          value: value,
          items: [item],
        },
      });
    } catch (error) {
      console.error('Failed to track add to cart with Google Analytics:', error);
    }
  }

  async trackBeginCheckout(items: any[], value: number): Promise<void> {
    try {
      await this.trackEvent({
        event: 'begin_checkout',
        properties: {
          currency: 'USD',
          value: value,
          items: items,
        },
      });
    } catch (error) {
      console.error('Failed to track begin checkout with Google Analytics:', error);
    }
  }
}