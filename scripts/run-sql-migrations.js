#!/usr/bin/env node

/**
 * SQL Migration Runner
 * 
 * This script runs SQL migration files in the database/migrations directory
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
};

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`;
}

async function createMigrationsTable() {
  try {
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS "_sql_migrations" (
        "id" SERIAL PRIMARY KEY,
        "filename" TEXT NOT NULL UNIQUE,
        "executed_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    console.log(colorize('✅ Migrations table ready', 'green'));
  } catch (error) {
    console.error(colorize('❌ Failed to create migrations table:', 'red'), error.message);
    throw error;
  }
}

async function getExecutedMigrations() {
  try {
    const result = await prisma.$queryRaw`
      SELECT filename FROM "_sql_migrations" ORDER BY executed_at
    `;
    return result.map(row => row.filename);
  } catch (error) {
    console.log(colorize('⚠️  Could not get executed migrations, assuming none', 'yellow'));
    return [];
  }
}

async function markMigrationAsExecuted(filename) {
  try {
    await prisma.$executeRaw`
      INSERT INTO "_sql_migrations" (filename) VALUES (${filename})
      ON CONFLICT (filename) DO NOTHING
    `;
  } catch (error) {
    console.error(colorize(`❌ Failed to mark migration as executed: ${filename}`, 'red'), error.message);
  }
}

async function runSqlMigration(filePath, filename) {
  try {
    console.log(colorize(`🔄 Running migration: ${filename}`, 'blue'));
    
    const sql = fs.readFileSync(filePath, 'utf8');
    
    // Split SQL by semicolons and execute each statement
    const statements = sql
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
    
    for (const statement of statements) {
      if (statement.trim()) {
        await prisma.$executeRawUnsafe(statement);
      }
    }
    
    await markMigrationAsExecuted(filename);
    console.log(colorize(`✅ Migration completed: ${filename}`, 'green'));
    
    return true;
  } catch (error) {
    console.error(colorize(`❌ Migration failed: ${filename}`, 'red'), error.message);
    return false;
  }
}

async function runMigrations() {
  try {
    console.log(colorize('\n🗄️  Running SQL Migrations', 'cyan'));
    console.log(colorize('========================\n', 'cyan'));
    
    // Create migrations tracking table
    await createMigrationsTable();
    
    // Get migrations directory
    const migrationsDir = path.join(process.cwd(), 'database', 'migrations');
    
    if (!fs.existsSync(migrationsDir)) {
      console.log(colorize('⚠️  No migrations directory found', 'yellow'));
      return;
    }
    
    // Get all SQL migration files
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();
    
    if (migrationFiles.length === 0) {
      console.log(colorize('⚠️  No SQL migration files found', 'yellow'));
      return;
    }
    
    // Get already executed migrations
    const executedMigrations = await getExecutedMigrations();
    
    // Find pending migrations
    const pendingMigrations = migrationFiles.filter(file => !executedMigrations.includes(file));
    
    if (pendingMigrations.length === 0) {
      console.log(colorize('✅ All migrations are up to date', 'green'));
      return;
    }
    
    console.log(colorize(`📋 Found ${pendingMigrations.length} pending migrations:`, 'blue'));
    pendingMigrations.forEach(file => {
      console.log(colorize(`  • ${file}`, 'yellow'));
    });
    console.log('');
    
    // Run pending migrations
    let successCount = 0;
    
    for (const filename of pendingMigrations) {
      const filePath = path.join(migrationsDir, filename);
      const success = await runSqlMigration(filePath, filename);
      
      if (success) {
        successCount++;
      } else {
        console.log(colorize('❌ Migration failed, stopping execution', 'red'));
        break;
      }
    }
    
    console.log(colorize(`\n🎉 Migrations completed: ${successCount}/${pendingMigrations.length}`, 'green'));
    
    if (successCount < pendingMigrations.length) {
      process.exit(1);
    }
    
  } catch (error) {
    console.error(colorize('\n❌ Migration process failed:', 'red'), error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

async function listMigrations() {
  try {
    console.log(colorize('\n📋 Migration Status', 'cyan'));
    console.log(colorize('==================\n', 'cyan'));
    
    await createMigrationsTable();
    
    const migrationsDir = path.join(process.cwd(), 'database', 'migrations');
    
    if (!fs.existsSync(migrationsDir)) {
      console.log(colorize('⚠️  No migrations directory found', 'yellow'));
      return;
    }
    
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();
    
    const executedMigrations = await getExecutedMigrations();
    
    console.log(colorize('Executed migrations:', 'green'));
    executedMigrations.forEach(file => {
      console.log(colorize(`  ✅ ${file}`, 'green'));
    });
    
    const pendingMigrations = migrationFiles.filter(file => !executedMigrations.includes(file));
    
    if (pendingMigrations.length > 0) {
      console.log(colorize('\nPending migrations:', 'yellow'));
      pendingMigrations.forEach(file => {
        console.log(colorize(`  ⏳ ${file}`, 'yellow'));
      });
    } else {
      console.log(colorize('\n✅ All migrations are up to date', 'green'));
    }
    
  } catch (error) {
    console.error(colorize('❌ Failed to list migrations:', 'red'), error.message);
  } finally {
    await prisma.$disconnect();
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(colorize('\nSQL Migration Runner', 'cyan'));
  console.log(colorize('====================\n', 'cyan'));
  console.log('Usage: node scripts/run-sql-migrations.js [command]\n');
  console.log('Commands:');
  console.log('  run       Run all pending migrations (default)');
  console.log('  list      List migration status');
  console.log('  --help    Show this help message');
  console.log('\nExamples:');
  console.log('  node scripts/run-sql-migrations.js');
  console.log('  node scripts/run-sql-migrations.js run');
  console.log('  node scripts/run-sql-migrations.js list');
  process.exit(0);
}

const command = args[0] || 'run';

switch (command) {
  case 'run':
    runMigrations();
    break;
  case 'list':
    listMigrations();
    break;
  default:
    console.log(colorize(`❌ Unknown command: ${command}`, 'red'));
    console.log(colorize('Run with --help to see available commands', 'yellow'));
    process.exit(1);
}

module.exports = {
  runMigrations,
  listMigrations,
  runSqlMigration
};