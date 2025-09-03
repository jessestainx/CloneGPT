#!/usr/bin/env node

const http = require('http')
const https = require('https')
const fs = require('fs')
const path = require('path')

const colors = {
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
}

function log(message, color = 'reset') {
  const timestamp = new Date().toISOString()
  console.log(`${colors[color]}[${timestamp}] ${message}${colors.reset}`)
}

class Monitor {
  constructor() {
    this.config = {
      interval: 30000, // 30 seconds
      timeout: 5000,   // 5 seconds
      retries: 3,
      endpoints: [
        { url: 'http://localhost:3000', name: 'Homepage' },
        { url: 'http://localhost:3000/api/health', name: 'Health API' },
        { url: 'http://localhost:3000/dashboard', name: 'Dashboard' }
      ]
    }
    
    this.stats = {
      startTime: Date.now(),
      checks: 0,
      failures: 0,
      lastCheck: null,
      endpoints: {}
    }
    
    this.logFile = path.join(process.cwd(), 'logs', 'monitor.log')
    this.ensureLogDir()
  }
  
  ensureLogDir() {
    const logDir = path.dirname(this.logFile)
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true })
    }
  }
  
  writeLog(message) {
    const timestamp = new Date().toISOString()
    const logEntry = `[${timestamp}] ${message}\n`
    fs.appendFileSync(this.logFile, logEntry)
  }
  
  async checkEndpoint(endpoint) {
    return new Promise((resolve) => {
      const startTime = Date.now()
      const client = endpoint.url.startsWith('https') ? https : http
      
      const req = client.get(endpoint.url, (res) => {
        const responseTime = Date.now() - startTime
        const success = res.statusCode >= 200 && res.statusCode < 400
        
        resolve({
          success,
          responseTime,
          statusCode: res.statusCode,
          endpoint: endpoint.name
        })
      })
      
      req.on('error', (error) => {
        const responseTime = Date.now() - startTime
        resolve({
          success: false,
          responseTime,
          error: error.message,
          endpoint: endpoint.name
        })
      })
      
      req.setTimeout(this.config.timeout, () => {
        req.destroy()
        const responseTime = Date.now() - startTime
        resolve({
          success: false,
          responseTime,
          error: 'Timeout',
          endpoint: endpoint.name
        })
      })
    })
  }
  
  async checkDatabase() {
    try {
      const { PrismaClient } = require('@prisma/client')
      const prisma = new PrismaClient()
      
      const startTime = Date.now()
      await prisma.$queryRaw`SELECT 1`
      const responseTime = Date.now() - startTime
      
      await prisma.$disconnect()
      
      return {
        success: true,
        responseTime,
        endpoint: 'Database'
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
        endpoint: 'Database'
      }
    }
  }
  
  async runChecks() {
    this.stats.checks++
    this.stats.lastCheck = new Date()
    
    log('🔍 Running health checks...', 'blue')
    
    // Check all endpoints
    const endpointChecks = await Promise.all(
      this.config.endpoints.map(endpoint => this.checkEndpoint(endpoint))
    )
    
    // Check database
    const dbCheck = await this.checkDatabase()
    
    const allChecks = [...endpointChecks, dbCheck]
    
    // Process results
    let hasFailures = false
    
    for (const check of allChecks) {
      const endpointStats = this.stats.endpoints[check.endpoint] || {
        totalChecks: 0,
        failures: 0,
        avgResponseTime: 0,
        lastSuccess: null,
        lastFailure: null
      }
      
      endpointStats.totalChecks++
      
      if (check.success) {
        endpointStats.lastSuccess = new Date()
        endpointStats.avgResponseTime = 
          (endpointStats.avgResponseTime + check.responseTime) / 2
        
        log(`✅ ${check.endpoint}: ${check.statusCode || 'OK'} (${check.responseTime}ms)`, 'green')
      } else {
        endpointStats.failures++
        endpointStats.lastFailure = new Date()
        hasFailures = true
        this.stats.failures++
        
        log(`❌ ${check.endpoint}: ${check.error || check.statusCode} (${check.responseTime}ms)`, 'red')
        this.writeLog(`FAILURE: ${check.endpoint} - ${check.error || check.statusCode}`)
      }
      
      this.stats.endpoints[check.endpoint] = endpointStats
    }
    
    if (!hasFailures) {
      log('🎉 All checks passed', 'green')
    }
    
    return !hasFailures
  }
  
  printStats() {
    const uptime = Date.now() - this.stats.startTime
    const uptimeHours = Math.floor(uptime / (1000 * 60 * 60))
    const uptimeMinutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60))
    
    log('\n📊 Monitor Statistics:', 'blue')
    log(`   Uptime: ${uptimeHours}h ${uptimeMinutes}m`)
    log(`   Total Checks: ${this.stats.checks}`)
    log(`   Total Failures: ${this.stats.failures}`)
    log(`   Success Rate: ${((this.stats.checks - this.stats.failures) / this.stats.checks * 100).toFixed(1)}%`)
    log(`   Last Check: ${this.stats.lastCheck?.toLocaleTimeString()}`)
    
    log('\n🎯 Endpoint Statistics:', 'blue')
    for (const [name, stats] of Object.entries(this.stats.endpoints)) {
      const successRate = ((stats.totalChecks - stats.failures) / stats.totalChecks * 100).toFixed(1)
      log(`   ${name}: ${successRate}% success, ${Math.round(stats.avgResponseTime)}ms avg`)
    }
  }
  
  async start() {
    log('🚀 Starting CloneGPT Monitor...', 'blue')
    log(`📡 Monitoring ${this.config.endpoints.length + 1} endpoints every ${this.config.interval/1000}s`, 'blue')
    
    // Initial check
    await this.runChecks()
    
    // Set up interval
    const interval = setInterval(async () => {
      try {
        await this.runChecks()
        
        // Print stats every 10 checks
        if (this.stats.checks % 10 === 0) {
          this.printStats()
        }
      } catch (error) {
        log(`❌ Monitor error: ${error.message}`, 'red')
        this.writeLog(`MONITOR ERROR: ${error.message}`)
      }
    }, this.config.interval)
    
    // Handle graceful shutdown
    process.on('SIGINT', () => {
      log('\n🛑 Stopping monitor...', 'yellow')
      clearInterval(interval)
      this.printStats()
      process.exit(0)
    })
    
    // Keep process alive
    process.stdin.resume()
  }
}

async function main() {
  const monitor = new Monitor()
  await monitor.start()
}

if (require.main === module) {
  main().catch(error => {
    log(`❌ Monitor failed to start: ${error.message}`, 'red')
    process.exit(1)
  })
}

module.exports = Monitor