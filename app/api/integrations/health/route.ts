import { NextRequest, NextResponse } from 'next/server';
import { withHealthCheck, withSecurity, composeMiddleware } from '@/lib/middleware/integration';
import IntegrationManager from '@/lib/integrations/manager';
import HealthChecker from '@/lib/integrations/health';

async function handleHealthCheck(request: NextRequest, manager: IntegrationManager): Promise<NextResponse> {
  try {
    const healthChecker = HealthChecker.getInstance();
    const healthCheck = await healthChecker.performHealthCheck();
    
    // Return appropriate status code based on health
    const statusCode = healthCheck.status === 'healthy' ? 200 : 
                      healthCheck.status === 'degraded' ? 200 : 503;
    
    return NextResponse.json(healthCheck, { status: statusCode });
  } catch (error) {
    console.error('Health check failed:', error);
    
    return NextResponse.json(
      {
        status: 'unhealthy',
        timestamp: new Date(),
        error: 'Health check failed',
        details: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 503 }
    );
  }
}

// Lightweight middleware for health checks
const middlewareStack = composeMiddleware(
  withSecurity,
  withHealthCheck
);

export async function GET(request: NextRequest): Promise<NextResponse> {
  return middlewareStack(request, (req) => {
    const manager = IntegrationManager.getInstance();
    return handleHealthCheck(req, manager);
  });
}