import { NextRequest, NextResponse } from 'next/server';
import { monitoringManager } from '@/lib/integrations/monitoring/MonitoringManager';

/**
 * GET /api/monitoring/dashboard
 * Returns comprehensive monitoring dashboard data
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const realTime = searchParams.get('realTime') === 'true';

    // Initialize monitoring if not already done
    if (!monitoringManager.listenerCount('initialized')) {
      await monitoringManager.initialize();
    }

    if (realTime) {
      // Return real-time metrics for live dashboard updates
      const realTimeMetrics = await monitoringManager.getRealTimeMetrics();
      const systemHealth = await monitoringManager.getSystemHealth();
      const activeAlerts = await monitoringManager.getActiveAlerts();

      return NextResponse.json({
        success: true,
        data: {
          timestamp: realTimeMetrics.timestamp,
          metrics: realTimeMetrics,
          systemHealth: {
            overall: systemHealth.overall,
            summary: systemHealth.summary
          },
          alerts: {
            active: activeAlerts.length,
            critical: activeAlerts.filter(a => a.severity === 'critical').length,
            high: activeAlerts.filter(a => a.severity === 'high').length
          }
        }
      });
    } else {
      // Return full dashboard data
      const dashboardData = await monitoringManager.getMonitoringDashboard();

      return NextResponse.json({
        success: true,
        data: {
          dashboard: dashboardData
        }
      });
    }
  } catch (error) {
    console.error('Dashboard data fetch failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch dashboard data',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

/**
 * POST /api/monitoring/dashboard/refresh
 * Manually refresh dashboard data
 */
export async function POST(request: NextRequest) {
  try {
    // Initialize monitoring if not already done
    if (!monitoringManager.listenerCount('initialized')) {
      await monitoringManager.initialize();
    }

    // Force refresh of all monitoring data
    const [
      dashboardData,
      realTimeMetrics,
      systemHealth
    ] = await Promise.all([
      monitoringManager.getMonitoringDashboard(),
      monitoringManager.getRealTimeMetrics(),
      monitoringManager.getSystemHealth()
    ]);

    return NextResponse.json({
      success: true,
      data: {
        dashboard: dashboardData,
        realTime: realTimeMetrics,
        systemHealth,
        refreshedAt: new Date()
      }
    });
  } catch (error) {
    console.error('Dashboard refresh failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to refresh dashboard data',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}