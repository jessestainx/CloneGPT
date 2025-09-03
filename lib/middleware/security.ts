import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'

// Rate limiting store (in production, use Redis)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>()

interface RateLimitConfig {
  windowMs: number
  maxRequests: number
  skipSuccessfulRequests?: boolean
  skipFailedRequests?: boolean
}

interface SecurityConfig {
  enableRateLimit: boolean
  enableLogging: boolean
  enableSecurityHeaders: boolean
  rateLimitConfigs: {
    default: RateLimitConfig
    api: RateLimitConfig
    auth: RateLimitConfig
    webhook: RateLimitConfig
  }
}

const defaultSecurityConfig: SecurityConfig = {
  enableRateLimit: true,
  enableLogging: true,
  enableSecurityHeaders: true,
  rateLimitConfigs: {
    default: { windowMs: 15 * 60 * 1000, maxRequests: 100 }, // 100 requests per 15 minutes
    api: { windowMs: 60 * 1000, maxRequests: 60 }, // 60 requests per minute
    auth: { windowMs: 15 * 60 * 1000, maxRequests: 5 }, // 5 auth attempts per 15 minutes
    webhook: { windowMs: 60 * 1000, maxRequests: 1000 } // 1000 webhook requests per minute
  }
}

export class SecurityMiddleware {
  private config: SecurityConfig

  constructor(config: Partial<SecurityConfig> = {}) {
    this.config = { ...defaultSecurityConfig, ...config }
  }

  async handle(request: NextRequest): Promise<NextResponse | null> {
    const { pathname } = request.nextUrl
    const ip = this.getClientIP(request)
    const userAgent = request.headers.get('user-agent') || ''
    
    // Apply security headers
    const response = NextResponse.next()
    if (this.config.enableSecurityHeaders) {
      this.applySecurityHeaders(response)
    }

    // Apply rate limiting
    if (this.config.enableRateLimit) {
      const rateLimitResult = await this.checkRateLimit(request, ip, pathname)
      if (rateLimitResult.blocked) {
        return this.createRateLimitResponse(rateLimitResult)
      }
      
      // Add rate limit headers
      response.headers.set('X-RateLimit-Limit', rateLimitResult.limit.toString())
      response.headers.set('X-RateLimit-Remaining', rateLimitResult.remaining.toString())
      response.headers.set('X-RateLimit-Reset', rateLimitResult.resetTime.toString())
    }

    // Log request
    if (this.config.enableLogging) {
      await this.logRequest(request, ip, userAgent)
    }

    // Check for suspicious activity
    const suspiciousActivity = await this.detectSuspiciousActivity(request, ip, userAgent)
    if (suspiciousActivity.blocked) {
      return this.createSecurityResponse(suspiciousActivity)
    }

    return response
  }

  private getClientIP(request: NextRequest): string {
    const forwarded = request.headers.get('x-forwarded-for')
    const realIP = request.headers.get('x-real-ip')
    const cfConnectingIP = request.headers.get('cf-connecting-ip')
    
    return cfConnectingIP || realIP || forwarded?.split(',')[0] || 'unknown'
  }

  private applySecurityHeaders(response: NextResponse): void {
    // Security headers
    response.headers.set('X-Frame-Options', 'DENY')
    response.headers.set('X-Content-Type-Options', 'nosniff')
    response.headers.set('X-XSS-Protection', '1; mode=block')
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    
    // Content Security Policy
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://va.vercel-scripts.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https: blob:",
      "connect-src 'self' https://api.openai.com https://api.stripe.com https://vitals.vercel-insights.com",
      "frame-src https://js.stripe.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
    
    response.headers.set('Content-Security-Policy', csp)
    
    // HSTS (only in production)
    if (process.env.NODE_ENV === 'production') {
      response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')
    }
  }

  private async checkRateLimit(
    request: NextRequest, 
    ip: string, 
    pathname: string
  ): Promise<{
    blocked: boolean
    limit: number
    remaining: number
    resetTime: number
    retryAfter?: number
  }> {
    // Determine rate limit config based on path
    let config: RateLimitConfig
    if (pathname.startsWith('/api/auth')) {
      config = this.config.rateLimitConfigs.auth
    } else if (pathname.startsWith('/api/webhook')) {
      config = this.config.rateLimitConfigs.webhook
    } else if (pathname.startsWith('/api/')) {
      config = this.config.rateLimitConfigs.api
    } else {
      config = this.config.rateLimitConfigs.default
    }

    const key = `${ip}:${pathname.split('/')[1] || 'root'}`
    const now = Date.now()
    const windowStart = now - config.windowMs

    // Get or create rate limit entry
    let entry = rateLimitStore.get(key)
    if (!entry || entry.resetTime < now) {
      entry = { count: 0, resetTime: now + config.windowMs }
      rateLimitStore.set(key, entry)
    }

    // Clean up old entries periodically
    if (Math.random() < 0.01) { // 1% chance
      this.cleanupRateLimitStore()
    }

    entry.count++
    const remaining = Math.max(0, config.maxRequests - entry.count)
    const blocked = entry.count > config.maxRequests

    return {
      blocked,
      limit: config.maxRequests,
      remaining,
      resetTime: entry.resetTime,
      retryAfter: blocked ? Math.ceil((entry.resetTime - now) / 1000) : undefined
    }
  }

  private cleanupRateLimitStore(): void {
    const now = Date.now()
    for (const [key, entry] of rateLimitStore.entries()) {
      if (entry.resetTime < now) {
        rateLimitStore.delete(key)
      }
    }
  }

  private createRateLimitResponse(rateLimitResult: any): NextResponse {
    const response = NextResponse.json(
      {
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: rateLimitResult.retryAfter
      },
      { status: 429 }
    )

    response.headers.set('X-RateLimit-Limit', rateLimitResult.limit.toString())
    response.headers.set('X-RateLimit-Remaining', '0')
    response.headers.set('X-RateLimit-Reset', rateLimitResult.resetTime.toString())
    response.headers.set('Retry-After', rateLimitResult.retryAfter.toString())

    return response
  }

  private async logRequest(request: NextRequest, ip: string, userAgent: string): Promise<void> {
    const { pathname, search } = request.nextUrl
    const method = request.method
    const timestamp = new Date().toISOString()

    // Log to console (in production, send to logging service)
    console.log(`[${timestamp}] ${method} ${pathname}${search} - IP: ${ip} - UA: ${userAgent.substring(0, 100)}`)

    // In production, you would send this to a logging service like:
    // - Vercel Analytics
    // - DataDog
    // - New Relic
    // - Custom logging endpoint
  }

  private async detectSuspiciousActivity(
    request: NextRequest, 
    ip: string, 
    userAgent: string
  ): Promise<{ blocked: boolean; reason?: string }> {
    const { pathname } = request.nextUrl

    // Check for common attack patterns
    const suspiciousPatterns = [
      /\.\./,  // Directory traversal
      /<script/i,  // XSS attempts
      /union.*select/i,  // SQL injection
      /eval\(/i,  // Code injection
      /javascript:/i,  // JavaScript injection
      /vbscript:/i,  // VBScript injection
    ]

    const fullUrl = request.url
    for (const pattern of suspiciousPatterns) {
      if (pattern.test(fullUrl)) {
        console.warn(`Suspicious activity detected from ${ip}: ${pattern} in ${fullUrl}`)
        return { blocked: true, reason: 'Suspicious URL pattern detected' }
      }
    }

    // Check for suspicious user agents
    const suspiciousUserAgents = [
      /sqlmap/i,
      /nikto/i,
      /nessus/i,
      /burp/i,
      /nmap/i,
      /masscan/i,
    ]

    for (const pattern of suspiciousUserAgents) {
      if (pattern.test(userAgent)) {
        console.warn(`Suspicious user agent detected from ${ip}: ${userAgent}`)
        return { blocked: true, reason: 'Suspicious user agent detected' }
      }
    }

    // Check for rapid requests from same IP (basic DDoS protection)
    const rapidRequestKey = `rapid:${ip}`
    const rapidRequestEntry = rateLimitStore.get(rapidRequestKey)
    const now = Date.now()

    if (!rapidRequestEntry || rapidRequestEntry.resetTime < now) {
      rateLimitStore.set(rapidRequestKey, { count: 1, resetTime: now + 10000 }) // 10 second window
    } else {
      rapidRequestEntry.count++
      if (rapidRequestEntry.count > 50) { // More than 50 requests in 10 seconds
        console.warn(`Rapid requests detected from ${ip}: ${rapidRequestEntry.count} requests in 10 seconds`)
        return { blocked: true, reason: 'Too many rapid requests detected' }
      }
    }

    return { blocked: false }
  }

  private createSecurityResponse(suspiciousActivity: any): NextResponse {
    return NextResponse.json(
      {
        error: 'Forbidden',
        message: 'Request blocked for security reasons.',
        reason: suspiciousActivity.reason
      },
      { status: 403 }
    )
  }
}

// Authentication middleware
export class AuthMiddleware {
  async handle(request: NextRequest): Promise<NextResponse | null> {
    const { pathname } = request.nextUrl
    const token = await getToken({ req: request })

    // Define protected routes
    const protectedRoutes = [
      '/dashboard',
      '/admin',
      '/generate',
      '/api/generate',
      '/api/deploy',
      '/api/projects'
    ]

    // Define admin routes
    const adminRoutes = ['/admin']

    // Check if route is protected
    const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route))
    const isAdminRoute = adminRoutes.some(route => pathname.startsWith(route))

    if (isProtectedRoute && !token) {
      // Redirect to sign in for protected routes
      const signInUrl = new URL('/auth/signin', request.url)
      signInUrl.searchParams.set('callbackUrl', pathname)
      return NextResponse.redirect(signInUrl)
    }

    if (isAdminRoute && (!token || token.role !== 'admin')) {
      // Redirect to dashboard for non-admin users trying to access admin routes
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }

    return null // Continue to next middleware
  }
}

// Request monitoring middleware
export class MonitoringMiddleware {
  async handle(request: NextRequest): Promise<NextResponse | null> {
    const startTime = Date.now()
    const { pathname } = request.nextUrl
    const method = request.method
    const ip = this.getClientIP(request)

    // Add request ID for tracing
    const requestId = this.generateRequestId()
    const response = NextResponse.next()
    response.headers.set('X-Request-ID', requestId)

    // Log request start
    console.log(`[${requestId}] ${method} ${pathname} - Started`)

    // In a real implementation, you would:
    // 1. Start a timer
    // 2. Track the request through the pipeline
    // 3. Log the response time and status
    // 4. Send metrics to monitoring service

    return response
  }

  private getClientIP(request: NextRequest): string {
    const forwarded = request.headers.get('x-forwarded-for')
    const realIP = request.headers.get('x-real-ip')
    const cfConnectingIP = request.headers.get('cf-connecting-ip')
    
    return cfConnectingIP || realIP || forwarded?.split(',')[0] || 'unknown'
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15)
  }
}

// Combined middleware factory
export function createSecurityMiddleware(config?: Partial<SecurityConfig>) {
  const securityMiddleware = new SecurityMiddleware(config)
  const authMiddleware = new AuthMiddleware()
  const monitoringMiddleware = new MonitoringMiddleware()

  return async function combinedMiddleware(request: NextRequest): Promise<NextResponse> {
    // Apply monitoring first
    let response = await monitoringMiddleware.handle(request)
    if (response) return response

    // Apply security middleware
    response = await securityMiddleware.handle(request)
    if (response) return response

    // Apply auth middleware
    response = await authMiddleware.handle(request)
    if (response) return response

    // If no middleware returned a response, continue
    return NextResponse.next()
  }
}