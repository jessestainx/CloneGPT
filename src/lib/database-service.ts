import { PrismaClient } from '@prisma/client';
import { MonitoringService } from '../types/monitoring';
import { createConfigService } from './config-service';

export class DatabaseService {
  private prisma: PrismaClient;
  private monitoring: MonitoringService;
  private config = createConfigService(this.monitoring);

  constructor(monitoring: MonitoringService) {
    this.monitoring = monitoring;
    this.prisma = new PrismaClient({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'info' },
        { emit: 'event', level: 'warn' },
      ],
    });

    // Log database events
    this.prisma.$on('query', (e: any) => {
      this.monitoring.info('Database query', {
        query: e.query,
        params: e.params,
        duration: e.duration
      });
    });

    this.prisma.$on('error', (e: any) => {
      this.monitoring.error('Database error', e);
    });
  }

  // Analysis Methods
  async createAnalysis(data: {
    url: string;
    userId?: string;
  }) {
    try {
      return await this.prisma.analysis.create({
        data: {
          url: data.url,
          userId: data.userId,
          score: 0,
          category: 'web',
          painPoints: [],
          opportunities: [],
          recommendations: [],
          cloneStrategy: {},
          complexity: 0,
          status: 'PENDING',
          title: data.url,
          techStack: {}
        }
      });
    } catch (error) {
      this.monitoring.error('Failed to create analysis:', error);
      throw error;
    }
  }

  async updateAnalysis(id: string, data: {
    status?: string;
    score?: number;
    marketScore?: number;
    technicalScore?: number;
    businessScore?: number;
    results?: any;
    error?: string;
  }) {
    try {
      return await this.prisma.analysis.update({
        where: { id },
        data: {
          ...data,
          updatedAt: new Date()
        }
      });
    } catch (error) {
      this.monitoring.error('Failed to update analysis:', error);
      throw error;
    }
  }

  async getAnalysis(id: string) {
    try {
      return await this.prisma.analysis.findUnique({
        where: { id },
        include: {
          user: true
        }
      });
    } catch (error) {
      this.monitoring.error('Failed to get analysis:', error);
      throw error;
    }
  }

  async getUserAnalyses(userId: string) {
    try {
      return await this.prisma.analysis.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' }
      });
    } catch (error) {
      this.monitoring.error('Failed to get user analyses:', error);
      throw error;
    }
  }

  // User Methods
  async getUser(id: string) {
    try {
      return await this.prisma.user.findUnique({
        where: { id },
        include: {
          subscriptions: true,
          analyses: {
            take: 5,
            orderBy: { createdAt: 'desc' }
          }
        }
      });
    } catch (error) {
      this.monitoring.error('Failed to get user:', error);
      throw error;
    }
  }

  async disconnect() {
    await this.prisma.$disconnect();
  }
}

let dbInstance: DatabaseService | null = null;

export function createDatabaseService(monitoring: MonitoringService): DatabaseService {
  if (!dbInstance) {
    dbInstance = new DatabaseService(monitoring);
  }
  return dbInstance;
}
