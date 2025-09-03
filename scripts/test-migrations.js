#!/usr/bin/env node

/**
 * Migration Testing Script
 * 
 * This script tests the database migration system to ensure it works correctly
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

function runCommandSilent(command) {
  try {
    const output = execSync(command, { 
      encoding: 'utf8',
      cwd: process.cwd()
    });
    return { success: true, output };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function testMigrationSystem() {
  console.log(colorize('\n🧪 Testing Migration System', 'cyan'));
  console.log(colorize('==============================\n', 'cyan'));
  
  let testsPassed = 0;
  let testsTotal = 0;
  
  // Test 1: Check if migration system is accessible
  testsTotal++;
  console.log(colorize('Test 1: Migration system accessibility', 'blue'));
  
  const helpResult = runCommandSilent('npx tsx lib/database/migrations.ts --help');
  if (helpResult.success) {
    console.log(colorize('  ✅ Migration system is accessible', 'green'));
    testsPassed++;
  } else {
    console.log(colorize('  ❌ Migration system is not accessible', 'red'));
    console.log(colorize(`     Error: ${helpResult.error}`, 'red'));
  }
  
  // Test 2: Database connection
  testsTotal++;
  console.log(colorize('\nTest 2: Database connection', 'blue'));
  
  const healthResult = runCommandSilent('npx tsx lib/database/migrations.ts --health');
  if (healthResult.success) {
    console.log(colorize('  ✅ Database connection successful', 'green'));
    testsPassed++;
  } else {
    console.log(colorize('  ❌ Database connection failed', 'red'));
    console.log(colorize(`     Error: ${healthResult.error}`, 'red'));
  }
  
  // Test 3: Backup creation
  testsTotal++;
  console.log(colorize('\nTest 3: Backup creation', 'blue'));
  
  const backupResult = runCommandSilent('npx tsx lib/database/migrations.ts --backup');
  if (backupResult.success) {
    console.log(colorize('  ✅ Backup creation successful', 'green'));
    testsPassed++;
    
    // Check if backup file was created
    const backupDir = path.join(process.cwd(), 'backups');
    if (fs.existsSync(backupDir)) {
      const backupFiles = fs.readdirSync(backupDir)
        .filter(file => file.startsWith('backup_') && file.endsWith('.json'));
      
      if (backupFiles.length > 0) {
        console.log(colorize(`    📁 Found ${backupFiles.length} backup file(s)`, 'blue'));
      }
    }
  } else {
    console.log(colorize('  ❌ Backup creation failed', 'red'));
    console.log(colorize(`     Error: ${backupResult.error}`, 'red'));
  }
  
  // Test 4: Statistics generation
  testsTotal++;
  console.log(colorize('\nTest 4: Statistics generation', 'blue'));
  
  const statsResult = runCommandSilent('npx tsx lib/database/migrations.ts --stats');
  if (statsResult.success) {
    console.log(colorize('  ✅ Statistics generation successful', 'green'));
    testsPassed++;
  } else {
    console.log(colorize('  ❌ Statistics generation failed', 'red'));
    console.log(colorize(`     Error: ${statsResult.error}`, 'red'));
  }
  
  // Test 5: Seeding (if in development)
  if (process.env.NODE_ENV !== 'production') {
    testsTotal++;
    console.log(colorize('\nTest 5: Data seeding', 'blue'));
    
    const seedResult = runCommandSilent('npx tsx lib/database/migrations.ts --seed-initial');
    if (seedResult.success) {
      console.log(colorize('  ✅ Data seeding successful', 'green'));
      testsPassed++;
    } else {
      console.log(colorize('  ❌ Data seeding failed', 'red'));
      console.log(colorize(`     Error: ${seedResult.error}`, 'red'));
    }
  }
  
  // Test 6: Configuration validation
  testsTotal++;
  console.log(colorize('\nTest 6: Configuration validation', 'blue'));
  
  try {
    require('dotenv').config({ path: '.env.local' });
    require('dotenv').config({ path: '.env' });
    
    const requiredEnvVars = ['DATABASE_URL'];
    const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
    
    if (missingVars.length === 0) {
      console.log(colorize('  ✅ Configuration validation successful', 'green'));
      testsPassed++;
    } else {
      console.log(colorize('  ❌ Configuration validation failed', 'red'));
      console.log(colorize(`     Missing variables: ${missingVars.join(', ')}`, 'red'));
    }
  } catch (error) {
    console.log(colorize('  ❌ Configuration validation failed', 'red'));
    console.log(colorize(`     Error: ${error.message}`, 'red'));
  }
  
  // Test 7: Prisma client generation
  testsTotal++;
  console.log(colorize('\nTest 7: Prisma client generation', 'blue'));
  
  const generateResult = runCommandSilent('npx prisma generate');
  if (generateResult.success) {
    console.log(colorize('  ✅ Prisma client generation successful', 'green'));
    testsPassed++;
  } else {
    console.log(colorize('  ❌ Prisma client generation failed', 'red'));
    console.log(colorize(`     Error: ${generateResult.error}`, 'red'));
  }
  
  // Test 8: Schema validation
  testsTotal++;
  console.log(colorize('\nTest 8: Schema validation', 'blue'));
  
  const validateResult = runCommandSilent('npx prisma validate');
  if (validateResult.success) {
    console.log(colorize('  ✅ Schema validation successful', 'green'));
    testsPassed++;
  } else {
    console.log(colorize('  ❌ Schema validation failed', 'red'));
    console.log(colorize(`     Error: ${validateResult.error}`, 'red'));
  }
  
  // Test Results Summary
  console.log(colorize('\n📊 Test Results Summary', 'cyan'));
  console.log(colorize('========================\n', 'cyan'));
  
  const passRate = Math.round((testsPassed / testsTotal) * 100);
  const statusColor = passRate >= 80 ? 'green' : passRate >= 60 ? 'yellow' : 'red';
  
  console.log(colorize(`Tests Passed: ${testsPassed}/${testsTotal} (${passRate}%)`, statusColor));
  
  if (testsPassed === testsTotal) {
    console.log(colorize('🎉 All tests passed! Migration system is working correctly.', 'green'));
  } else if (passRate >= 80) {
    console.log(colorize('⚠️  Most tests passed. Some minor issues detected.', 'yellow'));
  } else {
    console.log(colorize('❌ Multiple tests failed. Please check the migration system.', 'red'));
  }
  
  // Recommendations
  console.log(colorize('\n💡 Recommendations:', 'blue'));
  
  if (testsPassed < testsTotal) {
    console.log('• Check database connection and credentials');
    console.log('• Ensure all required environment variables are set');
    console.log('• Verify Prisma schema is valid');
    console.log('• Check file permissions for backup directory');
  } else {
    console.log('• Migration system is ready for use');
    console.log('• Consider running regular health checks');
    console.log('• Set up automated backups for production');
  }
  
  return testsPassed === testsTotal;
}

async function testPerformance() {
  console.log(colorize('\n⚡ Performance Tests', 'cyan'));
  console.log(colorize('===================\n', 'cyan'));
  
  // Test migration speed
  console.log(colorize('Testing migration performance...', 'blue'));
  
  const startTime = Date.now();
  const result = runCommandSilent('npx tsx lib/database/migrations.ts --health');
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  
  if (result.success) {
    console.log(colorize(`✅ Health check completed in ${duration}ms`, 'green'));
    
    if (duration < 5000) {
      console.log(colorize('🚀 Excellent performance!', 'green'));
    } else if (duration < 10000) {
      console.log(colorize('👍 Good performance', 'yellow'));
    } else {
      console.log(colorize('⚠️  Slow performance - consider optimization', 'red'));
    }
  } else {
    console.log(colorize('❌ Performance test failed', 'red'));
  }
}

async function main() {
  try {
    console.log(colorize('\n🧪 CloneGPT Migration System Tests', 'cyan'));
    console.log(colorize('====================================\n', 'cyan'));
    
    const args = process.argv.slice(2);
    
    if (args.includes('--help') || args.includes('-h')) {
      console.log('Usage: node scripts/test-migrations.js [options]\n');
      console.log('Options:');
      console.log('  --help, -h         Show this help message');
      console.log('  --performance      Run performance tests');
      console.log('  --quick           Run quick tests only');
      console.log('\nExamples:');
      console.log('  node scripts/test-migrations.js');
      console.log('  node scripts/test-migrations.js --performance');
      console.log('  node scripts/test-migrations.js --quick');
      process.exit(0);
    }
    
    // Run main tests
    const success = await testMigrationSystem();
    
    // Run performance tests if requested
    if (args.includes('--performance')) {
      await testPerformance();
    }
    
    // Exit with appropriate code
    process.exit(success ? 0 : 1);
    
  } catch (error) {
    console.error(colorize('\n❌ Test execution failed:', 'red'), error.message);
    process.exit(1);
  }
}

// Handle command line arguments
if (require.main === module) {
  main();
}

module.exports = {
  testMigrationSystem,
  testPerformance
};