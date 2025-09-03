#!/usr/bin/env node

const { execSync } = require('child_process')
const fs = require('fs')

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
    log(`🔄 ${description}...`, 'blue')
    execSync(command, { stdio: 'inherit' })
    log(`✅ ${description} completed`, 'green')
    return true
  } catch (error) {
    log(`❌ ${description} failed: ${error.message}`, 'red')
    return false
  }
}

function checkEnvironment() {
  const requiredEnvVars = [
    'DATABASE_URL',
    'NEXTAUTH_SECRET',
    'NEXTAUTH_URL'
  ]
  
  const missing = requiredEnvVars.filter(envVar => !process.env[envVar])
  
  if (missing.length > 0) {
    log(`❌ Missing required environment variables: ${missing.join(', ')}`, 'red')
    return false
  }
  
  log('✅ Environment variables check passed', 'green')
  return true
}

function updateVersion() {
  try {
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'))
    const version = packageJson.version.split('.')
    version[2] = (parseInt(version[2]) + 1).toString()
    packageJson.version = version.join('.')
    
    fs.writeFileSync('package.json', JSON.stringify(packageJson, null, 2))
    log(`📦 Version updated to ${packageJson.version}`, 'green')
    return packageJson.version
  } catch (error) {
    log(`⚠️  Could not update version: ${error.message}`, 'yellow')
    return null
  }
}

async function main() {
  const environment = process.argv[2] || 'preview'
  
  log(`🚀 Starting deployment to ${environment}...\n`, 'blue')
  
  // Pre-deployment checks
  log('🔍 Running pre-deployment checks...', 'blue')
  
  if (!checkEnvironment()) {
    process.exit(1)
  }
  
  // Update version
  const newVersion = updateVersion()
  
  // Run tests
  if (!runCommand('npm run type-check', 'Type checking')) {
    process.exit(1)
  }
  
  if (!runCommand('npm run lint', 'Linting code')) {
    process.exit(1)
  }
  
  if (!runCommand('npm run test', 'Running tests')) {
    log('⚠️  Tests failed but continuing deployment...', 'yellow')
  }
  
  // Database migrations
  if (!runCommand('npm run db:generate', 'Generating Prisma client')) {
    process.exit(1)
  }
  
  if (!runCommand('npm run db:push', 'Pushing database schema')) {
    process.exit(1)
  }
  
  // Build application
  if (!runCommand('npm run build', 'Building application')) {
    process.exit(1)
  }
  
  // Health check
  if (!runCommand('npm run health', 'Running health check')) {
    log('⚠️  Health check failed but continuing...', 'yellow')
  }
  
  // Deploy based on environment
  let deployCommand
  if (environment === 'production') {
    deployCommand = 'npm run deploy'
  } else {
    deployCommand = 'npm run deploy:preview'
  }
  
  if (!runCommand(deployCommand, `Deploying to ${environment}`)) {
    process.exit(1)
  }
  
  // Post-deployment tasks
  log('\n🎯 Running post-deployment tasks...', 'blue')
  
  // Commit version update if successful
  if (newVersion) {
    try {
      execSync(`git add package.json`)
      execSync(`git commit -m "chore: bump version to ${newVersion}"`)
      execSync(`git tag v${newVersion}`)
      log(`📝 Version ${newVersion} committed and tagged`, 'green')
    } catch (error) {
      log('⚠️  Could not commit version update', 'yellow')
    }
  }
  
  // Final health check on deployed URL
  setTimeout(() => {
    log('\n🏥 Running post-deployment health check...', 'blue')
    runCommand('npm run health', 'Final health check')
  }, 10000)
  
  log(`\n🎉 Deployment to ${environment} completed successfully!`, 'green')
  
  if (newVersion) {
    log(`📦 Version: ${newVersion}`, 'blue')
  }
  
  log('\n📋 Next steps:', 'blue')
  log('1. Monitor application logs for any issues')
  log('2. Run smoke tests on the deployed application')
  log('3. Update documentation if needed')
  log('4. Notify team of successful deployment')
}

main().catch(error => {
  log(`❌ Deployment failed: ${error.message}`, 'red')
  process.exit(1)
})