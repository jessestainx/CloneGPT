import { NextRequest, NextResponse } from 'next/server';
import { withIntegrations, withSecurity, withLogging, withRateLimit, composeMiddleware } from '@/lib/middleware/integration';
import IntegrationManager from '@/lib/integrations/manager';
import HealthChecker from '@/lib/integrations/health';

async function handleTestConnections(request: NextRequest, manager: IntegrationManager): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const service = searchParams.get('service');
    
    const healthChecker = HealthChecker.getInstance();
    
    if (service) {
      // Test specific service
      const validServices = ['openai', 'stripe', 'github', 'vercel', 'database', 'email', 'analytics', 'storage'];
      
      if (!validServices.includes(service)) {
        return NextResponse.json(
          {
            status: 'error',
            message: `Invalid service name. Valid services: ${validServices.join(', ')}`,
          },
          { status: 400 }
        );
      }
      
      const result = await healthChecker.testServiceConnection(service);
      
      return NextResponse.json({
        status: 'success',
        data: {
          service,
          ...result,
          timestamp: new Date().toISOString(),
        },
      });
    } else {
      // Test all services
      const services = ['openai', 'stripe', 'github', 'vercel', 'database', 'email', 'analytics', 'storage'];
      const results: any = {};
      
      for (const serviceName of services) {
        try {
          results[serviceName] = await healthChecker.testServiceConnection(serviceName);
        } catch (error) {
          results[serviceName] = {
            success: false,
            responseTime: 0,
            error: error instanceof Error ? error.message : 'Unknown error',
          };
        }
      }
      
      // Calculate summary
      const totalServices = Object.keys(results).length;
      const successfulServices = Object.values(results).filter((r: any) => r.success).length;
      const avgResponseTime = Object.values(results).reduce((sum: number, r: any) => sum + r.responseTime, 0) / totalServices;
      
      return NextResponse.json({
        status: 'success',
        data: {
          summary: {
            total: totalServices,
            successful: successfulServices,
            failed: totalServices - successfulServices,
            successRate: (successfulServices / totalServices) * 100,
            avgResponseTime: Math.round(avgResponseTime),
          },
          results,
          timestamp: new Date().toISOString(),
        },
      });
    }
  } catch (error) {
    console.error('Failed to test integration connections:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        message: 'Failed to test integration connections',
        error: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 500 }
    );
  }
}

// Apply middleware with rate limiting for test endpoints
const middlewareStack = composeMiddleware(
  withSecurity,
  withLogging,
  (req, handler) => withRateLimit(req, handler, { maxRequests: 10, windowMs: 60 * 1000 }),
  withIntegrations
);

export async function POST(request: NextRequest): Promise<NextResponse> {
  return middlewareStack(request, (req) => {
    const manager = IntegrationManager.getInstance();
    return handleTestConnections(req, manager);
  });
}