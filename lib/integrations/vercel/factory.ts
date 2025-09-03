import { VercelService } from './VercelService';
import { getConfig } from '../../config'; // Changed to import getConfig function instead of config object
import { integrationLogger } from '../base/logger';
import type { VercelConfig } from '../base/types';

/**
 * Mock Vercel service for development/testing
 */
class VercelMockService {
  private status: 'connected' | 'disconnected' | 'error' = 'connected';
  private mockProjects: any[] = [];
  private mockDeployments: any[] = [];

  async initialize(): Promise<void> {
    this.status = 'connected';
    integrationLogger.info('Vercel mock service initialized');
  }

  async deployProject(params: any): Promise<any> {
    const mockDeployment = {
      id: `mock-deployment-${Date.now()}`,
      url: `https://mock-${params.name}-${Math.random().toString(36).substr(2, 9)}.vercel.app`,
      status: 'ready',
      projectId: `mock-project-${Date.now()}`,
      name: params.name,
      createdAt: new Date()
    };

    this.mockDeployments.push(mockDeployment);
    integrationLogger.info(`Mock deployment created: ${mockDeployment.url}`);

    return {
      success: true,
      data: mockDeployment
    };
  }

  async getProjects(): Promise<any> {
    return {
      success: true,
      data: this.mockProjects
    };
  }

  async getDeployments(): Promise<any> {
    return {
      success: true,
      data: this.mockDeployments
    };
  }

  async getHealth(): Promise<any> {
    return {
      status: this.status,
      timestamp: new Date(),
      service: 'vercel-mock'
    };
  }

  getStatus(): string {
    return this.status;
  }
}

/**
 * Factory for creating Vercel service instances
 */
export class VercelServiceFactory {
  private static instance: VercelService | VercelMockService | null = null;

  /**
   * Create Vercel service instance based on configuration
   */
  public static create(): VercelService | VercelMockService {
    if (this.instance) {
      return this.instance;
    }

    const config = getConfig(); // Get config using the function
    const vercelConfig = config.integrations.vercel as VercelConfig;

    // Validate configuration
    if (!vercelConfig) {
      integrationLogger.warn('Vercel configuration not found, using mock service');
      this.instance = this.createMock();
      return this.instance;
    }

    // Use mock service if token is not provided or is 'mock'
    if (!vercelConfig.token || vercelConfig.token === 'mock') {
      integrationLogger.info('Using Vercel mock service');
      this.instance = this.createMock();
      return this.instance;
    }

    try {
      integrationLogger.info('Creating Vercel service instance');
      this.instance = new VercelService('vercel', vercelConfig);
      return this.instance;
    } catch (error) {
      integrationLogger.error('Failed to create Vercel service, falling back to mock:', error);
      this.instance = this.createMock();
      return this.instance;
    }
  }

  /**
   * Create mock Vercel service for development/testing
   */
  public static createMock(): VercelMockService {
    integrationLogger.info('Creating Vercel mock service');
    return new VercelMockService();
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
  public static getInstance(): VercelService | VercelMockService | null {
    return this.instance;
  }
}

// Export as default and named export for compatibility
export const VercelService = VercelServiceFactory;
export default VercelServiceFactory;