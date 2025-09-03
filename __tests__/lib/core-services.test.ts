import { describe, expect, test, beforeAll, afterAll, jest, beforeEach } from '@jest/globals';
import { createMonitoringService } from '../../src/lib/monitoring-service';
import { DatabaseService } from '../../src/lib/database-service';
import { CacheService } from '../../src/lib/cache-service'; 
import { createConfigService } from '../../src/lib/config-service';
import { MonitoringService } from '../../src/types/monitoring';

interface Analysis {
  id: string;
  userId: string | null;
  url: string;
  title: string | null;
  score: number;
  marketScore: number | null;
  technicalScore: number | null;
  businessScore: number | null;
  category: string;
  painPoints: string[];
  opportunities: string[];
  recommendations: string[];
  cloneStrategy: Record<string, any>;
  marketSize: string | null;
  complexity: number;
  timeToMarket: string | null;
  financialProjections: Record<string, any> | null;
  techStack: Record<string, any> | null;
  codeGenerated: boolean;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

// Test data
const mockAnalysis: Analysis = {
  id: '1',
  url: 'test',
  userId: 'test',
  title: 'Test App',
  score: 8.5,
  marketScore: 8.0,
  technicalScore: 9.0,
  businessScore: 8.5,
  category: 'web',
  painPoints: ['p1', 'p2'],
  opportunities: ['o1', 'o2'],
  recommendations: ['r1', 'r2'],
  cloneStrategy: {strategy: 'test'},
  marketSize: '1B',
  complexity: 3,
  timeToMarket: '3 months',
  financialProjections: {projections: 'test'},
  techStack: {stack: 'test'},
  codeGenerated: false,
  status: 'PENDING',
  createdAt: new Date(),
  updatedAt: new Date()
};

// Prisma mock is now in jest.setup.js

// Redis mocks are now in jest.setup.js

describe('CloneGPT Core Services', () => {
  let monitoring: MonitoringService;
  let db: DatabaseService;
  let cache: CacheService;

  beforeAll(() => {
    monitoring = createMonitoringService();
    db = new DatabaseService(monitoring);
    cache = new CacheService();
  });

  afterAll(async () => {
    await db.disconnect();
  });

  describe('Analysis Service', () => {
    test('should create a new analysis', async () => {
      const url = 'https://example.com';
      const userId = 'test-user';

      const analysis = await db.createAnalysis({
        url,
        userId
      });

      expect(analysis).toBeDefined();
      expect(analysis.url).toBe(url);
      expect(analysis.userId).toBe(userId);
      expect(analysis.status).toBe('PENDING');
    });

    test('should update analysis status', async () => {
      const analysisId = 'test-id';
      const data = {
        status: 'COMPLETED' as const,
        score: 8.5,
        results: { foo: 'bar' }
      };

      const result = await db.updateAnalysis(analysisId, data);

      expect(result).toBeDefined();
      expect(result.status).toBe('COMPLETED');
    });

    test('should retrieve user analyses', async () => {
      const userId = 'test-user';
      const mockAnalyses = [{
        id: '1',
        userId,
        url: 'https://example1.com',
        title: 'Test Analysis 1',
        score: 8.5,
        marketScore: 8.0,
        technicalScore: 9.0,
        businessScore: 8.5,
        category: 'web',
        painPoints: ['p1', 'p2'],
        opportunities: ['o1', 'o2'],
        recommendations: ['r1', 'r2'],
        cloneStrategy: {strategy: 'test'},
        marketSize: '1B',
        complexity: 3,
        timeToMarket: '3 months',
        financialProjections: {projections: 'test'},
        techStack: {stack: 'test'},
        codeGenerated: false,
        status: 'COMPLETED',
        createdAt: new Date(),
        updatedAt: new Date()
      }];
      
      const analyses = await db.getUserAnalyses(userId);

      expect(analyses).toBeDefined();
      expect(Array.isArray(analyses)).toBe(true);
      if (analyses.length > 0) {
        expect(analyses[0]).toHaveProperty('userId');
        expect(analyses[0]).toHaveProperty('url');
      }
    });
  });

  describe('Cache Service', () => {
    test('should cache and retrieve analysis results', async () => {
      const targetUrl = 'https://example.com';
      const mockResult = { score: 8.5, features: [] };

      // Cache miss
      jest.spyOn(cache['redis'], 'get')
        .mockResolvedValueOnce(null);
        
      const cached = await cache.getCachedAnalysis(targetUrl);
      expect(cached).toBeNull();

      // Cache hit
      await cache.setCachedAnalysis(targetUrl, mockResult);
      expect(cache['redis'].setex).toHaveBeenCalledWith(
        `analysis:${targetUrl}`,
        24 * 3600,
        JSON.stringify(mockResult)
      );
    });

    test('should handle cache errors gracefully', async () => {
      const url = 'https://example.com';
      
      jest.spyOn(cache['redis'], 'get')
        .mockRejectedValueOnce(new Error('Redis error'));
      
      const result = await cache.getCachedAnalysis(url);
      expect(result).toBeNull();
    });

    test('should invalidate cache by pattern', async () => {
      const pattern = 'analysis:*';
      const mockKeys = ['analysis:1', 'analysis:2'];

      jest.spyOn(cache['redis'], 'keys')
        .mockResolvedValueOnce(mockKeys);
      
      await cache.invalidate(pattern);

      expect(cache['redis'].keys).toHaveBeenCalledWith(pattern);
      expect(cache['redis'].del).toHaveBeenCalledWith(...mockKeys);
    });
  });

  describe('Monitoring Service', () => {
    test('should log messages with correct level', () => {
      const infoSpy = jest.spyOn(console, 'log');
      const errorSpy = jest.spyOn(console, 'error');

      monitoring.info('Test message');
      expect(infoSpy).toHaveBeenCalledWith('[INFO] Test message', '');

      monitoring.error('Error message');
      expect(errorSpy).toHaveBeenCalledWith('[ERROR] Error message', '');

      infoSpy.mockRestore();
      errorSpy.mockRestore();
    });

    test('should track metrics', () => {
      const spy = jest.spyOn(console, 'log');

      monitoring.trackMetric('test_metric', 42, { tag: 'value' });
      expect(spy).toHaveBeenCalledWith('[METRIC] test_metric: 42', { tag: 'value' });

      spy.mockRestore();
    });

    test('should measure performance', async () => {
      const spy = jest.spyOn(monitoring, 'trackMetric');
      const mockFunction = async () => 'result';

      const result = await monitoring.measurePerformance('test_op', mockFunction);

      expect(result).toBe('result');
      expect(spy).toHaveBeenCalledWith('test_op_duration', expect.any(Number));
    });
  });
});
