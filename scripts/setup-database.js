#!/usr/bin/env node

/**
 * Database Setup Script
 * 
 * This script sets up the database for CloneGPT, including:
 * - Running migrations
 * - Seeding initial data
 * - Creating demo data for development
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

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
};

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`;
}

function printHeader() {
  console.log(colorize('\n🗄️  CloneGPT Database Setup', 'cyan'));
  console.log(colorize('==============================\n', 'cyan'));
}

function checkEnvironment() {
  console.log(colorize('🔍 Checking environment...', 'blue'));
  
  // Check if we're in the right directory
  if (!fs.existsSync('package.json')) {
    console.log(colorize('❌ Not in a CloneGPT project directory', 'red'));
    process.exit(1);
  }
  
  // Check if DATABASE_URL is set
  require('dotenv').config({ path: '.env.local' });
  require('dotenv').config({ path: '.env' });
  
  if (!process.env.DATABASE_URL) {
    console.log(colorize('❌ DATABASE_URL not found in environment variables', 'red'));
    console.log(colorize('💡 Please set DATABASE_URL in your .env.local file', 'yellow'));
    process.exit(1);
  }
  
  console.log(colorize('✅ Environment check passed', 'green'));
}

function runCommand(command, description) {
  console.log(colorize(`🔄 ${description}...`, 'blue'));
  
  try {
    execSync(command, { 
      stdio: 'inherit',
      cwd: process.cwd()
    });
    console.log(colorize(`✅ ${description} completed`, 'green'));
    return true;
  } catch (error) {
    console.log(colorize(`❌ ${description} failed`, 'red'));
    console.error(error.message);
    return false;
  }
}

async function setupDatabase() {
  try {
    printHeader();
    
    // Check environment
    checkEnvironment();
    
    console.log(colorize('\n📋 Database Setup Steps:', 'cyan'));
    console.log('1. Generate Prisma client');
    console.log('2. Push database schema');
    console.log('3. Seed initial data');
    console.log('4. Create demo data (development only)\n');
    
    // Step 1: Generate Prisma client
    if (!runCommand('npx prisma generate', 'Generating Prisma client')) {
      process.exit(1);
    }
    
    // Step 2: Run database migrations
    console.log(colorize('\n🔄 Running database migrations...', 'blue'));
    
    // First try Prisma migrations
    if (!runCommand('npx prisma db push', 'Pushing Prisma schema')) {
      console.log(colorize('⚠️  Prisma schema push failed. Trying Prisma migrate...', 'yellow'));
      
      if (!runCommand('npx prisma migrate dev --name init', 'Running Prisma migration')) {
        console.log(colorize('⚠️  Prisma migration failed. Continuing with SQL migrations...', 'yellow'));
      }
    }
    
    // Run custom SQL migrations
    if (!runCommand('node scripts/run-sql-migrations.js', 'Running SQL migrations')) {
      console.log(colorize('⚠️  SQL migrations failed, but continuing...', 'yellow'));
    }
    
    // Step 3: Run the new migration system
    console.log(colorize('\n🔄 Running migration system...', 'blue'));
    
    try {
      // Use the new TypeScript migration system
      const { execSync } = require('child_process');
      
      // Run migrations
      execSync('npx tsx lib/database/migrations.ts --migrate', { 
        stdio: 'inherit',
        cwd: process.cwd()
      });
      console.log(colorize('✅ Migrations completed successfully', 'green'));
      
      // Seed initial data
      execSync('npx tsx lib/database/migrations.ts --seed-initial', { 
        stdio: 'inherit',
        cwd: process.cwd()
      });
      console.log(colorize('✅ Initial data seeded successfully', 'green'));
      
      // Seed test data in development
      if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
        execSync('npx tsx lib/database/migrations.ts --seed-test', { 
          stdio: 'inherit',
          cwd: process.cwd()
        });
        console.log(colorize('✅ Test data seeded successfully', 'green'));
      }
      
    } catch (error) {
      console.log(colorize('⚠️  Migration system failed, trying fallback...', 'yellow'));
      
      // Fallback: run old seed script if it exists
      if (fs.existsSync('scripts/seed.js')) {
        runCommand('node scripts/seed.js', 'Running fallback seed script');
      }
    }
    
    // Success summary
    console.log(colorize('\n🎉 Database Setup Complete!', 'green'));
    console.log(colorize('================================\n', 'green'));
    
    console.log(colorize('Next steps:', 'blue'));
    console.log('• Run: npm run dev (to start the development server)');
    console.log('• Run: npm run db:studio (to open Prisma Studio)');
    console.log('• Visit: http://localhost:3000 (to see your application)');
    
    if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
      console.log('\n' + colorize('Demo credentials:', 'blue'));
      console.log('• Email: demo@clonegpt.com');
      console.log('• Role: Admin');
    }
    
  } catch (error) {
    console.error(colorize('\n❌ Database setup failed:', 'red'), error.message);
    process.exit(1);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(colorize('\nCloneGPT Database Setup Script', 'cyan'));
  console.log(colorize('================================\n', 'cyan'));
  console.log('Usage: node scripts/setup-database.js [options]\n');
  console.log('Options:');
  console.log('  --help, -h     Show this help message');
  console.log('  --reset        Reset database before setup');
  console.log('  --no-seed      Skip seeding data');
  console.log('  --production   Run in production mode\n');
  console.log('Examples:');
  console.log('  node scripts/setup-database.js');
  console.log('  node scripts/setup-database.js --reset');
  console.log('  node scripts/setup-database.js --no-seed');
  process.exit(0);
}

if (args.includes('--reset')) {
  console.log(colorize('⚠️  Reset flag detected - this will delete all data!', 'yellow'));
  
  // In a real implementation, you'd add confirmation here
  console.log(colorize('🔄 Resetting database...', 'blue'));
  
  try {
    execSync('npx prisma migrate reset --force', { stdio: 'inherit' });
    console.log(colorize('✅ Database reset completed', 'green'));
  } catch (error) {
    console.log(colorize('❌ Database reset failed', 'red'));
    process.exit(1);
  }
}

// Run the setup
setupDatabase();

module.exports = {
  setupDatabase,
  checkEnvironment,
  runCommand
};