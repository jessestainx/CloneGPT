import type {
  IntegrationProvider,
  IntegrationStatus,
  IntegrationHealth,
  IntegrationResponse,
  IntegrationError,
  BaseIntegrationConfig,
  RetryConfig,
  CacheConfig,
  RateLimitConfig,
  CircuitBreakerConfig,
  ValidationResult,
  IntegrationEvent,
  IntegrationMetrics
} from './types';

// Re-export commonly used types
export type {
  IntegrationResponse,
  IntegrationError,
  IntegrationProvider,
  IntegrationStatus,
  IntegrationHealth,
  BaseIntegrationConfig
};

// Base interface that all integrations must implement
export interface BaseIntegration {
  readonly provider: IntegrationProvider;
  readonly status: IntegrationStatus;
  
  // Core methods
  initialize(config: BaseIntegrationConfig): Promise<void>;
  shutdown(): Promise<void>;
  healthCheck(): Promise<IntegrationHealth>;
  
  // Configuration
  configure(config: BaseIntegrationConfig): Promise<void>;
  validateConfig(config: BaseIntegrationConfig): ValidationResult;
  
  // Status and monitoring
  getStatus(): IntegrationStatus;
  getMetrics(): Promise<IntegrationMetrics>;
  
  // Event handling
  on(event: string, handler: (data: any) => void): void;
  off(event: string, handler: (data: any) => void): void;
  emit(event: string, data?: any): void;
}

// HTTP client interface for API-based integrations
export interface HttpIntegration extends BaseIntegration {
  // HTTP methods
  get<T = any>(path: string, params?: Record<string, any>): Promise<IntegrationResponse<T>>;
  post<T = any>(path: string, data?: any): Promise<IntegrationResponse<T>>;
  put<T = any>(path: string, data?: any): Promise<IntegrationResponse<T>>;
  patch<T = any>(path: string, data?: any): Promise<IntegrationResponse<T>>;
  delete<T = any>(path: string): Promise<IntegrationResponse<T>>;
  
  // Request configuration
  setHeaders(headers: Record<string, string>): void;
  setTimeout(timeout: number): void;
  setRetryConfig(config: RetryConfig): void;
}

// Cache interface for integrations that support caching
export interface CacheableIntegration extends BaseIntegration {
  enableCache(config: CacheConfig): void;
  disableCache(): void;
  clearCache(pattern?: string): Promise<void>;
  getCacheStats(): Promise<{
    hits: number;
    misses: number;
    size: number;
    hitRate: number;
  }>;
}

// Rate limiting interface
export interface RateLimitedIntegration extends BaseIntegration {
  setRateLimit(config: RateLimitConfig): void;
  getRateLimitStatus(): Promise<{
    remaining: number;
    resetTime: number;
    limit: number;
  }>;
}

// Circuit breaker interface
export interface CircuitBreakerIntegration extends BaseIntegration {
  enableCircuitBreaker(config: CircuitBreakerConfig): void;
  disableCircuitBreaker(): void;
  getCircuitBreakerStatus(): {
    state: 'open' | 'closed' | 'half-open';
    failureCount: number;
    lastFailureTime?: Date;
  };
}

// Webhook handling interface
export interface WebhookIntegration extends BaseIntegration {
  validateWebhook(payload: string, signature: string): boolean;
  processWebhook(payload: any): Promise<void>;
  getWebhookUrl(): string;
}

// Batch operations interface
export interface BatchIntegration extends BaseIntegration {
  addToBatch(operation: string, data: any): string; // returns batch item id
  processBatch(): Promise<Array<{ id: string; success: boolean; data?: any; error?: IntegrationError }>>;
  clearBatch(): void;
  getBatchSize(): number;
}

// Mock interface for testing and development
export interface MockIntegration extends BaseIntegration {
  setMockResponse(operation: string, response: any): void;
  setMockError(operation: string, error: IntegrationError): void;
  setMockDelay(delay: number): void;
  enableRandomErrors(rate: number): void;
  resetMocks(): void;
}

// Specific integration interfaces

// AI/ML Integration Interface
export interface AIIntegration extends HttpIntegration, CacheableIntegration {
  // Text generation
  generateText(prompt: string, options?: {
    maxTokens?: number;
    temperature?: number;
    model?: string;
  }): Promise<IntegrationResponse<{
    text: string;
    usage: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
  }>>;
  
  // Code generation
  generateCode(prompt: string, language: string, options?: {
    framework?: string;
    style?: string;
  }): Promise<IntegrationResponse<{
    code: string;
    explanation?: string;
    files?: Array<{
      path: string;
      content: string;
    }>;
  }>>;
  
  // Analysis
  analyzeApplication(url: string, screenshots?: string[]): Promise<IntegrationResponse<{
    score: number;
    features: string[];
    techStack: string[];
    recommendations: string[];
    marketAnalysis?: any;
  }>>;
}

// Payment Integration Interface
export interface PaymentIntegration extends HttpIntegration, WebhookIntegration {
  // Customer management
  createCustomer(data: {
    email: string;
    name?: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<{
    id: string;
    email: string;
    created: Date;
  }>>;
  
  // Subscription management
  createSubscription(customerId: string, priceId: string): Promise<IntegrationResponse<{
    id: string;
    status: string;
    currentPeriodEnd: Date;
  }>>;
  
  // Payment processing
  createCheckoutSession(params: {
    priceId: string;
    customerId?: string;
    successUrl: string;
    cancelUrl: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<{
    id: string;
    url: string;
  }>>;
  
  // Webhook handling
  handleWebhookEvent(event: {
    type: string;
    data: any;
  }): Promise<void>;
}

// Repository Integration Interface
export interface RepositoryIntegration extends HttpIntegration {
  // Repository management
  createRepository(name: string, options?: {
    description?: string;
    private?: boolean;
    template?: string;
  }): Promise<IntegrationResponse<{
    id: string;
    name: string;
    url: string;
    cloneUrl: string;
  }>>;
  
  // File operations
  createFile(repoId: string, path: string, content: string, message?: string): Promise<IntegrationResponse<{
    sha: string;
    url: string;
  }>>;
  
  // Commit operations
  createCommit(repoId: string, files: Array<{
    path: string;
    content: string;
  }>, message: string): Promise<IntegrationResponse<{
    sha: string;
    url: string;
  }>>;
  
  // OAuth
  getAuthUrl(state: string): string;
  exchangeCodeForToken(code: string): Promise<IntegrationResponse<{
    accessToken: string;
    scope: string;
    tokenType: string;
  }>>;
}

// Deployment Integration Interface
export interface DeploymentIntegration extends HttpIntegration, WebhookIntegration {
  // Project deployment
  deployProject(params: {
    name: string;
    gitUrl: string;
    framework?: string;
    buildCommand?: string;
    outputDirectory?: string;
    environmentVariables?: Record<string, string>;
  }): Promise<IntegrationResponse<{
    id: string;
    url: string;
    status: 'pending' | 'building' | 'ready' | 'error';
  }>>;
  
  // Deployment monitoring
  getDeploymentStatus(deploymentId: string): Promise<IntegrationResponse<{
    id: string;
    status: 'pending' | 'building' | 'ready' | 'error';
    url?: string;
    logs?: string[];
    createdAt: Date;
    readyAt?: Date;
  }>>;
  
  // Domain management
  addDomain(projectId: string, domain: string): Promise<IntegrationResponse<{
    domain: string;
    verified: boolean;
  }>>;
}

// Email Integration Interface
export interface EmailIntegration extends HttpIntegration, BatchIntegration {
  // Send email
  sendEmail(params: {
    to: string | string[];
    subject: string;
    html?: string;
    text?: string;
    from?: string;
    replyTo?: string;
    attachments?: Array<{
      filename: string;
      content: Buffer | string;
      contentType?: string;
    }>;
  }): Promise<IntegrationResponse<{
    id: string;
    status: 'sent' | 'queued' | 'failed';
  }>>;
  
  // Template management
  sendTemplateEmail(params: {
    to: string | string[];
    templateId: string;
    variables: Record<string, any>;
    from?: string;
  }): Promise<IntegrationResponse<{
    id: string;
    status: 'sent' | 'queued' | 'failed';
  }>>;
  
  // Delivery tracking
  getDeliveryStatus(messageId: string): Promise<IntegrationResponse<{
    id: string;
    status: 'sent' | 'delivered' | 'bounced' | 'complained';
    deliveredAt?: Date;
    openedAt?: Date;
    clickedAt?: Date;
  }>>;
}

// Analytics Integration Interface
export interface AnalyticsIntegration extends HttpIntegration, BatchIntegration {
  // Event tracking
  trackEvent(params: {
    event: string;
    userId?: string;
    properties?: Record<string, any>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>>;
  
  // Page tracking
  trackPageView(params: {
    page: string;
    userId?: string;
    properties?: Record<string, any>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>>;
  
  // User identification
  identifyUser(params: {
    userId: string;
    traits?: Record<string, any>;
  }): Promise<IntegrationResponse<void>>;
  
  // Conversion tracking
  trackConversion(params: {
    event: string;
    userId?: string;
    value?: number;
    currency?: string;
    properties?: Record<string, any>;
  }): Promise<IntegrationResponse<void>>;
}

// Monitoring Integration Interface
export interface MonitoringIntegration extends HttpIntegration {
  // Error tracking
  captureError(error: Error, context?: {
    userId?: string;
    tags?: Record<string, string>;
    extra?: Record<string, any>;
    level?: 'error' | 'warning' | 'info' | 'debug';
  }): Promise<IntegrationResponse<{
    id: string;
  }>>;
  
  // Performance monitoring
  captureTransaction(params: {
    name: string;
    operation: string;
    duration: number;
    status: 'ok' | 'error';
    tags?: Record<string, string>;
  }): Promise<IntegrationResponse<void>>;
  
  // Custom metrics
  captureMetric(params: {
    name: string;
    value: number;
    unit?: string;
    tags?: Record<string, string>;
    timestamp?: Date;
  }): Promise<IntegrationResponse<void>>;
}

// Storage Integration Interface
export interface StorageIntegration extends BaseIntegration {
  // File operations
  uploadFile(params: {
    key: string;
    content: Buffer | string;
    contentType?: string;
    metadata?: Record<string, string>;
  }): Promise<IntegrationResponse<{
    key: string;
    url: string;
    size: number;
  }>>;
  
  downloadFile(key: string): Promise<IntegrationResponse<{
    content: Buffer;
    contentType: string;
    metadata?: Record<string, string>;
  }>>;
  
  deleteFile(key: string): Promise<IntegrationResponse<void>>;
  
  // URL generation
  getSignedUrl(key: string, options?: {
    expiresIn?: number;
    operation?: 'get' | 'put';
  }): Promise<IntegrationResponse<{
    url: string;
    expiresAt: Date;
  }>>;
  
  // File listing
  listFiles(prefix?: string, options?: {
    limit?: number;
    continuationToken?: string;
  }): Promise<IntegrationResponse<{
    files: Array<{
      key: string;
      size: number;
      lastModified: Date;
    }>;
    continuationToken?: string;
  }>>;
}