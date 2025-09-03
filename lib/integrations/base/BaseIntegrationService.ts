import { integrationLogger } from './logger';
import type { BaseIntegrationConfig, ValidationResult } from './types';

/**
 * Base integration service class
 * Provides common functionality for all integration services
 */
export abstract class BaseIntegrationService {
  protected provider: string;
  protected config: BaseIntegrationConfig;
  protected status: 'connected' | 'disconnected' | 'error' = 'disconnected';
  protected lastHealthCheck?: Date;
  protected healthCheckInterval?: NodeJS.Timeout;

  constructor(provider: string, config: BaseIntegrationConfig) {
    this.provider = provider;
    this.config = config;
  }

  /**
   * Initialize the integration service
   */
  public abstract initialize(config: BaseIntegrationConfig): Promise<void>;

  /**
   * Validate the configuration
   */
  public abstract validateConfig(config: BaseIntegrationConfig): ValidationResult;

  /**
   * Perform health check
   */
  protected abstract performHealthCheck(): Promise<void>;

  /**
   * Get the current status of the service
   */
  public getStatus(): 'connected' | 'disconnected' | 'error' {
    return this.status;
  }

  /**
   * Set the status of the service
   */
  protected setStatus(status: 'connected' | 'disconnected' | 'error'): void {
    this.status = status;
    integrationLogger.info(`${this.provider} service status changed to: ${status}`);
  }

  /**
   * Get the provider name
   */
  public getProvider(): string {
    return this.provider;
  }

  /**
   * Get the configuration
   */
  public getConfig(): BaseIntegrationConfig {
    return this.config;
  }

  /**
   * Update the configuration
   */
  public updateConfig(config: BaseIntegrationConfig): void {
    this.config = config;
    integrationLogger.info(`${this.provider} service configuration updated`);
  }

  /**
   * Get health information
   */
  public async getHealth(): Promise<{
    status: 'connected' | 'disconnected' | 'error';
    provider: string;
    lastHealthCheck?: Date;
    timestamp: Date;
  }> {
    try {
      await this.performHealthCheck();
      this.lastHealthCheck = new Date();
      
      return {
        status: this.status,
        provider: this.provider,
        lastHealthCheck: this.lastHealthCheck,
        timestamp: new Date()
      };
    } catch (error) {
      this.setStatus('error');
      integrationLogger.error(`Health check failed for ${this.provider}:`, error);
      
      return {
        status: 'error',
        provider: this.provider,
        lastHealthCheck: this.lastHealthCheck,
        timestamp: new Date()
      };
    }
  }

  /**
   * Start periodic health checks
   */
  public startHealthChecks(intervalMs: number = 60000): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    this.healthCheckInterval = setInterval(async () => {
      try {
        await this.getHealth();
      } catch (error) {
        integrationLogger.error(`Periodic health check failed for ${this.provider}:`, error);
      }
    }, intervalMs);

    integrationLogger.info(`Started periodic health checks for ${this.provider} (interval: ${intervalMs}ms)`);
  }

  /**
   * Stop periodic health checks
   */
  public stopHealthChecks(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = undefined;
      integrationLogger.info(`Stopped periodic health checks for ${this.provider}`);
    }
  }

  /**
   * Cleanup resources
   */
  public async cleanup(): Promise<void> {
    this.stopHealthChecks();
    this.setStatus('disconnected');
    integrationLogger.info(`${this.provider} service cleaned up`);
  }

  /**
   * Execute operation with error handling
   */
  protected async executeWithErrorHandling<T>(
    operation: () => Promise<T>,
    operationName: string
  ): Promise<T> {
    try {
      integrationLogger.debug(`Executing ${operationName} for ${this.provider}`);
      const result = await operation();
      integrationLogger.debug(`Successfully executed ${operationName} for ${this.provider}`);
      return result;
    } catch (error) {
      integrationLogger.error(`Failed to execute ${operationName} for ${this.provider}:`, error);
      throw error;
    }
  }
}

export default BaseIntegrationService;