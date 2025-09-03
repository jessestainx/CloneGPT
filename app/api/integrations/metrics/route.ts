import { NextRequest, NextResponse } from 'next/server';
import { withIntegrations, withSecurity, withLogging, composeMiddleware } from '@/lib/middleware/integration';
import IntegrationManager from '@/lib/integrations/manager';
import HealthChecker from '@/lib/integrations/health';

async function handleGetMetrics(request: NextRequest, manager: IntegrationManager): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const service = searchParams.get('service');
    const format = searchParams.get('format') || 'json';
    
    const metrics = manager.getMetrics();
    const healthChecker = HealthChecker.getInstance();
    
    if (service) {
      // Return metrics for specific service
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
      
      const serviceMetrics = metrics[service as keyof typeof metrics];
      const serviceDetails = await healthChecker.getServiceDetails();
      const serviceDetail = serviceDetails.find(s => s.name === service);
      
      return NextResponse.json({
        status: 'success',
        data: {
          service,
          metrics: serviceMetrics,
          details: serviceDetail,
          timestamp: new Date().toISOString(),
        },
      });
    } else {
      // Return all metrics
      const serviceDetails = await healthChecker.getServiceDetails();
      
      if (format === 'prometheus') {
        // Return Prometheus format
        const prometheusMetrics = generatePrometheusMetrics(metrics, serviceDetails);
        
        return new NextResponse(prometheusMetrics, {
          headers: {
            'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
          },
        });
      }
      
      // Return JSON format
      return NextResponse.json({
        status: 'success',
        data: {
          metrics,
          details: serviceDetails,
          summary: calculateMetricsSummary(metrics),
          timestamp: new Date().toISOString(),
        },
      });
    }
  } catch (error) {
    console.error('Failed to get integration metrics:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        message: 'Failed to retrieve integration metrics',
        error: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 500 }
    );
  }
}

function generatePrometheusMetrics(metrics: any, serviceDetails: any[]): string {
  let output = '';
  
  // Add help and type information
  output += '# HELP clonegpt_integration_requests_total Total number of requests per integration\n';
  output += '# TYPE clonegpt_integration_requests_total counter\n';
  
  output += '# HELP clonegpt_integration_errors_total Total number of errors per integration\n';
  output += '# TYPE clonegpt_integration_errors_total counter\n';
  
  output += '# HELP clonegpt_integration_response_time_ms Average response time in milliseconds\n';
  output += '# TYPE clonegpt_integration_response_time_ms gauge\n';
  
  output += '# HELP clonegpt_integration_success_rate Success rate percentage\n';
  output += '# TYPE clonegpt_integration_success_rate gauge\n';
  
  // Generate metrics for each service
  serviceDetails.forEach(service => {
    const serviceName = service.name;
    const serviceMetrics = service.metrics;
    
    output += `clonegpt_integration_requests_total{service="${serviceName}"} ${serviceMetrics.requestCount}\n`;
    output += `clonegpt_integration_errors_total{service="${serviceName}"} ${serviceMetrics.errorCount}\n`;
    output += `clonegpt_integration_response_time_ms{service="${serviceName}"} ${serviceMetrics.avgResponseTime}\n`;
    output += `clonegpt_integration_success_rate{service="${serviceName}"} ${serviceMetrics.successRate}\n`;
  });
  
  return output;
}

function calculateMetricsSummary(metrics: any) {
  const services = Object.keys(metrics);
  let totalRequests = 0;
  let totalErrors = 0;
  let totalResponseTime = 0;
  let serviceCount = 0;
  
  services.forEach(service => {
    const serviceMetrics = metrics[service];
    
    if (serviceMetrics.requestCount !== undefined) {
      totalRequests += serviceMetrics.requestCount;
      totalErrors += serviceMetrics.errorCount;
      totalResponseTime += serviceMetrics.avgResponseTime;
      serviceCount++;
    } else if (serviceMetrics.queryCount !== undefined) {
      // Database metrics
      totalRequests += serviceMetrics.queryCount;
      totalErrors += serviceMetrics.errorCount;
      totalResponseTime += serviceMetrics.avgQueryTime;
      serviceCount++;
    } else if (serviceMetrics.sentCount !== undefined) {
      // Email metrics
      totalRequests += serviceMetrics.sentCount;
      totalErrors += serviceMetrics.errorCount;
      totalResponseTime += serviceMetrics.avgDeliveryTime;
      serviceCount++;
    } else if (serviceMetrics.eventCount !== undefined) {
      // Analytics metrics
      totalRequests += serviceMetrics.eventCount;
      totalErrors += serviceMetrics.errorCount;
      totalResponseTime += serviceMetrics.avgProcessTime;
      serviceCount++;
    } else if (serviceMetrics.uploadCount !== undefined) {
      // Storage metrics
      totalRequests += serviceMetrics.uploadCount + serviceMetrics.downloadCount;
      totalErrors += serviceMetrics.errorCount;
      totalResponseTime += serviceMetrics.avgUploadTime;
      serviceCount++;
    }
  });
  
  return {
    totalRequests,
    totalErrors,
    avgResponseTime: serviceCount > 0 ? Math.round(totalResponseTime / serviceCount) : 0,
    successRate: totalRequests > 0 ? ((totalRequests - totalErrors) / totalRequests) * 100 : 100,
    activeServices: serviceCount,
  };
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
    return handleGetMetrics(req, manager);
  });
}