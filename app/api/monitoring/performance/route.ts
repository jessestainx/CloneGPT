import { NextRequest, NextResponse } from 'next/server';
import { monitoringManager } from '@/lib/integrations/monitoring/MonitoringManager';

/**
 * GET /api/monitoring/performance
 * Returns performance monitoring data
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

    const realTimeMetrics = await monitoringManager.getRealTimeMetrics();

    return NextResponse.json({
      success: true,
      data: {
        realTimeMetrics: realTimeMetrics.performance,
        provider,
        limit
      }
    });
  } catch (error) {
    console.error('Performance monitoring data fetch failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch performance monitoring data',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

/**
 * POST /api/monitoring/performance/transaction
 * Start a new performance transaction
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, operation, provider, tags } = body;

    if (!name || !operation || !provider) {
      return NextResponse.json({
        success: false,
        error: 'Name, operation, and provider are required'
      }, { status: 400 });
    }

    // Initialize monitoring if not already done
    if (!monitoringManager.listenerCount('initialized')) {
      await monitoringManager.initialize();
    }

    const transactionId = monitoringManager.startTransaction(name, operation, provider, tags);

    return NextResponse.json({
      success: true,
      data: {
        transactionId,
        message: 'Transaction started successfully'
      }
    });
  } catch (error) {
    console.error('Transaction start failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to start transaction',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

/**
 * PUT /api/monitoring/performance/transaction
 * Finish a performance transaction
 */
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { transactionId, status = 'ok', tags } = body;

    if (!transactionId) {
      return NextResponse.json({
        success: false,
        error: 'Transaction ID is required'
      }, { status: 400 });
    }

    // Initialize monitoring if not already done
    if (!monitoringManager.listenerCount('initialized')) {
      await monitoringManager.initialize();
    }

    await monitoringManager.finishTransaction(transactionId, status, tags);

    return NextResponse.json({
      success: true,
      data: {
        transactionId,
        message: 'Transaction finished successfully'
      }
    });
  } catch (error) {
    console.error('Transaction finish failed:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to finish transaction',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}