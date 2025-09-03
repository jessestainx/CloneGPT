import { NextRequest, NextResponse } from 'next/server';
import { withIntegrations, withSecurity, withLogging, composeMiddleware } from '@/lib/middleware/integration';
import IntegrationManager from '@/lib/integrations/manager';
import HealthChecker from '@/lib/integrations/health';
import DegradationManager from '@/lib/integrations/degradation';

async function handleGetStatus(request: NextRequest, manager: IntegrationManager): Promise<NextResponse> {
  try {
    const healthChecker = HealthChecker.getInstance();
    const degradationManager = DegradationManager.getInstance();
    
    // Get comprehensive status
    const health = manager.getHealth();
    const metrics = manager.getMetrics();
    const healthCheck = await healthChecker.performHealthCheck();
    const degradationStatus = degradationManager.getDegradationStatus();
    const serviceDetails = await healthChecker.getServiceDetails();
    
    return NextResponse.json({
      status: 'success',
      data: {
        overall: {
          status: healthCheck.status,
          uptime: healthCheck.uptime,
          version: healthCheck.version,
          timestamp: healthCheck.timestamp,
        },
        services: health,
        metrics,
        degradation: degradationStatus,
        details: serviceDetails,
        summary: healthCheck.details,
      },
    });
  } catch (error) {
    console.error('Failed to get integration status:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        message: 'Failed to retrieve integration status',
        error: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 500 }
    );
  }
}

// Apply middleware
const middlewareStack = composeMiddleware(
  withSecurity,
  withLogging,
  withIntegrations
);

export async function GET(request: NextRequest): Promise<NextResponse> {
  return middlewareStack(request, (req) => {
    const manager = IntegrationManager.getInstance();
    return handleGetStatus(req, manager);
  });
}