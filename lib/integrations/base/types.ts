// Base types for all integrations

export type IntegrationStatus = 'connected' | 'disconnected' | 'error' | 'mock';

export type IntegrationProvider = 
  | 'openai'
  | 'stripe' 
  | 'github'
  | 'vercel'
  | 'resend'
  | 'sendgrid'
  | 'sentry'
  | 'datadog'
  | 'vercel-analytics'
  | 'google-analytics'
  | 'posthog';

// Base configuration interface
export interface BaseIntegrationConfig {
  enabled: boolean;
  provider: IntegrationProvider;
  apiKey?: string;
  baseUrl?: string;
  timeout?: number;
  retries?: number;
  rateLimit?: {
    requests: number;
    window: number; // in milliseconds
  };
}

// Integration health information
export interface IntegrationHealth {
  status: IntegrationStatus;
  lastChecked: Date;
  latency?: number;
  errorCount: number;
  requestCount: number;
  errorRate: number;
  lastError?: string;
  uptime?: number;
}

// Integration metrics
export interface IntegrationMetrics {
  provider: IntegrationProvider;
  requestCount: number;
  errorCount: number;
  averageLatency: number;
  successRate: number;
  lastHour: {
    requests: number;
    errors: number;
  };
  lastDay: {
    requests: number;
    errors: number;
  };
}

// Error types
export interface IntegrationError extends Error {
  provider: IntegrationProvider;
  operation: string;
  retryable: boolean;
  statusCode?: number;
  originalError?: Error;
  context?: Record<string, any>;
}

// Response wrapper
export interface IntegrationResponse<T = any> {
  success: boolean;
  data?: T;
  error?: IntegrationError;
  metadata?: {
    requestId?: string;
    timestamp: Date;
    latency: number;
    cached?: boolean;
  };
}

// Retry configuration
export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  retryableErrors?: string[];
}

// Rate limiting
export interface RateLimitConfig {
  requests: number;
  window: number; // milliseconds
  burst?: number;
}

export interface RateLimitState {
  requests: number;
  resetTime: number;
  remaining: number;
}

// Webhook types
export interface WebhookEvent {
  id: string;
  provider: IntegrationProvider;
  type: string;
  data: any;
  timestamp: Date;
  signature?: string;
  processed: boolean;
}

// Cache types
export interface CacheConfig {
  enabled: boolean;
  ttl: number; // seconds
  maxSize?: number;
  keyPrefix?: string;
}

export interface CacheEntry<T = any> {
  key: string;
  value: T;
  expires: number;
  created: number;
}

// Authentication types
export interface AuthConfig {
  type: 'api-key' | 'oauth' | 'bearer' | 'basic';
  credentials: Record<string, string>;
  refreshable?: boolean;
  expiresAt?: Date;
}

// Request/Response logging
export interface RequestLog {
  id: string;
  provider: IntegrationProvider;
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: any;
  timestamp: Date;
  userId?: string;
}

export interface ResponseLog {
  requestId: string;
  status: number;
  headers?: Record<string, string>;
  body?: any;
  latency: number;
  timestamp: Date;
  error?: string;
}

// Feature flags for integrations
export interface IntegrationFeatureFlags {
  enableRetries: boolean;
  enableCaching: boolean;
  enableMetrics: boolean;
  enableLogging: boolean;
  enableRateLimit: boolean;
  enableCircuitBreaker: boolean;
}

// Circuit breaker types
export interface CircuitBreakerConfig {
  failureThreshold: number;
  recoveryTimeout: number;
  monitoringPeriod: number;
}

export type CircuitBreakerState = 'closed' | 'open' | 'half-open';

export interface CircuitBreakerStatus {
  state: CircuitBreakerState;
  failureCount: number;
  lastFailureTime?: Date;
  nextAttemptTime?: Date;
}

// Batch operation types
export interface BatchRequest<T = any> {
  id: string;
  operation: string;
  data: T;
  priority?: number;
}

export interface BatchResponse<T = any> {
  id: string;
  success: boolean;
  data?: T;
  error?: IntegrationError;
}

export interface BatchConfig {
  maxSize: number;
  flushInterval: number; // milliseconds
  concurrency: number;
}

// Monitoring and alerting
export interface AlertConfig {
  errorRateThreshold: number;
  latencyThreshold: number;
  uptimeThreshold: number;
  channels: ('email' | 'slack' | 'webhook')[];
}

export interface Alert {
  id: string;
  provider: IntegrationProvider;
  type: 'error-rate' | 'latency' | 'uptime' | 'failure';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  timestamp: Date;
  resolved?: boolean;
  resolvedAt?: Date;
}

// Integration events
export type IntegrationEventType = 
  | 'connected'
  | 'disconnected'
  | 'error'
  | 'rate-limited'
  | 'circuit-breaker-opened'
  | 'circuit-breaker-closed'
  | 'health-check-failed'
  | 'health-check-recovered';

export interface IntegrationEvent {
  id: string;
  provider: IntegrationProvider;
  type: IntegrationEventType;
  data?: any;
  timestamp: Date;
  userId?: string;
}

// Configuration validation
export interface ValidationRule {
  field: string;
  required: boolean;
  type: 'string' | 'number' | 'boolean' | 'url' | 'email';
  pattern?: RegExp;
  minLength?: number;
  maxLength?: number;
  validator?: (value: any) => boolean | string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Array<{
    field: string;
    message: string;
  }>;
}

// Provider-specific configuration types
export interface OpenAIConfig extends BaseIntegrationConfig {
  model: string;
  maxTokens: number;
  temperature: number;
  organization?: string;
}

export interface StripeConfig extends BaseIntegrationConfig {
  publishableKey: string;
  secretKey: string;
  webhookSecret: string;
  mode: 'test' | 'live';
}

export interface GitHubConfig extends BaseIntegrationConfig {
  clientId: string;
  clientSecret: string;
  token?: string;
  appId?: string;
  privateKey?: string;
}

export interface VercelConfig extends BaseIntegrationConfig {
  token: string;
  teamId?: string;
  projectId?: string;
}

export interface EmailConfig extends BaseIntegrationConfig {
  from: string;
  replyTo?: string;
  templateEngine?: 'handlebars' | 'mustache';
}

export interface AnalyticsConfig extends BaseIntegrationConfig {
  trackingId?: string;
  projectId?: string;
  siteId?: string;
}

export interface MonitoringConfig extends BaseIntegrationConfig {
  dsn?: string;
  environment: string;
  sampleRate?: number;
}

// Integration factory types
export interface IntegrationFactory {
  create<T>(provider: IntegrationProvider, config: BaseIntegrationConfig): T;
  createMock<T>(provider: IntegrationProvider): T;
  isConfigured(provider: IntegrationProvider): boolean;
  getHealth(provider: IntegrationProvider): Promise<IntegrationHealth>;
}

// Service registry types
export interface ServiceRegistry {
  register<T>(provider: IntegrationProvider, service: T): void;
  get<T>(provider: IntegrationProvider): T | null;
  unregister(provider: IntegrationProvider): void;
  list(): IntegrationProvider[];
  isRegistered(provider: IntegrationProvider): boolean;
}

// Integration manager types
export interface IntegrationManager {
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
  getService<T>(provider: IntegrationProvider): T | null;
  getHealth(): Promise<Record<IntegrationProvider, IntegrationHealth>>;
  getMetrics(): Promise<Record<IntegrationProvider, IntegrationMetrics>>;
  restart(provider: IntegrationProvider): Promise<void>;
  configure(provider: IntegrationProvider, config: BaseIntegrationConfig): Promise<void>;
}

// Export utility type helpers
export type IntegrationServiceMap = {
  openai: any; // Will be defined in specific integration
  stripe: any;
  github: any;
  vercel: any;
  resend: any;
  sendgrid: any;
  sentry: any;
  datadog: any;
  'vercel-analytics': any;
  'google-analytics': any;
  posthog: any;
};

export type ConfigMap = {
  openai: OpenAIConfig;
  stripe: StripeConfig;
  github: GitHubConfig;
  vercel: VercelConfig;
  resend: EmailConfig;
  sendgrid: EmailConfig;
  sentry: MonitoringConfig;
  datadog: MonitoringConfig;
  'vercel-analytics': AnalyticsConfig;
  'google-analytics': AnalyticsConfig;
  posthog: AnalyticsConfig;
};