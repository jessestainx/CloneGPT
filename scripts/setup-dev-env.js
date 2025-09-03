#!/usr/bin/env node

const fs = require('fs')
const path = require('path')
const chalk = require('chalk')

console.log(chalk.blue.bold('🚀 CloneGPT Development Environment Setup\n'))

// Check if .env.local exists
const envPath = path.join(process.cwd(), '.env.local')
const envExamplePath = path.join(process.cwd(), '.env.local.example')

if (!fs.existsSync(envPath)) {
  console.log(chalk.yellow('📝 Creating .env.local from example...'))
  
  if (fs.existsSync(envExamplePath)) {
    fs.copyFileSync(envExamplePath, envPath)
    console.log(chalk.green('✅ .env.local created successfully'))
  } else {
    console.log(chalk.yellow('⚠️  .env.local.example not found, creating basic .env.local...'))
    
    const basicEnv = `# CloneGPT Development Environment
NODE_ENV=development

# Database (required for production)
DATABASE_URL="postgresql://postgres:password@localhost:5432/clonegpt"

# Authentication (required)
NEXTAUTH_SECRET="development-secret-key-very-long-and-secure"
NEXTAUTH_URL="http://localhost:3000"

# OpenAI (optional - uses mock data if not provided)
OPENAI_API_KEY="sk-demo-key-for-development"

# OAuth Providers (optional)
GOOGLE_CLIENT_ID="demo-google-id"
GOOGLE_CLIENT_SECRET="demo-google-secret"
GITHUB_ID="demo-github-id"
GITHUB_SECRET="demo-github-secret"

# Stripe (optional - uses demo mode if not provided)
STRIPE_SECRET_KEY="sk_test_demo"
STRIPE_PUBLISHABLE_KEY="pk_test_demo"
STRIPE_WEBHOOK_SECRET="whsec_demo"

# GitHub Integration (optional - for repository creation)
GITHUB_TOKEN="ghp_demo"

# Vercel Integration (optional - for deployment automation)
VERCEL_TOKEN="demo-token"

# Email Service (optional - uses mock if not provided)
EMAIL_PROVIDER="mock"
RESEND_API_KEY="demo-key"
SENDGRID_API_KEY="demo-key"

# Analytics (optional - uses mock if not provided)
ANALYTICS_PROVIDER="mock"
VERCEL_ANALYTICS_ID="demo-analytics-id"
GOOGLE_ANALYTICS_ID="GA_demo-tracking-id"
`
    
    fs.writeFileSync(envPath, basicEnv)
    console.log(chalk.green('✅ Basic .env.local created'))
  }
} else {
  console.log(chalk.green('✅ .env.local already exists'))
}

// Check Node.js version
console.log(chalk.yellow('\n🔍 Checking Node.js version...'))
const nodeVersion = process.version
const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0])

if (majorVersion >= 18) {
  console.log(chalk.green(`✅ Node.js ${nodeVersion} is supported`))
} else {
  console.log(chalk.red(`❌ Node.js ${nodeVersion} is not supported. Please upgrade to Node.js 18+`))
  process.exit(1)
}

// Check if package.json exists
console.log(chalk.yellow('\n📦 Checking package.json...'))
const packageJsonPath = path.join(process.cwd(), 'package.json')

if (fs.existsSync(packageJsonPath)) {
  console.log(chalk.green('✅ package.json found'))
  
  try {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
    console.log(`   Name: ${chalk.cyan(packageJson.name)}`)
    console.log(`   Version: ${chalk.cyan(packageJson.version)}`)
  } catch (error) {
    console.log(chalk.yellow('⚠️  Could not parse package.json'))
  }
} else {
  console.log(chalk.red('❌ package.json not found'))
  process.exit(1)
}

// Check if node_modules exists
console.log(chalk.yellow('\n📚 Checking dependencies...'))
const nodeModulesPath = path.join(process.cwd(), 'node_modules')

if (fs.existsSync(nodeModulesPath)) {
  console.log(chalk.green('✅ node_modules found'))
} else {
  console.log(chalk.yellow('⚠️  node_modules not found. Run npm install to install dependencies.'))
}

// Check database configuration
console.log(chalk.yellow('\n🗄️  Database Setup Recommendations:'))
console.log(chalk.blue('   For local development, you can use:'))
console.log(chalk.blue('   • PostgreSQL locally (recommended)'))
console.log(chalk.blue('   • Docker: docker run --name postgres -e POSTGRES_PASSWORD=password -p 5432:5432 -d postgres'))
console.log(chalk.blue('   • Cloud services: Neon, Supabase, or Railway'))

// Check Prisma setup
const prismaSchemaPath = path.join(process.cwd(), 'prisma', 'schema.prisma')
if (fs.existsSync(prismaSchemaPath)) {
  console.log(chalk.green('✅ Prisma schema found'))
  console.log(chalk.blue('   Run: npm run db:setup to initialize the database'))
} else {
  console.log(chalk.yellow('⚠️  Prisma schema not found'))
}

// Development workflow recommendations
console.log(chalk.yellow('\n🛠️  Development Workflow:'))
console.log(chalk.blue('   1. Configure your .env.local file with real API keys (optional)'))
console.log(chalk.blue('   2. Set up your database: npm run db:setup'))
console.log(chalk.blue('   3. Start development server: npm run dev'))
console.log(chalk.blue('   4. Check configuration: npm run check:config'))

// Integration setup recommendations
console.log(chalk.yellow('\n🔌 Integration Setup (Optional):'))
console.log(chalk.blue('   • OpenAI: Get API key from https://platform.openai.com/'))
console.log(chalk.blue('   • Stripe: Get keys from https://dashboard.stripe.com/'))
console.log(chalk.blue('   • GitHub: Create personal access token'))
console.log(chalk.blue('   • Vercel: Get token from https://vercel.com/account/tokens'))

// Production deployment recommendations
console.log(chalk.yellow('\n🚀 Production Deployment:'))
console.log(chalk.blue('   • Use environment variables for all secrets'))
console.log(chalk.blue('   • Set NODE_ENV=production'))
console.log(chalk.blue('   • Use production database service'))
console.log(chalk.blue('   • Configure real integration API keys'))
console.log(chalk.blue('   • Run: npm run check:config to verify setup'))

console.log(chalk.green('\n✨ Development environment setup complete!'))
console.log(chalk.blue('   Next steps: npm run dev to start the development server'))

// Check if we should run additional setup
const shouldRunDbSetup = process.argv.includes('--db')
const shouldRunInstall = process.argv.includes('--install')

if (shouldRunInstall) {
  console.log(chalk.yellow('\n📦 Installing dependencies...'))
  const { execSync } = require('child_process')
  try {
    execSync('npm install', { stdio: 'inherit' })
    console.log(chalk.green('✅ Dependencies installed'))
  } catch (error) {
    console.log(chalk.red('❌ Failed to install dependencies'))
    process.exit(1)
  }
}

if (shouldRunDbSetup) {
  console.log(chalk.yellow('\n🗄️  Setting up database...'))
  const { execSync } = require('child_process')
  try {
    execSync('npm run db:setup', { stdio: 'inherit' })
    console.log(chalk.green('✅ Database setup complete'))
  } catch (error) {
    console.log(chalk.red('❌ Database setup failed. Make sure PostgreSQL is running.'))
  }
}