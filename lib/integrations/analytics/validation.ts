import { z } from 'zod';
import type {
  AnalyticsEvent,
  PageViewEvent,
  UserIdentification,
  ConversionEvent,
  CustomMetric,
  CloneGPTAnalyticsEvent,
  CloneGPTEventType,
  AnalyticsConfig,
  PrivacySettings
} from './types';

/**
 * Zod schemas for analytics data validation
 */

// Base event context schema
const eventContextSchema = z.object({
  page: z.string().optional(),
  referrer: z.string().url().optional().or(z.literal('')),
  userAgent: z.string().optional(),
  ip: z.string().optional(), // Removed .ip() validator as it's not available in the current Zod version
  location: z.object({
    country: z.string().optional(),
    region: z.string().optional(),
    city: z.string().optional(),
  }).optional(),
}).optional();

// Analytics event schema
export const analyticsEventSchema = z.object({
  event: z.string().min(1, 'Event name is required').max(100, 'Event name too long'),
  userId: z.string().optional(),
  sessionId: z.string().optional(),
  properties: z.record(z.any()).optional(),
  timestamp: z.date().optional(),
  context: eventContextSchema,
});

// Page view event schema
export const pageViewEventSchema = z.object({
  page: z.string().min(1, 'Page path is required'),
  title: z.string().max(200, 'Page title too long').optional(),
  userId: z.string().optional(),
  sessionId: z.string().optional(),
  properties: z.record(z.any()).optional(),
  timestamp: z.date().optional(),
  context: eventContextSchema,
});

// User identification schema
export const userIdentificationSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  traits: z.record(z.any()).optional(),
  timestamp: z.date().optional(),
});

// Conversion event schema
export const conversionEventSchema = z.object({
  event: z.string().min(1, 'Conversion event name is required'),
  userId: z.string().optional(),
  value: z.number().min(0, 'Conversion value must be positive').optional(),
  currency: z.string().length(3, 'Currency must be 3 characters').optional(),
  properties: z.record(z.any()).optional(),
  timestamp: z.date().optional(),
});

// Custom metric schema
export const customMetricSchema = z.object({
  name: z.string().min(1, 'Metric name is required').max(100, 'Metric name too long'),
  value: z.number().finite('Metric value must be a finite number'),
  unit: z.string().max(20, 'Unit name too long').optional(),
  tags: z.record(z.string()).optional(),
  timestamp: z.date().optional(),
});

// CloneGPT event types
const cloneGPTEventTypes: CloneGPTEventType[] = [
  'app_analyzed', 'code_generated', 'deployment_started', 'deployment_completed',
  'deployment_failed', 'subscription_created', 'subscription_upgraded', 'subscription_cancelled',
  'user_registered', 'user_login', 'user_logout', 'project_created', 'project_deleted',
  'github_connected', 'vercel_connected', 'error_occurred', 'feature_used',
  'page_viewed', 'button_clicked', 'form_submitted', 'search_performed',
  'filter_applied', 'export_completed', 'share_completed'
];

// CloneGPT analytics event schema
export const cloneGPTAnalyticsEventSchema = z.object({
  event: z.enum(cloneGPTEventTypes as [CloneGPTEventType, ...CloneGPTEventType[]]),
  userId: z.string().optional(),
  sessionId: z.string().optional(),
  timestamp: z.date().optional(),
  context: eventContextSchema,
  properties: z.object({
    // App analysis properties
    analysisId: z.string().optional(),
    appUrl: z.string().url().optional(),
    analysisScore: z.number().min(0).max(100).optional(),
    techStack: z.array(z.string()).optional(),
    analysisTime: z.number().min(0).optional(),
    
    // Code generation properties
    codeId: z.string().optional(),
    framework: z.string().optional(),
    linesOfCode: z.number().min(0).optional(),
    generationTime: z.number().min(0).optional(),
    
    // Deployment properties
    deploymentId: z.string().optional(),
    platform: z.string().optional(),
    deploymentTime: z.number().min(0).optional(),
    deploymentStatus: z.string().optional(),
    
    // Subscription properties
    plan: z.string().optional(),
    amount: z.number().min(0).optional(),
    currency: z.string().length(3).optional(),
    billingCycle: z.enum(['monthly', 'yearly']).optional(),
    
    // User properties
    userTier: z.string().optional(),
    accountAge: z.number().min(0).optional(),
    totalProjects: z.number().min(0).optional(),
    
    // Project properties
    projectId: z.string().optional(),
    projectType: z.string().optional(),
    projectSize: z.string().optional(),
    
    // Error properties
    errorType: z.string().optional(),
    errorMessage: z.string().optional(),
    errorStack: z.string().optional(),
    errorContext: z.record(z.any()).optional(),
    
    // UI properties
    component: z.string().optional(),
    section: z.string().optional(),
    buttonText: z.string().optional(),
    formName: z.string().optional(),
    searchQuery: z.string().optional(),
    filterType: z.string().optional(),
    
    // Performance properties
    loadTime: z.number().min(0).optional(),
    renderTime: z.number().min(0).optional(),
    apiResponseTime: z.number().min(0).optional(),
    
    // Business properties
    revenue: z.number().min(0).optional(),
    conversionValue: z.number().min(0).optional(),
    experimentVariant: z.string().optional(),
  }).catchall(z.any()).optional(),
});

// Analytics configuration schema
export const analyticsConfigSchema = z.object({
  provider: z.enum(['vercel-analytics', 'google-analytics', 'posthog', 'mixpanel', 'amplitude', 'mock']),
  trackingId: z.string().optional(),
  projectId: z.string().optional(),
  siteId: z.string().optional(),
  apiKey: z.string().optional(),
  host: z.string().url().optional(),
  enableAutoTracking: z.boolean().default(true),
  enableErrorTracking: z.boolean().default(true),
  enablePerformanceTracking: z.boolean().default(true),
  enableUserTracking: z.boolean().default(true),
  enablePageTracking: z.boolean().default(true),
  enableConversionTracking: z.boolean().default(true),
  enableCustomMetrics: z.boolean().default(true),
  batchSize: z.number().min(1).max(1000).default(10),
  flushInterval: z.number().min(1000).max(60000).default(5000),
  enableDebug: z.boolean().default(false),
  enablePrivacyMode: z.boolean().default(false),
  cookieConsent: z.boolean().default(true),
  dataRetentionDays: z.number().min(1).max(2555).default(365), // Max ~7 years
});

// Privacy settings schema
export const privacySettingsSchema = z.object({
  enableCookies: z.boolean(),
  enableTracking: z.boolean(),
  enablePersonalization: z.boolean(),
  dataRetentionDays: z.number().min(1).max(2555),
  anonymizeIPs: z.boolean(),
  respectDoNotTrack: z.boolean(),
  gdprCompliant: z.boolean(),
  ccpaCompliant: z.boolean(),
});

/**
 * Analytics Data Validator Class
 */
export class AnalyticsValidator {
  private static readonly SENSITIVE_KEYS = [
    'password', 'token', 'secret', 'key', 'apiKey', 'accessToken',
    'refreshToken', 'sessionToken', 'authToken', 'bearerToken',
    'privateKey', 'publicKey', 'certificate', 'signature',
    'ssn', 'socialSecurityNumber', 'creditCard', 'cardNumber',
    'cvv', 'cvc', 'pin', 'bankAccount', 'routingNumber'
  ];

  private static readonly MAX_PROPERTY_VALUE_LENGTH = 1000;
  private static readonly MAX_PROPERTIES_COUNT = 50;
  private static readonly MAX_EVENT_NAME_LENGTH = 100;

  /**
   * Validate analytics event
   */
  static validateEvent(event: any): { valid: boolean; errors: string[]; sanitized?: AnalyticsEvent } {
    try {
      const result = analyticsEventSchema.safeParse(event);
      
      if (!result.success) {
        return {
          valid: false,
          errors: result.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
        };
      }

      const sanitized = this.sanitizeEvent(result.data);
      const additionalValidation = this.validateEventConstraints(sanitized);
      
      if (!additionalValidation.valid) {
        return additionalValidation;
      }

      return {
        valid: true,
        errors: [],
        sanitized,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Validate page view event
   */
  static validatePageView(event: any): { valid: boolean; errors: string[]; sanitized?: PageViewEvent } {
    try {
      const result = pageViewEventSchema.safeParse(event);
      
      if (!result.success) {
        return {
          valid: false,
          errors: result.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
        };
      }

      const sanitized = this.sanitizePageViewEvent(result.data);
      
      return {
        valid: true,
        errors: [],
        sanitized,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Validate user identification
   */
  static validateUserIdentification(identification: any): { valid: boolean; errors: string[]; sanitized?: UserIdentification } {
    try {
      const result = userIdentificationSchema.safeParse(identification);
      
      if (!result.success) {
        return {
          valid: false,
          errors: result.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
        };
      }

      const sanitized = this.sanitizeUserIdentification(result.data);
      
      return {
        valid: true,
        errors: [],
        sanitized,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Validate conversion event
   */
  static validateConversion(event: any): { valid: boolean; errors: string[]; sanitized?: ConversionEvent } {
    try {
      const result = conversionEventSchema.safeParse(event);
      
      if (!result.success) {
        return {
          valid: false,
          errors: result.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
        };
      }

      const sanitized = this.sanitizeConversionEvent(result.data);
      
      return {
        valid: true,
        errors: [],
        sanitized,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Validate custom metric
   */
  static validateCustomMetric(metric: any): { valid: boolean; errors: string[]; sanitized?: CustomMetric } {
    try {
      const result = customMetricSchema.safeParse(metric);
      
      if (!result.success) {
        return {
          valid: false,
          errors: result.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
        };
      }

      return {
        valid: true,
        errors: [],
        sanitized: result.data,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Validate CloneGPT analytics event
   */
  static validateCloneGPTEvent(event: any): { valid: boolean; errors: string[]; sanitized?: CloneGPTAnalyticsEvent } {
    try {
      const result = cloneGPTAnalyticsEventSchema.safeParse(event);
      
      if (!result.success) {
        return {
          valid: false,
          errors: result.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
        };
      }

      const sanitized = this.sanitizeCloneGPTEvent(result.data);
      
      return {
        valid: true,
        errors: [],
        sanitized,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Validate analytics configuration
   */
  static validateConfig(config: any): { valid: boolean; errors: string[]; warnings: string[]; sanitized?: AnalyticsConfig } {
    try {
      const result = analyticsConfigSchema.safeParse(config);
      const warnings: string[] = [];
      
      if (!result.success) {
        return {
          valid: false,
          errors: result.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
          warnings,
        };
      }

      // Provider-specific validation and warnings
      const sanitized = result.data;
      const providerValidation = this.validateProviderConfig(sanitized);
      
      return {
        valid: providerValidation.valid,
        errors: providerValidation.errors,
        warnings: [...warnings, ...providerValidation.warnings],
        sanitized,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [`Config validation error: ${error instanceof Error ? error.message : 'Unknown error'}`],
        warnings: [],
      };
    }
  }

  /**
   * Validate privacy settings
   */
  static validatePrivacySettings(settings: any): { valid: boolean; errors: string[]; sanitized?: PrivacySettings } {
    try {
      const result = privacySettingsSchema.safeParse(settings);
      
      if (!result.success) {
        return {
          valid: false,
          errors: result.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
        };
      }

      return {
        valid: true,
        errors: [],
        sanitized: result.data,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [`Privacy settings validation error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Sanitize analytics event by removing sensitive data
   */
  static sanitizeEvent(event: AnalyticsEvent): AnalyticsEvent {
    const sanitized = { ...event };

    // Ensure timestamp
    if (!sanitized.timestamp) {
      sanitized.timestamp = new Date();
    }

    // Sanitize properties
    if (sanitized.properties) {
      sanitized.properties = this.sanitizeProperties(sanitized.properties);
    }

    // Sanitize context
    if (sanitized.context) {
      sanitized.context = this.sanitizeContext(sanitized.context);
    }

    return sanitized;
  }

  /**
   * Sanitize page view event
   */
  static sanitizePageViewEvent(event: PageViewEvent): PageViewEvent {
    const sanitized = { ...event };

    if (!sanitized.timestamp) {
      sanitized.timestamp = new Date();
    }

    if (sanitized.properties) {
      sanitized.properties = this.sanitizeProperties(sanitized.properties);
    }

    if (sanitized.context) {
      sanitized.context = this.sanitizeContext(sanitized.context);
    }

    return sanitized;
  }

  /**
   * Sanitize user identification
   */
  static sanitizeUserIdentification(identification: UserIdentification): UserIdentification {
    const sanitized = { ...identification };

    if (!sanitized.timestamp) {
      sanitized.timestamp = new Date();
    }

    if (sanitized.traits) {
      sanitized.traits = this.sanitizeProperties(sanitized.traits);
    }

    return sanitized;
  }

  /**
   * Sanitize conversion event
   */
  static sanitizeConversionEvent(event: ConversionEvent): ConversionEvent {
    const sanitized = { ...event };

    if (!sanitized.timestamp) {
      sanitized.timestamp = new Date();
    }

    if (sanitized.properties) {
      sanitized.properties = this.sanitizeProperties(sanitized.properties);
    }

    return sanitized;
  }

  /**
   * Sanitize CloneGPT event
   */
  static sanitizeCloneGPTEvent(event: CloneGPTAnalyticsEvent): CloneGPTAnalyticsEvent {
    const sanitized = { ...event };

    if (!sanitized.timestamp) {
      sanitized.timestamp = new Date();
    }

    if (sanitized.properties) {
      sanitized.properties = this.sanitizeProperties(sanitized.properties);
    }

    if (sanitized.context) {
      sanitized.context = this.sanitizeContext(sanitized.context);
    }

    return sanitized;
  }

  /**
   * Private helper methods
   */

  private static validateEventConstraints(event: AnalyticsEvent): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check event name length
    if (event.event.length > this.MAX_EVENT_NAME_LENGTH) {
      errors.push(`Event name too long: ${event.event.length} > ${this.MAX_EVENT_NAME_LENGTH}`);
    }

    // Check properties count and size
    if (event.properties) {
      const propertyCount = Object.keys(event.properties).length;
      if (propertyCount > this.MAX_PROPERTIES_COUNT) {
        errors.push(`Too many properties: ${propertyCount} > ${this.MAX_PROPERTIES_COUNT}`);
      }

      // Check individual property values
      for (const [key, value] of Object.entries(event.properties)) {
        if (typeof value === 'string' && value.length > this.MAX_PROPERTY_VALUE_LENGTH) {
          errors.push(`Property '${key}' value too long: ${value.length} > ${this.MAX_PROPERTY_VALUE_LENGTH}`);
        }
      }
    }

    // Check timestamp is not in the future (with 5 minute tolerance)
    if (event.timestamp && event.timestamp.getTime() > Date.now() + 5 * 60 * 1000) {
      errors.push('Event timestamp cannot be in the future');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  private static validateProviderConfig(config: AnalyticsConfig): { valid: boolean; errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    switch (config.provider) {
      case 'google-analytics':
        if (!config.trackingId) {
          errors.push('Google Analytics tracking ID is required');
        } else if (!config.trackingId.match(/^(G-|UA-|GT-)/)) {
          warnings.push('Google Analytics tracking ID format may be invalid');
        }
        break;

      case 'posthog':
        if (!config.apiKey) {
          errors.push('PostHog API key is required');
        }
        if (!config.host) {
          warnings.push('PostHog host not specified, using default');
        }
        break;

      case 'mixpanel':
        if (!config.apiKey) {
          errors.push('Mixpanel token is required');
        }
        break;

      case 'amplitude':
        if (!config.apiKey) {
          errors.push('Amplitude API key is required');
        }
        break;

      case 'vercel-analytics':
        // Vercel Analytics doesn't require additional config
        break;

      case 'mock':
        warnings.push('Using mock analytics service - no real data will be collected');
        break;

      default:
        errors.push(`Unsupported analytics provider: ${config.provider}`);
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  private static sanitizeProperties(properties: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(properties)) {
      // Skip sensitive keys
      if (this.SENSITIVE_KEYS.some(sensitiveKey => 
        key.toLowerCase().includes(sensitiveKey.toLowerCase())
      )) {
        continue;
      }

      // Sanitize string values
      if (typeof value === 'string') {
        sanitized[key] = value.length > this.MAX_PROPERTY_VALUE_LENGTH 
          ? value.substring(0, this.MAX_PROPERTY_VALUE_LENGTH) + '...'
          : value;
      } else if (typeof value === 'object' && value !== null) {
        // Recursively sanitize nested objects (limited depth)
        sanitized[key] = this.sanitizeNestedObject(value, 1);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  private static sanitizeContext(context: Record<string, any>): Record<string, any> {
    const sanitized = { ...context };

    // Anonymize IP if needed
    if (sanitized.ip && typeof sanitized.ip === 'string') {
      // Keep only first 3 octets for IPv4
      const ipParts = sanitized.ip.split('.');
      if (ipParts.length === 4) {
        sanitized.ip = `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}.0`;
      }
    }

    return sanitized;
  }

  private static sanitizeNestedObject(obj: any, depth: number): any {
    if (depth > 3) return '[Object]'; // Prevent deep nesting

    if (Array.isArray(obj)) {
      return obj.slice(0, 10).map(item => 
        typeof item === 'object' ? this.sanitizeNestedObject(item, depth + 1) : item
      );
    }

    if (typeof obj === 'object' && obj !== null) {
      const sanitized: Record<string, any> = {};
      let count = 0;
      
      for (const [key, value] of Object.entries(obj)) {
        if (count >= 10) break; // Limit nested properties
        
        if (!this.SENSITIVE_KEYS.some(sensitiveKey => 
          key.toLowerCase().includes(sensitiveKey.toLowerCase())
        )) {
          sanitized[key] = typeof value === 'object' 
            ? this.sanitizeNestedObject(value, depth + 1)
            : value;
          count++;
        }
      }
      
      return sanitized;
    }

    return obj;
  }
}

/**
 * Analytics Error Classes
 */
export class AnalyticsValidationError extends Error {
  constructor(
    public field: string,
    public value: any,
    message: string
  ) {
    super(`Analytics validation error for field '${field}': ${message}`);
    this.name = 'AnalyticsValidationError';
  }
}

export class AnalyticsConfigError extends Error {
  constructor(
    public provider: string,
    message: string
  ) {
    super(`Analytics configuration error for provider '${provider}': ${message}`);
    this.name = 'AnalyticsConfigError';
  }
}

export class AnalyticsPrivacyError extends Error {
  constructor(message: string) {
    super(`Analytics privacy error: ${message}`);
    this.name = 'AnalyticsPrivacyError';
  }
}

/**
 * Utility functions
 */
export function isValidEventName(eventName: string): boolean {
  return typeof eventName === 'string' && 
         eventName.length > 0 && 
         eventName.length <= 100 &&
         /^[a-zA-Z0-9_.-]+$/.test(eventName);
}

export function isValidUserId(userId: string): boolean {
  return typeof userId === 'string' && 
         userId.length > 0 && 
         userId.length <= 255;
}

export function isValidTimestamp(timestamp: Date): boolean {
  return timestamp instanceof Date && 
         !isNaN(timestamp.getTime()) &&
         timestamp.getTime() <= Date.now() + 5 * 60 * 1000; // Allow 5 minutes in future
}

export function sanitizeEventName(eventName: string): string {
  return eventName
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '_')
    .substring(0, 100);
}

export function generateEventId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export function generateSessionId(): string {
  return `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}