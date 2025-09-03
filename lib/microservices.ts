interface ServiceConfig {
  name: string
  port: number
  health: string
  dependencies: string[]
}

interface ServiceRegistry {
  [key: string]: ServiceConfig
}

export class MicroserviceOrchestrator {
  private services: ServiceRegistry = {
    'analysis-service': {
      name: 'Analysis Service',
      port: 3001,
      health: '/health',
      dependencies: ['database', 'openai']
    },
    'code-service': {
      name: 'Code Generation Service', 
      port: 3002,
      health: '/health',
      dependencies: ['analysis-service', 'github']
    },
    'deploy-service': {
      name: 'Deployment Service',
      port: 3003,
      health: '/health',
      dependencies: ['code-service', 'vercel']
    },
    'notification-service': {
      name: 'Notification Service',
      port: 3004,
      health: '/health',
      dependencies: ['email', 'webhook']
    },
    'analytics-service': {
      name: 'Analytics Service',
      port: 3005,
      health: '/health',
      dependencies: ['database', 'redis']
    }
  }

  async callService(serviceName: string, endpoint: string, data?: any): Promise<any> {
    const service = this.services[serviceName]
    if (!service) {
      throw new Error(`Service ${serviceName} not found`)
    }

    const url = `http://localhost:${service.port}${endpoint}`
    
    try {
      const response = await fetch(url, {
        method: data ? 'POST' : 'GET',
        headers: data ? { 'Content-Type': 'application/json' } : {},
        body: data ? JSON.stringify(data) : undefined
      })

      if (!response.ok) {
        throw new Error(`Service ${serviceName} returned ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error(`Failed to call ${serviceName}:`, error)
      return this.getFallbackResponse(serviceName, endpoint, data)
    }
  }

  async checkServiceHealth(serviceName: string): Promise<boolean> {
    try {
      const service = this.services[serviceName]
      const response = await fetch(`http://localhost:${service.port}${service.health}`)
      return response.ok
    } catch {
      return false
    }
  }

  async getServiceStatus(): Promise<Record<string, boolean>> {
    const status: Record<string, boolean> = {}
    
    for (const serviceName of Object.keys(this.services)) {
      status[serviceName] = await this.checkServiceHealth(serviceName)
    }

    return status
  }

  private getFallbackResponse(serviceName: string, endpoint: string, data?: any): any {
    // Fallback responses for demo mode
    switch (serviceName) {
      case 'analysis-service':
        return {
          score: 8.5,
          category: 'productivity',
          painPoints: ['Too expensive', 'Complex setup'],
          opportunities: ['Simpler pricing', 'Better UX']
        }
      
      case 'code-service':
        return {
          projectName: 'MyApp',
          files: [
            { path: 'package.json', content: '{"name": "myapp"}' },
            { path: 'app/page.tsx', content: 'export default function Page() { return <div>Hello</div> }' }
          ]
        }
      
      case 'deploy-service':
        return {
          deploymentUrl: 'https://myapp-demo.vercel.app',
          status: 'deployed'
        }
      
      case 'notification-service':
        return { sent: true, messageId: 'demo-123' }
      
      case 'analytics-service':
        return {
          users: 1234,
          revenue: 45000,
          conversions: 156
        }
      
      default:
        return { error: 'Service unavailable', fallback: true }
    }
  }
}

export const microservices = new MicroserviceOrchestrator()