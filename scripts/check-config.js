#!/usr/bin/env node

const { getConfig, validateConfig, isIntegrationConfigured } = require('../lib/config/index.ts')
const chalk = require('chalk')

console.log(chalk.blue.bold('🔧 CloneGPT Configuration Check\n'))

try {
  // Get current configuration
  const config = getConfig()
  
  // Validate configuration structure
  console.log(chalk.yellow('📋 Validating configuration structure...'))
  const validation = validateConfig(config)
  
  if (validation.valid) {
    console.log(chalk.green('✅ Configuration structure is valid\n'))
  } else {
    console.log(chalk.red('❌ Configuration validation failed:'))
    validation.errors.forEach(error => {
      console.log(chalk.red(`   - ${error}`))
    })
    console.log()
  }

  // Check environment
  console.log(chalk.yellow('🌍 Environment Information:'))
  console.log(`   Environment: ${chalk.cyan(config.app.environment)}`)
  console.log(`   App Name: ${chalk.cyan(config.app.name)}`)
  console.log(`   Version: ${chalk.cyan(config.app.version)}`)
  console.log(`   URL: ${chalk.cyan(config.app.url)}`)
  console.log()

  // Check database configuration
  console.log(chalk.yellow('🗄️  Database Configuration:'))
  const dbUrl = config.database.url
  if (dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')) {
    console.log(chalk.yellow('   ⚠️  Using local database'))
  } else {
    console.log(chalk.green('   ✅ Using remote database'))
  }
  console.log(`   Max Connections: ${chalk.cyan(config.database.maxConnections)}`)
  console.log(`   Connection Timeout: ${chalk.cyan(config.database.connectionTimeout)}ms`)
  console.log()

  // Check integrations
  console.log(chalk.yellow('🔌 Integration Status:'))
  
  const integrations = ['openai', 'stripe', 'github', 'vercel', 'email', 'analytics']
  let configuredCount = 0
  
  integrations.forEach(integration => {
    const isConfigured = isIntegrationConfigured(integration)
    const integrationConfig = config.integrations[integration]
    
    if (isConfigured) {
      console.log(chalk.green(`   ✅ ${integration.toUpperCase()}: Configured`))
      configuredCount++
    } else {
      console.log(chalk.yellow(`   ⚠️  ${integration.toUpperCase()}: Using demo/mock mode`))
    }
    
    if (integration === 'email') {
      console.log(`      Provider: ${chalk.cyan(integrationConfig.provider)}`)
    }
    if (integration === 'analytics') {
      console.log(`      Provider: ${chalk.cyan(integrationConfig.provider)}`)
    }
  })
  
  console.log()
  console.log(chalk.blue(`📊 Summary: ${configuredCount}/${integrations.length} integrations configured for production`))
  
  // Check features
  console.log(chalk.yellow('\n🚀 Feature Flags:'))
  console.log(`   Mocks Enabled: ${config.features.enableMocks ? chalk.yellow('Yes') : chalk.green('No')}`)
  console.log(`   Rate Limiting: ${config.features.enableRateLimit ? chalk.green('Enabled') : chalk.yellow('Disabled')}`)
  console.log(`   Analytics: ${config.features.enableAnalytics ? chalk.green('Enabled') : chalk.yellow('Disabled')}`)
  console.log(`   Caching: ${config.features.enableCaching ? chalk.green('Enabled') : chalk.yellow('Disabled')}`)
  
  // Check security
  console.log(chalk.yellow('\n🔒 Security Configuration:'))
  console.log(`   Rate Limiting: ${config.security.enableRateLimit ? chalk.green('Enabled') : chalk.yellow('Disabled')}`)
  console.log(`   Rate Limit: ${chalk.cyan(config.security.rateLimitMax)} requests per ${chalk.cyan(config.security.rateLimitWindow / 1000)}s`)
  console.log(`   CORS: ${config.security.enableCors ? chalk.green('Enabled') : chalk.yellow('Disabled')}`)
  console.log(`   CORS Origins: ${chalk.cyan(config.security.corsOrigins.join(', '))}`)

  // Production readiness check
  console.log(chalk.yellow('\n🏭 Production Readiness:'))
  
  const productionIssues = []
  
  if (config.app.environment === 'development') {
    productionIssues.push('Environment is set to development')
  }
  
  if (config.features.enableMocks) {
    productionIssues.push('Mock mode is enabled')
  }
  
  if (!config.security.enableRateLimit) {
    productionIssues.push('Rate limiting is disabled')
  }
  
  if (configuredCount < integrations.length / 2) {
    productionIssues.push('Less than half of integrations are configured')
  }
  
  if (dbUrl.includes('localhost')) {
    productionIssues.push('Using local database')
  }
  
  if (productionIssues.length === 0) {
    console.log(chalk.green('   ✅ Ready for production deployment'))
  } else {
    console.log(chalk.yellow('   ⚠️  Production readiness issues:'))
    productionIssues.forEach(issue => {
      console.log(chalk.yellow(`      - ${issue}`))
    })
  }

  // Recommendations
  console.log(chalk.yellow('\n💡 Recommendations:'))
  
  if (config.app.environment === 'development') {
    console.log(chalk.blue('   • Set NODE_ENV=production for production deployment'))
  }
  
  if (configuredCount < integrations.length) {
    console.log(chalk.blue('   • Configure remaining integrations for full functionality'))
  }
  
  if (!config.security.enableRateLimit && config.app.environment === 'production') {
    console.log(chalk.blue('   • Enable rate limiting for production security'))
  }
  
  if (dbUrl.includes('localhost') && config.app.environment === 'production') {
    console.log(chalk.blue('   • Use a production database service'))
  }

  console.log(chalk.green('\n✨ Configuration check complete!'))
  
  // Exit with appropriate code
  if (validation.valid && (config.app.environment === 'development' || productionIssues.length === 0)) {
    process.exit(0)
  } else {
    process.exit(1)
  }

} catch (error) {
  console.error(chalk.red('❌ Configuration check failed:'))
  console.error(chalk.red(error.message))
  process.exit(1)
}