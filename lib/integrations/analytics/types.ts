import type { BaseIntegrationConfig, IntegrationProvider } from '../base/types';

// Analytics-specific types
export interface AnalyticsEvent {
  event: string;
  userId?: string;
  sessionId?: string;
  properties?: Record<string, any>;
  timestamp?: Date;
  context?: {
    page?: string;
    referrer?: string;
    userAgent?: string;
    ip?: string;
    location?: {
      country?: string;
      region?: string;
      city?: string;
    };
  };
}

export interface PageViewEvent {
  page: string;
  title?: string;
  userId?: string;
  sessionId?: string;
  properties?: Record<string, any>;
  timestamp?: Date;
  context?: {
    referrer?: string;
    userAgent?: string;
    ip?: string;
    location?: {
      country?: string;
      region?: string;
      city?: string;
    };
  };
}

export interface UserIdentification {
  userId: string;
  traits?: Record<string, any>;
  timestamp?: Date;
}

export interface ConversionEvent {
  event: string;
  userId?: string;
  value?: number;
  currency?: string;
  properties?: Record<string, any>;
  timestamp?: Date;
}

export interface CustomMetric {
  name: string;
  value: number;
  unit?: string;
  tags?: Record<string, string>;
  timestamp?: Date;
}

// Analytics configuration
export interface AnalyticsConfig extends BaseIntegrationConfig {
  provider: 'vercel-analytics' | 'google-analytics' | 'posthog' | 'mixpanel' | 'amplitude' | 'mock';
  trackingId?: string;
  projectId?: string;
  siteId?: string;
  apiKey?: string;
  host?: string;
  enableAutoTracking?: boolean;
  enableErrorTracking?: boolean;
  enablePerformanceTracking?: boolean;
  enableUserTracking?: boolean;
  enablePageTracking?: boolean;
  enableConversionTracking?: boolean;
  enableCustomMetrics?: boolean;
  batchSize?: number;
  flushInterval?: number;
  enableDebug?: boolean;
  enablePrivacyMode?: boolean;
  cookieConsent?: boolean;
  dataRetentionDays?: number;
}

// Analytics response types
export interface AnalyticsResponse {
  success: boolean;
  eventId?: string;
  batchId?: string;
  timestamp: Date;
  processed: boolean;
}

export interface AnalyticsMetrics {
  totalEvents: number;
  uniqueUsers: number;
  pageViews: number;
  conversions: number;
  errorRate: number;
  averageSessionDuration: number;
  bounceRate: number;
  topPages: Array<{
    page: string;
    views: number;
    uniqueViews: number;
  }>;
  topEvents: Array<{
    event: string;
    count: number;
    uniqueUsers: number;
  }>;
  userFlow: Array<{
    from: string;
    to: string;
    count: number;
  }>;
}

export interface AnalyticsDashboardData {
  overview: {
    totalUsers: number;
    totalSessions: number;
    totalPageViews: number;
    totalEvents: number;
    averageSessionDuration: number;
    bounceRate: number;
  };
  realTime: {
    activeUsers: number;
    currentPageViews: number;
    topPages: string[];
  };
  trends: {
    users: Array<{ date: string; count: number }>;
    sessions: Array<{ date: string; count: number }>;
    pageViews: Array<{ date: string; count: number }>;
    events: Array<{ date: string; count: number }>;
  };
  demographics: {
    countries: Array<{ country: string; users: number }>;
    devices: Array<{ device: string; users: number }>;
    browsers: Array<{ browser: string; users: number }>;
  };
  conversions: {
    funnels: Array<{
      name: string;
      steps: Array<{
        name: string;
        users: number;
        conversionRate: number;
      }>;
    }>;
    goals: Array<{
      name: string;
      completions: number;
      value: number;
      conversionRate: number;
    }>;
  };
}

// Event types for CloneGPT
export type CloneGPTEventType = 
  | 'app_analyzed'
  | 'code_generated'
  | 'deployment_started'
  | 'deployment_completed'
  | 'deployment_failed'
  | 'subscription_created'
  | 'subscription_upgraded'
  | 'subscription_cancelled'
  | 'user_registered'
  | 'user_login'
  | 'user_logout'
  | 'project_created'
  | 'project_deleted'
  | 'github_connected'
  | 'vercel_connected'
  | 'error_occurred'
  | 'feature_used'
  | 'page_viewed'
  | 'button_clicked'
  | 'form_submitted'
  | 'search_performed'
  | 'filter_applied'
  | 'export_completed'
  | 'share_completed';

export interface CloneGPTAnalyticsEvent extends AnalyticsEvent {
  event: CloneGPTEventType;
  properties?: {
    // App analysis properties
    analysisId?: string;
    appUrl?: string;
    analysisScore?: number;
    techStack?: string[];
    analysisTime?: number;
    
    // Code generation properties
    codeId?: string;
    framework?: string;
    linesOfCode?: number;
    generationTime?: number;
    
    // Deployment properties
    deploymentId?: string;
    platform?: string;
    deploymentTime?: number;
    deploymentStatus?: string;
    
    // Subscription properties
    plan?: string;
    amount?: number;
    currency?: string;
    billingCycle?: string;
    
    // User properties
    userTier?: string;
    accountAge?: number;
    totalProjects?: number;
    
    // Project properties
    projectId?: string;
    projectType?: string;
    projectSize?: string;
    
    // Error properties
    errorType?: string;
    errorMessage?: string;
    errorStack?: string;
    errorContext?: Record<string, any>;
    
    // UI properties
    component?: string;
    section?: string;
    buttonText?: string;
    formName?: string;
    searchQuery?: string;
    filterType?: string;
    
    // Performance properties
    loadTime?: number;
    renderTime?: number;
    apiResponseTime?: number;
    
    // Business properties
    revenue?: number;
    conversionValue?: number;
    experimentVariant?: string;
    
    // Additional context
    [key: string]: any;
  };
}

// Batch processing types
export interface AnalyticsBatch {
  id: string;
  events: AnalyticsEvent[];
  createdAt: Date;
  processedAt?: Date;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  retryCount: number;
  error?: string;
}

// Privacy and compliance
export interface PrivacySettings {
  enableCookies: boolean;
  enableTracking: boolean;
  enablePersonalization: boolean;
  dataRetentionDays: number;
  anonymizeIPs: boolean;
  respectDoNotTrack: boolean;
  gdprCompliant: boolean;
  ccpaCompliant: boolean;
}

// A/B Testing integration
export interface ExperimentEvent extends AnalyticsEvent {
  experimentId: string;
  variantId: string;
  experimentName: string;
  variantName: string;
}

// Cohort analysis
export interface CohortData {
  cohortId: string;
  name: string;
  definition: Record<string, any>;
  users: string[];
  createdAt: Date;
  metrics: {
    retention: Array<{ period: string; rate: number }>;
    conversion: Array<{ event: string; rate: number }>;
    revenue: Array<{ period: string; value: number }>;
  };
}

// Real-time analytics
export interface RealTimeEvent {
  id: string;
  event: AnalyticsEvent;
  timestamp: Date;
  processed: boolean;
}

export interface RealTimeMetrics {
  activeUsers: number;
  eventsPerSecond: number;
  topEvents: Array<{ event: string; count: number }>;
  topPages: Array<{ page: string; views: number }>;
  errorRate: number;
  averageResponseTime: number;
}

// Provider-specific configurations
export interface VercelAnalyticsConfig extends AnalyticsConfig {
  provider: 'vercel-analytics';
  beforeSend?: (event: AnalyticsEvent) => AnalyticsEvent | null;
}

export interface GoogleAnalyticsConfig extends AnalyticsConfig {
  provider: 'google-analytics';
  trackingId: string;
  measurementId?: string;
  enableEnhancedEcommerce?: boolean;
  enableLinker?: boolean;
  domains?: string[];
}

export interface PostHogConfig extends AnalyticsConfig {
  provider: 'posthog';
  apiKey: string;
  host?: string;
  enableSessionRecording?: boolean;
  enableFeatureFlags?: boolean;
  enableHeatmaps?: boolean;
}

export interface MixpanelConfig extends AnalyticsConfig {
  provider: 'mixpanel';
  token: string;
  enablePersistence?: boolean;
  enableCrossDomainTracking?: boolean;
}

export interface AmplitudeConfig extends AnalyticsConfig {
  provider: 'amplitude';
  apiKey: string;
  enableLocationTracking?: boolean;
  enableSessionTracking?: boolean;
}

// Export all provider configs
export type AnalyticsProviderConfig = 
  | VercelAnalyticsConfig
  | GoogleAnalyticsConfig
  | PostHogConfig
  | MixpanelConfig
  | AmplitudeConfig;