#!/usr/bin/env node

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

console.log('🚀 Setting up CloneGPT project...\n')

// Colors for console output
const colors = {
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

function runCommand(command, description) {
  try {
    log(`📦 ${description}...`, 'blue')
    execSync(command, { stdio: 'inherit' })
    log(`✅ ${description} completed`, 'green')
  } catch (error) {
    log(`❌ ${description} failed: ${error.message}`, 'red')
    process.exit(1)
  }
}

function createEnvFile() {
  const envExample = path.join(process.cwd(), '.env.local.example')
  const envLocal = path.join(process.cwd(), '.env.local')
  
  if (!fs.existsSync(envLocal) && fs.existsSync(envExample)) {
    log('📝 Creating .env.local from example...', 'blue')
    fs.copyFileSync(envExample, envLocal)
    log('✅ .env.local created - please update with your values', 'yellow')
  }
}

function checkPrerequisites() {
  log('🔍 Checking prerequisites...', 'blue')
  
  try {
    execSync('node --version', { stdio: 'pipe' })
    execSync('npm --version', { stdio: 'pipe' })
    log('✅ Node.js and npm are installed', 'green')
  } catch (error) {
    log('❌ Node.js or npm not found. Please install Node.js first.', 'red')
    process.exit(1)
  }
}

async function main() {
  try {
    // Check prerequisites
    checkPrerequisites()
    
    // Create environment file
    createEnvFile()
    
    // Install dependencies
    runCommand('npm install', 'Installing dependencies')
    
    // Generate Prisma client
    runCommand('npm run db:generate', 'Generating Prisma client')
    
    // Setup database (if DATABASE_URL is configured)
    try {
      runCommand('npm run db:push', 'Setting up database schema')
      runCommand('npm run db:seed', 'Seeding database with initial data')
    } catch (error) {
      log('⚠️  Database setup skipped - configure DATABASE_URL in .env.local', 'yellow')
    }
    
    // Type check
    runCommand('npm run type-check', 'Type checking')
    
    // Lint code
    runCommand('npm run lint:fix', 'Linting and fixing code')
    
    // Run tests
    try {
      runCommand('npm run test', 'Running tests')
    } catch (error) {
      log('⚠️  Some tests failed - check and fix before deploying', 'yellow')
    }
    
    // Build project
    runCommand('npm run build', 'Building project')
    
    log('\n🎉 Project setup completed successfully!', 'green')
    log('\n📋 Next steps:', 'blue')
    log('1. Update .env.local with your API keys and database URL')
    log('2. Run "npm run dev" to start development server')
    log('3. Visit http://localhost:3000 to see your app')
    log('4. Run "npm run deploy" when ready to deploy to production')
    
  } catch (error) {
    log(`\n❌ Setup failed: ${error.message}`, 'red')
    process.exit(1)
  }
}

main()