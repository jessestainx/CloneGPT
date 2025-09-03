import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/integrations/auth';
import { monitoringManager } from '@/lib/integrations/monitoring/MonitoringManager';
import { integrationLogger } from '@/lib/integrations/monitoring/IntegrationLogger';
import { metricsCollector } from '@/lib/integrations/monitoring/MetricsCollector';
import type { IntegrationProvider } from '@/lib/integrations/base/types';

/**
 * GET /api/monitoring - Get monitoring dashboard data
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'dashboard';
    const provider = searchParams.get('provider') as IntegrationProvider;
    const timeRange = searchParams.get('timeRange') || '24h';

    // Calculate time range
    const now = new Date();
    let startTime: Date;
    
    switch (timeRange) {
      case '1h':
        startTime = new Date(now.getTime() - 3600000);
        break;
      case '6h':
        startTime = new Date(now.getTime() - 21600000);
        break;
      case '24h':
        startTime = new Date(now.getTime() - 86400000);
        break;
      case '7d':
        startTime = new Date(now.getTime() - 604800000);
        break;
      case '30d':
        startTime = new Date(now.getTime() - 2592000000);
        break;
      default:
        startTime = new Date(now.getTime() - 86400000);
    }

    switch (type) {
      case 'dashboard':
        const dashboardData = await monitoringManager.getMonitoringDashboard();
        return NextResponse.json(dashboardData);

      case 'realtime':
        const realtimeData = await monitoringManager.getRealTimeMetrics();
        return NextResponse.json(realtimeData);

      case 'health':
        const healthData = await monitoringManager.getSystemHealth();
        return NextResponse.json(healthData);

      case 'alerts':
        const alerts = await monitoringManager.getActiveAlerts();
        return NextResponse.json({ alerts });

      case 'metrics':
        if (!provider) {
          return NextResponse.json(
            { error: 'Provider parameter is required for metrics' },
            { status: 400 }
          );
        }
        
        const metrics = metricsCollector.getAggregatedMetrics(provider, {
          start: startTime,
          end: now
        });
        
        return NextResponse.json(metrics);

      case 'logs':
        if (!provider) {
          return NextResponse.json(
            { error: 'Provider parameter is required for logs' },
            { status: 400 }
          );
        }
        
        const logs = integrationLogger.getProviderLogs(provider, {
          limit: 100,
          since: startTime
        });
        
        return NextResponse.json({ logs });

      case 'errors':
        if (!provider) {
          return NextResponse.json(
            { error: 'Provider parameter is required for errors' },
            { status: 400 }
          );
        }
        
        const errors = integrationLogger.getErrorLogs(provider, {
          limit: 50,
          since: startTime
        });
        
        const topErrors = metricsCollector.getTopErrors(provider, 10, {
          start: startTime,
          end: now
        });
        
        return NextResponse.json({ errors, topErrors });

      case 'stats':
        const stats = integrationLogger.getLogStats(provider);
        const realtimeMetrics = metricsCollector.getRealTimeMetrics();
        
        return NextResponse.json({
          logs: stats,
          metrics: provider ? realtimeMetrics[provider] : realtimeMetrics
        });

      default:
        return NextResponse.json(
          { error: 'Invalid type parameter' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Monitoring API error:', error);
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/monitoring - Create alert rule or capture error/metric
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { action, ...data } = body;

    switch (action) {
      case 'capture_error':
        const { error, provider, context } = data;
        
        if (!error?.message) {
          return NextResponse.json(
            { error: 'Error message is required' },
            { status: 400 }
          );
        }
        
        const errorObj = new Error(error.message);
        if (error.name) errorObj.name = error.name;
        if (error.stack) errorObj.stack = error.stack;
        
        const errorIds = await monitoringManager.captureError(errorObj, {
          provider,
          userId: session.user.id,
          ...context
        });
        
        return NextResponse.json({ success: true, errorIds });

      case 'capture_metric':
        const { name, value, unit, tags, provider: metricProvider } = data;
        
        if (!name || typeof value !== 'number' || !metricProvider) {
          return NextResponse.json(
            { error: 'Name, value, and provider are required for metrics' },
            { status: 400 }
          );
        }
        
        await monitoringManager.captureMetric(metricProvider, {
          name,
          value,
          unit,
          tags
        });
        
        return NextResponse.json({ success: true });

      case 'capture_transaction':
        const { 
          name: transactionName, 
          operation, 
          duration, 
          status, 
          tags: transactionTags, 
          provider: transactionProvider 
        } = data;
        
        if (!transactionName || !operation || typeof duration !== 'number' || !transactionProvider) {
          return NextResponse.json(
            { error: 'Name, operation, duration, and provider are required for transactions' },
            { status: 400 }
          );
        }
        
        await monitoringManager.captureTransaction(transactionProvider, {
          name: transactionName,
          operation,
          duration,
          status: status || 'ok',
          tags: transactionTags
        });
        
        return NextResponse.json({ success: true });

      case 'create_alert_rule':
        const { rule } = data;
        
        if (!rule?.name || !rule?.provider || !rule?.conditions) {
          return NextResponse.json(
            { error: 'Rule name, provider, and conditions are required' },
            { status: 400 }
          );
        }
        
        const ruleId = await monitoringManager.createAlertRule({
          ...rule,
          enabled: rule.enabled !== false // Default to enabled
        });
        
        return NextResponse.json({ success: true, ruleId });

      case 'add_breadcrumb':
        const { breadcrumb, provider: breadcrumbProvider } = data;
        
        if (!breadcrumb) {
          return NextResponse.json(
            { error: 'Breadcrumb data is required' },
            { status: 400 }
          );
        }
        
        monitoringManager.addBreadcrumb(breadcrumb, breadcrumbProvider);
        
        return NextResponse.json({ success: true });

      default:
        return NextResponse.json(
          { error: 'Invalid action' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Monitoring API POST error:', error);
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/monitoring - Update alert rule or acknowledge/resolve alert
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { action, ...data } = body;

    switch (action) {
      case 'acknowledge_alert':
        const { alertId } = data;
        
        if (!alertId) {
          return NextResponse.json(
            { error: 'Alert ID is required' },
            { status: 400 }
          );
        }
        
        await monitoringManager.acknowledgeAlert(alertId, session.user.id!);
        
        return NextResponse.json({ success: true });

      case 'resolve_alert':
        const { alertId: resolveAlertId } = data;
        
        if (!resolveAlertId) {
          return NextResponse.json(
            { error: 'Alert ID is required' },
            { status: 400 }
          );
        }
        
        await monitoringManager.resolveAlert(resolveAlertId, session.user.id!);
        
        return NextResponse.json({ success: true });

      default:
        return NextResponse.json(
          { error: 'Invalid action' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Monitoring API PUT error:', error);
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/monitoring - Clear logs/metrics or delete alert rule
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const provider = searchParams.get('provider') as IntegrationProvider;

    switch (type) {
      case 'logs':
        integrationLogger.clearLogs(provider);
        return NextResponse.json({ success: true });

      case 'metrics':
        metricsCollector.clearMetrics(provider);
        return NextResponse.json({ success: true });

      default:
        return NextResponse.json(
          { error: 'Invalid type parameter' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Monitoring API DELETE error:', error);
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}