import { NextRequest, NextResponse } from 'next/server';
import { getConfig, isDevelopment, isProduction } from './index';
import { getHealthCheckData } from './init';

/**
 * Configuration middleware for API routes
 */
export function withConfigValidation(handler: Function) {
  return async (req: NextRequest, ...args: any[]) => {
    try {
      // Validate configuration on each request in development
      if (isDevelopment()) {
        const config = getConfig();
        
        // Add configuration headers for debugging
        const response = await handler(req, ...args);
        
        if (response instanceof NextResponse) {
          response.headers.set('X-Config-Environment', config.app.environment);
          response.headers.set('X-Config-Version', config.app.version);
          response.headers.set('X-Mocks-Enabled', config.features.enableMocks.toString());
        }
        
        return response;
      }
      
      return await handler(req, ...args);
    } catch (error) {
      console.error('Configuration validation failed:', error);
      
      return NextResponse.json(
        { 
          error: 'Configuration Error',
          message: 'Invalid application configuration',
          details: isDevelopment() ? error instanceof Error ? error.message : 'Unknown error' : undefined
        },
        { status: 500 }
      );
    }
  };
}

/**
 * Health check endpoint handler
 */
export async function handleHealthCheck(req: NextRequest) {
  try {
    const healthData = getHealthCheckData();
    
    const status = healthData.status === 'healthy' ? 200 : 503;
    
    return NextResponse.json(healthData, { status });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Health check failed',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

/**
 * Configuration status endpoint handler
 */
export async function handleConfigStatus(req: NextRequest) {
  try {
    const config = getConfig();
    
    // Only expose safe configuration data
    const safeConfig = {
      app: {
        name: config.app.name,
        version: config.app.version,
        environment: config.app.environment,
        url: config.app.url
      },
      features: config.features,
      integrations: {
        openai: {
          configured: !!config.integrations.openai.apiKey && !config.integrations.openai.apiKey.includes('mock'),
          model: config.integrations.openai.model
        },
        stripe: {
          configured: !!config.integrations.stripe.secretKey && !config.integrations.stripe.secretKey.includes('mock')
        },
        github: {
          configured: !!config.integrations.github.token && !config.integrations.github.token.includes('mock')
        },
        vercel: {
          configured: !!config.integrations.vercel.token && !config.integrations.vercel.token.includes('mock')
        },
        database: {
          configured: !!config.database.url,
          type: config.database.url?.includes('postgresql') ? 'postgresql' : 
                config.database.url?.includes('mysql') ? 'mysql' : 'sqlite'
        },
        email: {
          provider: config.integrations.email.provider,
          configured: config.integrations.email.provider !== 'mock' && !!config.integrations.email.apiKey
        },
        analytics: {
          provider: config.integrations.analytics.provider,
          configured: config.integrations.analytics.provider !== 'mock' && !!config.integrations.analytics.apiKey
        }
      }
    };
    
    return NextResponse.json(safeConfig);
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Configuration Error',
        message: 'Failed to retrieve configuration status',
        details: isDevelopment() ? error instanceof Error ? error.message : 'Unknown error' : undefined
      },
      { status: 500 }
    );
  }
}

/**
 * Rate limiting based on configuration
 */
export function createRateLimitMiddleware() {
  return async (req: NextRequest) => {
    const config = getConfig();
    
    if (!config.features.enableRateLimit) {
      return null; // No rate limiting
    }
    
    // Simple rate limiting implementation
    // In production, use a proper rate limiting service
    const ip = req.ip || req.headers.get('x-forwarded-for') || 'unknown';
    const key = `rate_limit:${ip}`;
    
    // This is a basic implementation - in production use Redis or similar
    if (isDevelopment()) {
      // Allow all requests in development
      return null;
    }
    
    // TODO: Implement proper rate limiting with Redis/database
    return null;
  };
}

/**
 * CORS middleware based on configuration
 */
export function createCorsMiddleware() {
  return async (req: NextRequest) => {
    const config = getConfig();
    
    const response = NextResponse.next();
    
    // Set CORS headers based on environment
    if (isDevelopment()) {
      response.headers.set('Access-Control-Allow-Origin', '*');
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    } else {
      // Production CORS - more restrictive
      const allowedOrigins = [config.app.url];
      const origin = req.headers.get('origin');
      
      if (origin && allowedOrigins.includes(origin)) {
        response.headers.set('Access-Control-Allow-Origin', origin);
      }
      
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      response.headers.set('Access-Control-Allow-Credentials', 'true');
    }
    
    return response;
  };
}

/**
 * Security headers middleware
 */
export function createSecurityMiddleware() {
  return async (req: NextRequest) => {
    const config = getConfig();
    const response = NextResponse.next();
    
    // Security headers
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    
    if (isProduction()) {
      response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      response.headers.set('Content-Security-Policy', 
        "default-src 'self'; " +
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com; " +
        "style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data: https:; " +
        "font-src 'self' data:; " +
        "connect-src 'self' https://api.openai.com https://api.stripe.com; " +
        "frame-src https://js.stripe.com;"
      );
    }
    
    return response;
  };
}

/**
 * Request logging middleware
 */
export function createLoggingMiddleware() {
  return async (req: NextRequest) => {
    const config = getConfig();
    
    if (config.features.enableAnalytics && isDevelopment()) {
      const start = Date.now();
      const method = req.method;
      const url = req.url;
      
      console.log(`[${new Date().toISOString()}] ${method} ${url} - Started`);
      
      // Note: In a real implementation, you'd need to capture the response
      // This is just for demonstration
      const response = NextResponse.next();
      
      const duration = Date.now() - start;
      console.log(`[${new Date().toISOString()}] ${method} ${url} - Completed in ${duration}ms`);
      
      return response;
    }
    
    return NextResponse.next();
  };
}

/**
 * Combine multiple middleware functions
 */
export function combineMiddleware(...middlewares: Array<(req: NextRequest) => Promise<NextResponse | null>>) {
  return async (req: NextRequest) => {
    for (const middleware of middlewares) {
      const response = await middleware(req);
      if (response) {
        return response;
      }
    }
    return NextResponse.next();
  };
}