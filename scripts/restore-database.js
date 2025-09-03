#!/usr/bin/env node

/**
 * Database Restore Script
 * 
 * This script restores CloneGPT database from backups
 */

const { execSync } = require('child_process');
const fs = require('fs');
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

function getDatabaseInfo() {
  require('dotenv').config({ path: '.env.local' });
  require('dotenv').config({ path: '.env' });
  
  const databaseUrl = process.env.DATABASE_URL;
  
  if (!databaseUrl) {
    throw new Error('DATABASE_URL not found in environment variables');
  }
  
  try {
    const url = new URL(databaseUrl);
    return {
      protocol: url.protocol.replace(':', ''),
      host: url.hostname,
      port: url.port || (url.protocol === 'postgresql:' ? 5432 : 3306),
      database: url.pathname.substring(1),
      username: url.username,
      password: url.password,
      fullUrl: databaseUrl
    };
  } catch (error) {
    throw new Error(`Invalid DATABASE_URL format: ${error.message}`);
  }
}

function listAvailableBackups() {
  const backupDir = path.join(process.cwd(), 'backups');
  
  if (!fs.existsSync(backupDir)) {
    return [];
  }
  
  return fs.readdirSync(backupDir)
    .filter(file => file.startsWith('backup_') && 
            (file.endsWith('.sql') || file.endsWith('.json') || 
             file.endsWith('.db') || file.endsWith('.gz')))
    .map(file => {
      const filePath = path.join(backupDir, file);
      const stats = fs.statSync(filePath);
      
      return {
        name: file,
        path: filePath,
        size: stats.size,
        created: stats.mtime
      };
    })
    .sort((a, b) => b.created - a.created);
}

function decompressBackup(backupPath) {
  if (!backupPath.endsWith('.gz')) {
    return backupPath;
  }
  
  console.log(colorize('🗜️  Decompressing backup...', 'blue'));
  
  try {
    execSync(`gunzip -k "${backupPath}"`, { stdio: 'pipe' });
    const decompressedPath = backupPath.replace('.gz', '');
    console.log(colorize('✅ Backup decompressed', 'green'));
    return decompressedPath;
  } catch (error) {
    throw new Error(`Failed to decompress backup: ${error.message}`);
  }
}

async function restorePostgreSQL(dbInfo, backupPath) {
  console.log(colorize('🐘 Restoring PostgreSQL database...', 'blue'));
  
  // First, drop and recreate the database
  const dropCommand = `psql "${dbInfo.fullUrl.replace('/' + dbInfo.database, '/postgres')}" -c "DROP DATABASE IF EXISTS ${dbInfo.database};"`;
  const createCommand = `psql "${dbInfo.fullUrl.replace('/' + dbInfo.database, '/postgres')}" -c "CREATE DATABASE ${dbInfo.database};"`;
  const restoreCommand = `psql "${dbInfo.fullUrl}" < "${backupPath}"`;
  
  try {
    console.log(colorize('  🗑️  Dropping existing database...', 'yellow'));
    execSync(dropCommand, { stdio: 'pipe' });
    
    console.log(colorize('  🆕 Creating new database...', 'blue'));
    execSync(createCommand, { stdio: 'pipe' });
    
    console.log(colorize('  📥 Restoring data...', 'blue'));
    execSync(restoreCommand, { stdio: 'pipe' });
    
    return true;
  } catch (error) {
    console.log(colorize('⚠️  psql restore failed, trying alternative method...', 'yellow'));
    return await restoreWithPrisma(backupPath);
  }
}

async function restoreMySQL(dbInfo, backupPath) {
  console.log(colorize('🐬 Restoring MySQL database...', 'blue'));
  
  const restoreCommand = `mysql -h ${dbInfo.host} -P ${dbInfo.port} -u ${dbInfo.username} -p${dbInfo.password} ${dbInfo.database} < "${backupPath}"`;
  
  try {
    execSync(restoreCommand, { stdio: 'pipe' });
    return true;
  } catch (error) {
    console.log(colorize('⚠️  mysql restore failed, trying alternative method...', 'yellow'));
    return await restoreWithPrisma(backupPath);
  }
}

async function restoreSQLite(dbInfo, backupPath) {
  console.log(colorize('📄 Restoring SQLite database...', 'blue'));
  
  const dbPath = dbInfo.fullUrl.replace('file:', '');
  
  try {
    // Backup existing database
    if (fs.existsSync(dbPath)) {
      const backupDbPath = dbPath + '.backup.' + Date.now();
      fs.copyFileSync(dbPath, backupDbPath);
      console.log(colorize(`  💾 Existing database backed up to: ${backupDbPath}`, 'blue'));
    }
    
    // Copy backup to database location
    fs.copyFileSync(backupPath, dbPath);
    return true;
  } catch (error) {
    console.log(colorize('⚠️  File restore failed, trying alternative method...', 'yellow'));
    return await restoreWithPrisma(backupPath);
  }
}

async function restoreWithPrisma(backupPath) {
  console.log(colorize('🔄 Restoring using Prisma...', 'blue'));
  
  try {
    // Read backup file
    const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    
    if (!backupData.data) {
      throw new Error('Invalid backup format - no data section found');
    }
    
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    
    // Clear existing data in reverse dependency order
    console.log(colorize('  🗑️  Clearing existing data...', 'yellow'));
    
    const clearOrder = [
      'deployment', 'project', 'subscription', 'analysis', 
      'apiKey', 'session', 'account', 'user', 'integration', 'featureFlag'
    ];
    
    for (const table of clearOrder) {
      try {
        await prisma[table].deleteMany();
        console.log(colorize(`    ✅ Cleared ${table}`, 'green'));
      } catch (error) {
        console.log(colorize(`    ⚠️  Could not clear ${table}: ${error.message}`, 'yellow'));
      }
    }
    
    // Restore data in dependency order
    console.log(colorize('  📥 Restoring data...', 'blue'));
    
    const restoreOrder = [
      'user', 'integration', 'featureFlag', 'account', 'session',
      'subscription', 'project', 'analysis', 'deployment', 'apiKey'
    ];
    
    for (const table of restoreOrder) {
      if (backupData.data[table] && backupData.data[table].length > 0) {
        try {
          // Use createMany for bulk insert
          await prisma[table].createMany({
            data: backupData.data[table],
            skipDuplicates: true
          });
          console.log(colorize(`    ✅ Restored ${table}: ${backupData.data[table].length} records`, 'green'));
        } catch (error) {
          console.log(colorize(`    ⚠️  Could not restore ${table}: ${error.message}`, 'yellow'));
          
          // Try individual inserts as fallback
          for (const record of backupData.data[table]) {
            try {
              await prisma[table].create({ data: record });
            } catch (individualError) {
              // Skip individual records that fail
            }
          }
        }
      }
    }
    
    await prisma.$disconnect();
    return true;
    
  } catch (error) {
    console.error(colorize(`❌ Prisma restore failed: ${error.message}`, 'red'));
    return false;
  }
}

function confirmRestore(backupPath) {
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  return new Promise((resolve) => {
    console.log(colorize('\n⚠️  WARNING: This will replace all existing data!', 'yellow'));
    console.log(colorize(`📁 Backup file: ${backupPath}`, 'blue'));
    
    rl.question(colorize('\nAre you sure you want to continue? (yes/no): ', 'cyan'), (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y');
    });
  });
}

async function main() {
  try {
    console.log(colorize('\n🔄 CloneGPT Database Restore', 'cyan'));
    console.log(colorize('=============================\n', 'cyan'));
    
    const args = process.argv.slice(2);
    let backupPath = args[0];
    
    // If no backup path provided, list available backups
    if (!backupPath) {
      const availableBackups = listAvailableBackups();
      
      if (availableBackups.length === 0) {
        console.log(colorize('❌ No backup files found in ./backups directory', 'red'));
        console.log(colorize('💡 Create a backup first with: npm run db:backup', 'yellow'));
        process.exit(1);
      }
      
      console.log(colorize('📋 Available backups:', 'blue'));
      availableBackups.forEach((backup, index) => {
        const size = backup.size < 1024 ? `${backup.size} B` :
                    backup.size < 1024 * 1024 ? `${(backup.size / 1024).toFixed(2)} KB` :
                    `${(backup.size / (1024 * 1024)).toFixed(2)} MB`;
        
        console.log(colorize(`  ${index + 1}. ${backup.name} (${size}) - ${backup.created.toLocaleString()}`, 'green'));
      });
      
      console.log(colorize('\n💡 Usage: node scripts/restore-database.js <backup-file>', 'cyan'));
      console.log(colorize('   Or: node scripts/restore-database.js ./backups/backup_2024-01-01_12-00-00.sql', 'cyan'));
      process.exit(0);
    }
    
    // Check if backup file exists
    if (!fs.existsSync(backupPath)) {
      // Try looking in backups directory
      const backupsPath = path.join(process.cwd(), 'backups', backupPath);
      if (fs.existsSync(backupsPath)) {
        backupPath = backupsPath;
      } else {
        console.log(colorize(`❌ Backup file not found: ${backupPath}`, 'red'));
        process.exit(1);
      }
    }
    
    // Confirm restore unless --force flag is used
    if (!args.includes('--force') && !args.includes('-f')) {
      const confirmed = await confirmRestore(backupPath);
      if (!confirmed) {
        console.log(colorize('❌ Restore cancelled by user', 'yellow'));
        process.exit(0);
      }
    }
    
    // Decompress if needed
    const decompressedPath = decompressBackup(backupPath);
    
    // Get database info
    const dbInfo = getDatabaseInfo();
    console.log(colorize(`📊 Database: ${dbInfo.protocol} on ${dbInfo.host}:${dbInfo.port}`, 'blue'));
    
    // Determine backup type and restore
    let success = false;
    
    if (decompressedPath.endsWith('.json')) {
      success = await restoreWithPrisma(decompressedPath);
    } else {
      switch (dbInfo.protocol) {
        case 'postgresql':
          success = await restorePostgreSQL(dbInfo, decompressedPath);
          break;
        case 'mysql':
          success = await restoreMySQL(dbInfo, decompressedPath);
          break;
        case 'file':
          success = await restoreSQLite(dbInfo, decompressedPath);
          break;
        default:
          console.log(colorize(`⚠️  Unknown database type: ${dbInfo.protocol}, using Prisma restore`, 'yellow'));
          success = await restoreWithPrisma(decompressedPath);
      }
    }
    
    // Clean up decompressed file if it was created
    if (decompressedPath !== backupPath && fs.existsSync(decompressedPath)) {
      fs.unlinkSync(decompressedPath);
    }
    
    if (!success) {
      throw new Error('Restore operation failed');
    }
    
    console.log(colorize('\n✅ Database restore completed successfully!', 'green'));
    console.log(colorize('💡 You may need to restart your application', 'cyan'));
    
  } catch (error) {
    console.error(colorize('\n❌ Restore failed:', 'red'), error.message);
    process.exit(1);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(colorize('\nCloneGPT Database Restore Script', 'cyan'));
  console.log(colorize('=================================\n', 'cyan'));
  console.log('Usage: node scripts/restore-database.js [backup-file] [options]\n');
  console.log('Arguments:');
  console.log('  backup-file        Path to backup file (optional - will list available if not provided)');
  console.log('\nOptions:');
  console.log('  --help, -h         Show this help message');
  console.log('  --force, -f        Skip confirmation prompt');
  console.log('\nExamples:');
  console.log('  node scripts/restore-database.js');
  console.log('  node scripts/restore-database.js backup_2024-01-01_12-00-00.sql');
  console.log('  node scripts/restore-database.js ./backups/backup_2024-01-01_12-00-00.sql --force');
  process.exit(0);
}

// Run the restore
main();

module.exports = {
  restorePostgreSQL,
  restoreMySQL,
  restoreSQLite,
  restoreWithPrisma,
  getDatabaseInfo,
  listAvailableBackups
};