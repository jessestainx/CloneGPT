import { BaseIntegration } from '../base/BaseIntegration';
import type { 
  AnalyticsIntegration,
  BatchIntegration,
  IntegrationResponse,
  ValidationResult,
  BaseIntegrationConfig
} from '../base/interfaces';
import type {
  AnalyticsConfig,
  AnalyticsEvent,
  PageViewEvent,
  UserIdentification,
  ConversionEvent,
  CustomMetric,
  AnalyticsResponse,
  AnalyticsBatch,
  AnalyticsMetrics,
  AnalyticsDashboardData,
  RealTimeMetrics,
  PrivacySettings,
  CloneGPTAnalyticsEvent
} from './types';
import { EventValidator, EventAggregator } from './events';
import { AnalyticsValidator } from './validation';
import { 
  AnalyticsError, 
  AnalyticsErrorHandler, 
  AnalyticsValidationError,
  AnalyticsNetworkError,
  AnalyticsProviderError,
  analyticsErrorHandler 
} from './errors';
import { fallbackManager } from './fallback';
import { privacyManager } from './privacy';

/**
 * Main Analytics Service Implementation
 * Provides comprehensive analytics tracking with multiple provider support
 */
export class AnalyticsService extends BaseIntegration implements AnalyticsIntegration, BatchIntegration {
  private config: AnalyticsConfig;
  private eventAggregator?: EventAggregator;
  private batchQueue: Map<string, AnalyticsBatch> = new Map();
  private privacySettings: PrivacySettings;
  private sessionId?: string;
  private userId?: string;

  constructor(config: AnalyticsConfig) {
    super(config.provider, config);
    this.config = config;
    
    // Default privacy settings
    this.privacySettings = {
      enableCookies: true,
      enableTracking: true,
      enablePersonalization: true,
      dataRetentionDays: config.dataRetentionDays || 365,
      anonymizeIPs: config.enablePrivacyMode || false,
      respectDoNotTrack: true,
      gdprCompliant: true,
      ccpaCompliant: true,
    };

    // Initialize session
    this.initializeSession();
  }

  async initialize(config: BaseIntegrationConfig): Promise<void> {
    this.config = config as AnalyticsConfig;
    
    try {
      // Initialize provider-specific analytics
      await this.initializeProvider();
      
      // Setup event aggregation if batch processing is enabled
      if (this.config.batchSize && this.config.batchSize > 1) {
        this.eventAggregator = new EventAggregator(
          (events) => this.processBatchEvents(events),
          {
            flushInterval: this.config.flushInterval || 5000,
            maxBatchSize: this.config.batchSize,
          }
        );
      }

      this.setStatus('connected');
      this.emit('initialized', { provider: this.provider });
    } catch (error) {
      this.setStatus('error');
      throw error;
    }
  }

  async shutdown(): Promise<void> {
    try {
      // Flush any pending events
      if (this.eventAggregator) {
        await this.eventAggregator.flush();
        this.eventAggregator.destroy();
      }

      // Process any remaining batches
      await this.processBatch();

      this.setStatus('disconnected');
      this.emit('shutdown', { provider: this.provider });
    } catch (error) {
      console.error('Error during analytics shutdown:', error);
    }
  }

  validateConfig(config: BaseIntegrationConfig): ValidationResult {
    const analyticsConfig = config as AnalyticsConfig;
    const errors: Array<{ field: string; message: string }> = [];

    if (!analyticsConfig.provider) {
      errors.push({ field: 'provider', message: 'Analytics provider is required' });
    }

    // Provider-specific validation
    switch (analyticsConfig.provider) {
      case 'google-analytics':
        if (!analyticsConfig.trackingId) {
          errors.push({ field: 'trackingId', message: 'Google Analytics tracking ID is required' });
        }
        break;
      case 'posthog':
        if (!analyticsConfig.apiKey) {
          errors.push({ field: 'apiKey', message: 'PostHog API key is required' });
        }
        break;
      case 'mixpanel':
        if (!analyticsConfig.apiKey) {
          errors.push({ field: 'apiKey', message: 'Mixpanel token is required' });
        }
        break;
      case 'amplitude':
        if (!analyticsConfig.apiKey) {
          errors.push({ field: 'apiKey', message: 'Amplitude API key is required' });
        }
        break;
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  protected async performHealthCheck(): Promise<void> {
    // Perform a simple test event to verify the service is working
    await this.trackEvent({
      event: 'health_check',
      properties: { timestamp: new Date().toISOString() },
      timestamp: new Date(),
    });
  }

  // Analytics Integration Interface Implementation

  async trackEvent(params: {
    event: string;
    userId?: string;
    properties?: Record<string, any>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const event: AnalyticsEvent = {
        event: params.event,
        userId: params.userId || this.userId,
        sessionId: this.sessionId,
        properties: params.properties,
        timestamp: params.timestamp || new Date(),
        context: this.getEventContext(),
      };

      // Enhanced validation with new validator
      const validation = AnalyticsValidator.validateEvent(event);
      if (!validation.valid) {
        const error = new AnalyticsValidationError(
          this.provider,
          'event',
          event,
          validation.errors.join(', ')
        );
        analyticsErrorHandler.handleError(error, event);
        throw error;
      }

      const sanitizedEvent = validation.sanitized!;

      // Check privacy settings
      if (!privacyManager.shouldTrackEvent(sanitizedEvent)) {
        return;
      }

      // Apply privacy anonymization
      const anonymizedEvent = privacyManager.anonymizeEvent(sanitizedEvent);

      try {
        // Process event
        if (this.eventAggregator) {
          this.eventAggregator.addEvent(anonymizedEvent);
        } else {
          await this.sendEvent(anonymizedEvent);
        }

        this.emit('event-tracked', { event: anonymizedEvent });
      } catch (error) {
        // Store in fallback storage for retry
        await fallbackManager.store(anonymizedEvent);
        
        const analyticsError = AnalyticsErrorHandler.createFromError(
          this.provider,
          'trackEvent',
          error,
          { event: params.event, userId: params.userId }
        );
        analyticsErrorHandler.handleError(analyticsError, anonymizedEvent);
        throw analyticsError;
      }
    }, 'trackEvent', params);
  }

  async trackPageView(params: {
    page: string;
    userId?: string;
    properties?: Record<string, any>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const pageViewEvent: PageViewEvent = {
        page: params.page,
        title: typeof document !== 'undefined' ? document.title : undefined,
        userId: params.userId || this.userId,
        sessionId: this.sessionId,
        properties: params.properties,
        timestamp: params.timestamp || new Date(),
        context: this.getEventContext(),
      };

      // Convert to analytics event
      const event: AnalyticsEvent = {
        event: 'page_viewed',
        userId: pageViewEvent.userId,
        sessionId: pageViewEvent.sessionId,
        properties: {
          page: pageViewEvent.page,
          title: pageViewEvent.title,
          ...pageViewEvent.properties,
        },
        timestamp: pageViewEvent.timestamp,
        context: pageViewEvent.context,
      };

      if (this.eventAggregator) {
        this.eventAggregator.addEvent(event);
      } else {
        await this.sendEvent(event);
      }

      this.emit('page-view-tracked', { event });
    }, 'trackPageView', params);
  }

  async identifyUser(params: {
    userId: string;
    traits?: Record<string, any>;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      this.userId = params.userId;

      const identification: UserIdentification = {
        userId: params.userId,
        traits: params.traits,
        timestamp: new Date(),
      };

      await this.sendIdentification(identification);
      this.emit('user-identified', { identification });
    }, 'identifyUser', params);
  }

  async trackConversion(params: {
    event: string;
    userId?: string;
    value?: number;
    currency?: string;
    properties?: Record<string, any>;
  }): Promise<IntegrationResponse<void>> {
    return this.executeWithRetry(async () => {
      const conversionEvent: ConversionEvent = {
        event: params.event,
        userId: params.userId || this.userId,
        value: params.value,
        currency: params.currency || 'USD',
        properties: params.properties,
        timestamp: new Date(),
      };

      // Convert to analytics event
      const event: AnalyticsEvent = {
        event: conversionEvent.event,
        userId: conversionEvent.userId,
        sessionId: this.sessionId,
        properties: {
          value: conversionEvent.value,
          currency: conversionEvent.currency,
          ...conversionEvent.properties,
        },
        timestamp: conversionEvent.timestamp,
        context: this.getEventContext(),
      };

      if (this.eventAggregator) {
        this.eventAggregator.addEvent(event);
      } else {
        await this.sendEvent(event);
      }

      this.emit('conversion-tracked', { event });
    }, 'trackConversion', params);
  }

  // Batch Integration Interface Implementation

  addToBatch(operation: string, data: any): string {
    const batchId = `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const batch: AnalyticsBatch = {
      id: batchId,
      events: Array.isArray(data) ? data : [data],
      createdAt: new Date(),
      status: 'pending',
      retryCount: 0,
    };

    this.batchQueue.set(batchId, batch);
    return batchId;
  }

  async processBatch(): Promise<Array<{ id: string; success: boolean; data?: any; error?: any }>> {
    const results: Array<{ id: string; success: boolean; data?: any; error?: any }> = [];

    for (const [batchId, batch] of this.batchQueue.entries()) {
      if (batch.status === 'pending') {
        try {
          batch.status = 'processing';
          await this.processBatchEvents(batch.events);
          
          batch.status = 'completed';
          batch.processedAt = new Date();
          
          results.push({ id: batchId, success: true });
          this.batchQueue.delete(batchId);
        } catch (error) {
          batch.status = 'failed';
          batch.error = error instanceof Error ? error.message : String(error);
          batch.retryCount++;
          
          results.push({ 
            id: batchId, 
            success: false, 
            error: batch.error 
          });

          // Remove failed batches after max retries
          if (batch.retryCount >= 3) {
            this.batchQueue.delete(batchId);
          } else {
            batch.status = 'pending'; // Retry later
          }
        }
      }
    }

    return results;
  }

  clearBatch(): void {
    this.batchQueue.clear();
  }

  getBatchSize(): number {
    return this.batchQueue.size;
  }

  // CloneGPT-specific tracking methods

  async trackCloneGPTEvent(event: CloneGPTAnalyticsEvent): Promise<void> {
    await this.trackEvent({
      event: event.event,
      userId: event.userId,
      properties: event.properties,
      timestamp: event.timestamp,
    });
  }

  async trackCustomMetric(metric: CustomMetric): Promise<void> {
    await this.sendCustomMetric(metric);
  }

  // Analytics data retrieval methods

  async getAnalyticsMetrics(
    startDate: Date,
    endDate: Date,
    filters?: Record<string, any>
  ): Promise<AnalyticsMetrics> {
    // This would typically call the analytics provider's API
    // For now, return mock data structure
    return {
      totalEvents: 0,
      uniqueUsers: 0,
      pageViews: 0,
      conversions: 0,
      errorRate: 0,
      averageSessionDuration: 0,
      bounceRate: 0,
      topPages: [],
      topEvents: [],
      userFlow: [],
    };
  }

  async getDashboardData(
    startDate: Date,
    endDate: Date
  ): Promise<AnalyticsDashboardData> {
    // This would typically aggregate data from the analytics provider
    // For now, return mock data structure
    return {
      overview: {
        totalUsers: 0,
        totalSessions: 0,
        totalPageViews: 0,
        totalEvents: 0,
        averageSessionDuration: 0,
        bounceRate: 0,
      },
      realTime: {
        activeUsers: 0,
        currentPageViews: 0,
        topPages: [],
      },
      trends: {
        users: [],
        sessions: [],
        pageViews: [],
        events: [],
      },
      demographics: {
        countries: [],
        devices: [],
        browsers: [],
      },
      conversions: {
        funnels: [],
        goals: [],
      },
    };
  }

  async getRealTimeMetrics(): Promise<RealTimeMetrics> {
    return {
      activeUsers: 0,
      eventsPerSecond: 0,
      topEvents: [],
      topPages: [],
      errorRate: 0,
      averageResponseTime: 0,
    };
  }

  // Privacy and compliance methods

  setPrivacySettings(settings: Partial<PrivacySettings>): void {
    this.privacySettings = { ...this.privacySettings, ...settings };
  }

  getPrivacySettings(): PrivacySettings {
    return { ...this.privacySettings };
  }

  async deleteUserData(userId: string): Promise<void> {
    // Implementation would depend on the analytics provider
    // This is required for GDPR compliance
    this.emit('user-data-deleted', { userId });
  }

  // Private helper methods

  private async initializeProvider(): Promise<void> {
    switch (this.config.provider) {
      case 'vercel-analytics':
        await this.initializeVercelAnalytics();
        break;
      case 'google-analytics':
        await this.initializeGoogleAnalytics();
        break;
      case 'posthog':
        await this.initializePostHog();
        break;
      case 'mixpanel':
        await this.initializeMixpanel();
        break;
      case 'amplitude':
        await this.initializeAmplitude();
        break;
      case 'mock':
        // Mock provider - no initialization needed
        break;
      default:
        throw new Error(`Unsupported analytics provider: ${this.config.provider}`);
    }
  }

  private async initializeVercelAnalytics(): Promise<void> {
    // Initialize Vercel Analytics
    if (typeof window !== 'undefined') {
      try {
        // Client-side initialization
        const { inject } = await import('@vercel/analytics');
        inject();
      } catch (error) {
        console.warn('Vercel Analytics not available:', error);
      }
    }
  }

  private async initializeGoogleAnalytics(): Promise<void> {
    // Initialize Google Analytics
    if (typeof window !== 'undefined' && this.config.trackingId) {
      // Load gtag script
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${this.config.trackingId}`;
      document.head.appendChild(script);

      // Initialize gtag
      (window as any).dataLayer = (window as any).dataLayer || [];
      function gtag(...args: any[]) {
        (window as any).dataLayer.push(args);
      }
      (window as any).gtag = gtag;

      gtag('js', new Date());
      gtag('config', this.config.trackingId);
    }
  }

  private async initializePostHog(): Promise<void> {
    // Initialize PostHog
    if (typeof window !== 'undefined' && this.config.apiKey) {
      try {
        const { default: posthog } = await import('posthog-js');
        posthog.init(this.config.apiKey, {
          api_host: this.config.host || 'https://app.posthog.com',
        });
      } catch (error) {
        console.warn('PostHog not available:', error);
      }
    }
  }

  private async initializeMixpanel(): Promise<void> {
    // Initialize Mixpanel
    if (typeof window !== 'undefined' && this.config.apiKey) {
      try {
        const { default: mixpanel } = await import('mixpanel-browser');
        mixpanel.init(this.config.apiKey);
      } catch (error) {
        console.warn('Mixpanel not available:', error);
      }
    }
  }

  private async initializeAmplitude(): Promise<void> {
    // Initialize Amplitude
    if (typeof window !== 'undefined' && this.config.apiKey) {
      try {
        const amplitude = await import('@amplitude/analytics-browser');
        amplitude.init(this.config.apiKey);
      } catch (error) {
        console.warn('Amplitude not available:', error);
      }
    }
  }

  private initializeSession(): void {
    if (typeof window !== 'undefined') {
      // Generate or retrieve session ID
      let sessionId = sessionStorage.getItem('analytics_session_id');
      if (!sessionId) {
        sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        sessionStorage.setItem('analytics_session_id', sessionId);
      }
      this.sessionId = sessionId;
    } else {
      // Server-side session ID
      this.sessionId = `server_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
  }

  private getEventContext(): Record<string, any> {
    const context: Record<string, any> = {};

    if (typeof window !== 'undefined') {
      context.page = window.location.pathname;
      context.referrer = document.referrer;
      context.userAgent = navigator.userAgent;
      context.timestamp = new Date().toISOString();
    }

    return context;
  }

  private shouldTrackEvent(event: AnalyticsEvent): boolean {
    // Check privacy settings
    if (!this.privacySettings.enableTracking) {
      return false;
    }

    // Check Do Not Track
    if (this.privacySettings.respectDoNotTrack && 
        typeof navigator !== 'undefined' && 
        navigator.doNotTrack === '1') {
      return false;
    }

    return true;
  }

  private async sendEvent(event: AnalyticsEvent): Promise<void> {
    switch (this.config.provider) {
      case 'vercel-analytics':
        await this.sendVercelEvent(event);
        break;
      case 'google-analytics':
        await this.sendGoogleAnalyticsEvent(event);
        break;
      case 'posthog':
        await this.sendPostHogEvent(event);
        break;
      case 'mixpanel':
        await this.sendMixpanelEvent(event);
        break;
      case 'amplitude':
        await this.sendAmplitudeEvent(event);
        break;
      case 'mock':
        await this.sendMockEvent(event);
        break;
    }
  }

  private async sendIdentification(identification: UserIdentification): Promise<void> {
    switch (this.config.provider) {
      case 'posthog':
        if (typeof window !== 'undefined') {
          try {
            const { default: posthog } = await import('posthog-js');
            posthog.identify(identification.userId, identification.traits);
          } catch (error) {
            console.warn('PostHog not available for identification:', error);
          }
        }
        break;
      case 'mixpanel':
        if (typeof window !== 'undefined') {
          try {
            const { default: mixpanel } = await import('mixpanel-browser');
            mixpanel.identify(identification.userId);
            if (identification.traits) {
              mixpanel.people.set(identification.traits);
            }
          } catch (error) {
            console.warn('Mixpanel not available for identification:', error);
          }
        }
        break;
      case 'amplitude':
        if (typeof window !== 'undefined') {
          try {
            const amplitude = await import('@amplitude/analytics-browser');
            amplitude.setUserId(identification.userId);
            if (identification.traits) {
              amplitude.identify(identification.traits);
            }
          } catch (error) {
            console.warn('Amplitude not available for identification:', error);
          }
        }
        break;
      case 'mock':
        console.log('Mock Analytics - User Identified:', identification);
        break;
    }
  }

  private async sendCustomMetric(metric: CustomMetric): Promise<void> {
    // Custom metrics implementation would depend on the provider
    console.log('Custom Metric:', metric);
  }

  private async processBatchEvents(events: AnalyticsEvent[]): Promise<void> {
    // Process events in batch
    for (const event of events) {
      await this.sendEvent(event);
    }
  }

  // Provider-specific event sending methods

  private async sendVercelEvent(event: AnalyticsEvent): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        const { track } = await import('@vercel/analytics');
        track(event.event, event.properties);
      } catch (error) {
        console.warn('Vercel Analytics not available for tracking:', error);
      }
    }
  }

  private async sendGoogleAnalyticsEvent(event: AnalyticsEvent): Promise<void> {
    if (typeof window !== 'undefined' && (window as any).gtag) {
      (window as any).gtag('event', event.event, {
        ...event.properties,
        user_id: event.userId,
      });
    }
  }

  private async sendPostHogEvent(event: AnalyticsEvent): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        const { default: posthog } = await import('posthog-js');
        posthog.capture(event.event, event.properties);
      } catch (error) {
        console.warn('PostHog not available for tracking:', error);
      }
    }
  }

  private async sendMixpanelEvent(event: AnalyticsEvent): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        const { default: mixpanel } = await import('mixpanel-browser');
        mixpanel.track(event.event, event.properties);
      } catch (error) {
        console.warn('Mixpanel not available for tracking:', error);
      }
    }
  }

  private async sendAmplitudeEvent(event: AnalyticsEvent): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        const amplitude = await import('@amplitude/analytics-browser');
        amplitude.track(event.event, event.properties);
      } catch (error) {
        console.warn('Amplitude not available for tracking:', error);
      }
    }
  }

  private async sendMockEvent(event: AnalyticsEvent): Promise<void> {
    if (this.config.enableDebug) {
      console.log('Mock Analytics Event:', {
        provider: this.provider,
        event: event.event,
        userId: event.userId,
        properties: event.properties,
        timestamp: event.timestamp,
      });
    }
  }
}