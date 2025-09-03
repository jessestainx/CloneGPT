import { StripeService } from './StripeService';
import { StripeMockService } from './mock';
import { getConfig } from '../../config'; // Changed to import getConfig function instead of config object
import { integrationLogger } from '../base/logger';
import type { StripeConfig } from '../base/types';

/**
 * Factory for creating Stripe service instances
 */
export class StripeServiceFactory {
  private static instance: StripeService | StripeMockService | null = null;

  /**
   * Create Stripe service instance based on configuration
   */
  public static create(): StripeService | StripeMockService {
    if (this.instance) {
      return this.instance;
    }

    const config = getConfig(); // Get config using the function
    const stripeConfig = config.integrations.stripe as StripeConfig;

    // Validate configuration
    if (!stripeConfig) {
      integrationLogger.warn('Stripe configuration not found, using mock service');
      this.instance = this.createMock();
      return this.instance;
    }

    // Use mock service if secret key is not provided or is 'mock'
    if (!stripeConfig.secretKey || stripeConfig.secretKey === 'mock') {
      integrationLogger.info('Using Stripe mock service');
      this.instance = this.createMock();
      return this.instance;
    }

    try {
      integrationLogger.info('Creating Stripe service instance');
      this.instance = new StripeService('stripe', stripeConfig);
      return this.instance;
    } catch (error) {
      integrationLogger.error('Failed to create Stripe service, falling back to mock:', error);
      this.instance = this.createMock();
      return this.instance;
    }
  }

  /**
   * Create mock Stripe service for development/testing
   */
  public static createMock(): StripeMockService {
    integrationLogger.info('Creating Stripe mock service');
    return new StripeMockService();
  }

  /**
   * Reset the singleton instance
   */
  public static reset(): void {
    this.instance = null;
  }

  /**
   * Get current instance without creating new one
   */
  public static getInstance(): StripeService | StripeMockService | null {
    return this.instance;
  }
}

// Export as default and named export for compatibility
export const StripeService = StripeServiceFactory;
export default StripeServiceFactory;