#!/usr/bin/env node

/**
 * Database Seeding Script
 * 
 * This script seeds the database with initial data for CloneGPT
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`;
}

async function seedIntegrations() {
  console.log(colorize('🔌 Seeding integrations...', 'blue'));
  
  const integrations = [
    {
      provider: 'OPENAI',
      name: 'OpenAI',
      description: 'AI-powered code generation and analysis',
      enabled: true,
      status: 'disconnected'
    },
    {
      provider: 'STRIPE',
      name: 'Stripe',
      description: 'Payment processing and subscription management',
      enabled: true,
      status: 'disconnected'
    },
    {
      provider: 'GITHUB',
      name: 'GitHub',
      description: 'Repository creation and code management',
      enabled: true,
      status: 'disconnected'
    },
    {
      provider: 'VERCEL',
      name: 'Vercel',
      description: 'Automated deployment and hosting',
      enabled: true,
      status: 'disconnected'
    },
    {
      provider: 'RESEND',
      name: 'Resend',
      description: 'Email delivery service',
      enabled: true,
      status: 'disconnected'
    }
  ];

  for (const integration of integrations) {
    try {
      await prisma.integration.upsert({
        where: { provider: integration.provider },
        update: {},
        create: integration
      });
      console.log(colorize(`  ✅ ${integration.name}`, 'green'));
    } catch (error) {
      console.log(colorize(`  ❌ Failed to seed ${integration.name}: ${error.message}`, 'yellow'));
    }
  }
}

async function seedFeatureFlags() {
  console.log(colorize('🎛️  Seeding feature flags...', 'blue'));
  
  const featureFlags = [
    {
      name: 'enable_ai_analysis',
      description: 'Enable AI-powered application analysis',
      enabled: true,
      rollout: 100
    },
    {
      name: 'enable_code_generation',
      description: 'Enable automated code generation',
      enabled: true,
      rollout: 100
    },
    {
      name: 'enable_auto_deployment',
      description: 'Enable automatic deployment to Vercel',
      enabled: true,
      rollout: 50
    },
    {
      name: 'enable_github_integration',
      description: 'Enable GitHub repository creation',
      enabled: true,
      rollout: 75
    },
    {
      name: 'enable_advanced_analytics',
      description: 'Enable advanced analytics and monitoring',
      enabled: false,
      rollout: 0
    },
    {
      name: 'enable_email_notifications',
      description: 'Enable email notifications',
      enabled: true,
      rollout: 100
    },
    {
      name: 'enable_webhook_processing',
      description: 'Enable webhook event processing',
      enabled: true,
      rollout: 100
    }
  ];

  for (const flag of featureFlags) {
    try {
      await prisma.featureFlag.upsert({
        where: { name: flag.name },
        update: {},
        create: flag
      });
      console.log(colorize(`  ✅ ${flag.name}`, 'green'));
    } catch (error) {
      console.log(colorize(`  ❌ Failed to seed ${flag.name}: ${error.message}`, 'yellow'));
    }
  }
}

async function seedDemoUser() {
  console.log(colorize('👤 Seeding demo user...', 'blue'));
  
  try {
    const demoUser = await prisma.user.upsert({
      where: { email: 'demo@clonegpt.com' },
      update: {},
      create: {
        email: 'demo@clonegpt.com',
        name: 'Demo User',
        role: 'admin',
        emailVerified: new Date()
      }
    });

    // Create demo subscription
    await prisma.subscription.upsert({
      where: { userId: demoUser.id },
      update: {},
      create: {
        userId: demoUser.id,
        plan: 'pro',
        status: 'ACTIVE',
        price: 29.99,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
      }
    });

    console.log(colorize('  ✅ Demo user created: demo@clonegpt.com', 'green'));
  } catch (error) {
    console.log(colorize(`  ❌ Failed to seed demo user: ${error.message}`, 'yellow'));
  }
}

async function seedTestData() {
  if (process.env.NODE_ENV === 'production') {
    console.log(colorize('⚠️  Skipping test data in production', 'yellow'));
    return;
  }

  console.log(colorize('🧪 Seeding test data...', 'blue'));
  
  try {
    // Create test users
    const testUsers = [];
    
    for (let i = 1; i <= 3; i++) {
      const user = await prisma.user.upsert({
        where: { email: `user${i}@test.com` },
        update: {},
        create: {
          email: `user${i}@test.com`,
          name: `Test User ${i}`,
          emailVerified: new Date()
        }
      });
      testUsers.push(user);
    }
    
    // Create test projects
    const projectNames = [
      'E-commerce Platform',
      'Social Media Dashboard',
      'Task Management App'
    ];

    for (let i = 0; i < testUsers.length; i++) {
      const projectId = `project_${i + 1}_${testUsers[i].id.slice(-8)}`;
      await prisma.project.upsert({
        where: { 
          id: projectId
        },
        update: {},
        create: {
          id: projectId,
          name: projectNames[i],
          description: `A test project: ${projectNames[i]}`,
          userId: testUsers[i].id,
          status: 'DEPLOYED',
          analysis: {
            score: Math.random() * 100,
            features: ['Authentication', 'Database', 'API'],
            techStack: ['React', 'Node.js', 'PostgreSQL']
          }
        }
      });
    }
    
    console.log(colorize('  ✅ Test data created', 'green'));
  } catch (error) {
    console.log(colorize(`  ❌ Failed to seed test data: ${error.message}`, 'yellow'));
  }
}

async function main() {
  try {
    console.log(colorize('\n🌱 Starting database seeding...', 'cyan'));
    
    await seedIntegrations();
    await seedFeatureFlags();
    
    // Only seed demo user and test data in development
    if (process.env.NODE_ENV !== 'production') {
      await seedDemoUser();
      await seedTestData();
    }
    
    console.log(colorize('\n✅ Database seeding completed successfully!', 'green'));
    
  } catch (error) {
    console.error(colorize('\n❌ Seeding failed:', 'red'), error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(colorize('\nCloneGPT Database Seeding Script', 'cyan'));
  console.log(colorize('=================================\n', 'cyan'));
  console.log('Usage: node scripts/seed.js [options]\n');
  console.log('Options:');
  console.log('  --help, -h     Show this help message');
  console.log('  --demo-only    Only seed demo user');
  console.log('  --no-test      Skip test data');
  process.exit(0);
}

if (args.includes('--demo-only')) {
  // Only seed demo user
  seedDemoUser()
    .then(() => {
      console.log(colorize('✅ Demo user seeded', 'green'));
      process.exit(0);
    })
    .catch((error) => {
      console.error(colorize('❌ Demo seeding failed:', 'red'), error);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
} else {
  // Run full seeding
  main();
}

module.exports = {
  seedIntegrations,
  seedFeatureFlags,
  seedDemoUser,
  seedTestData
};