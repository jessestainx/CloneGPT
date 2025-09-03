import { NextRequest, NextResponse } from 'next/server';
import { monitoringManager } from '@/lib/integrations/monitoring/MonitoringManager';

/**
 * GET /api/monitoring/health
 * Returns system health status
 */
export async function GET(request: NextRequest) {
  try {
    // Initialize monitoring if not already done
    if (!monitoringManager.listenerCount('initialized')) {
      await monitoringManager.initialize();
    }

    const systemHealth = await monitoringManager.getSystemHealth();

    return NextResponse.json({
      success: true,
      data: {
        system: {
          status: systemHealth.overall,
          lastUpdated: systemHealth.lastUpdated
        },
        checks: systemHealth.checks,
        summary: systemHealth.summary
      }
    });
  } catch (error) {
    console.error('Health check failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Health check failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

/**
 * POST /api/monitoring/health/check
 * Trigger a manual health check
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { provider, checkName } = body;

    if (!provider) {
      return NextResponse.json({
        success: false,
        error: 'Provider is required'
      }, { status: 400 });
    }

    // Initialize monitoring if not already done
    if (!monitoringManager.listenerCount('initialized')) {
      await monitoringManager.initialize();
    }

    // Trigger a system health check
    const systemHealth = await monitoringManager.getSystemHealth();

    return NextResponse.json({
      success: true,
      data: {
        systemHealth,
        message: 'Health check completed successfully'
      }
    });
  } catch (error) {
    console.error('Manual health check failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Manual health check failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}