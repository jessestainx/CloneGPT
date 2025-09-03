import { prisma } from '../database';
import { DatabaseUtils } from '../database';
import type { 
  User, 
  Project, 
  Deployment, 
  Subscription,
  ProjectStatus,
  DeploymentStatus,
  SubscriptionStatus 
} from '@prisma/client';

// Base repository class with common operations
abstract class BaseRepository<T> {
  protected model: any;

  constructor(model: any) {
    this.model = model;
  }

  async findById(id: string): Promise<T | null> {
    return this.model.findUnique({ where: { id } });
  }

  async findMany(options: any = {}): Promise<T[]> {
    return this.model.findMany(options);
  }

  async create(data: any): Promise<T> {
    return this.model.create({ data });
  }

  async update(id: string, data: any): Promise<T> {
    return this.model.update({
      where: { id },
      data: { ...data, updatedAt: new Date() }
    });
  }

  async delete(id: string): Promise<T> {
    return this.model.delete({ where: { id } });
  }

  async count(where: any = {}): Promise<number> {
    return this.model.count({ where });
  }

  async exists(where: any): Promise<boolean> {
    const count = await this.model.count({ where });
    return count > 0;
  }
}

// User Repository
export class UserRepository extends BaseRepository<User> {
  constructor() {
    super(prisma.user);
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.model.findUnique({
      where: { email },
      include: {
        subscriptions: true,
        projects: {
          orderBy: { createdAt: 'desc' },
          take: 5
        }
      }
    });
  }

  async findByStripeCustomerId(stripeCustomerId: string): Promise<User | null> {
    return this.model.findUnique({
      where: { stripeCustomerId }
    });
  }

  async updateIntegrationTokens(userId: string, tokens: {
    githubToken?: string;
    githubUsername?: string;
    vercelToken?: string;
  }): Promise<User> {
    return this.update(userId, tokens);
  }

  async getUserStats(userId: string) {
    const [user, projectCount, deploymentCount] = await Promise.all([
      this.findById(userId),
      prisma.project.count({ where: { userId } }),
      prisma.deployment.count({
        where: { project: { userId } }
      })
    ]);

    return {
      user,
      stats: {
        projects: projectCount,
        deployments: deploymentCount
      }
    };
  }

  async searchUsers(searchTerm: string, page = 1, limit = 10) {
    const searchQuery = DatabaseUtils.buildSearchQuery(searchTerm, ['name', 'email']);
    const pagination = DatabaseUtils.getPaginationParams(page, limit);

    const [users, total] = await Promise.all([
      this.model.findMany({
        where: searchQuery,
        ...pagination,
        orderBy: { createdAt: 'desc' }
      }),
      this.model.count({ where: searchQuery })
    ]);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }
}

// Project Repository
export class ProjectRepository extends BaseRepository<Project> {
  constructor() {
    super(prisma.project);
  }

  async findByUserId(userId: string, options: {
    page?: number;
    limit?: number;
    status?: ProjectStatus;
  } = {}): Promise<{ projects: Project[]; total: number }> {
    const { page = 1, limit = 10, status } = options;
    const pagination = DatabaseUtils.getPaginationParams(page, limit);

    const where: any = { userId };
    if (status) where.status = status;

    const [projects, total] = await Promise.all([
      this.model.findMany({
        where,
        include: {
          deployments: {
            orderBy: { createdAt: 'desc' },
            take: 1
          }
        },
        orderBy: { createdAt: 'desc' },
        ...pagination
      }),
      this.model.count({ where })
    ]);

    return { projects, total };
  }

  async findByGithubRepo(githubRepo: string): Promise<Project | null> {
    return this.model.findFirst({
      where: { githubRepo },
      include: {
        user: true,
        deployments: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });
  }

  async updateStatus(id: string, status: ProjectStatus): Promise<Project> {
    return this.update(id, { status });
  }

  async updateGithubInfo(id: string, githubRepo: string, githubRepoId?: string): Promise<Project> {
    return this.update(id, { githubRepo, githubRepoId });
  }

  async updateVercelInfo(id: string, vercelUrl: string, vercelProjectId?: string): Promise<Project> {
    return this.update(id, { vercelUrl, vercelProjectId });
  }

  async getProjectWithFullDetails(id: string): Promise<Project | null> {
    return this.model.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true
          }
        },
        deployments: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });
  }

  async getProjectsByStatus(status: ProjectStatus): Promise<Project[]> {
    return this.model.findMany({
      where: { status },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }
}

// Deployment Repository
export class DeploymentRepository extends BaseRepository<Deployment> {
  constructor() {
    super(prisma.deployment);
  }

  async findByProjectId(projectId: string): Promise<Deployment[]> {
    return this.model.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findByVercelId(vercelId: string): Promise<Deployment | null> {
    return this.model.findFirst({
      where: { vercelId },
      include: {
        project: {
          include: {
            user: true
          }
        }
      }
    });
  }

  async updateStatus(id: string, status: DeploymentStatus, logs?: string): Promise<Deployment> {
    const updateData: any = { status };
    
    if (logs) updateData.logs = logs;
    
    if (status === 'READY') {
      updateData.completedAt = new Date();
    } else if (status === 'BUILDING') {
      updateData.startedAt = new Date();
    }

    return this.update(id, updateData);
  }

  async getLatestDeployment(projectId: string): Promise<Deployment | null> {
    return this.model.findFirst({
      where: { projectId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getDeploymentStats(projectId?: string) {
    const where = projectId ? { projectId } : {};

    const [total, successful, failed, pending] = await Promise.all([
      this.model.count({ where }),
      this.model.count({ where: { ...where, status: 'READY' } }),
      this.model.count({ where: { ...where, status: 'ERROR' } }),
      this.model.count({ where: { ...where, status: { in: ['PENDING', 'BUILDING'] } } })
    ]);

    return {
      total,
      successful,
      failed,
      pending,
      successRate: total > 0 ? (successful / total) * 100 : 0
    };
  }
}

// Subscription Repository
export class SubscriptionRepository extends BaseRepository<Subscription> {
  constructor() {
    super(prisma.subscription);
  }

  async findByUserId(userId: string): Promise<Subscription | null> {
    return this.model.findUnique({
      where: { userId }
    });
  }

  async findByStripeSubscriptionId(stripeSubscriptionId: string): Promise<Subscription | null> {
    return this.model.findUnique({
      where: { stripeSubscriptionId },
      include: {
        user: true
      }
    });
  }

  async updateStatus(userId: string, status: SubscriptionStatus): Promise<Subscription> {
    return this.model.update({
      where: { userId },
      data: { status, updatedAt: new Date() }
    });
  }

  async updateStripeInfo(userId: string, data: {
    stripeSubscriptionId?: string;
    stripeCustomerId?: string;
    stripePriceId?: string;
    currentPeriodStart?: Date;
    currentPeriodEnd?: Date;
  }): Promise<Subscription> {
    return this.model.update({
      where: { userId },
      data: { ...data, updatedAt: new Date() }
    });
  }

  async getActiveSubscriptions(): Promise<Subscription[]> {
    return this.model.findMany({
      where: {
        status: 'ACTIVE'
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });
  }

  async getExpiringSubscriptions(days = 7): Promise<Subscription[]> {
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + days);

    return this.model.findMany({
      where: {
        status: 'ACTIVE',
        currentPeriodEnd: {
          lte: expirationDate
        }
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });
  }

  async getSubscriptionStats() {
    const [total, active, cancelled, pastDue] = await Promise.all([
      this.model.count(),
      this.model.count({ where: { status: 'ACTIVE' } }),
      this.model.count({ where: { status: 'CANCELLED' } }),
      this.model.count({ where: { status: 'PAST_DUE' } })
    ]);

    return {
      total,
      active,
      cancelled,
      pastDue,
      churnRate: total > 0 ? (cancelled / total) * 100 : 0
    };
  }
}

// Integration Repository
export class IntegrationRepository extends BaseRepository<any> {
  constructor() {
    super(prisma.integration);
  }

  async findByProvider(provider: string): Promise<any | null> {
    return this.model.findUnique({
      where: { provider }
    });
  }

  async updateStatus(provider: string, status: string, error?: string): Promise<any> {
    return this.model.update({
      where: { provider },
      data: {
        status,
        lastChecked: new Date(),
        lastError: error,
        updatedAt: new Date()
      }
    });
  }

  async incrementUsage(provider: string, isError = false): Promise<void> {
    await this.model.update({
      where: { provider },
      data: {
        requestCount: { increment: 1 },
        ...(isError && { errorCount: { increment: 1 } }),
        updatedAt: new Date()
      }
    });
  }

  async getIntegrationHealth() {
    const integrations = await this.model.findMany({
      select: {
        provider: true,
        status: true,
        enabled: true,
        requestCount: true,
        errorCount: true,
        lastChecked: true,
        lastError: true
      }
    });

    return integrations.map((integration: any) => ({
      ...integration,
      errorRate: integration.requestCount > 0 
        ? (integration.errorCount / integration.requestCount) * 100 
        : 0
    }));
  }
}

// Export repository instances
export const userRepository = new UserRepository();
export const projectRepository = new ProjectRepository();
export const deploymentRepository = new DeploymentRepository();
export const subscriptionRepository = new SubscriptionRepository();
export const integrationRepository = new IntegrationRepository();