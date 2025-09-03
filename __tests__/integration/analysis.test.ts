import { describe, expect, test, jest, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { PrismaClient } from '@prisma/client';
import { DatabaseService } from '../../src/lib/database-service';
import { CacheService } from '../../src/lib/cache-service';
import { MonitoringService } from '../../src/types/monitoring';
import { createMonitoringService } from '../../src/lib/monitoring-service';
import { createAnalysisService } from '../../src/lib/analysis-service';
import { createConfigService } from '../../src/lib/config-service';

// Test database connection
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL environment variable is not set');
}

describe('Analysis Service Integration Tests', () => {
  let prisma: PrismaClient;
  let monitoring: MonitoringService;
  let db: DatabaseService;
  let cache: CacheService;
describe('Analysis Integration Tests', () => {
  let prisma: PrismaClient;
  let monitoring: MonitoringService;
  let db: DatabaseService;
  let cache: CacheService;

  beforeAll(async () => {
    // Set up database
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    prisma = new PrismaClient();
    await prisma.$connect();
    
    // Set up services
    monitoring = createMonitoringService();
    db = new DatabaseService(monitoring);
    cache = new CacheService();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    // Clean up database before each test
    await prisma.analysis.deleteMany({});
    await prisma.user.deleteMany({});

    // Clean up cache
    await cache.invalidate('*');
  });

  test('should create and retrieve analysis', async () => {
    // Create a test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        name: 'Test User'
      }
    });

    // Create analysis
    const createdAnalysis = await db.createAnalysis({
      url: 'https://example.com',
      userId: user.id
    });

    expect(createdAnalysis).toBeDefined();
    expect(createdAnalysis.url).toBe('https://example.com');
    expect(createdAnalysis.userId).toBe(user.id);
    expect(createdAnalysis.status).toBe('PENDING');
    expect(createdAnalysis.score).toBe(0);

    // Update analysis with results
    const updatedAnalysis = await db.updateAnalysis(createdAnalysis.id, {
      status: 'COMPLETED',
      score: 8.5,
      marketScore: 8.0,
      technicalScore: 9.0,
      businessScore: 8.5,
      results: {
        title: 'Example.com',
        features: ['feature1', 'feature2'],
        techStack: { frontend: 'React', backend: 'Node.js' }
      }
    });

    expect(updatedAnalysis.status).toBe('COMPLETED');
    expect(updatedAnalysis.score).toBe(8.5);

    // Verify saved in database
    const savedAnalysis = await db.getAnalysis(createdAnalysis.id);

    expect(savedAnalysis).toBeDefined();
    expect(savedAnalysis?.url).toBe('https://example.com');
    expect(savedAnalysis?.userId).toBe(user.id);
    expect(savedAnalysis?.score).toBe(8.5);
  });

  test('should use cache for repeat analyses', async () => {
    const url = 'https://example.com';
    const mockAnalysis = {
      url,
      score: 8.5,
      status: 'COMPLETED',
      results: { features: ['feature1'] }
    };

    // First request - cache miss
    expect(await cache.getCachedAnalysis(url)).toBeNull();

    // Cache the analysis
    await cache.setCachedAnalysis(url, mockAnalysis);
    
    // Second request - cache hit
    const cached = await cache.getCachedAnalysis(url);
    expect(cached).toEqual(mockAnalysis);
  });

  test('should handle concurrent database operations', async () => {
    const urls = Array(5).fill(null).map((_, i) => 
      `https://example${i}.com`
    );

    const createPromises = urls.map(url => 
      db.createAnalysis({ url })
    );

    const results = await Promise.all(createPromises);

    expect(results).toHaveLength(urls.length);
    results.forEach((result, i) => {
      expect(result.url).toBe(urls[i]);
      expect(result.status).toBe('PENDING');
    });

    // Update all analyses concurrently
    const updatePromises = results.map(analysis =>
      db.updateAnalysis(analysis.id, {
        status: 'COMPLETED',
        score: 8.5 
      })
    );

    const updatedResults = await Promise.all(updatePromises);
    
    updatedResults.forEach(result => {
      expect(result.status).toBe('COMPLETED');
      expect(result.score).toBe(8.5);
    });
  });

  test('should track metrics and handle errors', async () => {
    const infoSpy = jest.spyOn(monitoring, 'info');
    const errorSpy = jest.spyOn(monitoring, 'error');
    const metricSpy = jest.spyOn(monitoring, 'trackMetric');

    // Successful operation
    await db.createAnalysis({
      url: 'https://example.com'
    });

    expect(infoSpy).toHaveBeenCalled();
    expect(metricSpy).toHaveBeenCalled();

    // Failed operation - invalid ID
    await expect(db.updateAnalysis('invalid-id', {
      status: 'COMPLETED'
    })).rejects.toThrow();

    expect(errorSpy).toHaveBeenCalled();
  });
});
});
