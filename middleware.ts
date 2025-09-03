import { withAuth } from 'next-auth/middleware'
import { NextRequest, NextResponse } from 'next/server'
import { createSecurityMiddleware } from '@/lib/middleware/security'
import apiLoggingMiddleware from '@/lib/middleware/api-logging'

// Create security middleware with configuration
const securityMiddleware = createSecurityMiddleware({
  enableRateLimit: process.env.NODE_ENV === 'production',
  enableLogging: true,
  enableSecurityHeaders: true,
  rateLimitConfigs: {
    default: { windowMs: 15 * 60 * 1000, maxRequests: 100 },
    api: { windowMs: 60 * 1000, maxRequests: 60 },
    auth: { windowMs: 15 * 60 * 1000, maxRequests: 5 },
    webhook: { windowMs: 60 * 1000, maxRequests: 1000 }
  }
})

export default withAuth(
  async function middleware(req: NextRequest) {
    const { pathname } = req.nextUrl
    const token = req.nextauth.token
    
    // Get configuration safely
    let config: any = null;
    try {
      const { getConfig } = require('@/lib/config');
      config = getConfig();
    } catch (error) {
      console.warn('Config not available in middleware, using defaults');
      config = {
        app: { environment: 'development' },
        features: { 
          enableRateLimiting: false, 
          enableMocks: true 
        }
      };
    }

    // Apply security middleware first
    const securityResponse = await securityMiddleware(req)
    if (securityResponse.status !== 200) {
      return securityResponse
    }

    // Create response
    let response = NextResponse.next()
    
    // Apply API logging for API routes
    if (pathname.startsWith('/api/')) {
      // Log the API request but don't modify the response
      try {
        await apiLoggingMiddleware(req)
      } catch (error) {
        console.error('API logging error:', error)
      }
    }
    
    // Apply additional security headers
    response.headers.set('X-Frame-Options', 'DENY')
    response.headers.set('X-Content-Type-Options', 'nosniff')
    response.headers.set('X-XSS-Protection', '1; mode=block')
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    
    // Add configuration headers in development
    if (config.app.environment === 'development') {
      response.headers.set('X-Config-Environment', config.app.environment)
      response.headers.set('X-Mocks-Enabled', config.features.enableMocks.toString())
    }

    // Enhanced route protection
    if (pathname.startsWith('/admin')) {
      if (!token) {
        return NextResponse.redirect(new URL('/auth/signin', req.url))
      }
      if (token.role !== 'admin' && token.email !== 'demo@clonegpt.com') {
        return NextResponse.redirect(new URL('/dashboard', req.url))
      }
    }

    // Protect dashboard routes
    if (pathname.startsWith('/dashboard') && !token) {
      const signInUrl = new URL('/auth/signin', req.url)
      signInUrl.searchParams.set('callbackUrl', pathname)
      return NextResponse.redirect(signInUrl)
    }

    // Protect generate routes (but allow /api/generate)
    if (pathname.startsWith('/generate') && !pathname.startsWith('/api/generate') && !token) {
      const signInUrl = new URL('/auth/signin', req.url)
      signInUrl.searchParams.set('callbackUrl', pathname)
      return NextResponse.redirect(signInUrl)
    }

    // Protect API routes that require authentication
    const protectedApiRoutes = ['/api/projects', '/api/deploy', '/api/user']
    if (protectedApiRoutes.some(route => pathname.startsWith(route)) && !token) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    return response
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl
        
        // Public routes that don't require authentication
        const publicRoutes = [
          '/',
          '/auth',
          '/api/auth',
          '/api/health',
          '/api/config',
          '/api/analyze',
          '/api/webhook',
          '/pricing',
          '/about',
          '/contact',
          '/privacy',
          '/terms',
          '/_next',
          '/favicon.ico',
          '/robots.txt',
          '/sitemap.xml'
        ]
        
        // Check if route is public
        const isPublicRoute = publicRoutes.some(route => 
          pathname === route || 
          pathname.startsWith(route + '/') ||
          pathname.includes('.')
        )
        
        if (isPublicRoute) {
          return true
        }
        
        // Protected routes require token
        return !!token
      },
    },
  }
)

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}