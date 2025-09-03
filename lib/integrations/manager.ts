import { OpenAIService } from './openai/factory';
import { StripeService } from './stripe/factory';
import { GitHubService } from './github/factory';
import { VercelService } from './vercel/factory';
import { EmailService } from './email/factory';
import { AnalyticsServiceFactory } from './analytics/factory';
import { StorageService } from './storage/factory';
import { DatabaseClientFactory } from '../database/client';
import { getConfig } from '../config';
import DegradationManager from './degradation';

export interface IntegrationHealth {
  openai: 'connected' | 'disconnected' | 'error' | 'mock';
  stripe: 'connected' | 'disconnected' | 'error' | 'mock';
  github: 'connected' | 'disconnected' | 'error' | 'mock';
  vercel: 'connected' | 'disconnected' | 'error' | 'mock';
  database: 'connected' | 'disconnected' | 'error' | 'mock';
  email: 'connected' | 'disconnected' | 'error' | 'mock';
  analytics: 'connected' | 'disconnected' | 'error' | 'mock';
  storage: 'connected' | 'disconnected' | 'error' | 'mock';
}

export interface IntegrationMetrics {
  openai: {
    requestCount: number;
    errorCount: number;
    avgResponseTime: number;
    lastRequest?: Date;
  };
  stripe: {
    requestCount: number;
    errorCount: number;
    avgResponseTime: number;
    lastRequest?: Date;
  };
  github: {
    requestCount: number;
    errorCount: number;
    avgResponseTime: number;
    lastRequest?: Date;
  };
  vercel: {
    requestCount: number;
    errorCount: number;
    avgResponseTime: number;
    lastRequest?: Date;
  };
  database: {
    queryCount: number;
    errorCount: number;
    avgQueryTime: number;
    connectionCount: number;
  };
  email: {
    sentCount: number;
    errorCount: number;
    avgDeliveryTime: number;
    lastSent?: Date;
  };
  analytics: {
    eventCount: number;
    errorCount: number;
    avgProcessTime: number;
    lastEvent?: Date;
  };
  storage: {
    uploadCount: number;
    downloadCount: number;
    errorCount: number;
    avgUploadTime: number;
  };
}

class IntegrationManager {
  private static instance: IntegrationManager;
  private services: Map<string, any> = new Map();
  private health: IntegrationHealth;
  private metrics: IntegrationMetrics;
  private initialized = false;

  private constructor() {
    this.health = {
      openai: 'disconnected',
      stripe: 'disconnected',
      github: 'disconnected',
      vercel: 'disconnected',
      database: 'disconnected',
      email: 'disconnected',
      analytics: 'disconnected',
      storage: 'disconnected',
    };

    this.metrics = {
      openai: { requestCount: 0, errorCount: 0, avgResponseTime: 0 },
      stripe: { requestCount: 0, errorCount: 0, avgResponseTime: 0 },
      github: { requestCount: 0, errorCount: 0, avgResponseTime: 0 },
      vercel: { requestCount: 0, errorCount: 0, avgResponseTime: 0 },
      database: { queryCount: 0, errorCount: 0, avgQueryTime: 0, connectionCount: 0 },
      email: { sentCount: 0, errorCount: 0, avgDeliveryTime: 0 },
      analytics: { eventCount: 0, errorCount: 0, avgProcessTime: 0 },
      storage: { uploadCount: 0, downloadCount: 0, errorCount: 0, avgUploadTime: 0 },
    };
  }

  public static getInstance(): IntegrationManager {
    if (!IntegrationManager.instance) {
      IntegrationManager.instance = new IntegrationManager();
    }
    return IntegrationManager.instance;
  }

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    console.log('🚀 Initializing integration services...');

    // Initialize services in dependency order
    await this.initializeDatabase();
    await this.initializeOpenAI();
    await this.initializeStripe();
    await this.initializeGitHub();
    await this.initializeVercel();
    await this.initializeEmail();
    await this.initializeAnalytics();
    await this.initializeStorage();

    this.initialized = true;
    console.log('✅ All integration services initialized');

    // Start health monitoring
    this.startHealthMonitoring();
  }

  private async initializeDatabase(): Promise<void> {
    try {
      console.log('📊 Initializing database service...');
      const databaseService = DatabaseClientFactory.create();
      await databaseService.connect();
      
      this.services.set('database', databaseService);
      this.health.database = 'connected';
      console.log('✅ Database service initialized');
    } catch (error) {
      console.error('❌ Database initialization failed:', error);
      this.health.database = 'error';
      
      // Database is critical, but we can continue with degraded functionality
      if (process.env.NODE_ENV === 'production') {
        throw error;
      }
    }
  }

  private async initializeOpenAI(): Promise<void> {
    try {
      console.log('🤖 Initializing OpenAI service...');
      const config = getConfig();
      const openaiService = OpenAIService.create();
      
      // Test connection if not using mock
      if (config.integrations.openai.apiKey && config.integrations.openai.apiKey !== 'sk-demo-key-for-development') {
        await this.testOpenAIConnection(openaiService);
        this.health.openai = 'connected';
      } else {
        this.health.openai = 'mock';
      }
      
      this.services.set('openai', openaiService);
      console.log(`✅ OpenAI service initialized (${this.health.openai})`);
    } catch (error) {
      console.error('❌ OpenAI initialization failed:', error);
      this.health.openai = 'error';
      
      // Fallback to mock service
      const mockService = OpenAIService.createMock();
      this.services.set('openai', mockService);
      this.health.openai = 'mock';
      console.log('🔄 Falling back to OpenAI mock service');
    }
  }

  private async initializeStripe(): Promise<void> {
    try {
      console.log('💳 Initializing Stripe service...');
      const config = getConfig();
      const stripeService = StripeService.create();
      
      if (config.integrations.stripe.secretKey && config.integrations.stripe.secretKey !== 'sk_test_demo') {
        await this.testStripeConnection(stripeService);
        this.health.stripe = 'connected';
      } else {
        this.health.stripe = 'mock';
      }
      
      this.services.set('stripe', stripeService);
      console.log(`✅ Stripe service initialized (${this.health.stripe})`);
    } catch (error) {
      console.error('❌ Stripe initialization failed:', error);
      this.health.stripe = 'error';
      
      // Fallback to mock service
      const mockService = StripeService.createMock();
      this.services.set('stripe', mockService);
      this.health.stripe = 'mock';
      console.log('🔄 Falling back to Stripe mock service');
    }
  }

  private async initializeGitHub(): Promise<void> {
    try {
      console.log('🐙 Initializing GitHub service...');
      const config = getConfig();
      const githubService = GitHubService.create();
      
      if (config.integrations.github.token && config.integrations.github.token !== 'ghp_demo') {
        this.health.github = 'connected';
      } else {
        this.health.github = 'mock';
      }
      
      this.services.set('github', githubService);
      console.log(`✅ GitHub service initialized (${this.health.github})`);
    } catch (error) {
      console.error('❌ GitHub initialization failed:', error);
      this.health.github = 'error';
      
      // Fallback to mock service
      const mockService = GitHubService.createMock();
      this.services.set('github', mockService);
      this.health.github = 'mock';
      console.log('🔄 Falling back to GitHub mock service');
    }
  }

  private async initializeVercel(): Promise<void> {
    try {
      console.log('▲ Initializing Vercel service...');
      const config = getConfig();
      const vercelService = VercelService.create();
      
      if (config.integrations.vercel.token && config.integrations.vercel.token !== 'demo-token') {
        await this.testVercelConnection(vercelService);
        this.health.vercel = 'connected';
      } else {
        this.health.vercel = 'mock';
      }
      
      this.services.set('vercel', vercelService);
      console.log(`✅ Vercel service initialized (${this.health.vercel})`);
    } catch (error) {
      console.error('❌ Vercel initialization failed:', error);
      this.health.vercel = 'error';
      
      // Fallback to mock service
      const mockService = VercelService.createMock();
      this.services.set('vercel', mockService);
      this.health.vercel = 'mock';
      console.log('🔄 Falling back to Vercel mock service');
    }
  }

  private async initializeEmail(): Promise<void> {
    try {
      console.log('📧 Initializing Email service...');
      const config = getConfig();
      const emailService = EmailService.create();
      
      if (config.integrations.email.apiKey && config.integrations.email.apiKey !== 'demo-key') {
        this.health.email = 'connected';
      } else {
        this.health.email = 'mock';
      }
      
      this.services.set('email', emailService);
      console.log(`✅ Email service initialized (${this.health.email})`);
    } catch (error) {
      console.error('❌ Email initialization failed:', error);
      this.health.email = 'error';
      
      // Fallback to mock service
      const mockService = EmailService.createMock();
      this.services.set('email', mockService);
      this.health.email = 'mock';
      console.log('🔄 Falling back to Email mock service');
    }
  }

  private async initializeAnalytics(): Promise<void> {
    try {
      console.log('📈 Initializing Analytics service...');
      const config = getConfig();
      const analyticsService = AnalyticsServiceFactory.create();
      
      if (config.integrations.analytics.trackingId && config.integrations.analytics.trackingId !== 'demo-tracking-id') {
        this.health.analytics = 'connected';
      } else {
        this.health.analytics = 'mock';
      }
      
      this.services.set('analytics', analyticsService);
      console.log(`✅ Analytics service initialized (${this.health.analytics})`);
    } catch (error) {
      console.error('❌ Analytics initialization failed:', error);
      this.health.analytics = 'error';
      
      // Fallback to mock service
      const mockService = AnalyticsServiceFactory.createMock();
      this.services.set('analytics', mockService);
      this.health.analytics = 'mock';
      console.log('🔄 Falling back to Analytics mock service');
    }
  }

  private async initializeStorage(): Promise<void> {
    try {
      console.log('💾 Initializing Storage service...');
      const config = getConfig();
      const storageService = StorageService.create();
      
      if (config.features.storage.provider !== 'local' && config.features.storage.provider !== 'mock') {
        this.health.storage = 'connected';
      } else {
        this.health.storage = 'mock';
      }
      
      this.services.set('storage', storageService);
      console.log(`✅ Storage service initialized (${this.health.storage})`);
    } catch (error) {
      console.error('❌ Storage initialization failed:', error);
      this.health.storage = 'error';
      
      // Fallback to local storage
      const mockService = StorageService.createLocal();
      this.services.set('storage', mockService);
      this.health.storage = 'mock';
      console.log('🔄 Falling back to local storage service');
    }
  }

  // Connection test methods
  private async testOpenAIConnection(service: any): Promise<void> {
    // Simple test to verify API key works
    await service.testConnection();
  }

  private async testStripeConnection(service: any): Promise<void> {
    // Test Stripe connection by retrieving account info
    await service.testConnection();
  }

  private async testVercelConnection(service: any): Promise<void> {
    // Test Vercel connection by listing teams/user info
    await service.testConnection();
  }

  // Service getters
  public getOpenAI(): any {
    return this.services.get('openai');
  }

  public getStripe(): any {
    return this.services.get('stripe');
  }

  public getGitHub(): any {
    return this.services.get('github');
  }

  public getVercel(): any {
    return this.services.get('vercel');
  }

  public getDatabase(): any {
    return this.services.get('database');
  }

  public getEmail(): any {
    return this.services.get('email');
  }

  public getAnalytics(): any {
    return this.services.get('analytics');
  }

  public getStorage(): any {
    return this.services.get('storage');
  }

  // Health and metrics
  public getHealth(): IntegrationHealth {
    return { ...this.health };
  }

  public getMetrics(): IntegrationMetrics {
    return { ...this.metrics };
  }

  public updateMetrics(service: keyof IntegrationMetrics, update: Partial<any>): void {
    this.metrics[service] = { ...this.metrics[service], ...update };
  }

  // Health monitoring
  private startHealthMonitoring(): void {
    // Check health every 5 minutes
    setInterval(async () => {
      await this.performHealthCheck();
    }, 5 * 60 * 1000);

    // Initial health check after 30 seconds
    setTimeout(async () => {
      await this.performHealthCheck();
    }, 30 * 1000);
  }

  private async performHealthCheck(): Promise<void> {
    console.log('🔍 Performing health check...');

    for (const [serviceName, service] of this.services.entries()) {
      try {
        if (service && typeof service.healthCheck === 'function') {
          await service.healthCheck();
          this.health[serviceName as keyof IntegrationHealth] = 'connected';
        }
      } catch (error) {
        console.error(`❌ Health check failed for ${serviceName}:`, error);
        this.health[serviceName as keyof IntegrationHealth] = 'error';
        
        // Handle service failure with degradation
        await this.handleServiceFailure(serviceName, error as Error);
      }
    }

    // Check and update degradation status
    const degradationManager = DegradationManager.getInstance();
    await degradationManager.checkAndActivateDegradation();
  }

  // Graceful degradation
  public async handleServiceFailure(serviceName: string, error: Error): Promise<void> {
    console.error(`🚨 Service failure detected: ${serviceName}`, error);
    
    this.health[serviceName as keyof IntegrationHealth] = 'error';
    
    // Activate degradation strategy
    const degradationManager = DegradationManager.getInstance();
    await degradationManager.activateDegradation(serviceName, error);
    
    // Attempt to reinitialize the service
    try {
      switch (serviceName) {
        case 'openai':
          await this.initializeOpenAI();
          break;
        case 'stripe':
          await this.initializeStripe();
          break;
        case 'github':
          await this.initializeGitHub();
          break;
        case 'vercel':
          await this.initializeVercel();
          break;
        case 'email':
          await this.initializeEmail();
          break;
        case 'analytics':
          await this.initializeAnalytics();
          break;
        case 'storage':
          await this.initializeStorage();
          break;
        case 'database':
          await this.initializeDatabase();
          break;
      }
      
      // If reinitialize succeeds, deactivate degradation
      if (this.health[serviceName as keyof IntegrationHealth] === 'connected') {
        await degradationManager.deactivateDegradation(serviceName);
      }
    } catch (reinitError) {
      console.error(`❌ Failed to reinitialize ${serviceName}:`, reinitError);
    }
  }

  // Shutdown
  public async shutdown(): Promise<void> {
    console.log('🛑 Shutting down integration services...');

    for (const [serviceName, service] of this.services.entries()) {
      try {
        if (service && typeof service.disconnect === 'function') {
          await service.disconnect();
        }
      } catch (error) {
        console.error(`❌ Error shutting down ${serviceName}:`, error);
      }
    }

    this.services.clear();
    this.initialized = false;
    console.log('✅ All integration services shut down');
  }
}

export default IntegrationManager;