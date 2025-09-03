import type { 
  CloneGPTAnalyticsEvent, 
  CloneGPTEventType, 
  AnalyticsEvent,
  PageViewEvent,
  ConversionEvent,
  CustomMetric 
} from './types';

/**
 * Event builder utilities for CloneGPT analytics
 */
export class AnalyticsEventBuilder {
  private baseProperties: Record<string, any> = {};
  private userId?: string;
  private sessionId?: string;

  constructor(userId?: string, sessionId?: string) {
    this.userId = userId;
    this.sessionId = sessionId;
  }

  setUser(userId: string): this {
    this.userId = userId;
    return this;
  }

  setSession(sessionId: string): this {
    this.sessionId = sessionId;
    return this;
  }

  setBaseProperties(properties: Record<string, any>): this {
    this.baseProperties = { ...this.baseProperties, ...properties };
    return this;
  }

  // App Analysis Events
  appAnalyzed(data: {
    analysisId: string;
    appUrl: string;
    analysisScore: number;
    techStack: string[];
    analysisTime: number;
    category?: string;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('app_analyzed', {
      analysisId: data.analysisId,
      appUrl: data.appUrl,
      analysisScore: data.analysisScore,
      techStack: data.techStack,
      analysisTime: data.analysisTime,
      category: data.category || 'web-app',
    });
  }

  // Code Generation Events
  codeGenerated(data: {
    codeId: string;
    analysisId: string;
    framework: string;
    linesOfCode: number;
    generationTime: number;
    techStack?: string[];
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('code_generated', {
      codeId: data.codeId,
      analysisId: data.analysisId,
      framework: data.framework,
      linesOfCode: data.linesOfCode,
      generationTime: data.generationTime,
      techStack: data.techStack,
    });
  }

  // Deployment Events
  deploymentStarted(data: {
    deploymentId: string;
    projectId: string;
    platform: string;
    framework?: string;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('deployment_started', {
      deploymentId: data.deploymentId,
      projectId: data.projectId,
      platform: data.platform,
      framework: data.framework,
    });
  }

  deploymentCompleted(data: {
    deploymentId: string;
    projectId: string;
    platform: string;
    deploymentTime: number;
    deploymentUrl?: string;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('deployment_completed', {
      deploymentId: data.deploymentId,
      projectId: data.projectId,
      platform: data.platform,
      deploymentTime: data.deploymentTime,
      deploymentUrl: data.deploymentUrl,
    });
  }

  deploymentFailed(data: {
    deploymentId: string;
    projectId: string;
    platform: string;
    errorType: string;
    errorMessage: string;
    deploymentTime?: number;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('deployment_failed', {
      deploymentId: data.deploymentId,
      projectId: data.projectId,
      platform: data.platform,
      errorType: data.errorType,
      errorMessage: data.errorMessage,
      deploymentTime: data.deploymentTime,
    });
  }

  // Subscription Events
  subscriptionCreated(data: {
    plan: string;
    amount: number;
    currency: string;
    billingCycle: string;
    conversionValue?: number;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('subscription_created', {
      plan: data.plan,
      amount: data.amount,
      currency: data.currency,
      billingCycle: data.billingCycle,
      conversionValue: data.conversionValue || data.amount,
      revenue: data.amount,
    });
  }

  subscriptionUpgraded(data: {
    fromPlan: string;
    toPlan: string;
    amount: number;
    currency: string;
    conversionValue?: number;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('subscription_upgraded', {
      fromPlan: data.fromPlan,
      toPlan: data.toPlan,
      plan: data.toPlan,
      amount: data.amount,
      currency: data.currency,
      conversionValue: data.conversionValue || data.amount,
      revenue: data.amount,
    });
  }

  subscriptionCancelled(data: {
    plan: string;
    reason?: string;
    accountAge?: number;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('subscription_cancelled', {
      plan: data.plan,
      reason: data.reason,
      accountAge: data.accountAge,
    });
  }

  // User Events
  userRegistered(data: {
    registrationMethod: string;
    userTier?: string;
    referrer?: string;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('user_registered', {
      registrationMethod: data.registrationMethod,
      userTier: data.userTier || 'free',
      referrer: data.referrer,
    });
  }

  userLogin(data: {
    loginMethod: string;
    userTier?: string;
    accountAge?: number;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('user_login', {
      loginMethod: data.loginMethod,
      userTier: data.userTier,
      accountAge: data.accountAge,
    });
  }

  // Project Events
  projectCreated(data: {
    projectId: string;
    projectType: string;
    framework?: string;
    fromAnalysis?: boolean;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('project_created', {
      projectId: data.projectId,
      projectType: data.projectType,
      framework: data.framework,
      fromAnalysis: data.fromAnalysis,
    });
  }

  // Integration Events
  githubConnected(data: {
    connectionMethod: string;
    hasExistingRepos?: boolean;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('github_connected', {
      connectionMethod: data.connectionMethod,
      hasExistingRepos: data.hasExistingRepos,
    });
  }

  vercelConnected(data: {
    connectionMethod: string;
    hasExistingProjects?: boolean;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('vercel_connected', {
      connectionMethod: data.connectionMethod,
      hasExistingProjects: data.hasExistingProjects,
    });
  }

  // Error Events
  errorOccurred(data: {
    errorType: string;
    errorMessage: string;
    errorStack?: string;
    component?: string;
    userId?: string;
    context?: Record<string, any>;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('error_occurred', {
      errorType: data.errorType,
      errorMessage: data.errorMessage,
      errorStack: data.errorStack,
      component: data.component,
      errorContext: data.context,
    });
  }

  // UI Interaction Events
  buttonClicked(data: {
    buttonText: string;
    component: string;
    section?: string;
    page?: string;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('button_clicked', {
      buttonText: data.buttonText,
      component: data.component,
      section: data.section,
      page: data.page,
    });
  }

  formSubmitted(data: {
    formName: string;
    component: string;
    success: boolean;
    validationErrors?: string[];
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('form_submitted', {
      formName: data.formName,
      component: data.component,
      success: data.success,
      validationErrors: data.validationErrors,
    });
  }

  searchPerformed(data: {
    searchQuery: string;
    searchType: string;
    resultsCount?: number;
    component?: string;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('search_performed', {
      searchQuery: data.searchQuery,
      searchType: data.searchType,
      resultsCount: data.resultsCount,
      component: data.component,
    });
  }

  // Feature Usage Events
  featureUsed(data: {
    featureName: string;
    featureType: string;
    usage: 'first_time' | 'repeat';
    context?: Record<string, any>;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('feature_used', {
      featureName: data.featureName,
      featureType: data.featureType,
      usage: data.usage,
      ...data.context,
    });
  }

  // Page View Events
  pageViewed(data: {
    page: string;
    title?: string;
    section?: string;
    loadTime?: number;
  }): CloneGPTAnalyticsEvent {
    return this.buildEvent('page_viewed', {
      page: data.page,
      title: data.title,
      section: data.section,
      loadTime: data.loadTime,
    });
  }

  // Private helper method
  private buildEvent(
    event: CloneGPTEventType, 
    properties: Record<string, any> = {}
  ): CloneGPTAnalyticsEvent {
    return {
      event,
      userId: this.userId,
      sessionId: this.sessionId,
      properties: {
        ...this.baseProperties,
        ...properties,
      },
      timestamp: new Date(),
      context: {
        userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
        page: typeof window !== 'undefined' ? window.location.pathname : undefined,
        referrer: typeof document !== 'undefined' ? document.referrer : undefined,
      },
    };
  }
}

/**
 * Predefined event templates for common CloneGPT actions
 */
export const EventTemplates = {
  // Conversion events
  TRIAL_STARTED: (userId: string, plan: string): ConversionEvent => ({
    event: 'trial_started',
    userId,
    properties: { plan },
    timestamp: new Date(),
  }),

  SUBSCRIPTION_CONVERTED: (userId: string, plan: string, amount: number): ConversionEvent => ({
    event: 'subscription_converted',
    userId,
    value: amount,
    currency: 'USD',
    properties: { plan },
    timestamp: new Date(),
  }),

  FIRST_DEPLOYMENT: (userId: string, platform: string): ConversionEvent => ({
    event: 'first_deployment',
    userId,
    properties: { platform, milestone: 'first_deployment' },
    timestamp: new Date(),
  }),

  // Page view events
  LANDING_PAGE: (userId?: string): PageViewEvent => ({
    page: '/',
    title: 'CloneGPT - AI-Powered App Cloning',
    userId,
    timestamp: new Date(),
  }),

  DASHBOARD: (userId: string): PageViewEvent => ({
    page: '/dashboard',
    title: 'Dashboard - CloneGPT',
    userId,
    timestamp: new Date(),
  }),

  ANALYSIS_PAGE: (userId: string, analysisId: string): PageViewEvent => ({
    page: `/analysis/${analysisId}`,
    title: 'App Analysis - CloneGPT',
    userId,
    properties: { analysisId },
    timestamp: new Date(),
  }),

  // Custom metrics
  ANALYSIS_SCORE: (score: number, category: string): CustomMetric => ({
    name: 'analysis_score',
    value: score,
    tags: { category },
    timestamp: new Date(),
  }),

  GENERATION_TIME: (time: number, framework: string): CustomMetric => ({
    name: 'code_generation_time',
    value: time,
    unit: 'seconds',
    tags: { framework },
    timestamp: new Date(),
  }),

  DEPLOYMENT_TIME: (time: number, platform: string): CustomMetric => ({
    name: 'deployment_time',
    value: time,
    unit: 'seconds',
    tags: { platform },
    timestamp: new Date(),
  }),
};

/**
 * Event validation utilities
 */
export class EventValidator {
  static validateEvent(event: AnalyticsEvent): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!event.event || typeof event.event !== 'string') {
      errors.push('Event name is required and must be a string');
    }

    if (event.userId && typeof event.userId !== 'string') {
      errors.push('User ID must be a string');
    }

    if (event.timestamp && !(event.timestamp instanceof Date)) {
      errors.push('Timestamp must be a Date object');
    }

    if (event.properties && typeof event.properties !== 'object') {
      errors.push('Properties must be an object');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  static sanitizeEvent(event: AnalyticsEvent): AnalyticsEvent {
    const sanitized = { ...event };

    // Remove sensitive data
    if (sanitized.properties) {
      const sensitiveKeys = ['password', 'token', 'secret', 'key', 'apiKey', 'accessToken'];
      sensitiveKeys.forEach(key => {
        if (key in sanitized.properties!) {
          delete sanitized.properties![key];
        }
      });
    }

    // Ensure timestamp
    if (!sanitized.timestamp) {
      sanitized.timestamp = new Date();
    }

    return sanitized;
  }
}

/**
 * Event aggregation utilities
 */
export class EventAggregator {
  private events: AnalyticsEvent[] = [];
  private flushInterval: number;
  private maxBatchSize: number;
  private flushCallback: (events: AnalyticsEvent[]) => Promise<void>;
  private timer?: NodeJS.Timeout;

  constructor(
    flushCallback: (events: AnalyticsEvent[]) => Promise<void>,
    options: {
      flushInterval?: number;
      maxBatchSize?: number;
    } = {}
  ) {
    this.flushCallback = flushCallback;
    this.flushInterval = options.flushInterval || 5000; // 5 seconds
    this.maxBatchSize = options.maxBatchSize || 100;
    this.startTimer();
  }

  addEvent(event: AnalyticsEvent): void {
    this.events.push(event);

    if (this.events.length >= this.maxBatchSize) {
      this.flush();
    }
  }

  async flush(): Promise<void> {
    if (this.events.length === 0) return;

    const eventsToFlush = [...this.events];
    this.events = [];

    try {
      await this.flushCallback(eventsToFlush);
    } catch (error) {
      // Re-add events to the beginning of the queue for retry
      this.events.unshift(...eventsToFlush);
      throw error;
    }
  }

  private startTimer(): void {
    this.timer = setInterval(() => {
      this.flush().catch(console.error);
    }, this.flushInterval);
  }

  destroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.flush().catch(console.error);
  }
}

// Export singleton event builder
export const eventBuilder = new AnalyticsEventBuilder();