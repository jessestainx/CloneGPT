import { OpenAIService } from './OpenAIService';
import { OpenAIMockService } from './mock';
import { config } from '../../config';
import { integrationLogger } from '../base/logger';
import type { OpenAIConfig } from '../base/types';

/**
 * Factory for creating OpenAI service instances
 */
export class OpenAIServiceFactory {
  private static instance: OpenAIService | OpenAIMockService | null = null;

  /**
   * Create OpenAI service instance based on configuration
   */
  public static create(): OpenAIService | OpenAIMockService {
    if (this.instance) {
      return this.instance;
    }

    const openaiConfig = config.openai as OpenAIConfig;

    // Validate configuration
    if (!openaiConfig) {
      integrationLogger.warn('OpenAI configuration not found, using mock service');
      this.instance = this.createMock();
      return this.instance;
    }

    // Use mock service if API key is not provided or is 'mock'
    if (!openaiConfig.apiKey || openaiConfig.apiKey === 'mock') {
      integrationLogger.info('Using OpenAI mock service');
      this.instance = this.createMock();
      return this.instance;
    }

    try {
      integrationLogger.info('Creating OpenAI service instance');
      this.instance = new OpenAIService('openai', openaiConfig);
      return this.instance;
    } catch (error) {
      integrationLogger.error('Failed to create OpenAI service, falling back to mock:', error);
      this.instance = this.createMock();
      return this.instance;
    }
  }

  /**
   * Create mock OpenAI service for development/testing
   */
  public static createMock(): OpenAIMockService {
    integrationLogger.info('Creating OpenAI mock service');
    return new OpenAIMockService();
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
  public static getInstance(): OpenAIService | OpenAIMockService | null {
    return this.instance;
  }
}

// Export as default and named export for compatibility
export const OpenAIService = OpenAIServiceFactory;
export default OpenAIServiceFactory;