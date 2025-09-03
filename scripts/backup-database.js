#!/usr/bin/env node

/**
 * Database Backup Script
 * 
 * This script creates backups of the CloneGPT database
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

function ensureBackupDirectory() {
  const backupDir = path.join(process.cwd(), 'backups');
  
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
    console.log(colorize('📁 Created backups directory', 'blue'));
  }
  
  return backupDir;
}

function getTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').split('T')[0] + '_' + 
         new Date().toISOString().replace(/[:.]/g, '-').split('T')[1].split('.')[0];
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

async function backupPostgreSQL(dbInfo, backupPath) {
  console.log(colorize('🐘 Creating PostgreSQL backup...', 'blue'));
  
  const command = `pg_dump "${dbInfo.fullUrl}" > "${backupPath}"`;
  
  try {
    execSync(command, { stdio: 'pipe' });
    return true;
  } catch (error) {
    console.log(colorize('⚠️  pg_dump not available, trying alternative method...', 'yellow'));
    
    // Alternative: Use Prisma to export data
    return await backupWithPrisma(backupPath);
  }
}

async function backupMySQL(dbInfo, backupPath) {
  console.log(colorize('🐬 Creating MySQL backup...', 'blue'));
  
  const command = `mysqldump -h ${dbInfo.host} -P ${dbInfo.port} -u ${dbInfo.username} -p${dbInfo.password} ${dbInfo.database} > "${backupPath}"`;
  
  try {
    execSync(command, { stdio: 'pipe' });
    return true;
  } catch (error) {
    console.log(colorize('⚠️  mysqldump not available, trying alternative method...', 'yellow'));
    
    // Alternative: Use Prisma to export data
    return await backupWithPrisma(backupPath);
  }
}

async function backupSQLite(dbInfo, backupPath) {
  console.log(colorize('📄 Creating SQLite backup...', 'blue'));
  
  // For SQLite, just copy the file
  const dbPath = dbInfo.fullUrl.replace('file:', '');
  
  try {
    fs.copyFileSync(dbPath, backupPath);
    return true;
  } catch (error) {
    console.log(colorize('⚠️  File copy failed, trying alternative method...', 'yellow'));
    return await backupWithPrisma(backupPath);
  }
}

async function backupWithPrisma(backupPath) {
  console.log(colorize('🔄 Creating backup using Prisma...', 'blue'));
  
  try {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    
    // Get all data from main tables
    const backup = {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      data: {}
    };
    
    const tables = [
      'user', 'project', 'deployment', 'subscription', 
      'analysis', 'integration', 'featureFlag', 'apiKey'
    ];
    
    for (const table of tables) {
      try {
        const data = await prisma[table].findMany();
        backup.data[table] = data;
        console.log(colorize(`  ✅ Exported ${table}: ${data.length} records`, 'green'));
      } catch (error) {
        console.log(colorize(`  ⚠️  Could not export ${table}: ${error.message}`, 'yellow'));
      }
    }
    
    // Write backup to file
    fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2));
    
    await prisma.$disconnect();
    return true;
    
  } catch (error) {
    console.error(colorize(`❌ Prisma backup failed: ${error.message}`, 'red'));
    return false;
  }
}

function compressBackup(backupPath) {
  console.log(colorize('🗜️  Compressing backup...', 'blue'));
  
  const compressedPath = backupPath + '.gz';
  
  try {
    execSync(`gzip "${backupPath}"`, { stdio: 'pipe' });
    console.log(colorize('✅ Backup compressed', 'green'));
    return compressedPath;
  } catch (error) {
    console.log(colorize('⚠️  Compression failed, keeping uncompressed backup', 'yellow'));
    return backupPath;
  }
}

function getBackupSize(filePath) {
  try {
    const stats = fs.statSync(filePath);
    const sizeInBytes = stats.size;
    
    if (sizeInBytes < 1024) {
      return `${sizeInBytes} B`;
    } else if (sizeInBytes < 1024 * 1024) {
      return `${(sizeInBytes / 1024).toFixed(2)} KB`;
    } else {
      return `${(sizeInBytes / (1024 * 1024)).toFixed(2)} MB`;
    }
  } catch (error) {
    return 'Unknown';
  }
}

function cleanOldBackups(backupDir, keepCount = 10) {
  console.log(colorize(`🧹 Cleaning old backups (keeping ${keepCount} most recent)...`, 'blue'));
  
  try {
    const files = fs.readdirSync(backupDir)
      .filter(file => file.startsWith('backup_') && (file.endsWith('.sql') || file.endsWith('.json') || file.endsWith('.gz')))
      .map(file => ({
        name: file,
        path: path.join(backupDir, file),
        mtime: fs.statSync(path.join(backupDir, file)).mtime
      }))
      .sort((a, b) => b.mtime - a.mtime);
    
    if (files.length > keepCount) {
      const filesToDelete = files.slice(keepCount);
      
      for (const file of filesToDelete) {
        fs.unlinkSync(file.path);
        console.log(colorize(`  🗑️  Deleted old backup: ${file.name}`, 'yellow'));
      }
      
      console.log(colorize(`✅ Cleaned ${filesToDelete.length} old backups`, 'green'));
    } else {
      console.log(colorize('✅ No old backups to clean', 'green'));
    }
  } catch (error) {
    console.log(colorize(`⚠️  Could not clean old backups: ${error.message}`, 'yellow'));
  }
}

async function main() {
  try {
    console.log(colorize('\n💾 CloneGPT Database Backup', 'cyan'));
    console.log(colorize('============================\n', 'cyan'));
    
    // Ensure backup directory exists
    const backupDir = ensureBackupDirectory();
    
    // Get database info
    const dbInfo = getDatabaseInfo();
    console.log(colorize(`📊 Database: ${dbInfo.protocol} on ${dbInfo.host}:${dbInfo.port}`, 'blue'));
    
    // Create backup filename
    const timestamp = getTimestamp();
    const extension = dbInfo.protocol === 'file' ? 'db' : 
                     dbInfo.protocol === 'postgresql' ? 'sql' : 
                     dbInfo.protocol === 'mysql' ? 'sql' : 'json';
    
    const backupFilename = `backup_${timestamp}.${extension}`;
    const backupPath = path.join(backupDir, backupFilename);
    
    console.log(colorize(`📝 Creating backup: ${backupFilename}`, 'blue'));
    
    // Create backup based on database type
    let success = false;
    
    switch (dbInfo.protocol) {
      case 'postgresql':
        success = await backupPostgreSQL(dbInfo, backupPath);
        break;
      case 'mysql':
        success = await backupMySQL(dbInfo, backupPath);
        break;
      case 'file':
        success = await backupSQLite(dbInfo, backupPath);
        break;
      default:
        console.log(colorize(`⚠️  Unknown database type: ${dbInfo.protocol}, using Prisma backup`, 'yellow'));
        success = await backupWithPrisma(backupPath.replace(`.${extension}`, '.json'));
    }
    
    if (!success) {
      throw new Error('Backup creation failed');
    }
    
    // Compress backup if requested
    const args = process.argv.slice(2);
    let finalPath = backupPath;
    
    if (args.includes('--compress') || args.includes('-c')) {
      finalPath = compressBackup(backupPath);
    }
    
    // Get backup size
    const backupSize = getBackupSize(finalPath);
    
    console.log(colorize('\n✅ Backup completed successfully!', 'green'));
    console.log(colorize(`📁 Location: ${finalPath}`, 'blue'));
    console.log(colorize(`📏 Size: ${backupSize}`, 'blue'));
    
    // Clean old backups if requested
    if (args.includes('--clean')) {
      const keepCount = parseInt(args[args.indexOf('--clean') + 1]) || 10;
      cleanOldBackups(backupDir, keepCount);
    }
    
    console.log(colorize('\n💡 Restore with: node scripts/restore-database.js <backup-file>', 'cyan'));
    
  } catch (error) {
    console.error(colorize('\n❌ Backup failed:', 'red'), error.message);
    process.exit(1);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(colorize('\nCloneGPT Database Backup Script', 'cyan'));
  console.log(colorize('================================\n', 'cyan'));
  console.log('Usage: node scripts/backup-database.js [options]\n');
  console.log('Options:');
  console.log('  --help, -h         Show this help message');
  console.log('  --compress, -c     Compress the backup file');
  console.log('  --clean [count]    Clean old backups (keep specified count, default: 10)');
  console.log('\nExamples:');
  console.log('  node scripts/backup-database.js');
  console.log('  node scripts/backup-database.js --compress');
  console.log('  node scripts/backup-database.js --clean 5');
  console.log('  node scripts/backup-database.js --compress --clean');
  process.exit(0);
}

// Run the backup
main();

module.exports = {
  backupPostgreSQL,
  backupMySQL,
  backupSQLite,
  backupWithPrisma,
  getDatabaseInfo,
  ensureBackupDirectory
};