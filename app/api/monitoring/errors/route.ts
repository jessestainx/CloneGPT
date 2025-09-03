import { NextRequest, NextResponse } from 'next/server';
import { monitoringManager } from '@/lib/integrations/monitoring/MonitoringManager';

/**
 * GET /api/monitoring/errors
 * Returns error monitoring data
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const provider = searchParams.get('provider') as any;
    const limit = parseInt(searchParams.get('limit') || '50');

    // Initialize monitoring if not already done
    if (!monitoringManager.listenerCount('initialized')) {
      await monitoringManager.initialize();
    }

    // Get dashboard data which includes error information
    const dashboardData = await monitoringManager.getMonitoringDashboard();
    
    // Extract error data from dashboard
    const errorStats = {
      total: dashboardData.overview.totalErrors,
      errorRate: dashboardData.overview.errorRate,
      byProvider: dashboardData.errors.errorsByProvider
    };
    
    const recentErrors = dashboardData.errors.recent || [];

    return NextResponse.json({
      success: true,
      data: {
        stats: errorStats,
        recentErrors,
        totalErrors: errorStats.total
      }
    });
  } catch (error) {
    console.error('Error monitoring data fetch failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch error monitoring data',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

/**
 * POST /api/monitoring/errors
 * Capture a new error for monitoring
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      error, 
      provider, 
      operation, 
      userId, 
      tags, 
      extra, 
      level = 'error' 
    } = body;

    if (!error || !provider) {
      return NextResponse.json({
        success: false,
        error: 'Error and provider are required'
      }, { status: 400 });
    }

    // Initialize monitoring if not already done
    if (!monitoringManager.listenerCount('initialized')) {
      await monitoringManager.initialize();
    }

    // Create Error object from the provided data
    const errorObj = new Error(error.message || error);
    if (error.stack) {
      errorObj.stack = error.stack;
    }
    if (error.name) {
      errorObj.name = error.name;
    }

    const errorId = await monitoringManager.captureError(errorObj, {
      provider,
      userId,
      tags,
      extra,
      level
    });

    return NextResponse.json({
      success: true,
      data: {
        errorId,
        message: 'Error captured successfully'
      }
    });
  } catch (error) {
    console.error('Error capture failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to capture error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}