import { NextResponse } from 'next/server'
import { db } from '@/lib/integrations/database'

export async function GET() {
  try {
    const metrics = await db.getMetrics()
    
    const adminData = {
      ...metrics,
      systemHealth: 'healthy',
      uptime: process.uptime(),
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development'
    }

    return NextResponse.json(adminData)
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch admin data' }, { status: 500 })
  }
}