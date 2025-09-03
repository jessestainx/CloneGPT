// Core service exports
export { AnalyticsService } from './service';
export { AnalyticsMock } from './mock';
export { AnalyticsFactory, createAnalyticsService, isAnalyticsConfigured, getAnalyticsStatus, analyticsService } from './factory';

// Event handling exports
export { AnalyticsEventBuilder, EventTemplates, EventValidator, EventAggregator, eventBuilder } from './events';

// Validation exports
export { 
  AnalyticsValidator,
  analyticsEventSchema,
  pageViewEventSchema,
  userIdentificationSchema,
  conversionEventSchema,
  customMetricSchema,
  cloneGPTAnalyticsEventSchema,
  analyticsConfigSchema,
  privacySettingsSchema,
  isValidEventName,
  isValidUserId,
  isValidTimestamp,
  sanitizeEventName,
  generateEventId,
  generateSessionId
} from './validation';

// Error handling exports
export {
  AnalyticsError,
  AnalyticsErrorType,
  AnalyticsValidationError,
  AnalyticsConfigurationError,
  AnalyticsNetworkError,
  AnalyticsRateLimitError,
  AnalyticsAuthenticationError,
  AnalyticsProviderError,
  AnalyticsPrivacyError,
  AnalyticsStorageError,
  AnalyticsBatchError,
  AnalyticsTimeoutError,
  AnalyticsErrorHandler,
  analyticsErrorHandler,
  isAnalyticsError,
  isRetryableError,
  getErrorType,
  shouldRetryError,
  fallbackStorageRecovery,
  retryRecovery
} from './errors';

// Fallback storage exports
export {
  FallbackStorage,
  LocalStorageFallback,
  IndexedDBFallback,
  MemoryFallback,
  FallbackManager,
  fallbackManager,
  createFallbackStorage,
  isFallbackStorageAvailable
} from './fallback';

// Privacy and compliance exports
export {
  PrivacyManager,
  ConsentManager,
  DataAnonymizer,
  privacyManager,
  consentManager,
  createPrivacyManager,
  isPrivacyCompliant
} from './privacy';

// Type exports
export type {
  AnalyticsEvent,
  PageViewEvent,
  UserIdentification,
  ConversionEvent,
  CustomMetric,
  AnalyticsConfig,
  AnalyticsResponse,
  AnalyticsMetrics,
  AnalyticsDashboardData,
  RealTimeMetrics,
  PrivacySettings,
  CloneGPTAnalyticsEvent,
  CloneGPTEventType,
  AnalyticsBatch,
  VercelAnalyticsConfig,
  GoogleAnalyticsConfig,
  PostHogConfig,
  MixpanelConfig,
  AmplitudeConfig,
  AnalyticsProviderConfig
} from './types';

// Utility functions
export function trackEvent(event: string, properties?: Record<string, any>, userId?: string): Promise<void> {
  return analyticsService.trackEvent({ event, properties, userId });
}

export function trackPageView(page: string, properties?: Record<string, any>, userId?: string): Promise<void> {
  return analyticsService.trackPageView({ page, properties, userId });
}

export function identifyUser(userId: string, traits?: Record<string, any>): Promise<void> {
  return analyticsService.identifyUser({ userId, traits });
}

export function trackConversion(event: string, value?: number, currency?: string, userId?: string): Promise<void> {
  return analyticsService.trackConversion({ event, value, currency, userId });
}

// CloneGPT-specific tracking utilities
export const CloneGPTAnalytics = {
  // App Analysis Events
  appAnalyzed: (data: {
    analysisId: string;
    appUrl: string;
    analysisScore: number;
    techStack: string[];
    analysisTime: number;
    userId?: string;
  }) => eventBuilder.appAnalyzed(data),

  // Code Generation Events
  codeGenerated: (data: {
    codeId: string;
    analysisId: string;
    framework: string;
    linesOfCode: number;
    generationTime: number;
    userId?: string;
  }) => eventBuilder.codeGenerated(data),

  // Deployment Events
  deploymentStarted: (data: {
    deploymentId: string;
    projectId: string;
    platform: string;
    framework?: string;
    userId?: string;
  }) => eventBuilder.deploymentStarted(data),

  deploymentCompleted: (data: {
    deploymentId: string;
    projectId: string;
    platform: string;
    deploymentTime: number;
    deploymentUrl?: string;
    userId?: string;
  }) => eventBuilder.deploymentCompleted(data),

  deploymentFailed: (data: {
    deploymentId: string;
    projectId: string;
    platform: string;
    errorType: string;
    errorMessage: string;
    deploymentTime?: number;
    userId?: string;
  }) => eventBuilder.deploymentFailed(data),

  // Subscription Events
  subscriptionCreated: (data: {
    plan: string;
    amount: number;
    currency: string;
    billingCycle: string;
    userId?: string;
  }) => eventBuilder.subscriptionCreated(data),

  subscriptionUpgraded: (data: {
    fromPlan: string;
    toPlan: string;
    amount: number;
    currency: string;
    userId?: string;
  }) => eventBuilder.subscriptionUpgraded(data),

  subscriptionCancelled: (data: {
    plan: string;
    reason?: string;
    accountAge?: number;
    userId?: string;
  }) => eventBuilder.subscriptionCancelled(data),

  // User Events
  userRegistered: (data: {
    registrationMethod: string;
    userTier?: string;
    referrer?: string;
    userId?: string;
  }) => eventBuilder.userRegistered(data),

  userLogin: (data: {
    loginMethod: string;
    userTier?: string;
    accountAge?: number;
    userId?: string;
  }) => eventBuilder.userLogin(data),

  // Project Events
  projectCreated: (data: {
    projectId: string;
    projectType: string;
    framework?: string;
    fromAnalysis?: boolean;
    userId?: string;
  }) => eventBuilder.projectCreated(data),

  // Integration Events
  githubConnected: (data: {
    connectionMethod: string;
    hasExistingRepos?: boolean;
    userId?: string;
  }) => eventBuilder.githubConnected(data),

  vercelConnected: (data: {
    connectionMethod: string;
    hasExistingProjects?: boolean;
    userId?: string;
  }) => eventBuilder.vercelConnected(data),

  // Error Events
  errorOccurred: (data: {
    errorType: string;
    errorMessage: string;
    errorStack?: string;
    component?: string;
    userId?: string;
    context?: Record<string, any>;
  }) => eventBuilder.errorOccurred(data),

  // UI Interaction Events
  buttonClicked: (data: {
    buttonText: string;
    component: string;
    section?: string;
    page?: string;
    userId?: string;
  }) => eventBuilder.buttonClicked(data),

  formSubmitted: (data: {
    formName: string;
    component: string;
    success: boolean;
    validationErrors?: string[];
    userId?: string;
  }) => eventBuilder.formSubmitted(data),

  searchPerformed: (data: {
    searchQuery: string;
    searchType: string;
    resultsCount?: number;
    component?: string;
    userId?: string;
  }) => eventBuilder.searchPerformed(data),

  // Feature Usage Events
  featureUsed: (data: {
    featureName: string;
    featureType: string;
    usage: 'first_time' | 'repeat';
    context?: Record<string, any>;
    userId?: string;
  }) => eventBuilder.featureUsed(data),
};

// Analytics health check
export async function checkAnalyticsHealth(): Promise<{
  status: 'healthy' | 'degraded' | 'unhealthy';
  provider: string;
  details: Record<string, any>;
}> {
  try {
    await analyticsService.healthCheck();
    return {
      status: 'healthy',
      provider: analyticsService.provider,
      details: {
        status: analyticsService.getStatus(),
        fallbackStorageSize: await fallbackManager.size(),
        privacyCompliant: true,
      },
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      provider: analyticsService.provider,
      details: {
        error: error instanceof Error ? error.message : 'Unknown error',
        status: analyticsService.getStatus(),
        fallbackStorageSize: await fallbackManager.size(),
      },
    };
  }
}

// Initialize analytics with privacy consent
export function initializeAnalytics(options: {
  showConsentBanner?: boolean;
  autoTrack?: boolean;
  userId?: string;
} = {}): void {
  const { showConsentBanner = true, autoTrack = true, userId } = options;

  // Check if consent is needed
  if (showConsentBanner && consentManager.shouldShowConsentBanner()) {
    consentManager.showConsentBanner({
      onAccept: () => {
        if (autoTrack) {
          startAutoTracking(userId);
        }
      },
      onDecline: () => {
        console.log('Analytics tracking declined by user');
      },
    });
  } else if (consentManager.hasConsent('analytics') && autoTrack) {
    startAutoTracking(userId);
  }
}

function startAutoTracking(userId?: string): void {
  // Set user if provided
  if (userId) {
    analyticsService.identifyUser({ userId });
  }

  // Track page views automatically
  if (typeof window !== 'undefined') {
    // Track initial page view
    trackPageView(window.location.pathname, {
      title: document.title,
      referrer: document.referrer,
    }, userId);

    // Track page changes (for SPAs)
    let currentPath = window.location.pathname;
    const observer = new MutationObserver(() => {
      if (window.location.pathname !== currentPath) {
        currentPath = window.location.pathname;
        trackPageView(currentPath, {
          title: document.title,
        }, userId);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Track errors automatically
    window.addEventListener('error', (event) => {
      CloneGPTAnalytics.errorOccurred({
        errorType: 'javascript_error',
        errorMessage: event.message,
        errorStack: event.error?.stack,
        component: 'window',
        userId,
        context: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
        },
      });
    });

    // Track unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      CloneGPTAnalytics.errorOccurred({
        errorType: 'unhandled_promise_rejection',
        errorMessage: event.reason?.message || String(event.reason),
        errorStack: event.reason?.stack,
        component: 'window',
        userId,
      });
    });
  }
}