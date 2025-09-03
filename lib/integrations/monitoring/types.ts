import type { BaseIntegrationConfig, IntegrationProvider } from '../base/types';

// Monitoring-specific types
export interface MonitoringConfig extends BaseIntegrationConfig {
  provider: 'sentry' | 'datadog' | 'newrelic' | 'bugsnag' | 'rollbar' | 'mock';
  dsn?: string;
  apiKey?: string;
  environment: string;
  release?: string;
  sampleRate?: number;
  enablePerformanceMonitoring?: boolean;
  enableErrorTracking?: boolean;
  enableCustomMetrics?: boolean;
  enableAlerts?: boolean;
  enableUptime?: boolean;
  enableRealUserMonitoring?: boolean;
  enableSessionReplay?: boolean;
  enableProfiler?: boolean;
  tags?: Record<string, string>;
  beforeSend?: (event: any) => any | null;
  beforeSendTransaction?: (event: any) => any | null;
}

// Error tracking types
export interface ErrorEvent {
  id: string;
  timestamp: Date;
  level: 'error' | 'warning' | 'info' | 'debug';
  message: string;
  error?: Error;
  stack?: string;
  fingerprint?: string[];
  tags?: Record<string, string>;
  extra?: Record<string, any>;
  user?: {
    id?: string;
    email?: string;
    username?: string;
    ip?: string;
  };
  request?: {
    url?: string;
    method?: string;
    headers?: Record<string, string>;
    data?: any;
  };
  breadcrumbs?: Breadcrumb[];
  context?: {
    os?: any;
    runtime?: any;
    device?: any;
    app?: any;
    browser?: any;
  };
}

export interface Breadcrumb {
  timestamp: Date;
  message?: string;
  category?: string;
  level?: 'error' | 'warning' | 'info' | 'debug';
  data?: Record<string, any>;
  type?: 'default' | 'http' | 'navigation' | 'user' | 'error';
}

// Performance monitoring types
export interface PerformanceTransaction {
  id: string;
  name: string;
  operation: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  status: 'ok' | 'cancelled' | 'unknown_error' | 'unauthenticated' | 'permission_denied' | 'not_found' | 'already_exists' | 'failed_precondition' | 'aborted' | 'out_of_range' | 'unimplemented' | 'internal_error' | 'unavailable' | 'data_loss';
  tags?: Record<string, string>;
  data?: Record<string, any>;
  spans?: PerformanceSpan[];
}

export interface PerformanceSpan {
  id: string;
  parentId?: string;
  traceId: string;
  operation: string;
  description?: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  status: string;
  tags?: Record<string, string>;
  data?: Record<string, any>;
}

// Custom metrics types
export interface CustomMetric {
  name: string;
  value: number;
  unit?: string;
  tags?: Record<string, string>;
  timestamp?: Date;
  type: 'counter' | 'gauge' | 'histogram' | 'distribution' | 'set';
}

export interface MetricSummary {
  name: string;
  count: number;
  sum: number;
  min: number;
  max: number;
  avg: number;
  p50?: number;
  p95?: number;
  p99?: number;
  tags?: Record<string, string>;
  timeRange: {
    start: Date;
    end: Date;
  };
}

// Alerting types
export interface AlertRule {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  provider: IntegrationProvider;
  conditions: AlertCondition[];
  actions: AlertAction[];
  cooldown?: number; // minutes
  severity: 'low' | 'medium' | 'high' | 'critical';
  tags?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

export interface AlertCondition {
  type: 'error_rate' | 'latency' | 'uptime' | 'custom_metric' | 'error_count' | 'request_rate';
  metric: string;
  operator: 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'ne';
  threshold: number;
  timeWindow: number; // minutes
  aggregation?: 'avg' | 'sum' | 'min' | 'max' | 'count';
  filters?: Record<string, string>;
}

export interface AlertAction {
  type: 'email' | 'slack' | 'webhook' | 'pagerduty' | 'sms';
  config: Record<string, any>;
  enabled: boolean;
}

export interface Alert {
  id: string;
  ruleId: string;
  ruleName: string;
  provider: IntegrationProvider;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'acknowledged' | 'resolved';
  message: string;
  description?: string;
  triggeredAt: Date;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  acknowledgedBy?: string;
  resolvedBy?: string;
  tags?: Record<string, string>;
  context?: Record<string, any>;
  actions?: Array<{
    type: string;
    status: 'pending' | 'sent' | 'failed';
    sentAt?: Date;
    error?: string;
  }>;
}

// Uptime monitoring types
export interface UptimeCheck {
  id: string;
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'HEAD';
  headers?: Record<string, string>;
  body?: string;
  timeout: number; // seconds
  interval: number; // minutes
  expectedStatus?: number[];
  expectedContent?: string;
  enabled: boolean;
  tags?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

export interface UptimeResult {
  id: string;
  checkId: string;
  timestamp: Date;
  status: 'up' | 'down' | 'timeout' | 'error';
  responseTime?: number;
  statusCode?: number;
  error?: string;
  location?: string;
}

export interface UptimeStats {
  checkId: string;
  timeRange: {
    start: Date;
    end: Date;
  };
  uptime: number; // percentage
  downtime: number; // milliseconds
  averageResponseTime: number;
  totalChecks: number;
  successfulChecks: number;
  failedChecks: number;
  incidents: Array<{
    start: Date;
    end?: Date;
    duration?: number;
    reason: string;
  }>;
}

// Health check types
export interface HealthCheck {
  id: string;
  name: string;
  provider: IntegrationProvider;
  status: 'healthy' | 'unhealthy' | 'degraded' | 'unknown';
  lastCheck: Date;
  nextCheck?: Date;
  responseTime?: number;
  message?: string;
  details?: Record<string, any>;
  tags?: Record<string, string>;
}

export interface SystemHealth {
  overall: 'healthy' | 'unhealthy' | 'degraded';
  checks: HealthCheck[];
  summary: {
    total: number;
    healthy: number;
    unhealthy: number;
    degraded: number;
    unknown: number;
  };
  lastUpdated: Date;
}

// Dashboard types
export interface MonitoringDashboard {
  overview: {
    totalErrors: number;
    errorRate: number;
    averageResponseTime: number;
    uptime: number;
    activeAlerts: number;
  };
  errors: {
    recent: ErrorEvent[];
    topErrors: Array<{
      message: string;
      count: number;
      lastSeen: Date;
    }>;
    errorsByProvider: Record<IntegrationProvider, number>;
  };
  performance: {
    averageLatency: number;
    p95Latency: number;
    throughput: number;
    slowestTransactions: PerformanceTransaction[];
  };
  alerts: {
    active: Alert[];
    recent: Alert[];
    alertsByProvider: Record<IntegrationProvider, number>;
  };
  uptime: {
    overall: number;
    byProvider: Record<IntegrationProvider, number>;
    incidents: Array<{
      provider: IntegrationProvider;
      start: Date;
      end?: Date;
      duration?: number;
      description: string;
    }>;
  };
}

// Real-time monitoring types
export interface RealTimeMetrics {
  timestamp: Date;
  errors: {
    total: number;
    rate: number; // per minute
    byProvider: Record<IntegrationProvider, number>;
  };
  performance: {
    averageLatency: number;
    requestsPerMinute: number;
    activeTransactions: number;
  };
  alerts: {
    active: number;
    triggered: number; // in last hour
  };
  health: {
    healthy: number;
    unhealthy: number;
    degraded: number;
  };
}

// Configuration types for different providers
export interface SentryConfig extends MonitoringConfig {
  provider: 'sentry';
  dsn: string;
  tracesSampleRate?: number;
  profilesSampleRate?: number;
  enableAutoSessionTracking?: boolean;
  enableUserFeedback?: boolean;
}

export interface DatadogConfig extends MonitoringConfig {
  provider: 'datadog';
  apiKey: string;
  applicationKey?: string;
  site?: string;
  service?: string;
  version?: string;
  enableRUM?: boolean;
  enableLogs?: boolean;
  enableTracing?: boolean;
}

export interface NewRelicConfig extends MonitoringConfig {
  provider: 'newrelic';
  licenseKey: string;
  appName: string;
  enableBrowserMonitoring?: boolean;
  enableMobileMonitoring?: boolean;
}

export interface BugsnagConfig extends MonitoringConfig {
  provider: 'bugsnag';
  apiKey: string;
  enabledReleaseStages?: string[];
  notifyReleaseStages?: string[];
  enabledBreadcrumbTypes?: string[];
}

export interface RollbarConfig extends MonitoringConfig {
  provider: 'rollbar';
  accessToken: string;
  captureUncaught?: boolean;
  captureUnhandledRejections?: boolean;
  payload?: {
    environment?: string;
    client?: {
      javascript?: {
        source_map_enabled?: boolean;
        code_version?: string;
      };
    };
  };
}

// Export all provider configs
export type MonitoringProviderConfig = 
  | SentryConfig
  | DatadogConfig
  | NewRelicConfig
  | BugsnagConfig
  | RollbarConfig;

// Event types for monitoring
export type MonitoringEventType = 
  | 'error_captured'
  | 'transaction_started'
  | 'transaction_finished'
  | 'metric_recorded'
  | 'alert_triggered'
  | 'alert_resolved'
  | 'health_check_failed'
  | 'health_check_recovered'
  | 'uptime_check_failed'
  | 'uptime_check_recovered';

export interface MonitoringEvent {
  id: string;
  type: MonitoringEventType;
  provider: IntegrationProvider;
  timestamp: Date;
  data: any;
  userId?: string;
  sessionId?: string;
}

// Integration response types
export interface MonitoringResponse {
  success: boolean;
  eventId?: string;
  transactionId?: string;
  metricId?: string;
  timestamp: Date;
  processed: boolean;
}

// Batch processing types
export interface MonitoringBatch {
  id: string;
  events: Array<ErrorEvent | PerformanceTransaction | CustomMetric>;
  createdAt: Date;
  processedAt?: Date;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  retryCount: number;
  error?: string;
}