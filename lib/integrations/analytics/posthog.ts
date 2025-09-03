import { AnalyticsEvent } from './types';
import { AnalyticsIntegration, IntegrationResponse } from '../base/interfaces';

export class PostHogService implements AnalyticsIntegration {
  private apiKey: string;
  private host: string;
  private isClient: boolean;

  constructor(apiKey: string, host: string = 'https://app.posthog.com') {
    this.apiKey = apiKey;
    this.host = host;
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
        // Client-side tracking using PostHog
        if (typeof window !== 'undefined' && (window as any).posthog) {
          (window as any).posthog.capture(event.event, event.properties);
        } else {
          // Fallback to API
          await this.sendEventToPostHog(event, params.userId);
        }
      } else {
        // Server-side tracking
        await this.sendEventToPostHog(event, params.userId);
      }

      return {
        success: true,
        data: undefined,
        timestamp: new Date(),
      };
    } catch (error) {
      console.error('Failed to track event with PostHog:', error);
      return {
        success: false,
        error: error as Error,
        timestamp: new Date(),
      };
    }
  }

  async trackPageView(page: string, userId?: string): Promise<void> {
    try {
      if (this.isClient && (window as any).posthog) {
        (window as any).posthog.capture('$pageview', {
          $current_url: window.location.href,
          $pathname: page,
          distinct_id: userId,
        });
      } else {
        const event: AnalyticsEvent = {
          event: '$pageview',
          properties: {
            $current_url: this.isClient ? window.location.href : undefined,
            $pathname: page,
            distinct_id: userId,
            $title: this.isClient ? document.title : undefined,
            $referrer: this.isClient ? document.referrer : undefined,
          },
        };

        await this.sendEventToPostHog(event, userId);
      }
    } catch (error) {
      console.error('Failed to track page view with PostHog:', error);
    }
  }

  async trackError(error: Error, context?: any): Promise<void> {
    try {
      await this.trackEvent({
        event: 'error_occurred',
        properties: {
          error_message: error.message,
          error_name: error.name,
          error_stack: error.stack,
          context: context ? JSON.stringify(context) : undefined,
          $current_url: this.isClient ? window.location.href : undefined,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (trackingError) {
      console.error('Failed to track error with PostHog:', trackingError);
    }
  }

  async trackConversion(type: ConversionType, value?: number): Promise<void> {
    try {
      await this.trackEvent({
        event: 'conversion',
        properties: {
          conversion_type: type,
          value: value,
          currency: 'USD',
          timestamp: new Date().toISOString(),
        },
      });

      // Also track specific conversion events
      switch (type) {
        case 'subscription':
          await this.trackEvent({
            event: 'subscription_created',
            properties: {
              value: value,
              currency: 'USD',
            },
          });
          break;
        case 'signup':
          await this.trackEvent({
            event: 'user_signed_up',
            properties: {},
          });
          break;
        case 'trial':
          await this.trackEvent({
            event: 'trial_started',
            properties: {},
          });
          break;
      }
    } catch (error) {
      console.error('Failed to track conversion with PostHog:', error);
    }
  }

  async trackUserAction(action: string, userId: string, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: action,
        userId,
        properties: {
          ...properties,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Failed to track user action with PostHog:', error);
    }
  }

  async trackBusinessMetric(metric: string, value: number, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: 'business_metric',
        properties: {
          metric_name: metric,
          metric_value: value,
          ...properties,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Failed to track business metric with PostHog:', error);
    }
  }

  async trackPerformance(metric: string, value: number, properties?: Record<string, any>): Promise<void> {
    try {
      await this.trackEvent({
        event: 'performance_metric',
        properties: {
          metric_name: metric,
          metric_value: value,
          ...properties,
          timestamp: new Date().toISOString(),
          $current_url: this.isClient ? window.location.href : undefined,
        },
      });
    } catch (error) {
      console.error('Failed to track performance metric with PostHog:', error);
    }
  }

  private async sendEventToPostHog(event: AnalyticsEvent, distinctId?: string): Promise<void> {
    try {
      const payload = {
        api_key: this.apiKey,
        event: event.event,
        properties: {
          ...event.properties,
          timestamp: new Date().toISOString(),
          $lib: 'clonegpt-server',
          $lib_version: '1.0.0',
        },
        distinct_id: distinctId || this.generateDistinctId(),
      };

      const response = await fetch(`${this.host}/capture/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`PostHog API returned ${response.status}`);
      }
    } catch (error) {
      console.error('Failed to send event to PostHog:', error);
      throw error;
    }
  }

  private generateDistinctId(): string {
    // Generate a distinct ID for server-side tracking
    if (this.isClient && (window as any).posthog) {
      return (window as any).posthog.get_distinct_id();
    }

    // Generate a random distinct ID
    return `server_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  async testConnection(): Promise<void> {
    try {
      // Test by sending a test event
      await this.trackEvent({
        event: 'connection_test',
        properties: {
          provider: 'posthog',
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      throw new Error(`PostHog connection test failed: ${error}`);
    }
  }

  async healthCheck(): Promise<void> {
    await this.testConnection();
  }

  // PostHog-specific methods
  async identifyUser(userId: string, properties?: Record<string, any>): Promise<void> {
    try {
      if (this.isClient && (window as any).posthog) {
        (window as any).posthog.identify(userId, properties);
      } else {
        // Server-side identify
        const payload = {
          api_key: this.apiKey,
          event: '$identify',
          properties: {
            $anon_distinct_id: this.generateDistinctId(),
            ...properties,
          },
          distinct_id: userId,
        };

        const response = await fetch(`${this.host}/capture/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error(`PostHog identify API returned ${response.status}`);
        }
      }
    } catch (error) {
      console.error('Failed to identify user with PostHog:', error);
    }
  }

  async setUserProperties(userId: string, properties: Record<string, any>): Promise<void> {
    try {
      if (this.isClient && (window as any).posthog) {
        (window as any).posthog.people.set(properties);
      } else {
        // Server-side set properties
        const payload = {
          api_key: this.apiKey,
          event: '$set',
          properties: {
            $set: properties,
          },
          distinct_id: userId,
        };

        const response = await fetch(`${this.host}/capture/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error(`PostHog set properties API returned ${response.status}`);
        }
      }
    } catch (error) {
      console.error('Failed to set user properties with PostHog:', error);
    }
  }

  async createCohort(name: string, filters: any[]): Promise<string | null> {
    try {
      const response = await fetch(`${this.host}/api/cohort/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          name,
          filters,
        }),
      });

      if (!response.ok) {
        throw new Error(`PostHog cohort API returned ${response.status}`);
      }

      const result = await response.json();
      return result.id;
    } catch (error) {
      console.error('Failed to create cohort with PostHog:', error);
      return null;
    }
  }

  async trackFeatureFlag(flagKey: string, value: any, userId?: string): Promise<void> {
    try {
      await this.trackEvent({
        event: '$feature_flag_called',
        userId,
        properties: {
          $feature_flag: flagKey,
          $feature_flag_response: value,
          distinct_id: userId,
        },
      });
    } catch (error) {
      console.error('Failed to track feature flag with PostHog:', error);
    }
  }

  async getFeatureFlag(flagKey: string, userId: string): Promise<any> {
    try {
      if (this.isClient && (window as any).posthog) {
        return (window as any).posthog.getFeatureFlag(flagKey);
      }

      // Server-side feature flag evaluation
      const response = await fetch(`${this.host}/decide/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          api_key: this.apiKey,
          distinct_id: userId,
        }),
      });

      if (!response.ok) {
        throw new Error(`PostHog decide API returned ${response.status}`);
      }

      const result = await response.json();
      return result.featureFlags?.[flagKey];
    } catch (error) {
      console.error('Failed to get feature flag from PostHog:', error);
      return null;
    }
  }

  // Initialize client-side PostHog
  initializeClient(): void {
    if (!this.isClient) return;

    // Load PostHog script if not already loaded
    if (!(window as any).posthog) {
      const script = document.createElement('script');
      script.innerHTML = `
        !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]);t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.async=!0,p.src=s.api_host+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="capture identify alias people.set people.set_once set_config register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures getActiveMatchingSurveys getSurveys".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
        posthog.init('${this.apiKey}', {api_host: '${this.host}'});
      `;
      document.head.appendChild(script);

      // Track initial page view
      setTimeout(() => {
        this.trackPageView(window.location.pathname);
      }, 100);
    }
  }

  // Session recording methods
  async startSessionRecording(): Promise<void> {
    try {
      if (this.isClient && (window as any).posthog) {
        (window as any).posthog.startSessionRecording();
      }
    } catch (error) {
      console.error('Failed to start session recording with PostHog:', error);
    }
  }

  async stopSessionRecording(): Promise<void> {
    try {
      if (this.isClient && (window as any).posthog) {
        (window as any).posthog.stopSessionRecording();
      }
    } catch (error) {
      console.error('Failed to stop session recording with PostHog:', error);
    }
  }

  // A/B testing methods
  async runExperiment(experimentKey: string, userId: string): Promise<string | null> {
    try {
      const flagValue = await this.getFeatureFlag(experimentKey, userId);
      
      if (flagValue) {
        await this.trackEvent({
          name: 'experiment_viewed',
          properties: {
            experiment_key: experimentKey,
            variant: flagValue,
          },
        });
      }

      return flagValue;
    } catch (error) {
      console.error('Failed to run experiment with PostHog:', error);
      return null;
    }
  }
}