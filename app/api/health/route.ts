import { NextResponse } from 'next/server'
import { monitoring } from '@/lib/monitoring'
import { prisma } from '@/lib/database'

export async function GET() {
  try {
    // Database health check
    const dbHealth = await monitoring.performHealthCheck('database', async () => {
      await prisma.$queryRaw`SELECT 1`
      return true
    })

    // OpenAI health check
    const openaiHealth = await monitoring.performHealthCheck('openai', async () => {
      return process.env.OPENAI_API_KEY !== 'sk-demo-key-for-development'
    })

    // Stripe health check
    const stripeHealth = await monitoring.performHealthCheck('stripe', async () => {
      return process.env.STRIPE_SECRET_KEY !== 'sk_test_demo'
    })

    const healthStatus = monitoring.getHealthStatus()
    const systemMetrics = {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString()
    }

    return NextResponse.json({
      status: healthStatus.overall,
      services: healthStatus.services,
      summary: healthStatus.summary,
      system: systemMetrics,
      version: '1.0.0'
    })
  } catch (error) {
    return NextResponse.json(
      { 
        status: 'unhealthy', 
        error: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 503 }
    )
  }
}