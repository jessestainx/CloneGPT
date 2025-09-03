import { NextRequest, NextResponse } from 'next/server';
import { initializeIntegrations } from '@/lib/integrations/startup';
import IntegrationManager from '@/lib/integrations/manager';

/**
 * Middleware to ensure integrations are initialized for API routes
 */
export async function withIntegrations(
  request: NextRequest,
  handler: (request: NextRequest, manager: IntegrationManager) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    // Ensure integrations are initialized
    await initializeIntegrations();
    const manager = IntegrationManager.getInstance();
    
    // Add integration manager to request context
    return await handler(request, manager);
  } catch (error) {
    console.error('Integration middleware error:', error);
    
    return NextResponse.json(
      {
        error: 'Integration services unavailable',
        message: 'Some services are temporarily unavailable. Please try again later.',
        details: process.env.NODE_ENV === 'development' ? error : undefined,
      },
      { status: 503 }
    );
  }
}

/**
 * Middleware for health check endpoints
 */
export async function withHealthCheck(
  request: NextRequest,
  handler: (request: NextRequest, manager: IntegrationManager) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    // Initialize if needed, but don't fail if services are down
    await initializeIntegrations();
    const manager = IntegrationManager.getInstance();
    
    return await handler(request, manager);
  } catch (error) {
    console.error('Health check middleware error:', error);
    
    // Return degraded status instead of failing
    return NextResponse.json(
      {
        status: 'unhealthy',
        error: 'Failed to initialize integration services',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}

/**
 * Middleware for webhook endpoints
 */
export async function withWebhookIntegrations(
  request: NextRequest,
  handler: (request: NextRequest, manager: IntegrationManager) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    // Ensure integrations are initialized
    await initializeIntegrations();
    const manager = IntegrationManager.getInstance();
    
    // Add request tracking
    const startTime = Date.now();
    
    try {
      const response = await handler(request, manager);
      
      // Track successful webhook processing
      const responseTime = Date.now() - startTime;
      console.log(`Webhook processed successfully in ${responseTime}ms`);
      
      return response;
    } catch (handlerError) {
      // Track webhook processing error
      const responseTime = Date.now() - startTime;
      console.error(`Webhook processing failed after ${responseTime}ms:`, handlerError);
      
      throw handlerError;
    }
  } catch (error) {
    console.error('Webhook integration middleware error:', error);
    
    return NextResponse.json(
      {
        error: 'Webhook processing failed',
        message: 'Unable to process webhook at this time',
      },
      { status: 500 }
    );
  }
}

/**
 * Rate limiting middleware for integration endpoints
 */
const requestCounts = new Map<string, { count: number; resetTime: number }>();

export async function withRateLimit(
  request: NextRequest,
  handler: (request: NextRequest) => Promise<NextResponse>,
  options: {
    maxRequests: number;
    windowMs: number;
    keyGenerator?: (request: NextRequest) => string;
  } = {
    maxRequests: 100,
    windowMs: 60 * 1000, // 1 minute
  }
): Promise<NextResponse> {
  const key = options.keyGenerator 
    ? options.keyGenerator(request)
    : request.ip || 'anonymous';
  
  const now = Date.now();
  const requestData = requestCounts.get(key);
  
  if (!requestData || now > requestData.resetTime) {
    // Reset or initialize counter
    requestCounts.set(key, {
      count: 1,
      resetTime: now + options.windowMs,
    });
  } else if (requestData.count >= options.maxRequests) {
    // Rate limit exceeded
    return NextResponse.json(
      {
        error: 'Rate limit exceeded',
        message: `Too many requests. Limit: ${options.maxRequests} per ${options.windowMs / 1000} seconds`,
        retryAfter: Math.ceil((requestData.resetTime - now) / 1000),
      },
      { 
        status: 429,
        headers: {
          'Retry-After': Math.ceil((requestData.resetTime - now) / 1000).toString(),
          'X-RateLimit-Limit': options.maxRequests.toString(),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': requestData.resetTime.toString(),
        }
      }
    );
  } else {
    // Increment counter
    requestData.count++;
    requestCounts.set(key, requestData);
  }
  
  // Add rate limit headers to response
  const response = await handler(request);
  const currentData = requestCounts.get(key)!;
  
  response.headers.set('X-RateLimit-Limit', options.maxRequests.toString());
  response.headers.set('X-RateLimit-Remaining', (options.maxRequests - currentData.count).toString());
  response.headers.set('X-RateLimit-Reset', currentData.resetTime.toString());
  
  return response;
}

/**
 * Security middleware for integration endpoints
 */
export async function withSecurity(
  request: NextRequest,
  handler: (request: NextRequest) => Promise<NextResponse>
): Promise<NextResponse> {
  // Add security headers
  const response = await handler(request);
  
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  return response;
}

/**
 * Logging middleware for integration endpoints
 */
export async function withLogging(
  request: NextRequest,
  handler: (request: NextRequest) => Promise<NextResponse>
): Promise<NextResponse> {
  const startTime = Date.now();
  const method = request.method;
  const url = request.url;
  const userAgent = request.headers.get('user-agent') || 'unknown';
  const ip = request.ip || 'unknown';
  
  console.log(`[${new Date().toISOString()}] ${method} ${url} - ${ip} - ${userAgent}`);
  
  try {
    const response = await handler(request);
    const responseTime = Date.now() - startTime;
    const status = response.status;
    
    console.log(`[${new Date().toISOString()}] ${method} ${url} - ${status} - ${responseTime}ms`);
    
    return response;
  } catch (error) {
    const responseTime = Date.now() - startTime;
    console.error(`[${new Date().toISOString()}] ${method} ${url} - ERROR - ${responseTime}ms:`, error);
    
    throw error;
  }
}

/**
 * Compose multiple middleware functions
 */
export function composeMiddleware(
  ...middlewares: Array<(
    request: NextRequest,
    handler: (request: NextRequest) => Promise<NextResponse>
  ) => Promise<NextResponse>>
) {
  return (
    request: NextRequest,
    finalHandler: (request: NextRequest) => Promise<NextResponse>
  ): Promise<NextResponse> => {
    return middlewares.reduceRight(
      (handler, middleware) => (req: NextRequest) => middleware(req, handler),
      finalHandler
    )(request);
  };
}