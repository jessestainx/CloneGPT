// Advanced Database Seeding Script for CloneGPT
// Creates comprehensive demo data for testing and development

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

// Demo user data
const demoUsers = [
  {
    email: 'admin@clonegpt.com',
    name: 'Admin User',
    role: 'admin',
    password: 'admin123'
  },
  {
    email: 'founder@example.com',
    name: 'Startup Founder',
    role: 'user',
    password: 'founder123'
  },
  {
    email: 'agency@example.com',
    name: 'Agency Owner',
    role: 'user',
    password: 'agency123'
  }
];

// Demo analysis data
const demoAnalyses = [
  {
    url: 'https://github.com',
    title: 'GitHub - Developer Platform',
    score: 95.5,
    marketScore: 98.0,
    technicalScore: 95.0,
    businessScore: 93.0,
    category: 'Developer Tools',
    painPoints: JSON.stringify([
      'Complex repository management',
      'Limited collaboration features for large teams',
      'Expensive enterprise pricing'
    ]),
    opportunities: JSON.stringify([
      'Simplified repository interface',
      'Better project management integration',
      'Affordable team plans'
    ]),
    recommendations: JSON.stringify([
      'Focus on simplified UI/UX',
      'Add integrated project management',
      'Implement competitive pricing'
    ]),
    cloneStrategy: 'Create simplified version focused on small teams',
    marketSize: '$50B+ Developer Tools Market',
    complexity: 8,
    timeToMarket: '6-8 months',
    financialProjections: JSON.stringify({
      year1: '$500K',
      year2: '$2M',
      year3: '$5M'
    }),
    techStack: JSON.stringify([
      'Next.js',
      'TypeScript',
      'PostgreSQL',
      'Prisma',
      'TailwindCSS'
    ])
  },
  {
    url: 'https://stripe.com',
    title: 'Stripe - Payment Processing',
    score: 92.8,
    marketScore: 95.0,
    technicalScore: 94.0,
    businessScore: 89.0,
    category: 'FinTech',
    painPoints: JSON.stringify([
      'Complex setup for beginners',
      'Limited customization options',
      'High transaction fees for small businesses'
    ]),
    opportunities: JSON.stringify([
      'Simplified payment setup',
      'Better customization tools',
      'Small business friendly pricing'
    ]),
    recommendations: JSON.stringify([
      'Create no-code payment solution',
      'Add visual customization tools',
      'Implement tiered pricing'
    ]),
    cloneStrategy: 'Build beginner-friendly payment platform',
    marketSize: '$200B+ Payments Market',
    complexity: 9,
    timeToMarket: '8-12 months',
    financialProjections: JSON.stringify({
      year1: '$1M',
      year2: '$5M',
      year3: '$15M'
    }),
    techStack: JSON.stringify([
      'Next.js',
      'Node.js',
      'PostgreSQL',
      'Redis',
      'Docker'
    ])
  },
  {
    url: 'https://notion.so',
    title: 'Notion - Productivity Workspace',
    score: 88.7,
    marketScore: 90.0,
    technicalScore: 87.0,
    businessScore: 89.0,
    category: 'Productivity',
    painPoints: JSON.stringify([
      'Steep learning curve',
      'Performance issues with large workspaces',
      'Limited offline functionality'
    ]),
    opportunities: JSON.stringify([
      'Simplified interface for beginners',
      'Better performance optimization',
      'Robust offline support'
    ]),
    recommendations: JSON.stringify([
      'Create beginner-friendly templates',
      'Optimize for speed and performance',
      'Add comprehensive offline mode'
    ]),
    cloneStrategy: 'Focus on speed and simplicity',
    marketSize: '$30B+ Productivity Software Market',
    complexity: 7,
    timeToMarket: '4-6 months',
    financialProjections: JSON.stringify({
      year1: '$300K',
      year2: '$1.5M',
      year3: '$4M'
    }),
    techStack: JSON.stringify([
      'React',
      'TypeScript',
      'MongoDB',
      'GraphQL',
      'TailwindCSS'
    ])
  }
];

// Demo projects data
const demoProjects = [
  {
    name: 'DevHub - GitHub Alternative',
    description: 'Simplified repository management platform for small development teams',
    status: 'CODE_GENERATED',
    githubRepo: 'https://github.com/demo/devhub',
    vercelUrl: 'https://devhub-demo.vercel.app'
  },
  {
    name: 'PayEasy - Simple Payments',
    description: 'No-code payment solution for small businesses',
    status: 'ANALYZING',
    githubRepo: null,
    vercelUrl: null
  },
  {
    name: 'QuickNotes - Fast Productivity',
    description: 'Lightning-fast note-taking and workspace application',
    status: 'DEPLOYED',
    githubRepo: 'https://github.com/demo/quicknotes',
    vercelUrl: 'https://quicknotes-demo.vercel.app'
  }
];

// Demo subscriptions
const demoSubscriptions = [
  {
    plan: 'founder',
    status: 'ACTIVE',
    price: 49.99,
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
  },
  {
    plan: 'agency',
    status: 'ACTIVE',
    price: 199.99,
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  }
];

// Demo feedback data
const demoFeedback = [
  {
    type: 'feature_request',
    message: 'Would love to see Vue.js template support',
    rating: 5
  },
  {
    type: 'bug_report',
    message: 'Code generation sometimes takes too long',
    rating: 3
  },
  {
    type: 'general',
    message: 'Amazing platform! Saved me weeks of development time.',
    rating: 5
  }
];

async function seedDatabase() {
  console.log('🌱 Starting advanced database seeding...');

  try {
    // Clear existing data (development only)
    if (process.env.NODE_ENV === 'development') {
      console.log('🧹 Clearing existing data...');
      await prisma.feedback.deleteMany();
      await prisma.subscription.deleteMany();
      await prisma.deployment.deleteMany();
      await prisma.project.deleteMany();
      await prisma.codeGeneration.deleteMany();
      await prisma.analysis.deleteMany();
      await prisma.account.deleteMany();
      await prisma.session.deleteMany();
      await prisma.user.deleteMany();
    }

    // Create demo users
    console.log('👥 Creating demo users...');
    const createdUsers = [];
    
    for (const userData of demoUsers) {
      const hashedPassword = await bcrypt.hash(userData.password, 12);
      const user = await prisma.user.create({
        data: {
          email: userData.email,
          name: userData.name,
          role: userData.role,
          password: hashedPassword,
          emailVerified: new Date(),
          preferences: JSON.stringify({
            theme: 'light',
            notifications: true,
            language: 'en'
          })
        }
      });
      createdUsers.push(user);
      console.log(`✅ Created user: ${user.email}`);
    }

    // Create demo analyses
    console.log('📊 Creating demo analyses...');
    const createdAnalyses = [];
    
    for (let i = 0; i < demoAnalyses.length; i++) {
      const analysisData = demoAnalyses[i];
      const user = createdUsers[i % createdUsers.length]; // Distribute across users
      
      const analysis = await prisma.analysis.create({
        data: {
          ...analysisData,
          userId: user.id,
          codeGenerated: Math.random() > 0.5 // Random code generation status
        }
      });
      createdAnalyses.push(analysis);
      console.log(`✅ Created analysis: ${analysis.title}`);
    }

    // Create demo projects
    console.log('🚀 Creating demo projects...');
    
    for (let i = 0; i < demoProjects.length; i++) {
      const projectData = demoProjects[i];
      const user = createdUsers[i % createdUsers.length];
      const analysis = createdAnalyses[i];
      
      const project = await prisma.project.create({
        data: {
          ...projectData,
          userId: user.id,
          analysis: JSON.stringify({
            analysisId: analysis.id,
            features: ['authentication', 'dashboard', 'api'],
            techStack: ['Next.js', 'TypeScript', 'Prisma']
          }),
          code: JSON.stringify({
            files: ['app/page.tsx', 'app/api/route.ts', 'components/ui/'],
            structure: 'Next.js App Router',
            dependencies: ['next', 'react', 'typescript']
          })
        }
      });
      console.log(`✅ Created project: ${project.name}`);

      // Create deployments for deployed projects
      if (project.status === 'DEPLOYED') {
        await prisma.deployment.create({
          data: {
            projectId: project.id,
            status: 'READY',
            url: project.vercelUrl,
            framework: 'Next.js',
            startedAt: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
            completedAt: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
            logs: JSON.stringify({
              build: 'Build completed successfully',
              deploy: 'Deployment successful'
            })
          }
        });
      }
    }

    // Create demo subscriptions
    console.log('💳 Creating demo subscriptions...');
    
    for (let i = 0; i < Math.min(demoSubscriptions.length, createdUsers.length - 1); i++) {
      const subscriptionData = demoSubscriptions[i];
      const user = createdUsers[i + 1]; // Skip admin user
      
      await prisma.subscription.create({
        data: {
          ...subscriptionData,
          userId: user.id,
          stripeCustomerId: `cus_demo_${user.id}`,
          stripeSubscriptionId: `sub_demo_${Date.now()}_${i}`
        }
      });
      console.log(`✅ Created subscription: ${subscriptionData.plan} for ${user.email}`);
    }

    // Create demo feedback
    console.log('💬 Creating demo feedback...');
    
    for (let i = 0; i < demoFeedback.length; i++) {
      const feedbackData = demoFeedback[i];
      const user = createdUsers[i % createdUsers.length];
      
      await prisma.feedback.create({
        data: {
          ...feedbackData,
          userId: user.id
        }
      });
      console.log(`✅ Created feedback: ${feedbackData.type}`);
    }

    // Create demo audit logs
    console.log('📝 Creating demo audit logs...');
    
    for (const user of createdUsers) {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'SIGN_IN',
          metadata: JSON.stringify({
            method: 'credentials',
            success: true
          }),
          ipAddress: '127.0.0.1',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
    }

    // Create demo feature flags
    console.log('🚩 Creating demo feature flags...');
    
    const featureFlags = [
      {
        name: 'advanced_analytics',
        description: 'Enable advanced analytics dashboard',
        enabled: true,
        rollout: 100.0
      },
      {
        name: 'vue_templates',
        description: 'Enable Vue.js code generation templates',
        enabled: false,
        rollout: 25.0
      },
      {
        name: 'realtime_collaboration',
        description: 'Enable real-time collaboration features',
        enabled: false,
        rollout: 0.0
      }
    ];

    for (const flag of featureFlags) {
      await prisma.featureFlag.create({
        data: flag
      });
      console.log(`✅ Created feature flag: ${flag.name}`);
    }

    console.log('🎉 Advanced database seeding completed successfully!');
    console.log('');
    console.log('📊 Summary:');
    console.log(`👥 Users created: ${createdUsers.length}`);
    console.log(`📊 Analyses created: ${createdAnalyses.length}`);
    console.log(`🚀 Projects created: ${demoProjects.length}`);
    console.log(`💳 Subscriptions created: ${Math.min(demoSubscriptions.length, createdUsers.length - 1)}`);
    console.log(`💬 Feedback entries: ${demoFeedback.length}`);
    console.log(`🚩 Feature flags: ${featureFlags.length}`);
    console.log('');
    console.log('🔑 Demo Login Credentials:');
    console.log('Admin: admin@clonegpt.com / admin123');
    console.log('Founder: founder@example.com / founder123');
    console.log('Agency: agency@example.com / agency123');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run seeding if called directly
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('✅ Seeding completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Seeding failed:', error);
      process.exit(1);
    });
}

module.exports = { seedDatabase };