import { NextRequest, NextResponse } from 'next/server'
import { microservices } from '@/lib/microservices'
import { cdn } from '@/lib/cdn'
import { monitoring } from '@/lib/monitoring'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const metric = searchParams.get('metric')

    switch (metric) {
      case 'services':
        const serviceStatus = await microservices.getServiceStatus()
        return NextResponse.json({ services: serviceStatus })

      case 'cdn':
        const cdnMetrics = await cdn.getPerformanceMetrics()
        return NextResponse.json({ cdn: cdnMetrics })

      case 'system':
        // Create system overview using available monitoring methods
        const health = monitoring.getHealthStatus()
        const metrics = monitoring.getMetrics(undefined, 100)
        const alerts = monitoring.getAlerts(10)
        const systemOverview = {
          health,
          recentMetrics: metrics.length,
          activeAlerts: alerts.length,
          timestamp: new Date().toISOString()
        }
        return NextResponse.json({ system: systemOverview })

      case 'overview':
        const [services, cdnData] = await Promise.all([
          microservices.getServiceStatus(),
          cdn.getPerformanceMetrics()
        ])

        // Create system overview
        const healthStatus = monitoring.getHealthStatus()
        const recentMetrics = monitoring.getMetrics(undefined, 100)
        const activeAlerts = monitoring.getAlerts(10)
        const system = {
          health: healthStatus,
          recentMetrics: recentMetrics.length,
          activeAlerts: activeAlerts.length,
          timestamp: new Date().toISOString()
        }

        return NextResponse.json({
          services,
          cdn: cdnData,
          system,
          timestamp: Date.now()
        })

      default:
        return NextResponse.json({ error: 'Invalid metric' }, { status: 400 })
    }
  } catch (error) {
    console.error('Scale API error:', error)
    return NextResponse.json({ error: 'Scale API failed' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { action, ...data } = await request.json()

    switch (action) {
      case 'deploy_cdn':
        const { assets } = data
        if (!assets || !Array.isArray(assets)) {
          return NextResponse.json({ error: 'Assets array required' }, { status: 400 })
        }
        
        const deployments = await cdn.deployToRegions(assets)
        return NextResponse.json({ deployments })

      case 'invalidate_cache':
        const { patterns } = data
        if (!patterns || !Array.isArray(patterns)) {
          return NextResponse.json({ error: 'Patterns array required' }, { status: 400 })
        }
        
        const success = await cdn.invalidateCache(patterns)
        return NextResponse.json({ success })

      case 'scale_service':
        const { service, instances } = data
        if (!service || !instances) {
          return NextResponse.json({ error: 'Service and instances required' }, { status: 400 })
        }
        
        console.log(`Scaling ${service} to ${instances} instances`)
        return NextResponse.json({ success: true, service, instances })

      case 'health_check':
        const { serviceName } = data
        if (!serviceName) {
          return NextResponse.json({ error: 'Service name required' }, { status: 400 })
        }
        
        const isHealthy = await microservices.checkServiceHealth(serviceName)
        return NextResponse.json({ service: serviceName, healthy: isHealthy })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    console.error('Scale API error:', error)
    return NextResponse.json({ error: 'Scale API failed' }, { status: 500 })
  }
}