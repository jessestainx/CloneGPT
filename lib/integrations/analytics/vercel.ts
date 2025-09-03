import { AnalyticsEvent } from './types';
import { AnalyticsIntegration, IntegrationResponse } from '../base/interfaces';

export class VercelAnalyticsService implements AnalyticsIntegration {
  private projectId: string;
  private isClient: boolean;

  constructor(projectId?: string) {
    this.projectId = projectId || process.env.VERCEL_PROJECT_ID || 'clonegpt';
    this.isClient = typeof window !== 'undefined';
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
        // Client-side tracking using Vercel Analytics
        if (typeof window !== 'undefined' && (window as any).va) {
          (window as any).va('track', event.event, event.properties);
        } else {
          // Fallback to manual tracking
          await this.sendEventToVercel(event);
        }
      } else {
        // Server-side tracking
        await this.sendEventToVercel(event);
      }

      return {
        success: true,
        data: undefined,
        timestamp: new Date(),
      };
    } catch (error) {
      console.error('Failed to track event with Vercel Analytics:', error);
      return {
        success: false,
        error: error as Error,
        timestamp: new Date(),
      };
    }
  }

  async trackPageView(page: string, userId?: string): Promise<void> {
    try {
      await this.trackEvent({
        event: 'page_view',
        userId,
        properties: {
          page,
          timestamp: new Date().toISOString(),
          url: this.isClient ? window.location.href : undefined,
          referrer: this.isClient ? document.referrer : undefined,
          userAgent: this.isClient ? navigator.userAgent : undefined,
        },
      });
    } catch (error) {
      console.error('Failed to track page view with Vercel Analytics:', error);
    }
  }

  async trackError(error: Error, context?: any): Promise<void> {
    try {
      await this.trackEvent({
        event: 'error',
        properties: {
          error_message: error.message,
          error_stack: error.stack,
          error_name: error.name,
          context: context ? JSON.stringify(context) : undefined,
          timestamp: new Date().toISOString(),
          page: this.isClient ? window.location.pathname : undefined,
        },
      });
    } catch (trackingError) {
      console.error('Failed to track error with Vercel Analytics:', trackingError);
    }
  }

  async trackConversion(type: ConversionType, value?: number): Promise<void> {
    try {
      await this.trackEvent({
        event: 'conversion',
        properties: {
          conversion_type: type,
          value,
          timestamp: new Date().toISOString(),
          currency: 'USD',
        },
      });
    } catch (error) {
      console.error('Failed to track conversion with Vercel Analytics:', error);
    }
  }

  async trackUserAction(action: string, userId: string, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: 'user_action',
        userId,
        properties: {
          action,
          ...properties,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Failed to track user action with Vercel Analytics:', error);
    }
  }

  async trackBusinessMetric(metric: string, value: number, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: 'business_metric',
        properties: {
          metric,
          value,
          ...properties,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Failed to track business metric with Vercel Analytics:', error);
    }
  }

  async trackPerformance(metric: string, value: number, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: 'performance',
        properties: {
          metric,
          value,
          ...properties,
          timestamp: new Date().toISOString(),
          page: this.isClient ? window.location.pathname : undefined,
        },
      });
    } catch (error) {
      console.error('Failed to track performance metric with Vercel Analytics:', error);
    }
  }

  private async sendEventToVercel(event: AnalyticsEvent): Promise<void> {
    try {
      // Vercel Analytics doesn't have a direct server API for custom events
      // We'll use their Web Analytics API or fallback to our own endpoint
      
      if (this.isClient) {
        // Use the Vercel Analytics script if available
        if ((window as any).va) {
          (window as any).va('track', event.event, event.properties);
          return;
        }
      }

      // Fallback: Send to our own analytics endpoint
      const response = await fetch('/api/analytics/track', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider: 'vercel',
          event,
          projectId: this.projectId,
        }),
      });

      if (!response.ok) {
        throw new Error(`Analytics API returned ${response.status}`);
      }
    } catch (error) {
      console.error('Failed to send event to Vercel Analytics:', error);
      throw error;
    }
  }

  async testConnection(): Promise<void> {
    try {
      // Test by sending a test event
      await this.trackEvent({
        event: 'connection_test',
        properties: {
          provider: 'vercel',
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      throw new Error(`Vercel Analytics connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  // Vercel-specific methods
  async trackWebVital(name: string, value: number, id: string): Promise<void> {
    try {
      await this.trackEvent({
        event: 'web_vital',
        properties: {
          vital_name: name,
          value,
          id,
          timestamp: new Date().toISOString(),
          page: this.isClient ? window.location.pathname : undefined,
        },
      });
    } catch (error) {
      console.error('Failed to track web vital with Vercel Analytics:', error);
    }
  }

  async trackDeployment(deploymentId: string, status: string, duration?: number): Promise<void> {
    try {
      await this.trackEvent({
        event: 'deployment',
        properties: {
          deployment_id: deploymentId,
          status,
          duration,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Failed to track deployment with Vercel Analytics:', error);
    }
  }

  async trackAPIUsage(endpoint: string, method: string, statusCode: number, duration: number): Promise<void> {
    try {
      await this.trackEvent({
        event: 'api_usage',
        properties: {
          endpoint,
          method,
          status_code: statusCode,
          duration,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Failed to track API usage with Vercel Analytics:', error);
    }
  }

  // Initialize client-side Vercel Analytics
  initializeClient(): void {
    if (!this.isClient) return;

    // Load Vercel Analytics script if not already loaded
    if (!(window as any).va) {
      const script = document.createElement('script');
      script.src = 'https://va.vercel-scripts.com/v1/script.js';
      script.defer = true;
      script.setAttribute('data-project-id', this.projectId);
      document.head.appendChild(script);

      // Track web vitals automatically
      this.setupWebVitalsTracking();
    }
  }

  private setupWebVitalsTracking(): void {
    if (!this.isClient) return;

    // Track Core Web Vitals
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'navigation') {
          const navEntry = entry as PerformanceNavigationTiming;
          this.trackWebVital('FCP', navEntry.loadEventEnd - navEntry.fetchStart, entry.name);
        } else if (entry.entryType === 'paint') {
          const paintEntry = entry as PerformancePaintTiming;
          if (paintEntry.name === 'first-contentful-paint') {
            this.trackWebVital('FCP', paintEntry.startTime, paintEntry.name);
          }
        }
      }
    });

    try {
      observer.observe({ entryTypes: ['navigation', 'paint'] });
    } catch (error) {
      console.warn('Performance Observer not supported:', error);
    }

    // Track Largest Contentful Paint (LCP)
    if ('PerformanceObserver' in window) {
      try {
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1] as any;
          if (lastEntry) {
            this.trackWebVital('LCP', lastEntry.startTime, lastEntry.id || 'lcp');
          }
        });
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
      } catch (error) {
        console.warn('LCP tracking not supported:', error);
      }
    }

    // Track Cumulative Layout Shift (CLS)
    if ('PerformanceObserver' in window) {
      try {
        let clsValue = 0;
        const clsObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as any[]) {
            if (!entry.hadRecentInput) {
              clsValue += entry.value;
            }
          }
        });
        clsObserver.observe({ entryTypes: ['layout-shift'] });

        // Report CLS on page unload
        window.addEventListener('beforeunload', () => {
          this.trackWebVital('CLS', clsValue, 'cls');
        });
      } catch (error) {
        console.warn('CLS tracking not supported:', error);
      }
    }
  }
}