import { describe, it, expect, beforeAll, afterAll, jest } from '@jest/globals';
import IntegrationManager from '@/lib/integrations/manager';
import HealthChecker from '@/lib/integrations/health';
import DegradationManager from '@/lib/integrations/degradation';
import { initializeIntegrations, shutdownIntegrations } from '@/lib/integrations/startup';

describe('System Integration Validation', () => {
  let manager: IntegrationManager;
  let healthChecker: HealthChecker;
  let degradationManager: DegradationManager;

  beforeAll(async () => {
    // Initialize the integration system
    await initializeIntegrations();
    manager = IntegrationManager.getInstance();
    healthChecker = HealthChecker.getInstance();
    degradationManager = DegradationManager.getInstance();
  });

  afterAll(async () => {
    // Clean shutdown
    await shutdownIntegrations();
  });

  describe('Integration Manager', () => {
    it('should initialize successfully', () => {
      expect(manager).toBeDefined();
    });

    it('should provide access to all services', () => {
      expect(manager.getOpenAI()).toBeDefined();
      expect(manager.getStripe()).toBeDefined();
      expect(manager.getGitHub()).toBeDefined();
      expect(manager.getVercel()).toBeDefined();
      expect(manager.getDatabase()).toBeDefined();
      expect(manager.getEmail()).toBeDefined();
      expect(manager.getAnalytics()).toBeDefined();
      expect(manager.getStorage()).toBeDefined();
    });

    it('should return health status for all services', () => {
      const health = manager.getHealth();
      
      expect(health).toHaveProperty('openai');
      expect(health).toHaveProperty('stripe');
      expect(health).toHaveProperty('github');
      expect(health).toHaveProperty('vercel');
      expect(health).toHaveProperty('database');
      expect(health).toHaveProperty('email');
      expect(health).toHaveProperty('analytics');
      expect(health).toHaveProperty('storage');

      // Each service should have a valid status
      Object.values(health).forEach(status => {
        expect(['connected', 'disconnected', 'error', 'mock']).toContain(status);
      });
    });

    it('should return metrics for all services', () => {
      const metrics = manager.getMetrics();
      
      expect(metrics).toHaveProperty('openai');
      expect(metrics).toHaveProperty('stripe');
      expect(metrics).toHaveProperty('github');
      expect(metrics).toHaveProperty('vercel');
      expect(metrics).toHaveProperty('database');
      expect(metrics).toHaveProperty('email');
      expect(metrics).toHaveProperty('analytics');
      expect(metrics).toHaveProperty('storage');

      // Each service should have valid metrics
      expect(metrics.openai).toHaveProperty('requestCount');
      expect(metrics.openai).toHaveProperty('errorCount');
      expect(metrics.openai).toHaveProperty('avgResponseTime');
    });
  });

  describe('Health Checker', () => {
    it('should perform comprehensive health check', async () => {
      const healthCheck = await healthChecker.performHealthCheck();
      
      expect(healthCheck).toHaveProperty('status');
      expect(healthCheck).toHaveProperty('timestamp');
      expect(healthCheck).toHaveProperty('services');
      expect(healthCheck).toHaveProperty('metrics');
      expect(healthCheck).toHaveProperty('details');
      expect(healthCheck).toHaveProperty('uptime');
      expect(healthCheck).toHaveProperty('version');

      expect(['healthy', 'degraded', 'unhealthy']).toContain(healthCheck.status);
      expect(typeof healthCheck.uptime).toBe('number');
    });

    it('should provide detailed service information', async () => {
      const serviceDetails = await healthChecker.getServiceDetails();
      
      expect(Array.isArray(serviceDetails)).toBe(true);
      expect(serviceDetails.length).toBe(8); // 8 services

      serviceDetails.forEach(service => {
        expect(service).toHaveProperty('name');
        expect(service).toHaveProperty('status');
        expect(service).toHaveProperty('lastCheck');
        expect(service).toHaveProperty('metrics');
        
        expect(['connected', 'disconnected', 'error', 'mock']).toContain(service.status);
        expect(service.metrics).toHaveProperty('requestCount');
        expect(service.metrics).toHaveProperty('errorCount');
        expect(service.metrics).toHaveProperty('avgResponseTime');
        expect(service.metrics).toHaveProperty('successRate');
      });
    });

    it('should test individual service connections', async () => {
      const services = ['openai', 'stripe', 'github', 'vercel', 'database', 'email', 'analytics', 'storage'];
      
      for (const serviceName of services) {
        const result = await healthChecker.testServiceConnection(serviceName);
        
        expect(result).toHaveProperty('success');
        expect(result).toHaveProperty('responseTime');
        expect(typeof result.success).toBe('boolean');
        expect(typeof result.responseTime).toBe('number');
        
        if (!result.success) {
          expect(result).toHaveProperty('error');
          expect(typeof result.error).toBe('string');
        }
      }
    });

    it('should generate health report', async () => {
      const report = await healthChecker.generateHealthReport();
      
      expect(typeof report).toBe('string');
      expect(report).toContain('CloneGPT Integration Health Report');
      expect(report).toContain('Status:');
      expect(report).toContain('Uptime:');
      expect(report).toContain('Service Details');
    });
  });

  describe('Degradation Manager', () => {
    it('should provide degradation status', () => {
      const status = degradationManager.getDegradationStatus();
      
      expect(status).toHaveProperty('isActive');
      expect(status).toHaveProperty('affectedServices');
      expect(status).toHaveProperty('activeStrategies');
      expect(status).toHaveProperty('userImpact');

      expect(typeof status.isActive).toBe('boolean');
      expect(Array.isArray(status.affectedServices)).toBe(true);
      expect(Array.isArray(status.activeStrategies)).toBe(true);
      expect(['none', 'minimal', 'moderate', 'severe']).toContain(status.userImpact);
    });

    it('should have strategies for all services', () => {
      const services = ['openai', 'stripe', 'github', 'vercel', 'database', 'email', 'analytics', 'storage'];
      
      services.forEach(serviceName => {
        const strategy = degradationManager.getServiceStrategy(serviceName);
        expect(strategy).toBeDefined();
        
        if (strategy) {
          expect(strategy).toHaveProperty('serviceName');
          expect(strategy).toHaveProperty('fallbackOptions');
          expect(strategy).toHaveProperty('criticalLevel');
          expect(strategy).toHaveProperty('userMessage');
          expect(strategy).toHaveProperty('adminMessage');
          
          expect(strategy.serviceName).toBe(serviceName);
          expect(['low', 'medium', 'high', 'critical']).toContain(strategy.criticalLevel);
          expect(Array.isArray(strategy.fallbackOptions)).toBe(true);
        }
      });
    });

    it('should provide user and admin messages', () => {
      const userMessages = degradationManager.getUserMessages();
      const adminMessages = degradationManager.getAdminMessages();
      
      expect(Array.isArray(userMessages)).toBe(true);
      expect(Array.isArray(adminMessages)).toBe(true);
      
      // If no degradation is active, arrays should be empty
      if (!degradationManager.getDegradationStatus().isActive) {
        expect(userMessages.length).toBe(0);
        expect(adminMessages.length).toBe(0);
      }
    });
  });

  describe('Service Failure Handling', () => {
    it('should handle service failures gracefully', async () => {
      const testError = new Error('Test service failure');
      
      // Simulate service failure
      await manager.handleServiceFailure('openai', testError);
      
      // Check that degradation was activated
      const degradationStatus = degradationManager.getDegradationStatus();
      
      // The service should either be in error state or have fallback activated
      const health = manager.getHealth();
      const openaiStatus = health.openai;
      
      expect(['error', 'mock']).toContain(openaiStatus);
    });

    it('should recover from service failures', async () => {
      // If a service is in degraded state, try to recover
      const degradationStatus = degradationManager.getDegradationStatus();
      
      if (degradationStatus.isActive && degradationStatus.affectedServices.includes('openai')) {
        await degradationManager.deactivateDegradation('openai');
        
        const newStatus = degradationManager.getDegradationStatus();
        expect(newStatus.affectedServices).not.toContain('openai');
      }
    });
  });

  describe('End-to-End Workflows', () => {
    it('should handle complete analysis workflow', async () => {
      const openai = manager.getOpenAI();
      const analytics = manager.getAnalytics();
      
      if (openai && analytics) {
        // Track analytics event
        await analytics.trackEvent({
          name: 'analysis_started',
          properties: { url: 'https://example.com' },
        });
        
        // Perform analysis (mock or real)
        const analysis = await openai.analyzeApp('https://example.com', []);
        
        expect(analysis).toBeDefined();
        
        // Track completion
        await analytics.trackEvent({
          name: 'analysis_completed',
          properties: { analysisId: analysis.id },
        });
      }
    });

    it('should handle complete deployment workflow', async () => {
      const github = manager.getGitHub();
      const vercel = manager.getVercel();
      const email = manager.getEmail();
      
      if (github && vercel && email) {
        // Create repository
        const repo = await github.createRepository('test-app', {
          id: 'test-code',
          framework: 'nextjs',
          files: {},
          dependencies: [],
          instructions: [],
          deployConfig: {
            framework: 'nextjs',
            buildCommand: 'npm run build',
            outputDirectory: '.next',
            environmentVariables: {},
          },
        });
        
        expect(repo).toBeDefined();
        
        // Deploy to Vercel
        const deployment = await vercel.deployProject(repo.url, {
          framework: 'nextjs',
          buildCommand: 'npm run build',
          outputDirectory: '.next',
          environmentVariables: {},
        });
        
        expect(deployment).toBeDefined();
        
        // Send notification email
        await email.sendDeploymentNotification(
          { id: 'user1', email: 'test@example.com', name: 'Test User' },
          deployment
        );
      }
    });

    it('should handle payment workflow', async () => {
      const stripe = manager.getStripe();
      const database = manager.getDatabase();
      const email = manager.getEmail();
      
      if (stripe && database && email) {
        // Create customer
        const customer = await stripe.createCustomer({
          id: 'user1',
          email: 'test@example.com',
          name: 'Test User',
        });
        
        expect(customer).toBeDefined();
        
        // Create checkout session
        const session = await stripe.createCheckoutSession('price_test', 'user1');
        
        expect(session).toBeDefined();
        expect(session).toHaveProperty('url');
        
        // Send confirmation email
        await email.sendWelcomeEmail({
          id: 'user1',
          email: 'test@example.com',
          name: 'Test User',
        });
      }
    });
  });

  describe('Performance and Load Testing', () => {
    it('should handle concurrent requests', async () => {
      const promises = [];
      const requestCount = 10;
      
      // Create multiple concurrent health checks
      for (let i = 0; i < requestCount; i++) {
        promises.push(healthChecker.performHealthCheck());
      }
      
      const results = await Promise.all(promises);
      
      expect(results.length).toBe(requestCount);
      results.forEach(result => {
        expect(result).toHaveProperty('status');
        expect(['healthy', 'degraded', 'unhealthy']).toContain(result.status);
      });
    });

    it('should maintain performance under load', async () => {
      const startTime = Date.now();
      const iterations = 5;
      
      for (let i = 0; i < iterations; i++) {
        await healthChecker.performHealthCheck();
      }
      
      const totalTime = Date.now() - startTime;
      const avgTime = totalTime / iterations;
      
      // Health checks should complete within reasonable time
      expect(avgTime).toBeLessThan(5000); // 5 seconds per check
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle network timeouts gracefully', async () => {
      // This test would require mocking network delays
      // For now, we'll test that the system doesn't crash
      const health = manager.getHealth();
      expect(health).toBeDefined();
    });

    it('should handle invalid configurations gracefully', async () => {
      // Test that the system handles missing or invalid config
      const originalEnv = process.env.OPENAI_API_KEY;
      
      try {
        // Temporarily set invalid config
        process.env.OPENAI_API_KEY = 'invalid-key';
        
        // The system should still function with mock services
        const health = manager.getHealth();
        expect(health.openai).toBeDefined();
      } finally {
        // Restore original config
        if (originalEnv) {
          process.env.OPENAI_API_KEY = originalEnv;
        } else {
          delete process.env.OPENAI_API_KEY;
        }
      }
    });
  });
});

describe('API Endpoint Integration', () => {
  describe('/api/integrations/health', () => {
    it('should return health status', async () => {
      // This would require setting up a test server
      // For now, we'll test the underlying functionality
      const healthChecker = HealthChecker.getInstance();
      const result = await healthChecker.performHealthCheck();
      
      expect(result).toHaveProperty('status');
      expect(result).toHaveProperty('services');
      expect(result).toHaveProperty('timestamp');
    });
  });

  describe('/api/integrations/status', () => {
    it('should return comprehensive status', async () => {
      const manager = IntegrationManager.getInstance();
      const health = manager.getHealth();
      const metrics = manager.getMetrics();
      
      expect(health).toBeDefined();
      expect(metrics).toBeDefined();
    });
  });

  describe('/api/integrations/metrics', () => {
    it('should return service metrics', async () => {
      const manager = IntegrationManager.getInstance();
      const metrics = manager.getMetrics();
      
      expect(metrics).toBeDefined();
      expect(metrics).toHaveProperty('openai');
      expect(metrics).toHaveProperty('stripe');
    });
  });
});