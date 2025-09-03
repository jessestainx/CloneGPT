#!/usr/bin/env node

/**
 * Quick test script to verify CloneGPT setup
 */

const fs = require('fs');
const path = require('path');

// Colors for output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m'
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

console.log(`
${colors.cyan}================================
   CloneGPT Setup Test
================================${colors.reset}
`);

// Test 1: Check if .env.local exists
console.log('1. Checking environment file...');
const envPath = path.join(__dirname, '.env.local');
if (fs.existsSync(envPath)) {
  log('   ✅ .env.local found', colors.green);
} else {
  log('   ❌ .env.local not found', colors.red);
  log('   Please create .env.local with your configuration', colors.yellow);
}

// Test 2: Check if node_modules exists
console.log('\n2. Checking dependencies...');
const nodeModulesPath = path.join(__dirname, 'node_modules');
if (fs.existsSync(nodeModulesPath)) {
  log('   ✅ node_modules found', colors.green);
  
  // Check for specific packages
  const requiredPackages = [
    '@prisma/client',
    'next',
    'react',
    'next-auth'
  ];
  
  requiredPackages.forEach(pkg => {
    const pkgPath = path.join(nodeModulesPath, pkg);
    if (fs.existsSync(pkgPath)) {
      log(`   ✅ ${pkg} installed`, colors.green);
    } else {
      log(`   ❌ ${pkg} not found`, colors.red);
    }
  });
} else {
  log('   ❌ node_modules not found', colors.red);
  log('   Run: npm install', colors.yellow);
}

// Test 3: Check Prisma schema
console.log('\n3. Checking Prisma schema...');
const schemaPath = path.join(__dirname, 'prisma', 'schema.prisma');
if (fs.existsSync(schemaPath)) {
  log('   ✅ schema.prisma found', colors.green);
} else {
  log('   ❌ schema.prisma not found', colors.red);
}

// Test 4: Check if Prisma client can be generated
console.log('\n4. Checking Prisma client...');
try {
  const prismaClientPath = path.join(nodeModulesPath, '.prisma', 'client');
  if (fs.existsSync(prismaClientPath)) {
    log('   ✅ Prisma client generated', colors.green);
  } else {
    log('   ⚠️  Prisma client not generated', colors.yellow);
    log('   Run: npx prisma generate', colors.yellow);
  }
} catch (error) {
  log('   ❌ Error checking Prisma client', colors.red);
}

// Test 5: Check package.json scripts
console.log('\n5. Checking package.json scripts...');
const packageJsonPath = path.join(__dirname, 'package.json');
if (fs.existsSync(packageJsonPath)) {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const requiredScripts = ['dev', 'build', 'db:setup', 'db:push'];
  
  requiredScripts.forEach(script => {
    if (packageJson.scripts && packageJson.scripts[script]) {
      log(`   ✅ Script "${script}" found`, colors.green);
    } else {
      log(`   ❌ Script "${script}" missing`, colors.red);
    }
  });
} else {
  log('   ❌ package.json not found', colors.red);
}

// Test 6: Check critical files
console.log('\n6. Checking critical files...');
const criticalFiles = [
  'lib/database.ts',
  'app/api/auth/[...nextauth]/route.ts',
  'lib/openai.ts',
  'types/next-auth.d.ts'
];

criticalFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    log(`   ✅ ${file} exists`, colors.green);
  } else {
    log(`   ❌ ${file} missing`, colors.red);
  }
});

// Summary
console.log(`
${colors.cyan}================================
   Summary
================================${colors.reset}
`);

// Load .env.local if it exists
if (fs.existsSync(envPath)) {
  require('dotenv').config({ path: envPath });
  
  // Check critical environment variables
  const criticalEnvVars = [
    'DATABASE_URL',
    'NEXTAUTH_SECRET',
    'NEXTAUTH_URL'
  ];
  
  console.log('Environment Variables:');
  criticalEnvVars.forEach(envVar => {
    if (process.env[envVar]) {
      if (envVar === 'DATABASE_URL' || envVar === 'NEXTAUTH_SECRET') {
        log(`   ✅ ${envVar} is set (hidden for security)`, colors.green);
      } else {
        log(`   ✅ ${envVar} = ${process.env[envVar]}`, colors.green);
      }
    } else {
      log(`   ❌ ${envVar} not set`, colors.red);
    }
  });
  
  // Check optional but important env vars
  console.log('\nOptional API Keys:');
  const optionalEnvVars = [
    'OPENAI_API_KEY',
    'STRIPE_SECRET_KEY',
    'GITHUB_TOKEN'
  ];
  
  optionalEnvVars.forEach(envVar => {
    if (process.env[envVar] && 
        !process.env[envVar].includes('your-') && 
        !process.env[envVar].includes('demo')) {
      log(`   ✅ ${envVar} configured`, colors.green);
    } else {
      log(`   ⚠️  ${envVar} not configured (using mock)`, colors.yellow);
    }
  });
}

console.log(`
${colors.cyan}================================
   Next Steps
================================${colors.reset}

1. If any ❌ errors above, fix them first
2. Run: ${colors.green}npm run db:setup${colors.reset} to setup database
3. Run: ${colors.green}npm run dev${colors.reset} to start development server
4. Visit: ${colors.green}http://localhost:3000${colors.reset}

${colors.yellow}Need help? Check SETUP_AND_STATUS.md${colors.reset}
`);