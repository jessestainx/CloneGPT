import { logger } from './logger'

interface PerformanceMetric {
  name: string
  value: number
  timestamp: string
  tags?: Record<string, string>
}

interface HealthCheck {
  service: string
  status: 'healthy' | 'unhealthy' | 'degraded'
  responseTime: number
  lastCheck: string
  error?: string
}

class MonitoringService {
  private metrics: PerformanceMetric[] = []
  private healthChecks: Map<string, HealthCheck> = new Map()
  private alerts: Array<{ message: string; level: 'warning' | 'critical'; timestamp: string }> = []

  recordMetric(name: string, value: number, tags?: Record<string, string>) {
    const metric: PerformanceMetric = {
      name,
      value,
      timestamp: new Date().toISOString(),
      tags
    }

    this.metrics.push(metric)
    
    // Keep only last 1000 metrics
    if (this.metrics.length > 1000) {
      this.metrics = this.metrics.slice(-1000)
    }

    // Check for alerts
    this.checkAlerts(metric)
  }

  async performHealthCheck(service: string, checkFn: () => Promise<boolean>): Promise<HealthCheck> {
    const startTime = Date.now()
    
    try {
      const isHealthy = await checkFn()
      const responseTime = Date.now() - startTime
      
      const healthCheck: HealthCheck = {
        service,
        status: isHealthy ? 'healthy' : 'unhealthy',
        responseTime,
        lastCheck: new Date().toISOString()
      }

      this.healthChecks.set(service, healthCheck)
      
      if (!isHealthy) {
        this.createAlert(`Service ${service} is unhealthy`, 'critical')
      }

      return healthCheck
    } catch (error) {
      const healthCheck: HealthCheck = {
        service,
        status: 'unhealthy',
        responseTime: Date.now() - startTime,
        lastCheck: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error'
      }

      this.healthChecks.set(service, healthCheck)
      this.createAlert(`Service ${service} failed health check: ${healthCheck.error}`, 'critical')
      
      return healthCheck
    }
  }

  getMetrics(name?: string, limit = 100) {
    let filteredMetrics = this.metrics
    
    if (name) {
      filteredMetrics = this.metrics.filter(metric => metric.name === name)
    }
    
    return filteredMetrics.slice(-limit)
  }

  getHealthStatus() {
    const services = Array.from(this.healthChecks.values())
    const healthy = services.filter(s => s.status === 'healthy').length
    const total = services.length
    
    return {
      overall: total === 0 ? 'unknown' : healthy === total ? 'healthy' : 'degraded',
      services: Object.fromEntries(this.healthChecks),
      summary: {
        total,
        healthy,
        unhealthy: services.filter(s => s.status === 'unhealthy').length,
        degraded: services.filter(s => s.status === 'degraded').length
      }
    }
  }

  getAlerts(limit = 50) {
    return this.alerts.slice(-limit).reverse()
  }

  private checkAlerts(metric: PerformanceMetric) {
    // Response time alerts
    if (metric.name === 'api_response_time' && metric.value > 5000) {
      this.createAlert(`High API response time: ${metric.value}ms`, 'warning')
    }

    // Error rate alerts
    if (metric.name === 'error_rate' && metric.value > 0.05) {
      this.createAlert(`High error rate: ${(metric.value * 100).toFixed(2)}%`, 'critical')
    }

    // Memory usage alerts
    if (metric.name === 'memory_usage' && metric.value > 0.9) {
      this.createAlert(`High memory usage: ${(metric.value * 100).toFixed(2)}%`, 'warning')
    }
  }

  private createAlert(message: string, level: 'warning' | 'critical') {
    const alert = {
      message,
      level,
      timestamp: new Date().toISOString()
    }

    this.alerts.push(alert)
    
    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts = this.alerts.slice(-100)
    }

    logger.warn(`ALERT [${level.toUpperCase()}]: ${message}`)
  }
}

export const monitoring = new MonitoringService()

// Performance tracking middleware
export function trackPerformance(name: string) {
  return function <T extends (...args: any[]) => any>(
    target: any,
    propertyKey: string,
    descriptor: TypedPropertyDescriptor<T>
  ) {
    const originalMethod = descriptor.value!

    descriptor.value = (async function (this: any, ...args: any[]) {
      const startTime = Date.now()
      
      try {
        const result = await originalMethod.apply(this, args)
        const duration = Date.now() - startTime
        
        monitoring.recordMetric(`${name}_duration`, duration)
        monitoring.recordMetric(`${name}_success`, 1)
        
        return result
      } catch (error) {
        const duration = Date.now() - startTime
        
        monitoring.recordMetric(`${name}_duration`, duration)
        monitoring.recordMetric(`${name}_error`, 1)
        
        throw error
      }
    }) as any

    return descriptor
  }
}