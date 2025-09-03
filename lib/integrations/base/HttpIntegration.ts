import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { BaseIntegration, IntegrationError } from './BaseIntegration';
import type {
  HttpIntegration as IHttpIntegration,
  IntegrationProvider,
  IntegrationResponse,
  BaseIntegrationConfig,
  RetryConfig
} from './types';

/**
 * Base class for HTTP-based integrations
 * Provides common HTTP functionality with retry logic, error handling, etc.
 */
export abstract class HttpIntegration extends BaseIntegration implements IHttpIntegration {
  protected httpClient: AxiosInstance;
  protected baseUrl: string;
  protected defaultHeaders: Record<string, string> = {};
  protected timeout: number = 30000;

  constructor(provider: IntegrationProvider, config: BaseIntegrationConfig & { baseUrl?: string }) {
    super(provider, config);
    
    this.baseUrl = config.baseUrl || this.getDefaultBaseUrl();
    this.timeout = config.timeout || 30000;
    
    this.httpClient = this.createHttpClient();
  }

  // Abstract method to get default base URL for the provider
  protected abstract getDefaultBaseUrl(): string;

  protected createHttpClient(): AxiosInstance {
    const client = axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeout,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': `CloneGPT-Integration/${this.provider}`,
        ...this.defaultHeaders
      }
    });

    // Request interceptor for authentication and logging
    client.interceptors.request.use(
      (config) => {
        // Add authentication headers
        this.addAuthHeaders(config);
        
        // Log request if enabled
        this.logRequest(config);
        
        return config;
      },
      (error) => {
        this.emit('request-error', { provider: this.provider, error });
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling and logging
    client.interceptors.response.use(
      (response) => {
        // Log successful response
        this.logResponse(response);
        return response;
      },
      (error) => {
        // Log error response
        this.logResponseError(error);
        
        // Transform axios error to integration error
        const integrationError = this.transformAxiosError(error);
        return Promise.reject(integrationError);
      }
    );

    return client;
  }

  // HTTP method implementations
  public async get<T = any>(path: string, params?: Record<string, any>): Promise<IntegrationResponse<T>> {
    return this.executeWithRetry(async () => {
      const response = await this.httpClient.get<T>(path, { params });
      return response.data;
    }, `GET ${path}`, { path, params });
  }

  public async post<T = any>(path: string, data?: any): Promise<IntegrationResponse<T>> {
    return this.executeWithRetry(async () => {
      const response = await this.httpClient.post<T>(path, data);
      return response.data;
    }, `POST ${path}`, { path, data });
  }

  public async put<T = any>(path: string, data?: any): Promise<IntegrationResponse<T>> {
    return this.executeWithRetry(async () => {
      const response = await this.httpClient.put<T>(path, data);
      return response.data;
    }, `PUT ${path}`, { path, data });
  }

  public async patch<T = any>(path: string, data?: any): Promise<IntegrationResponse<T>> {
    return this.executeWithRetry(async () => {
      const response = await this.httpClient.patch<T>(path, data);
      return response.data;
    }, `PATCH ${path}`, { path, data });
  }

  public async delete<T = any>(path: string): Promise<IntegrationResponse<T>> {
    return this.executeWithRetry(async () => {
      const response = await this.httpClient.delete<T>(path);
      return response.data;
    }, `DELETE ${path}`, { path });
  }

  // Configuration methods
  public setHeaders(headers: Record<string, string>): void {
    this.defaultHeaders = { ...this.defaultHeaders, ...headers };
    
    // Update existing client headers
    Object.assign(this.httpClient.defaults.headers.common, headers);
  }

  public setTimeout(timeout: number): void {
    this.timeout = timeout;
    this.httpClient.defaults.timeout = timeout;
  }

  public setRetryConfig(config: RetryConfig): void {
    super.setRetryConfig(config);
  }

  // Authentication - to be implemented by subclasses
  protected abstract addAuthHeaders(config: AxiosRequestConfig): void;

  // Health check implementation
  protected async performHealthCheck(): Promise<void> {
    try {
      // Most APIs have a simple endpoint for health checks
      // Subclasses can override this for provider-specific health checks
      await this.httpClient.get('/health', { timeout: 5000 });
    } catch (error) {
      // If no health endpoint, try a simple GET to root
      await this.httpClient.get('/', { timeout: 5000 });
    }
  }

  // Error transformation
  protected transformAxiosError(error: any): IntegrationError {
    let statusCode: number | undefined;
    let message = 'Unknown HTTP error';
    let retryable = false;

    if (error.response) {
      // Server responded with error status
      statusCode = error.response.status;
      message = error.response.data?.message || error.response.statusText || `HTTP ${statusCode}`;
      
      // Determine if error is retryable
      retryable = this.isRetryableHttpStatus(statusCode);
    } else if (error.request) {
      // Request was made but no response received
      message = 'No response received from server';
      retryable = true;
    } else {
      // Something else happened
      message = error.message || 'Request setup failed';
      retryable = false;
    }

    return new IntegrationError(
      this.provider,
      error.config?.method?.toUpperCase() || 'HTTP',
      retryable,
      statusCode,
      error,
      {
        url: error.config?.url,
        method: error.config?.method,
        data: error.config?.data
      }
    );
  }

  protected isRetryableHttpStatus(status: number): boolean {
    // Retry on server errors and some client errors
    return (
      status >= 500 || // Server errors
      status === 408 || // Request timeout
      status === 429 || // Too many requests
      status === 502 || // Bad gateway
      status === 503 || // Service unavailable
      status === 504    // Gateway timeout
    );
  }

  // Logging methods
  protected logRequest(config: AxiosRequestConfig): void {
    if (this._config.enabled && process.env.NODE_ENV === 'development') {
      console.log(`[${this.provider}] → ${config.method?.toUpperCase()} ${config.url}`);
    }
    
    this.emit('request', {
      provider: this.provider,
      method: config.method,
      url: config.url,
      headers: this.sanitizeHeaders(config.headers),
      timestamp: new Date()
    });
  }

  protected logResponse(response: AxiosResponse): void {
    if (this._config.enabled && process.env.NODE_ENV === 'development') {
      console.log(`[${this.provider}] ← ${response.status} ${response.config.method?.toUpperCase()} ${response.config.url}`);
    }
    
    this.emit('response', {
      provider: this.provider,
      status: response.status,
      method: response.config.method,
      url: response.config.url,
      latency: Date.now() - (response.config as any).startTime,
      timestamp: new Date()
    });
  }

  protected logResponseError(error: any): void {
    const status = error.response?.status;
    const method = error.config?.method?.toUpperCase();
    const url = error.config?.url;
    
    if (this._config.enabled && process.env.NODE_ENV === 'development') {
      console.error(`[${this.provider}] ✗ ${status || 'ERR'} ${method} ${url} - ${error.message}`);
    }
    
    this.emit('response-error', {
      provider: this.provider,
      status,
      method,
      url,
      error: error.message,
      timestamp: new Date()
    });
  }

  protected sanitizeHeaders(headers: any): Record<string, string> {
    if (!headers) return {};
    
    const sanitized: Record<string, string> = {};
    const sensitiveHeaders = ['authorization', 'x-api-key', 'cookie', 'set-cookie'];
    
    for (const [key, value] of Object.entries(headers)) {
      if (sensitiveHeaders.includes(key.toLowerCase())) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = String(value);
      }
    }
    
    return sanitized;
  }

  // Utility methods for common HTTP patterns
  protected async paginate<T>(
    path: string,
    options: {
      pageParam?: string;
      limitParam?: string;
      limit?: number;
      maxPages?: number;
    } = {}
  ): Promise<T[]> {
    const {
      pageParam = 'page',
      limitParam = 'limit',
      limit = 100,
      maxPages = 10
    } = options;

    const results: T[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore && page <= maxPages) {
      const params = {
        [pageParam]: page,
        [limitParam]: limit
      };

      const response = await this.get<{ data: T[]; hasMore?: boolean; total?: number }>(path, params);
      
      if (response.success && response.data) {
        results.push(...response.data.data);
        
        // Check if there are more pages
        hasMore = response.data.hasMore ?? (response.data.data.length === limit);
        page++;
      } else {
        hasMore = false;
      }
    }

    return results;
  }

  protected async uploadFile(
    path: string,
    file: Buffer | string,
    options: {
      filename?: string;
      contentType?: string;
      fieldName?: string;
    } = {}
  ): Promise<IntegrationResponse<any>> {
    const {
      filename = 'file',
      contentType = 'application/octet-stream',
      fieldName = 'file'
    } = options;

    const FormData = require('form-data');
    const formData = new FormData();
    
    formData.append(fieldName, file, {
      filename,
      contentType
    });

    return this.executeWithRetry(async () => {
      const response = await this.httpClient.post(path, formData, {
        headers: {
          ...formData.getHeaders(),
          'Content-Length': formData.getLengthSync()
        }
      });
      return response.data;
    }, `UPLOAD ${path}`, { path, filename });
  }

  // Webhook validation helper
  protected validateWebhookSignature(
    payload: string,
    signature: string,
    secret: string,
    algorithm: 'sha256' | 'sha1' = 'sha256'
  ): boolean {
    const crypto = require('crypto');
    
    const expectedSignature = crypto
      .createHmac(algorithm, secret)
      .update(payload)
      .digest('hex');
    
    // Compare signatures in a timing-safe manner
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  // Shutdown implementation
  public async shutdown(): Promise<void> {
    // Cancel any pending requests
    if (this.httpClient) {
      // Axios doesn't have a direct way to cancel all requests
      // In a real implementation, you might track active requests
    }
    
    this.setStatus('disconnected');
    this.emit('shutdown', { provider: this.provider });
  }
}