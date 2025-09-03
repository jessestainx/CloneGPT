import IntegrationManager from './manager';

export interface DegradationStrategy {
  serviceName: string;
  fallbackOptions: FallbackOption[];
  criticalLevel: 'low' | 'medium' | 'high' | 'critical';
  userMessage: string;
  adminMessage: string;
}

export interface FallbackOption {
  type: 'mock' | 'alternative' | 'manual' | 'disabled';
  description: string;
  implementation?: () => any;
}

export interface DegradationStatus {
  isActive: boolean;
  affectedServices: string[];
  activeStrategies: DegradationStrategy[];
  userImpact: 'none' | 'minimal' | 'moderate' | 'severe';
  estimatedRecoveryTime?: Date;
}

class DegradationManager {
  private static instance: DegradationManager;
  private activeStrategies: Map<string, DegradationStrategy> = new Map();
  private strategies: Map<string, DegradationStrategy> = new Map();

  private constructor() {
    this.initializeStrategies();
  }

  public static getInstance(): DegradationManager {
    if (!DegradationManager.instance) {
      DegradationManager.instance = new DegradationManager();
    }
    return DegradationManager.instance;
  }

  private initializeStrategies(): void {
    // OpenAI degradation strategy
    this.strategies.set('openai', {
      serviceName: 'openai',
      criticalLevel: 'high',
      userMessage: 'AI analysis is temporarily using cached results. Some features may be limited.',
      adminMessage: 'OpenAI API is unavailable. Using mock responses and cached analysis.',
      fallbackOptions: [
        {
          type: 'mock',
          description: 'Use pre-generated analysis templates',
        },
        {
          type: 'alternative',
          description: 'Use cached analysis from similar apps',
        },
        {
          type: 'manual',
          description: 'Allow users to provide their own analysis',
        },
      ],
    });

    // Stripe degradation strategy
    this.strategies.set('stripe', {
      serviceName: 'stripe',
      criticalLevel: 'critical',
      userMessage: 'Payment processing is temporarily unavailable. Please try again later.',
      adminMessage: 'Stripe API is down. All payment operations are disabled.',
      fallbackOptions: [
        {
          type: 'disabled',
          description: 'Disable payment features temporarily',
        },
        {
          type: 'manual',
          description: 'Collect payment information for manual processing',
        },
      ],
    });

    // GitHub degradation strategy
    this.strategies.set('github', {
      serviceName: 'github',
      criticalLevel: 'medium',
      userMessage: 'Repository creation is temporarily unavailable. You can download your code instead.',
      adminMessage: 'GitHub API is unavailable. Offering manual code download.',
      fallbackOptions: [
        {
          type: 'manual',
          description: 'Provide code as downloadable ZIP file',
        },
        {
          type: 'alternative',
          description: 'Offer GitLab or Bitbucket integration',
        },
      ],
    });

    // Vercel degradation strategy
    this.strategies.set('vercel', {
      serviceName: 'vercel',
      criticalLevel: 'medium',
      userMessage: 'Auto-deployment is temporarily unavailable. Manual deployment instructions provided.',
      adminMessage: 'Vercel API is down. Providing manual deployment guides.',
      fallbackOptions: [
        {
          type: 'manual',
          description: 'Provide step-by-step deployment instructions',
        },
        {
          type: 'alternative',
          description: 'Offer Netlify deployment option',
        },
      ],
    });

    // Database degradation strategy
    this.strategies.set('database', {
      serviceName: 'database',
      criticalLevel: 'critical',
      userMessage: 'Some features are temporarily limited due to maintenance.',
      adminMessage: 'Database connection lost. Using read-only mode and caching.',
      fallbackOptions: [
        {
          type: 'alternative',
          description: 'Use in-memory cache for read operations',
        },
        {
          type: 'disabled',
          description: 'Disable write operations temporarily',
        },
      ],
    });

    // Email degradation strategy
    this.strategies.set('email', {
      serviceName: 'email',
      criticalLevel: 'low',
      userMessage: 'Email notifications may be delayed.',
      adminMessage: 'Email service is unavailable. Notifications queued for retry.',
      fallbackOptions: [
        {
          type: 'alternative',
          description: 'Queue emails for later delivery',
        },
        {
          type: 'mock',
          description: 'Log email content for manual sending',
        },
      ],
    });

    // Analytics degradation strategy
    this.strategies.set('analytics', {
      serviceName: 'analytics',
      criticalLevel: 'low',
      userMessage: 'Analytics data may be temporarily incomplete.',
      adminMessage: 'Analytics service unavailable. Using local logging.',
      fallbackOptions: [
        {
          type: 'alternative',
          description: 'Store analytics data locally',
        },
        {
          type: 'mock',
          description: 'Log events to console/file',
        },
      ],
    });

    // Storage degradation strategy
    this.strategies.set('storage', {
      serviceName: 'storage',
      criticalLevel: 'medium',
      userMessage: 'File uploads may be slower than usual.',
      adminMessage: 'Cloud storage unavailable. Using local storage fallback.',
      fallbackOptions: [
        {
          type: 'alternative',
          description: 'Use local file system storage',
        },
        {
          type: 'manual',
          description: 'Provide direct file download links',
        },
      ],
    });
  }

  public async activateDegradation(serviceName: string, error?: Error): Promise<void> {
    const strategy = this.strategies.get(serviceName);
    if (!strategy) {
      console.warn(`No degradation strategy found for service: ${serviceName}`);
      return;
    }

    console.warn(`🚨 Activating degradation for ${serviceName}:`, error?.message);
    
    this.activeStrategies.set(serviceName, strategy);

    // Implement fallback based on strategy
    await this.implementFallback(strategy, error);

    // Log degradation activation
    console.log(`🔄 Degradation active for ${serviceName}: ${strategy.userMessage}`);

    // Notify monitoring systems
    await this.notifyDegradation(strategy, error);
  }

  public async deactivateDegradation(serviceName: string): Promise<void> {
    const strategy = this.activeStrategies.get(serviceName);
    if (!strategy) {
      return;
    }

    console.log(`✅ Deactivating degradation for ${serviceName}`);
    
    this.activeStrategies.delete(serviceName);

    // Restore normal service
    await this.restoreService(serviceName);

    // Log recovery
    console.log(`🎉 Service ${serviceName} restored to normal operation`);
  }

  private async implementFallback(strategy: DegradationStrategy, error?: Error): Promise<void> {
    const manager = IntegrationManager.getInstance();

    switch (strategy.serviceName) {
      case 'openai':
        // Switch to mock OpenAI service
        await this.switchToMockService('openai');
        break;

      case 'stripe':
        // Disable payment processing
        await this.disablePaymentProcessing();
        break;

      case 'github':
        // Enable manual code download
        await this.enableManualCodeDownload();
        break;

      case 'vercel':
        // Provide manual deployment instructions
        await this.enableManualDeployment();
        break;

      case 'database':
        // Switch to read-only mode
        await this.enableReadOnlyMode();
        break;

      case 'email':
        // Queue emails for later
        await this.enableEmailQueuing();
        break;

      case 'analytics':
        // Use local analytics
        await this.enableLocalAnalytics();
        break;

      case 'storage':
        // Use local storage
        await this.enableLocalStorage();
        break;
    }
  }

  private async switchToMockService(serviceName: string): Promise<void> {
    // Implementation would switch to mock service
    console.log(`🔧 Switching ${serviceName} to mock service`);
  }

  private async disablePaymentProcessing(): Promise<void> {
    // Implementation would disable payment features
    console.log('💳 Payment processing disabled - showing maintenance message');
  }

  private async enableManualCodeDownload(): Promise<void> {
    // Implementation would enable ZIP download feature
    console.log('📦 Manual code download enabled');
  }

  private async enableManualDeployment(): Promise<void> {
    // Implementation would show deployment instructions
    console.log('📋 Manual deployment instructions enabled');
  }

  private async enableReadOnlyMode(): Promise<void> {
    // Implementation would switch database to read-only
    console.log('📖 Database switched to read-only mode');
  }

  private async enableEmailQueuing(): Promise<void> {
    // Implementation would queue emails
    console.log('📧 Email queuing enabled');
  }

  private async enableLocalAnalytics(): Promise<void> {
    // Implementation would use local analytics
    console.log('📊 Local analytics enabled');
  }

  private async enableLocalStorage(): Promise<void> {
    // Implementation would use local storage
    console.log('💾 Local storage fallback enabled');
  }

  private async restoreService(serviceName: string): Promise<void> {
    // Implementation would restore normal service operation
    console.log(`🔄 Restoring normal operation for ${serviceName}`);
  }

  private async notifyDegradation(strategy: DegradationStrategy, error?: Error): Promise<void> {
    // Implementation would notify monitoring systems
    console.log(`📢 Degradation notification sent for ${strategy.serviceName}`);
    
    // Could integrate with:
    // - Slack notifications
    // - Email alerts
    // - PagerDuty
    // - Discord webhooks
  }

  public getDegradationStatus(): DegradationStatus {
    const activeStrategies = Array.from(this.activeStrategies.values());
    const affectedServices = Array.from(this.activeStrategies.keys());

    // Determine user impact based on critical levels
    let userImpact: 'none' | 'minimal' | 'moderate' | 'severe' = 'none';
    
    if (activeStrategies.length === 0) {
      userImpact = 'none';
    } else {
      const criticalLevels = activeStrategies.map(s => s.criticalLevel);
      
      if (criticalLevels.includes('critical')) {
        userImpact = 'severe';
      } else if (criticalLevels.includes('high')) {
        userImpact = 'moderate';
      } else if (criticalLevels.includes('medium')) {
        userImpact = 'moderate';
      } else {
        userImpact = 'minimal';
      }
    }

    return {
      isActive: activeStrategies.length > 0,
      affectedServices,
      activeStrategies,
      userImpact,
    };
  }

  public getUserMessages(): string[] {
    return Array.from(this.activeStrategies.values()).map(s => s.userMessage);
  }

  public getAdminMessages(): string[] {
    return Array.from(this.activeStrategies.values()).map(s => s.adminMessage);
  }

  public async checkAndActivateDegradation(): Promise<void> {
    const manager = IntegrationManager.getInstance();
    const health = manager.getHealth();

    for (const [serviceName, status] of Object.entries(health)) {
      if (status === 'error' && !this.activeStrategies.has(serviceName)) {
        await this.activateDegradation(serviceName);
      } else if (status === 'connected' && this.activeStrategies.has(serviceName)) {
        await this.deactivateDegradation(serviceName);
      }
    }
  }

  public getServiceStrategy(serviceName: string): DegradationStrategy | undefined {
    return this.strategies.get(serviceName);
  }

  public isServiceDegraded(serviceName: string): boolean {
    return this.activeStrategies.has(serviceName);
  }
}

export default DegradationManager;