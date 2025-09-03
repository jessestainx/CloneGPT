import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import IntegrationManager from '@/lib/integrations/manager';
import HealthChecker from '@/lib/integrations/health';
import { initializeIntegrations, shutdownIntegrations } from '@/lib/integrations/startup';

describe('Load Testing and Performance Validation', () => {
  let manager: IntegrationManager;
  let healthChecker: HealthChecker;

  beforeAll(async () => {
    await initializeIntegrations();
    manager = IntegrationManager.getInstance();
    healthChecker = HealthChecker.getInstance();
  });

  afterAll(async () => {
    await shutdownIntegrations();
  });

  describe('Concurrent Request Handling', () => {
    it('should handle multiple concurrent health checks', async () => {
      const concurrentRequests = 20;
      const promises: Promise<any>[] = [];

      const startTime = Date.now();

      // Create concurrent health check requests
      for (let i = 0; i < concurrentRequests; i++) {
        promises.push(healthChecker.performHealthCheck());
      }

      const results = await Promise.all(promises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      // Validate all requests completed successfully
      expect(results.length).toBe(concurrentRequests);
      results.forEach(result => {
        expect(result).toHaveProperty('status');
        expect(['healthy', 'degraded', 'unhealthy']).toContain(result.status);
      });

      // Performance validation
      const avgTimePerRequest = totalTime / concurrentRequests;
      console.log(`Concurrent health checks: ${concurrentRequests} requests in ${totalTime}ms (avg: ${avgTimePerRequest.toFixed(2)}ms per request)`);
      
      // Should complete within reasonable time
      expect(totalTime).toBeLessThan(10000); // 10 seconds total
      expect(avgTimePerRequest).toBeLessThan(1000); // 1 second per request
    });

    it('should handle concurrent service tests', async () => {
      const services = ['openai', 'stripe', 'github', 'vercel', 'database', 'email', 'analytics', 'storage'];
      const concurrentTests = 3; // Test each service 3 times concurrently
      const promises: Promise<any>[] = [];

      const startTime = Date.now();

      // Create concurrent test requests for each service
      services.forEach(serviceName => {
        for (let i = 0; i < concurrentTests; i++) {
          promises.push(
            healthChecker.testServiceConnection(serviceName).then(result => ({
              service: serviceName,
              ...result
            }))
          );
        }
      });

      const results = await Promise.all(promises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      // Validate results
      expect(results.length).toBe(services.length * concurrentTests);
      
      // Group results by service
      const resultsByService = results.reduce((acc, result) => {
        if (!acc[result.service]) acc[result.service] = [];
        acc[result.service].push(result);
        return acc;
      }, {} as Record<string, any[]>);

      // Validate each service was tested correctly
      services.forEach(serviceName => {
        const serviceResults = resultsByService[serviceName];
        expect(serviceResults.length).toBe(concurrentTests);
        
        serviceResults.forEach(result => {
          expect(result).toHaveProperty('success');
          expect(result).toHaveProperty('responseTime');
          expect(typeof result.success).toBe('boolean');
          expect(typeof result.responseTime).toBe('number');
        });
      });

      console.log(`Concurrent service tests: ${results.length} tests in ${totalTime}ms`);
      expect(totalTime).toBeLessThan(15000); // 15 seconds total
    });
  });

  describe('Memory and Resource Usage', () => {
    it('should not leak memory during repeated operations', async () => {
      const iterations = 50;
      const initialMemory = process.memoryUsage();

      // Perform repeated operations
      for (let i = 0; i < iterations; i++) {
        await healthChecker.performHealthCheck();
        
        // Occasionally force garbage collection if available
        if (i % 10 === 0 && global.gc) {
          global.gc();
        }
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreasePerOp = memoryIncrease / iterations;

      console.log(`Memory usage after ${iterations} operations:`);
      console.log(`  Initial heap: ${(initialMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`);
      console.log(`  Final heap: ${(finalMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`);
      console.log(`  Increase: ${(memoryIncrease / 1024 / 1024).toFixed(2)} MB`);
      console.log(`  Per operation: ${(memoryIncreasePerOp / 1024).toFixed(2)} KB`);

      // Memory increase should be reasonable (less than 1MB per operation)
      expect(memoryIncreasePerOp).toBeLessThan(1024 * 1024); // 1MB per operation
    });

    it('should handle service initialization efficiently', async () => {
      const startTime = Date.now();
      const initialMemory = process.memoryUsage();

      // Re-initialize services multiple times
      const iterations = 5;
      for (let i = 0; i < iterations; i++) {
        await shutdownIntegrations();
        await initializeIntegrations();
      }

      const endTime = Date.now();
      const finalMemory = process.memoryUsage();
      const totalTime = endTime - startTime;
      const avgInitTime = totalTime / iterations;

      console.log(`Service initialization performance:`);
      console.log(`  ${iterations} initializations in ${totalTime}ms`);
      console.log(`  Average: ${avgInitTime.toFixed(2)}ms per initialization`);
      console.log(`  Memory impact: ${((finalMemory.heapUsed - initialMemory.heapUsed) / 1024 / 1024).toFixed(2)} MB`);

      // Initialization should be reasonably fast
      expect(avgInitTime).toBeLessThan(5000); // 5 seconds per initialization
    });
  });

  describe('Error Recovery Performance', () => {
    it('should recover quickly from service failures', async () => {
      const testError = new Error('Load test service failure');
      const recoveryTimes: number[] = [];

      // Test recovery for multiple services
      const services = ['openai', 'stripe', 'github'];
      
      for (const serviceName of services) {
        const startTime = Date.now();
        
        // Simulate failure
        await manager.handleServiceFailure(serviceName, testError);
        
        // Wait for recovery (or timeout)
        let recovered = false;
        const maxWaitTime = 10000; // 10 seconds
        const checkInterval = 100; // 100ms
        let waitTime = 0;
        
        while (!recovered && waitTime < maxWaitTime) {
          await new Promise(resolve => setTimeout(resolve, checkInterval));
          waitTime += checkInterval;
          
          const health = manager.getHealth();
          const status = health[serviceName as keyof typeof health];
          
          if (status === 'connected' || status === 'mock') {
            recovered = true;
          }
        }
        
        const recoveryTime = Date.now() - startTime;
        recoveryTimes.push(recoveryTime);
        
        console.log(`${serviceName} recovery time: ${recoveryTime}ms`);
        
        // Should recover within reasonable time
        expect(recoveryTime).toBeLessThan(maxWaitTime);
      }
      
      const avgRecoveryTime = recoveryTimes.reduce((sum, time) => sum + time, 0) / recoveryTimes.length;
      console.log(`Average recovery time: ${avgRecoveryTime.toFixed(2)}ms`);
      
      expect(avgRecoveryTime).toBeLessThan(5000); // 5 seconds average
    });
  });

  describe('Throughput Testing', () => {
    it('should maintain throughput under sustained load', async () => {
      const duration = 10000; // 10 seconds
      const requestInterval = 100; // Request every 100ms
      const startTime = Date.now();
      let requestCount = 0;
      let successCount = 0;
      let errorCount = 0;
      const responseTimes: number[] = [];

      // Generate sustained load
      const loadTest = async () => {
        while (Date.now() - startTime < duration) {
          const requestStart = Date.now();
          requestCount++;
          
          try {
            await healthChecker.performHealthCheck();
            successCount++;
            responseTimes.push(Date.now() - requestStart);
          } catch (error) {
            errorCount++;
          }
          
          // Wait for next request
          await new Promise(resolve => setTimeout(resolve, requestInterval));
        }
      };

      await loadTest();

      const actualDuration = Date.now() - startTime;
      const throughput = (successCount / actualDuration) * 1000; // requests per second
      const avgResponseTime = responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length;
      const successRate = (successCount / requestCount) * 100;

      console.log(`Throughput test results:`);
      console.log(`  Duration: ${actualDuration}ms`);
      console.log(`  Total requests: ${requestCount}`);
      console.log(`  Successful: ${successCount}`);
      console.log(`  Errors: ${errorCount}`);
      console.log(`  Success rate: ${successRate.toFixed(2)}%`);
      console.log(`  Throughput: ${throughput.toFixed(2)} req/sec`);
      console.log(`  Avg response time: ${avgResponseTime.toFixed(2)}ms`);

      // Performance expectations
      expect(successRate).toBeGreaterThan(95); // 95% success rate
      expect(throughput).toBeGreaterThan(1); // At least 1 request per second
      expect(avgResponseTime).toBeLessThan(2000); // Average response under 2 seconds
    });
  });

  describe('Resource Cleanup', () => {
    it('should clean up resources properly', async () => {
      const initialHandles = process._getActiveHandles?.()?.length || 0;
      const initialRequests = process._getActiveRequests?.()?.length || 0;

      // Perform operations that might create handles/requests
      await healthChecker.performHealthCheck();
      await manager.getHealth();
      await manager.getMetrics();

      // Allow some time for cleanup
      await new Promise(resolve => setTimeout(resolve, 1000));

      const finalHandles = process._getActiveHandles?.()?.length || 0;
      const finalRequests = process._getActiveRequests?.()?.length || 0;

      console.log(`Resource cleanup check:`);
      console.log(`  Initial handles: ${initialHandles}, Final: ${finalHandles}`);
      console.log(`  Initial requests: ${initialRequests}, Final: ${finalRequests}`);

      // Should not accumulate too many handles/requests
      expect(finalHandles - initialHandles).toBeLessThan(10);
      expect(finalRequests - initialRequests).toBeLessThan(5);
    });
  });

  describe('Stress Testing', () => {
    it('should handle burst traffic', async () => {
      const burstSize = 50;
      const burstCount = 3;
      const burstInterval = 2000; // 2 seconds between bursts

      let totalRequests = 0;
      let totalSuccesses = 0;
      let totalErrors = 0;
      const allResponseTimes: number[] = [];

      for (let burst = 0; burst < burstCount; burst++) {
        console.log(`Starting burst ${burst + 1}/${burstCount} with ${burstSize} requests`);
        
        const burstPromises: Promise<any>[] = [];
        const burstStartTime = Date.now();

        // Create burst of requests
        for (let i = 0; i < burstSize; i++) {
          burstPromises.push(
            healthChecker.performHealthCheck()
              .then(result => ({ success: true, responseTime: Date.now() - burstStartTime, result }))
              .catch(error => ({ success: false, responseTime: Date.now() - burstStartTime, error }))
          );
        }

        const burstResults = await Promise.all(burstPromises);
        
        // Analyze burst results
        const burstSuccesses = burstResults.filter(r => r.success).length;
        const burstErrors = burstResults.filter(r => !r.success).length;
        const burstResponseTimes = burstResults.map(r => r.responseTime);
        
        totalRequests += burstSize;
        totalSuccesses += burstSuccesses;
        totalErrors += burstErrors;
        allResponseTimes.push(...burstResponseTimes);

        console.log(`Burst ${burst + 1} completed: ${burstSuccesses}/${burstSize} successful`);

        // Wait before next burst
        if (burst < burstCount - 1) {
          await new Promise(resolve => setTimeout(resolve, burstInterval));
        }
      }

      const overallSuccessRate = (totalSuccesses / totalRequests) * 100;
      const avgResponseTime = allResponseTimes.reduce((sum, time) => sum + time, 0) / allResponseTimes.length;

      console.log(`Stress test summary:`);
      console.log(`  Total requests: ${totalRequests}`);
      console.log(`  Total successes: ${totalSuccesses}`);
      console.log(`  Total errors: ${totalErrors}`);
      console.log(`  Success rate: ${overallSuccessRate.toFixed(2)}%`);
      console.log(`  Avg response time: ${avgResponseTime.toFixed(2)}ms`);

      // System should handle stress reasonably well
      expect(overallSuccessRate).toBeGreaterThan(80); // 80% success rate under stress
      expect(avgResponseTime).toBeLessThan(5000); // Average response under 5 seconds
    });
  });
});