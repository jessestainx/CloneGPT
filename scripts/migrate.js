#!/usr/bin/env node

/**
 * Database Migration Script
 * 
 * This script provides a simple interface to the database migration system
 */

const { execSync } = require('child_process');
const path = require('path');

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

function runMigrationCommand(command) {
  try {
    console.log(colorize(`🔄 Running: ${command}`, 'blue'));
    execSync(`npx tsx lib/database/migrations.ts ${command}`, {
      stdio: 'inherit',
      cwd: process.cwd()
    });
    return true;
  } catch (error) {
    console.error(colorize(`❌ Command failed: ${command}`, 'red'));
    return false;
  }
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--help') || args.includes('-h') || args.length === 0) {
    console.log(colorize('\nCloneGPT Migration Script', 'cyan'));
    console.log(colorize('==========================\n', 'cyan'));
    console.log('Usage: node scripts/migrate.js [command] [options]\n');
    console.log('Commands:');
    console.log('  up                    Run all pending migrations');
    console.log('  seed                  Seed initial data');
    console.log('  seed:test            Seed test data');
    console.log('  backup               Create database backup');
    console.log('  restore <file>       Restore from backup');
    console.log('  health               Check database health');
    console.log('  stats                Show database statistics');
    console.log('  reset                Reset database (development only)');
    console.log('  clean                Clean old backups');
    console.log('\nOptions:');
    console.log('  --compress           Compress backup files');
    console.log('  --force              Skip confirmations');
    console.log('\nExamples:');
    console.log('  node scripts/migrate.js up');
    console.log('  node scripts/migrate.js backup --compress');
    console.log('  node scripts/migrate.js restore backup_2024-01-01.json');
    console.log('  node scripts/migrate.js health');
    process.exit(0);
  }
  
  const command = args[0];
  const options = args.slice(1);
  
  switch (command) {
    case 'up':
      runMigrationCommand('--migrate');
      break;
      
    case 'seed':
      runMigrationCommand('--seed-initial');
      break;
      
    case 'seed:test':
      runMigrationCommand('--seed-test');
      break;
      
    case 'backup':
      const backupCmd = '--backup' + (options.includes('--compress') ? ' --compress' : '');
      runMigrationCommand(backupCmd);
      break;
      
    case 'restore':
      const backupFile = options.find(opt => !opt.startsWith('--'));
      if (!backupFile) {
        console.log(colorize('❌ Please specify backup file to restore', 'red'));
        process.exit(1);
      }
      runMigrationCommand(`--restore ${backupFile}`);
      break;
      
    case 'health':
      runMigrationCommand('--health');
      break;
      
    case 'stats':
      runMigrationCommand('--stats');
      break;
      
    case 'reset':
      const forceFlag = options.includes('--force') ? ' --force' : '';
      runMigrationCommand(`--reset${forceFlag}`);
      break;
      
    case 'clean':
      const keepCount = options.find(opt => !isNaN(Number(opt)));
      const cleanCmd = '--clean' + (keepCount ? ` ${keepCount}` : '');
      runMigrationCommand(cleanCmd);
      break;
      
    default:
      console.log(colorize(`❌ Unknown command: ${command}`, 'red'));
      console.log(colorize('Run with --help to see available commands', 'yellow'));
      process.exit(1);
  }
}

main();

module.exports = {
  runMigrationCommand
};