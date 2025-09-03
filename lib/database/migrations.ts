#!/usr/bin/env node

/**
 * Database Migration System for CloneGPT
 * 
 * This comprehensive migration system handles:
 * - Schema migrations
 * - Data seeding
 * - Database backups and restores
 * - Health checks and statistics
 */

import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';

// Initialize Prisma client
const prisma = new PrismaClient();

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
} as const;

function colorize(text: string, color: keyof typeof colors): string {
  return `${colors[color]}${text}${colors.reset}`;
}

// Migration interface
interface Migration {
  id: string;
  name: string;
  description: string;
  up: () => Promise<void>;
  down?: () => Promise<void>;
  checksum?: string;
}

// Backup interface
interface BackupData {
  timestamp: string;
  version: string;
  checksum: string;
  data: Record<string, any[]>;
  metadata: {
    totalRecords: number;
    tables: string[];
    size: number;
  };
}

class MigrationSystem {
  private backupDir: string;
  private migrationsDir: string;

  constructor() {
    this.backupDir = path.join(process.cwd(), 'backups');
    this.migrationsDir = path.join(process.cwd(), 'lib', 'database', 'migrations');
    this.ensureDirectories();
  }

  private ensureDirectories(): void {
    [this.backupDir, this.migrationsDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });
  }

  private getTimestamp(): string {
    return new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').split('.')[0];
  }

  private calculateChecksum(data: any): string {
    return createHash('sha256').update(JSON.stringify(data)).digest('hex').substring(0, 16);
  }

  // Migration Management
  async runMigrations(): Promise<void> {
    console.log(colorize('\n🔄 Running database migrations...', 'cyan'));

    try {
      // First, ensure Prisma client is generated
      console.log(colorize('📦 Generating Prisma client...', 'blue'));
      execSync('npx prisma generate', { stdio: 'inherit' });

      // Push schema changes
      console.log(colorize('📊 Pushing schema changes...', 'blue'));
      execSync('npx prisma db push', { stdio: 'inherit' });

      // Run custom migrations
      await this.runCustomMigrations();

      console.log(colorize('✅ All migrations completed successfully!', 'green'));
    } catch (error) {
      console.error(colorize('❌ Migration failed:', 'red'), error);
      throw error;
    }
  }

  private async runCustomMigrations(): Promise<void> {
    const migrations = this.getCustomMigrations();
    
    if (migrations.length === 0) {
      console.log(colorize('📝 No custom migrations found', 'yellow'));
      return;
    }

    console.log(colorize(`📝 Running ${migrations.length} custom migrations...`, 'blue'));

    for (const migration of migrations) {
      try {
        console.log(colorize(`  🔄 ${migration.name}...`, 'blue'));
        await migration.up();
        console.log(colorize(`  ✅ ${migration.name} completed`, 'green'));
      } catch (error) {
        console.error(colorize(`  ❌ ${migration.name} failed:`, 'red'), error);
        throw error;
      }
    }
  }

  private getCustomMigrations(): Migration[] {
    return [
      {
        id: '001',
        name: 'Create indexes for performance',
        description: 'Add database indexes for better query performance',
        up: async () => {
          // Add custom indexes that aren't in Prisma schema
          await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS idx_analyses_score ON "analyses"(score DESC);`;
          await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS idx_projects_status_created ON "projects"(status, "createdAt" DESC);`;
          await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS idx_subscriptions_status_period ON "subscriptions"(status, "currentPeriodEnd");`;
          await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS idx_webhook_events_processed ON "webhook_events"(processed, "createdAt");`;
        }
      },
      {
        id: '002',
        name: 'Setup full-text search',
        description: 'Configure full-text search capabilities',
        up: async () => {
          // Add full-text search indexes for PostgreSQL
          try {
            await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS idx_analyses_search ON "analyses" USING gin(to_tsvector('english', title || ' ' || COALESCE(url, '')));`;
            await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS idx_projects_search ON "projects" USING gin(to_tsvector('english', name || ' ' || COALESCE(description, '')));`;
          } catch (error) {
            // Fallback for non-PostgreSQL databases
            console.log(colorize('    ⚠️  Full-text search not available for this database type', 'yellow'));
          }
        }
      },
      {
        id: '003',
        name: 'Create database functions',
        description: 'Add utility functions for common operations',
        up: async () => {
          try {
            // Create a function to calculate user statistics
            await prisma.$executeRaw`
              CREATE OR REPLACE FUNCTION get_user_stats(user_id TEXT)
              RETURNS JSON AS $$
              DECLARE
                result JSON;
              BEGIN
                SELECT json_build_object(
                  'totalProjects', (SELECT COUNT(*) FROM projects WHERE "userId" = user_id),
                  'totalAnalyses', (SELECT COUNT(*) FROM analyses WHERE "userId" = user_id),
                  'activeSubscription', (SELECT COUNT(*) FROM subscriptions WHERE "userId" = user_id AND status = 'ACTIVE'),
                  'lastActivity', (SELECT MAX("updatedAt") FROM projects WHERE "userId" = user_id)
                ) INTO result;
                RETURN result;
              END;
              $$ LANGUAGE plpgsql;
            `;
          } catch (error) {
            console.log(colorize('    ⚠️  Database functions not supported for this database type', 'yellow'));
          }
        }
      }
    ];
  }

  // Data Seeding
  async seedInitialData(): Promise<void> {
    console.log(colorize('\n🌱 Seeding initial data...', 'cyan'));

    try {
      await this.seedIntegrations();
      await this.seedFeatureFlags();
      await this.seedSystemMetrics();
      
      console.log(colorize('✅ Initial data seeded successfully!', 'green'));
    } catch (error) {
      console.error(colorize('❌ Seeding failed:', 'red'), error);
      throw error;
    }
  }

  async seedTestData(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      console.log(colorize('⚠️  Skipping test data in production environment', 'yellow'));
      return;
    }

    console.log(colorize('\n🧪 Seeding test data...', 'cyan'));

    try {
      await this.seedDemoUser();
      await this.seedTestProjects();
      await this.seedTestAnalyses();
      
      console.log(colorize('✅ Test data seeded successfully!', 'green'));
    } catch (error) {
      console.error(colorize('❌ Test data seeding failed:', 'red'), error);
      throw error;
    }
  }

  private async seedIntegrations(): Promise<void> {
    console.log(colorize('🔌 Seeding integrations...', 'blue'));

    const integrations = [
      {
        provider: 'OPENAI' as const,
        name: 'OpenAI',
        description: 'AI-powered code generation and analysis',
        enabled: true,
        status: 'disconnected'
      },
      {
        provider: 'STRIPE' as const,
        name: 'Stripe',
        description: 'Payment processing and subscription management',
        enabled: true,
        status: 'disconnected'
      },
      {
        provider: 'GITHUB' as const,
        name: 'GitHub',
        description: 'Repository creation and code management',
        enabled: true,
        status: 'disconnected'
      },
      {
        provider: 'VERCEL' as const,
        name: 'Vercel',
        description: 'Automated deployment and hosting',
        enabled: true,
        status: 'disconnected'
      },
      {
        provider: 'RESEND' as const,
        name: 'Resend',
        description: 'Email delivery service',
        enabled: true,
        status: 'disconnected'
      },
      {
        provider: 'SENTRY' as const,
        name: 'Sentry',
        description: 'Error monitoring and performance tracking',
        enabled: false,
        status: 'disconnected'
      },
      {
        provider: 'VERCEL_ANALYTICS' as const,
        name: 'Vercel Analytics',
        description: 'Web analytics and performance monitoring',
        enabled: true,
        status: 'disconnected'
      }
    ];

    for (const integration of integrations) {
      await prisma.integration.upsert({
        where: { provider: integration.provider },
        update: {},
        create: integration
      });
      console.log(colorize(`  ✅ ${integration.name}`, 'green'));
    }
  }

  private async seedFeatureFlags(): Promise<void> {
    console.log(colorize('🎛️  Seeding feature flags...', 'blue'));

    const featureFlags = [
      {
        name: 'enable_ai_analysis',
        description: 'Enable AI-powered application analysis',
        enabled: true,
        rollout: 100,
        config: { maxAnalysesPerDay: 50 }
      },
      {
        name: 'enable_code_generation',
        description: 'Enable automated code generation',
        enabled: true,
        rollout: 100,
        config: { maxFilesPerProject: 50 }
      },
      {
        name: 'enable_auto_deployment',
        description: 'Enable automatic deployment to Vercel',
        enabled: true,
        rollout: 75,
        config: { maxDeploymentsPerDay: 10 }
      },
      {
        name: 'enable_github_integration',
        description: 'Enable GitHub repository creation',
        enabled: true,
        rollout: 90,
        config: { maxReposPerUser: 20 }
      },
      {
        name: 'enable_advanced_analytics',
        description: 'Enable advanced analytics and monitoring',
        enabled: false,
        rollout: 0,
        config: { retentionDays: 90 }
      },
      {
        name: 'enable_email_notifications',
        description: 'Enable email notifications',
        enabled: true,
        rollout: 100,
        config: { maxEmailsPerDay: 20 }
      },
      {
        name: 'enable_webhook_processing',
        description: 'Enable webhook event processing',
        enabled: true,
        rollout: 100,
        config: { maxRetries: 3 }
      },
      {
        name: 'enable_rate_limiting',
        description: 'Enable API rate limiting',
        enabled: true,
        rollout: 100,
        config: { requestsPerMinute: 60 }
      }
    ];

    for (const flag of featureFlags) {
      await prisma.featureFlag.upsert({
        where: { name: flag.name },
        update: {},
        create: flag
      });
      console.log(colorize(`  ✅ ${flag.name}`, 'green'));
    }
  }

  private async seedSystemMetrics(): Promise<void> {
    console.log(colorize('📊 Seeding system metrics...', 'blue'));

    const baseMetrics = [
      { name: 'total_users', value: 0 },
      { name: 'total_projects', value: 0 },
      { name: 'total_analyses', value: 0 },
      { name: 'total_deployments', value: 0 },
      { name: 'active_subscriptions', value: 0 },
      { name: 'system_uptime', value: 0 },
      { name: 'api_requests_today', value: 0 },
      { name: 'error_rate', value: 0 }
    ];

    for (const metric of baseMetrics) {
      await prisma.systemMetric.create({
        data: {
          name: metric.name,
          value: metric.value,
          tags: { source: 'system', type: 'counter' }
        }
      });
    }

    console.log(colorize(`  ✅ Created ${baseMetrics.length} system metrics`, 'green'));
  }

  private async seedDemoUser(): Promise<void> {
    console.log(colorize('👤 Seeding demo user...', 'blue'));

    const demoUser = await prisma.user.upsert({
      where: { email: 'demo@clonegpt.com' },
      update: {},
      create: {
        email: 'demo@clonegpt.com',
        name: 'Demo User',
        role: 'admin',
        emailVerified: new Date(),
        preferences: {
          theme: 'light',
          notifications: true,
          language: 'en'
        }
      }
    });

    // Create demo subscription
    await prisma.subscription.upsert({
      where: { userId: demoUser.id },
      update: {},
      create: {
        userId: demoUser.id,
        plan: 'founder',
        status: 'ACTIVE',
        price: 29.00,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        stripeCustomerId: 'cus_demo_customer',
        stripeSubscriptionId: 'sub_demo_subscription'
      }
    });

    // Create demo API key
    const demoApiKey = 'demo_key_' + this.calculateChecksum('demo');
    await prisma.apiKey.upsert({
      where: { 
        key: demoApiKey
      },
      update: {},
      create: {
        userId: demoUser.id,
        name: 'Demo API Key',
        key: demoApiKey,
        keyPreview: 'demo_key_****',
        status: 'ACTIVE',
        permissions: { 
          scopes: ['read', 'write'],
          rateLimit: 1000
        }
      }
    });

    console.log(colorize('  ✅ Demo user created: demo@clonegpt.com', 'green'));
  }

  private async seedTestProjects(): Promise<void> {
    console.log(colorize('📁 Seeding test projects...', 'blue'));

    const demoUser = await prisma.user.findUnique({
      where: { email: 'demo@clonegpt.com' }
    });

    if (!demoUser) return;

    const testProjects = [
      {
        name: 'E-commerce Platform',
        description: 'A modern e-commerce platform with AI recommendations',
        status: 'DEPLOYED' as const,
        githubRepo: 'https://github.com/demo/ecommerce-platform',
        vercelUrl: 'https://ecommerce-platform-demo.vercel.app'
      },
      {
        name: 'Social Media Dashboard',
        description: 'Analytics dashboard for social media management',
        status: 'CODE_GENERATED' as const,
        githubRepo: 'https://github.com/demo/social-dashboard'
      },
      {
        name: 'Task Management App',
        description: 'Collaborative task management with real-time updates',
        status: 'ANALYZING' as const
      }
    ];

    for (const project of testProjects) {
      const existingProject = await prisma.project.findFirst({
        where: {
          userId: demoUser.id,
          name: project.name
        }
      });

      if (!existingProject) {
        await prisma.project.create({
          data: {
            ...project,
            userId: demoUser.id,
            analysis: {
              score: Math.random() * 100,
              features: ['Authentication', 'Database', 'API', 'UI'],
              techStack: ['Next.js', 'TypeScript', 'PostgreSQL', 'Tailwind CSS'],
              marketAnalysis: {
                targetAudience: ['Small businesses', 'Freelancers'],
                competitors: ['Existing Solution 1', 'Existing Solution 2'],
                marketSize: '$2.5B'
              }
            }
          }
        });
      }
    }

    console.log(colorize(`  ✅ Created ${testProjects.length} test projects`, 'green'));
  }

  private async seedTestAnalyses(): Promise<void> {
    console.log(colorize('🔍 Seeding test analyses...', 'blue'));

    const demoUser = await prisma.user.findUnique({
      where: { email: 'demo@clonegpt.com' }
    });

    if (!demoUser) return;

    const testAnalyses = [
      {
        url: 'https://calendly.com',
        title: 'Calendly',
        score: 8.5,
        marketScore: 9.0,
        technicalScore: 8.0,
        businessScore: 8.5,
        category: 'scheduling'
      },
      {
        url: 'https://notion.so',
        title: 'Notion',
        score: 7.8,
        marketScore: 8.5,
        technicalScore: 7.0,
        businessScore: 8.0,
        category: 'productivity'
      },
      {
        url: 'https://stripe.com',
        title: 'Stripe',
        score: 9.2,
        marketScore: 9.5,
        technicalScore: 9.0,
        businessScore: 9.0,
        category: 'fintech'
      }
    ];

    for (const analysis of testAnalyses) {
      await prisma.analysis.create({
        data: {
          ...analysis,
          userId: demoUser.id,
          painPoints: [
            'Complex user interface',
            'High pricing for small businesses',
            'Limited customization options'
          ],
          opportunities: [
            'Simplified onboarding',
            'More affordable pricing',
            'Better mobile experience'
          ],
          recommendations: [
            'Focus on core features',
            'Implement freemium model',
            'Optimize for mobile'
          ],
          cloneStrategy: {
            name: `Simple${analysis.title}`,
            positioning: `The simple, affordable alternative to ${analysis.title}`,
            pricing: '50-70% cheaper',
            features: ['Core functionality', 'Simple UI', 'Mobile-first']
          },
          marketSize: '$2.5B',
          complexity: Math.floor(Math.random() * 5) + 5,
          timeToMarket: '8-12 weeks',
          financialProjections: {
            developmentCost: '$25,000',
            monthlyRevenue: '$10,000',
            breakEven: '6 months',
            roi: '400%'
          },
          techStack: {
            frontend: 'Next.js + TypeScript',
            backend: 'Node.js + PostgreSQL',
            deployment: 'Vercel'
          }
        }
      });
    }

    console.log(colorize(`  ✅ Created ${testAnalyses.length} test analyses`, 'green'));
  }

  // Backup and Restore
  async createBackup(compress: boolean = false): Promise<string> {
    console.log(colorize('\n💾 Creating database backup...', 'cyan'));

    try {
      const timestamp = this.getTimestamp();
      const filename = `backup_${timestamp}.json`;
      const filepath = path.join(this.backupDir, filename);

      // Collect all data
      const backup: BackupData = {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        checksum: '',
        data: {},
        metadata: {
          totalRecords: 0,
          tables: [],
          size: 0
        }
      };

      const tables = [
        'user', 'project', 'deployment', 'subscription', 
        'analysis', 'codeGeneration', 'integration', 
        'featureFlag', 'apiKey', 'webhookEvent', 
        'systemMetric', 'errorLog', 'auditLog'
      ];

      for (const table of tables) {
        try {
          const data = await (prisma as any)[table].findMany();
          backup.data[table] = data;
          backup.metadata.totalRecords += data.length;
          backup.metadata.tables.push(table);
          console.log(colorize(`  ✅ Exported ${table}: ${data.length} records`, 'green'));
        } catch (error) {
          console.log(colorize(`  ⚠️  Could not export ${table}: ${error}`, 'yellow'));
        }
      }

      // Calculate checksum
      backup.checksum = this.calculateChecksum(backup.data);

      // Write backup file
      const backupContent = JSON.stringify(backup, null, 2);
      fs.writeFileSync(filepath, backupContent);
      backup.metadata.size = fs.statSync(filepath).size;

      // Compress if requested
      let finalPath = filepath;
      if (compress) {
        try {
          execSync(`gzip "${filepath}"`, { stdio: 'pipe' });
          finalPath = filepath + '.gz';
          console.log(colorize('🗜️  Backup compressed', 'blue'));
        } catch (error) {
          console.log(colorize('⚠️  Compression failed, keeping uncompressed', 'yellow'));
        }
      }

      const finalSize = this.formatFileSize(fs.statSync(finalPath).size);
      
      console.log(colorize('✅ Backup created successfully!', 'green'));
      console.log(colorize(`📁 Location: ${finalPath}`, 'blue'));
      console.log(colorize(`📏 Size: ${finalSize}`, 'blue'));
      console.log(colorize(`📊 Records: ${backup.metadata.totalRecords}`, 'blue'));

      return finalPath;
    } catch (error) {
      console.error(colorize('❌ Backup failed:', 'red'), error);
      throw error;
    }
  }

  async restoreBackup(backupPath: string): Promise<void> {
    console.log(colorize(`\n🔄 Restoring backup from: ${backupPath}`, 'cyan'));

    try {
      if (!fs.existsSync(backupPath)) {
        throw new Error(`Backup file not found: ${backupPath}`);
      }

      // Read backup file
      let backupContent: string;
      if (backupPath.endsWith('.gz')) {
        execSync(`gunzip -c "${backupPath}"`, { stdio: 'pipe' });
        backupContent = execSync(`gunzip -c "${backupPath}"`, { encoding: 'utf8' });
      } else {
        backupContent = fs.readFileSync(backupPath, 'utf8');
      }

      const backup: BackupData = JSON.parse(backupContent);

      // Verify checksum
      const calculatedChecksum = this.calculateChecksum(backup.data);
      if (backup.checksum !== calculatedChecksum) {
        console.log(colorize('⚠️  Backup checksum mismatch - proceeding with caution', 'yellow'));
      }

      console.log(colorize(`📊 Backup info:`, 'blue'));
      console.log(colorize(`  • Created: ${backup.timestamp}`, 'blue'));
      console.log(colorize(`  • Version: ${backup.version}`, 'blue'));
      console.log(colorize(`  • Tables: ${backup.metadata.tables.length}`, 'blue'));
      console.log(colorize(`  • Records: ${backup.metadata.totalRecords}`, 'blue'));

      // Clear existing data (in transaction)
      await prisma.$transaction(async (tx) => {
        console.log(colorize('🗑️  Clearing existing data...', 'blue'));
        
        // Delete in reverse dependency order
        const deleteOrder = [
          'auditLog', 'errorLog', 'systemMetric', 'webhookEvent',
          'apiKey', 'codeGeneration', 'deployment', 'analysis',
          'subscription', 'project', 'user', 'featureFlag', 'integration'
        ];

        for (const table of deleteOrder) {
          try {
            await (tx as any)[table].deleteMany({});
            console.log(colorize(`  ✅ Cleared ${table}`, 'green'));
          } catch (error) {
            console.log(colorize(`  ⚠️  Could not clear ${table}: ${error}`, 'yellow'));
          }
        }

        // Restore data
        console.log(colorize('📥 Restoring data...', 'blue'));
        
        for (const [table, records] of Object.entries(backup.data)) {
          if (records.length === 0) continue;

          try {
            await (tx as any)[table].createMany({
              data: records,
              skipDuplicates: true
            });
            console.log(colorize(`  ✅ Restored ${table}: ${records.length} records`, 'green'));
          } catch (error) {
            console.log(colorize(`  ❌ Failed to restore ${table}: ${error}`, 'red'));
          }
        }
      });

      console.log(colorize('✅ Backup restored successfully!', 'green'));
    } catch (error) {
      console.error(colorize('❌ Restore failed:', 'red'), error);
      throw error;
    }
  }

  // Health Check and Statistics
  async performHealthCheck(): Promise<void> {
    console.log(colorize('\n🏥 Database Health Check', 'cyan'));

    try {
      // Test connection
      await prisma.$queryRaw`SELECT 1`;
      console.log(colorize('✅ Database connection: OK', 'green'));

      // Check table counts
      const tables = [
        'user', 'project', 'analysis', 'subscription', 
        'integration', 'featureFlag'
      ];

      console.log(colorize('\n📊 Table Statistics:', 'blue'));
      for (const table of tables) {
        try {
          const count = await (prisma as any)[table].count();
          console.log(colorize(`  ${table.padEnd(15)}: ${count.toLocaleString()} records`, 'blue'));
        } catch (error) {
          console.log(colorize(`  ${table.padEnd(15)}: Error`, 'red'));
        }
      }

      // Check recent activity
      console.log(colorize('\n📈 Recent Activity:', 'blue'));
      
      const recentProjects = await prisma.project.count({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
          }
        }
      });

      const recentAnalyses = await prisma.analysis.count({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
          }
        }
      });

      console.log(colorize(`  Projects (24h): ${recentProjects}`, 'blue'));
      console.log(colorize(`  Analyses (24h): ${recentAnalyses}`, 'blue'));

      // Check integrations status
      console.log(colorize('\n🔌 Integration Status:', 'blue'));
      const integrations = await prisma.integration.findMany();
      
      for (const integration of integrations) {
        const status = integration.enabled ? 
          (integration.status === 'connected' ? '🟢' : '🟡') : '🔴';
        console.log(colorize(`  ${status} ${integration.name}: ${integration.status}`, 'blue'));
      }

      console.log(colorize('\n✅ Health check completed!', 'green'));
    } catch (error) {
      console.error(colorize('❌ Health check failed:', 'red'), error);
      throw error;
    }
  }

  async showStatistics(): Promise<void> {
    console.log(colorize('\n📊 Database Statistics', 'cyan'));

    try {
      // User statistics
      const totalUsers = await prisma.user.count();
      const activeSubscriptions = await prisma.subscription.count({
        where: { status: 'ACTIVE' }
      });

      // Project statistics
      const totalProjects = await prisma.project.count();
      const deployedProjects = await prisma.project.count({
        where: { status: 'DEPLOYED' }
      });

      // Analysis statistics
      const totalAnalyses = await prisma.analysis.count();
      const avgScore = await prisma.analysis.aggregate({
        _avg: { score: true }
      });

      console.log(colorize('\n👥 Users:', 'blue'));
      console.log(colorize(`  Total Users: ${totalUsers.toLocaleString()}`, 'blue'));
      console.log(colorize(`  Active Subscriptions: ${activeSubscriptions.toLocaleString()}`, 'blue'));

      console.log(colorize('\n📁 Projects:', 'blue'));
      console.log(colorize(`  Total Projects: ${totalProjects.toLocaleString()}`, 'blue'));
      console.log(colorize(`  Deployed Projects: ${deployedProjects.toLocaleString()}`, 'blue'));

      console.log(colorize('\n🔍 Analyses:', 'blue'));
      console.log(colorize(`  Total Analyses: ${totalAnalyses.toLocaleString()}`, 'blue'));
      console.log(colorize(`  Average Score: ${(avgScore._avg.score || 0).toFixed(2)}`, 'blue'));

      // Storage usage (approximate)
      const storageStats = await this.calculateStorageUsage();
      console.log(colorize('\n💾 Storage:', 'blue'));
      console.log(colorize(`  Estimated Size: ${storageStats}`, 'blue'));

      console.log(colorize('\n✅ Statistics completed!', 'green'));
    } catch (error) {
      console.error(colorize('❌ Statistics failed:', 'red'), error);
      throw error;
    }
  }

  // Utility methods
  private formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  private async calculateStorageUsage(): Promise<string> {
    try {
      // This is a rough estimate based on record counts
      const tables = await Promise.all([
        prisma.user.count(),
        prisma.project.count(),
        prisma.analysis.count(),
        prisma.codeGeneration.count()
      ]);

      const estimatedBytes = tables.reduce((sum, count, index) => {
        const avgSizes = [1024, 2048, 4096, 10240]; // Rough estimates per record
        return sum + (count * avgSizes[index]);
      }, 0);

      return this.formatFileSize(estimatedBytes);
    } catch (error) {
      return 'Unknown';
    }
  }

  async cleanOldBackups(keepCount: number = 10): Promise<void> {
    console.log(colorize(`\n🧹 Cleaning old backups (keeping ${keepCount} most recent)...`, 'cyan'));

    try {
      const files = fs.readdirSync(this.backupDir)
        .filter(file => file.startsWith('backup_') && (file.endsWith('.json') || file.endsWith('.gz')))
        .map(file => ({
          name: file,
          path: path.join(this.backupDir, file),
          mtime: fs.statSync(path.join(this.backupDir, file)).mtime
        }))
        .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

      if (files.length > keepCount) {
        const filesToDelete = files.slice(keepCount);
        
        for (const file of filesToDelete) {
          fs.unlinkSync(file.path);
          console.log(colorize(`  🗑️  Deleted: ${file.name}`, 'yellow'));
        }
        
        console.log(colorize(`✅ Cleaned ${filesToDelete.length} old backups`, 'green'));
      } else {
        console.log(colorize('✅ No old backups to clean', 'green'));
      }
    } catch (error) {
      console.error(colorize('❌ Cleanup failed:', 'red'), error);
      throw error;
    }
  }

  async resetDatabase(force: boolean = false): Promise<void> {
    if (process.env.NODE_ENV === 'production' && !force) {
      throw new Error('Database reset is not allowed in production without --force flag');
    }

    console.log(colorize('\n⚠️  RESETTING DATABASE - ALL DATA WILL BE LOST!', 'red'));

    if (!force) {
      // In a real implementation, you'd add user confirmation here
      console.log(colorize('Use --force flag to confirm this action', 'yellow'));
      return;
    }

    try {
      console.log(colorize('🔄 Resetting database...', 'blue'));
      
      // Reset using Prisma
      execSync('npx prisma migrate reset --force', { stdio: 'inherit' });
      
      console.log(colorize('✅ Database reset completed!', 'green'));
    } catch (error) {
      console.error(colorize('❌ Database reset failed:', 'red'), error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await prisma.$disconnect();
  }
}

// CLI Interface
async function main() {
  const migrationSystem = new MigrationSystem();
  const args = process.argv.slice(2);

  try {
    if (args.includes('--help') || args.includes('-h') || args.length === 0) {
      console.log(colorize('\nCloneGPT Database Migration System', 'cyan'));
      console.log(colorize('===================================\n', 'cyan'));
      console.log('Usage: npx tsx lib/database/migrations.ts [command] [options]\n');
      console.log('Commands:');
      console.log('  --migrate              Run all database migrations');
      console.log('  --seed-initial         Seed initial system data');
      console.log('  --seed-test           Seed test data (development only)');
      console.log('  --backup [--compress]  Create database backup');
      console.log('  --restore <file>       Restore from backup file');
      console.log('  --health              Perform database health check');
      console.log('  --stats               Show database statistics');
      console.log('  --clean [count]       Clean old backups (default: keep 10)');
      console.log('  --reset [--force]     Reset database (development only)');
      console.log('\nOptions:');
      console.log('  --compress            Compress backup files');
      console.log('  --force               Skip confirmations');
      console.log('\nExamples:');
      console.log('  npx tsx lib/database/migrations.ts --migrate');
      console.log('  npx tsx lib/database/migrations.ts --backup --compress');
      console.log('  npx tsx lib/database/migrations.ts --restore backup_2024-01-01.json');
      console.log('  npx tsx lib/database/migrations.ts --health');
      process.exit(0);
    }

    if (args.includes('--migrate')) {
      await migrationSystem.runMigrations();
    }

    if (args.includes('--seed-initial')) {
      await migrationSystem.seedInitialData();
    }

    if (args.includes('--seed-test')) {
      await migrationSystem.seedTestData();
    }

    if (args.includes('--backup')) {
      const compress = args.includes('--compress');
      await migrationSystem.createBackup(compress);
    }

    if (args.includes('--restore')) {
      const backupFile = args[args.indexOf('--restore') + 1];
      if (!backupFile) {
        console.log(colorize('❌ Please specify backup file to restore', 'red'));
        process.exit(1);
      }
      await migrationSystem.restoreBackup(backupFile);
    }

    if (args.includes('--health')) {
      await migrationSystem.performHealthCheck();
    }

    if (args.includes('--stats')) {
      await migrationSystem.showStatistics();
    }

    if (args.includes('--clean')) {
      const keepCount = parseInt(args[args.indexOf('--clean') + 1]) || 10;
      await migrationSystem.cleanOldBackups(keepCount);
    }

    if (args.includes('--reset')) {
      const force = args.includes('--force');
      await migrationSystem.resetDatabase(force);
    }

  } catch (error) {
    console.error(colorize('\n❌ Operation failed:', 'red'), error);
    process.exit(1);
  } finally {
    await migrationSystem.disconnect();
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

export { MigrationSystem };
export default MigrationSystem;