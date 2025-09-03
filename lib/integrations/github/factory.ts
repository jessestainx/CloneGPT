import { GitHubService } from './GitHubService';
import { GitHubMockService } from './mock';
import { getConfig } from '../../config'; // Changed to import getConfig function instead of config object
import { integrationLogger } from '../base/logger';
import type { GitHubConfig } from '../base/types';

/**
 * Factory for creating GitHub service instances
 */
export class GitHubServiceFactory {
  private static instance: GitHubService | GitHubMockService | null = null;

  /**
   * Create GitHub service instance based on configuration
   */
  public static create(): GitHubService | GitHubMockService {
    if (this.instance) {
      return this.instance;
    }

    const config = getConfig(); // Get config using the function
    const githubConfig = config.github as GitHubConfig;

    // Validate configuration
    if (!githubConfig) {
      integrationLogger.warn('GitHub configuration not found, using mock service');
      this.instance = this.createMock();
      return this.instance;
    }

    // Use mock service if token is not provided or is 'mock'
    if (!githubConfig.token || githubConfig.token === 'mock') {
      integrationLogger.info('Using GitHub mock service');
      this.instance = this.createMock();
      return this.instance;
    }

    try {
      integrationLogger.info('Creating GitHub service instance');
      this.instance = new GitHubService('github', githubConfig);
      return this.instance;
    } catch (error) {
      integrationLogger.error('Failed to create GitHub service, falling back to mock:', error);
      this.instance = this.createMock();
      return this.instance;
    }
  }

  /**
   * Create mock GitHub service for development/testing
   */
  public static createMock(): GitHubMockService {
    integrationLogger.info('Creating GitHub mock service');
    return new GitHubMockService();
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
  public static getInstance(): GitHubService | GitHubMockService | null {
    return this.instance;
  }
}

// Export as default and named export for compatibility
export const GitHubService = GitHubServiceFactory;
export default GitHubServiceFactory;