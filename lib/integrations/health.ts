import IntegrationManager, { IntegrationHealth, IntegrationMetrics } from './manager';

export interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: Date;
  services: IntegrationHealth;
  metrics: IntegrationMetrics;
  details: {
    totalServices: number;
    connectedServices: number;
    mockServices: number;
    errorServices: number;
    disconnectedServices: number;
  };
  uptime: number;
  version: string;
}

export interface ServiceHealthDetail {
  name: string;
  status: 'connected' | 'disconnected' | 'error' | 'mock';
  lastCheck: Date;
  responseTime?: number;
  errorMessage?: string;
  metrics: {
    requestCount: number;
    errorCount: number;
    avgResponseTime: number;
    successRate: number;
  };
}

class HealthChecker {
  private static instance: HealthChecker;
  private startTime: Date;

  private constructor() {
    this.startTime = new Date();
  }

  public static getInstance(): HealthChecker {
    if (!HealthChecker.instance) {
      HealthChecker.instance = new HealthChecker();
    }
    return HealthChecker.instance;
  }

  public async performHealthCheck(): Promise<HealthCheckResult> {
    const manager = IntegrationManager.getInstance();
    const health = manager.getHealth();
    const metrics = manager.getMetrics();

    // Count services by status
    const statusCounts = Object.values(health).reduce((acc, status) => {
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const details = {
      totalServices: Object.keys(health).length,
      connectedServices: statusCounts.connected || 0,
      mockServices: statusCounts.mock || 0,
      errorServices: statusCounts.error || 0,
      disconnectedServices: statusCounts.disconnected || 0,
    };

    // Determine overall status
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy';
    
    if (details.errorServices === 0 && details.disconnectedServices === 0) {
      overallStatus = 'healthy';
    } else if (details.connectedServices + details.mockServices > details.errorServices + details.disconnectedServices) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'unhealthy';
    }

    return {
      status: overallStatus,
      timestamp: new Date(),
      services: health,
      metrics,
      details,
      uptime: Date.now() - this.startTime.getTime(),
      version: process.env.npm_package_version || '1.0.0',
    };
  }

  public async getServiceDetails(): Promise<ServiceHealthDetail[]> {
    const manager = IntegrationManager.getInstance();
    const health = manager.getHealth();
    const metrics = manager.getMetrics();

    const serviceDetails: ServiceHealthDetail[] = [];

    // OpenAI
    const openaiMetrics = metrics.openai;
    serviceDetails.push({
      name: 'openai',
      status: health.openai,
      lastCheck: new Date(),
      metrics: {
        requestCount: openaiMetrics.requestCount,
        errorCount: openaiMetrics.errorCount,
        avgResponseTime: openaiMetrics.avgResponseTime,
        successRate: openaiMetrics.requestCount > 0 
          ? ((openaiMetrics.requestCount - openaiMetrics.errorCount) / openaiMetrics.requestCount) * 100 
          : 100,
      },
    });

    // Stripe
    const stripeMetrics = metrics.stripe;
    serviceDetails.push({
      name: 'stripe',
      status: health.stripe,
      lastCheck: new Date(),
      metrics: {
        requestCount: stripeMetrics.requestCount,
        errorCount: stripeMetrics.errorCount,
        avgResponseTime: stripeMetrics.avgResponseTime,
        successRate: stripeMetrics.requestCount > 0 
          ? ((stripeMetrics.requestCount - stripeMetrics.errorCount) / stripeMetrics.requestCount) * 100 
          : 100,
      },
    });

    // GitHub
    const githubMetrics = metrics.github;
    serviceDetails.push({
      name: 'github',
      status: health.github,
      lastCheck: new Date(),
      metrics: {
        requestCount: githubMetrics.requestCount,
        errorCount: githubMetrics.errorCount,
        avgResponseTime: githubMetrics.avgResponseTime,
        successRate: githubMetrics.requestCount > 0 
          ? ((githubMetrics.requestCount - githubMetrics.errorCount) / githubMetrics.requestCount) * 100 
          : 100,
      },
    });

    // Vercel
    const vercelMetrics = metrics.vercel;
    serviceDetails.push({
      name: 'vercel',
      status: health.vercel,
      lastCheck: new Date(),
      metrics: {
        requestCount: vercelMetrics.requestCount,
        errorCount: vercelMetrics.errorCount,
        avgResponseTime: vercelMetrics.avgResponseTime,
        successRate: vercelMetrics.requestCount > 0 
          ? ((vercelMetrics.requestCount - vercelMetrics.errorCount) / vercelMetrics.requestCount) * 100 
          : 100,
      },
    });

    // Database
    const databaseMetrics = metrics.database;
    serviceDetails.push({
      name: 'database',
      status: health.database,
      lastCheck: new Date(),
      metrics: {
        requestCount: databaseMetrics.queryCount,
        errorCount: databaseMetrics.errorCount,
        avgResponseTime: databaseMetrics.avgQueryTime,
        successRate: databaseMetrics.queryCount > 0 
          ? ((databaseMetrics.queryCount - databaseMetrics.errorCount) / databaseMetrics.queryCount) * 100 
          : 100,
      },
    });

    // Email
    const emailMetrics = metrics.email;
    serviceDetails.push({
      name: 'email',
      status: health.email,
      lastCheck: new Date(),
      metrics: {
        requestCount: emailMetrics.sentCount,
        errorCount: emailMetrics.errorCount,
        avgResponseTime: emailMetrics.avgDeliveryTime,
        successRate: emailMetrics.sentCount > 0 
          ? ((emailMetrics.sentCount - emailMetrics.errorCount) / emailMetrics.sentCount) * 100 
          : 100,
      },
    });

    // Analytics
    const analyticsMetrics = metrics.analytics;
    serviceDetails.push({
      name: 'analytics',
      status: health.analytics,
      lastCheck: new Date(),
      metrics: {
        requestCount: analyticsMetrics.eventCount,
        errorCount: analyticsMetrics.errorCount,
        avgResponseTime: analyticsMetrics.avgProcessTime,
        successRate: analyticsMetrics.eventCount > 0 
          ? ((analyticsMetrics.eventCount - analyticsMetrics.errorCount) / analyticsMetrics.eventCount) * 100 
          : 100,
      },
    });

    // Storage
    const storageMetrics = metrics.storage;
    serviceDetails.push({
      name: 'storage',
      status: health.storage,
      lastCheck: new Date(),
      metrics: {
        requestCount: storageMetrics.uploadCount + storageMetrics.downloadCount,
        errorCount: storageMetrics.errorCount,
        avgResponseTime: storageMetrics.avgUploadTime,
        successRate: (storageMetrics.uploadCount + storageMetrics.downloadCount) > 0 
          ? (((storageMetrics.uploadCount + storageMetrics.downloadCount) - storageMetrics.errorCount) / (storageMetrics.uploadCount + storageMetrics.downloadCount)) * 100 
          : 100,
      },
    });

    return serviceDetails;
  }

  public async testServiceConnection(serviceName: string): Promise<{
    success: boolean;
    responseTime: number;
    error?: string;
  }> {
    const startTime = Date.now();
    
    try {
      const manager = IntegrationManager.getInstance();
      
      switch (serviceName) {
        case 'openai':
          const openai = manager.getOpenAI();
          if (openai && typeof openai.testConnection === 'function') {
            await openai.testConnection();
          }
          break;
          
        case 'stripe':
          const stripe = manager.getStripe();
          if (stripe && typeof stripe.testConnection === 'function') {
            await stripe.testConnection();
          }
          break;
          
        case 'github':
          const github = manager.getGitHub();
          if (github && typeof github.testConnection === 'function') {
            await github.testConnection();
          }
          break;
          
        case 'vercel':
          const vercel = manager.getVercel();
          if (vercel && typeof vercel.testConnection === 'function') {
            await vercel.testConnection();
          }
          break;
          
        case 'database':
          const database = manager.getDatabase();
          if (database && typeof database.testConnection === 'function') {
            await database.testConnection();
          }
          break;
          
        case 'email':
          const email = manager.getEmail();
          if (email && typeof email.testConnection === 'function') {
            await email.testConnection();
          }
          break;
          
        case 'analytics':
          const analytics = manager.getAnalytics();
          if (analytics && typeof analytics.testConnection === 'function') {
            await analytics.testConnection();
          }
          break;
          
        case 'storage':
          const storage = manager.getStorage();
          if (storage && typeof storage.testConnection === 'function') {
            await storage.testConnection();
          }
          break;
          
        default:
          throw new Error(`Unknown service: ${serviceName}`);
      }
      
      return {
        success: true,
        responseTime: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        responseTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  public getUptimeFormatted(): string {
    const uptime = Date.now() - this.startTime.getTime();
    const seconds = Math.floor(uptime / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  public async generateHealthReport(): Promise<string> {
    const healthCheck = await this.performHealthCheck();
    const serviceDetails = await this.getServiceDetails();

    let report = `
# CloneGPT Integration Health Report
Generated: ${healthCheck.timestamp.toISOString()}
Status: ${healthCheck.status.toUpperCase()}
Uptime: ${this.getUptimeFormatted()}
Version: ${healthCheck.version}

## Summary
- Total Services: ${healthCheck.details.totalServices}
- Connected: ${healthCheck.details.connectedServices}
- Mock: ${healthCheck.details.mockServices}
- Error: ${healthCheck.details.errorServices}
- Disconnected: ${healthCheck.details.disconnectedServices}

## Service Details
`;

    serviceDetails.forEach(service => {
      const statusEmoji = {
        connected: '✅',
        mock: '🔧',
        error: '❌',
        disconnected: '⚠️'
      };

      report += `
### ${service.name.toUpperCase()} ${statusEmoji[service.status]}
- Status: ${service.status}
- Requests: ${service.metrics.requestCount}
- Errors: ${service.metrics.errorCount}
- Success Rate: ${service.metrics.successRate.toFixed(1)}%
- Avg Response Time: ${service.metrics.avgResponseTime}ms
`;
    });

    return report;
  }
}

export default HealthChecker;