#!/usr/bin/env node

const http = require('http')
const https = require('https')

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

async function checkEndpoint(url, name) {
  return new Promise((resolve) => {
    const startTime = Date.now()
    const client = url.startsWith('https') ? https : http
    
    const req = client.get(url, (res) => {
      const responseTime = Date.now() - startTime
      const status = res.statusCode
      
      if (status >= 200 && status < 300) {
        log(`✅ ${name}: ${status} (${responseTime}ms)`, 'green')
        resolve({ name, status: 'healthy', responseTime, statusCode: status })
      } else {
        log(`⚠️  ${name}: ${status} (${responseTime}ms)`, 'yellow')
        resolve({ name, status: 'warning', responseTime, statusCode: status })
      }
    })
    
    req.on('error', (error) => {
      log(`❌ ${name}: ${error.message}`, 'red')
      resolve({ name, status: 'error', error: error.message })
    })
    
    req.setTimeout(5000, () => {
      req.destroy()
      log(`❌ ${name}: Timeout`, 'red')
      resolve({ name, status: 'timeout' })
    })
  })
}

async function checkDatabase() {
  try {
    const { PrismaClient } = require('@prisma/client')
    const prisma = new PrismaClient()
    
    const startTime = Date.now()
    await prisma.$queryRaw`SELECT 1`
    const responseTime = Date.now() - startTime
    
    await prisma.$disconnect()
    
    log(`✅ Database: Connected (${responseTime}ms)`, 'green')
    return { name: 'Database', status: 'healthy', responseTime }
  } catch (error) {
    log(`❌ Database: ${error.message}`, 'red')
    return { name: 'Database', status: 'error', error: error.message }
  }
}

async function checkExternalServices() {
  const services = [
    { url: 'https://api.openai.com/v1/models', name: 'OpenAI API' },
    { url: 'https://api.stripe.com/v1/account', name: 'Stripe API' },
    { url: 'https://api.github.com', name: 'GitHub API' },
    { url: 'https://api.vercel.com/v2/user', name: 'Vercel API' }
  ]
  
  const results = []
  
  for (const service of services) {
    try {
      const result = await checkEndpoint(service.url, service.name)
      results.push(result)
    } catch (error) {
      results.push({ 
        name: service.name, 
        status: 'error', 
        error: error.message 
      })
    }
  }
  
  return results
}

async function main() {
  log('🏥 CloneGPT Health Check\n', 'blue')
  
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  
  // Check main application endpoints
  log('📡 Checking application endpoints...', 'blue')
  const appChecks = await Promise.all([
    checkEndpoint(`${baseUrl}`, 'Homepage'),
    checkEndpoint(`${baseUrl}/api/health`, 'Health API'),
    checkEndpoint(`${baseUrl}/api/analyze`, 'Analyze API'),
    checkEndpoint(`${baseUrl}/dashboard`, 'Dashboard')
  ])
  
  // Check database
  log('\n🗄️  Checking database connection...', 'blue')
  const dbCheck = await checkDatabase()
  
  // Check external services
  log('\n🌐 Checking external services...', 'blue')
  const serviceChecks = await checkExternalServices()
  
  // Summary
  const allChecks = [...appChecks, dbCheck, ...serviceChecks]
  const healthy = allChecks.filter(c => c.status === 'healthy').length
  const total = allChecks.length
  
  log(`\n📊 Health Summary: ${healthy}/${total} services healthy`, 
    healthy === total ? 'green' : healthy > total * 0.7 ? 'yellow' : 'red')
  
  // Exit with appropriate code
  if (healthy === total) {
    log('🎉 All systems operational!', 'green')
    process.exit(0)
  } else if (healthy > total * 0.7) {
    log('⚠️  Some issues detected but system is functional', 'yellow')
    process.exit(1)
  } else {
    log('🚨 Critical issues detected!', 'red')
    process.exit(2)
  }
}

main().catch(error => {
  log(`❌ Health check failed: ${error.message}`, 'red')
  process.exit(2)
})