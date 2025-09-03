import { NextRequest, NextResponse } from 'next/server';
import { withSecurity, withLogging, composeMiddleware } from '@/lib/middleware/integration';
import AlertManager from '@/lib/monitoring/alerts';

async function handleGetAlerts(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const resolved = searchParams.get('resolved');
    const severity = searchParams.get('severity');
    const limit = parseInt(searchParams.get('limit') || '50');

    const alertManager = AlertManager.getInstance();
    
    const options: any = { limit };
    if (resolved !== null) {
      options.resolved = resolved === 'true';
    }
    if (severity) {
      options.severity = severity;
    }

    const alerts = alertManager.getAlerts(options);
    const stats = alertManager.getAlertStats();

    return NextResponse.json({
      status: 'success',
      data: {
        alerts,
        stats,
        total: alerts.length,
      },
    });
  } catch (error) {
    console.error('Failed to get alerts:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        message: 'Failed to retrieve alerts',
        error: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 500 }
    );
  }
}

async function handleResolveAlert(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { alertId } = body;

    if (!alertId) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Alert ID is required',
        },
        { status: 400 }
      );
    }

    const alertManager = AlertManager.getInstance();
    const resolved = alertManager.resolveAlert(alertId);

    if (resolved) {
      return NextResponse.json({
        status: 'success',
        message: 'Alert resolved successfully',
      });
    } else {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Alert not found or already resolved',
        },
        { status: 404 }
      );
    }
  } catch (error) {
    console.error('Failed to resolve alert:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        message: 'Failed to resolve alert',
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
  return middlewareStack(request, handleGetAlerts);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return middlewareStack(request, handleResolveAlert);
}