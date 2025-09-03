import { NextRequest, NextResponse } from 'next/server';
import { withSecurity, withLogging, composeMiddleware } from '@/lib/middleware/integration';
import SystemMonitor from '@/lib/monitoring/monitor';
import AlertManager from '@/lib/monitoring/alerts';

async function handleGetMonitoringStatus(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const includeHistory = searchParams.get('history') === 'true';
    const includeAlerts = searchParams.get('alerts') === 'true';
    const limit = parseInt(searchParams.get('limit') || '10');

    const monitor = SystemMonitor.getInstance();
    const alertManager = AlertManager.getInstance();

    // Get current status
    const currentMetrics = monitor.getCurrentMetrics();
    const systemStats = monitor.getSystemStats();

    let response: any = {
      status: 'success',
      data: {
        current: currentMetrics,
        system: systemStats,
        timestamp: new Date().toISOString(),
      },
    };

    // Include metrics history if requested
    if (includeHistory) {
      const history = monitor.getMetricsHistory({ limit });
      response.data.history = history;
    }

    // Include alerts if requested
    if (includeAlerts) {
      const alerts = alertManager.getAlerts({ limit });
      const alertStats = alertManager.getAlertStats();
      
      response.data.alerts = {
        recent: alerts,
        stats: alertStats,
      };
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error('Failed to get monitoring status:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        message: 'Failed to retrieve monitoring status',
        error: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 500 }
    );
  }
}

// Apply middleware
const middlewareStack = composeMiddleware(
  withSecurity,
  withLogging
);

export async function GET(request: NextRequest): Promise<NextResponse> {
  return middlewareStack(request, handleGetMonitoringStatus);
}