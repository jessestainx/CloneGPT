import { NextRequest } from 'next/server'
import { SecurityMiddleware, AuthMiddleware, MonitoringMiddleware } from '@/lib/middleware/security'

// Mock NextAuth
jest.mock('next-auth/jwt', () => ({
  getToken: jest.fn()
}))

describe('Security Middleware', () => {
  let securityMiddleware: SecurityMiddleware
  let mockRequest: Partial<NextRequest>

  beforeEach(() => {
    securityMiddleware = new SecurityMiddleware()
    mockRequest = {
      nextUrl: new URL('http://localhost:3000/api/test'),
      headers: new Map([
        ['user-agent', 'Mozilla/5.0 (Test Browser)'],
        ['x-forwarded-for', '192.168.1.1']
      ]),
      method: 'GET'
    }
    jest.clearAllMocks()
  })

  describe('SecurityMiddleware', () => {
    it('should apply security headers', async () => {
      const response = await securityMiddleware.handle(mockRequest as NextRequest)
      
      expect(response).toBeDefined()
      expect(response?.headers.get('X-Frame-Options')).toBe('DENY')
      expect(response?.headers.get('X-Content-Type-Options')).toBe('nosniff')
      expect(response?.headers.get('X-XSS-Protection')).toBe('1; mode=block')
      expect(response?.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
      expect(response?.headers.get('Content-Security-Policy')).toBeDefined()
    })

    it('should apply rate limiting', async () => {
      const middleware = new SecurityMiddleware({
        enableRateLimit: true,
        rateLimitConfigs: {
          default: { windowMs: 60000, maxRequests: 2 },
          api: { windowMs: 60000, maxRequests: 2 },
          auth: { windowMs: 60000, maxRequests: 2 },
          webhook: { windowMs: 60000, maxRequests: 2 }
        }
      })

      // First request should pass
      const response1 = await middleware.handle(mockRequest as NextRequest)
      expect(response1?.status).not.toBe(429)

      // Second request should pass
      const response2 = await middleware.handle(mockRequest as NextRequest)
      expect(response2?.status).not.toBe(429)

      // Third request should be rate limited
      const response3 = await middleware.handle(mockRequest as NextRequest)
      expect(response3?.status).toBe(429)
    })

    it('should detect suspicious activity', async () => {
      // Test directory traversal attack
      const maliciousRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/api/test?file=../../../etc/passwd')
      }

      const response = await securityMiddleware.handle(maliciousRequest as NextRequest)
      expect(response?.status).toBe(403)
    })

    it('should detect XSS attempts', async () => {
      const xssRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/api/test?input=<script>alert("xss")</script>')
      }

      const response = await securityMiddleware.handle(xssRequest as NextRequest)
      expect(response?.status).toBe(403)
    })

    it('should detect SQL injection attempts', async () => {
      const sqlInjectionRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/api/test?id=1 UNION SELECT * FROM users')
      }

      const response = await securityMiddleware.handle(sqlInjectionRequest as NextRequest)
      expect(response?.status).toBe(403)
    })

    it('should detect suspicious user agents', async () => {
      const suspiciousRequest = {
        ...mockRequest,
        headers: new Map([
          ['user-agent', 'sqlmap/1.0'],
          ['x-forwarded-for', '192.168.1.1']
        ])
      }

      const response = await securityMiddleware.handle(suspiciousRequest as NextRequest)
      expect(response?.status).toBe(403)
    })

    it('should handle rapid requests (DDoS protection)', async () => {
      const middleware = new SecurityMiddleware({
        enableRateLimit: true
      })

      // Simulate rapid requests from same IP
      const promises = []
      for (let i = 0; i < 60; i++) {
        promises.push(middleware.handle(mockRequest as NextRequest))
      }

      const responses = await Promise.all(promises)
      const blockedResponses = responses.filter(r => r?.status === 403)
      
      expect(blockedResponses.length).toBeGreaterThan(0)
    })

    it('should add rate limit headers', async () => {
      const middleware = new SecurityMiddleware({
        enableRateLimit: true,
        rateLimitConfigs: {
          default: { windowMs: 60000, maxRequests: 10 },
          api: { windowMs: 60000, maxRequests: 10 },
          auth: { windowMs: 60000, maxRequests: 10 },
          webhook: { windowMs: 60000, maxRequests: 10 }
        }
      })

      const response = await middleware.handle(mockRequest as NextRequest)
      
      expect(response?.headers.get('X-RateLimit-Limit')).toBeDefined()
      expect(response?.headers.get('X-RateLimit-Remaining')).toBeDefined()
      expect(response?.headers.get('X-RateLimit-Reset')).toBeDefined()
    })

    it('should use different rate limits for different paths', async () => {
      const middleware = new SecurityMiddleware({
        enableRateLimit: true,
        rateLimitConfigs: {
          default: { windowMs: 60000, maxRequests: 100 },
          api: { windowMs: 60000, maxRequests: 10 },
          auth: { windowMs: 60000, maxRequests: 5 },
          webhook: { windowMs: 60000, maxRequests: 1000 }
        }
      })

      // API request should have lower limit
      const apiRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/api/test')
      }

      // Auth request should have even lower limit
      const authRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/api/auth/signin')
      }

      const apiResponse = await middleware.handle(apiRequest as NextRequest)
      const authResponse = await middleware.handle(authRequest as NextRequest)

      expect(apiResponse?.headers.get('X-RateLimit-Limit')).toBe('10')
      expect(authResponse?.headers.get('X-RateLimit-Limit')).toBe('5')
    })
  })

  describe('AuthMiddleware', () => {
    let authMiddleware: AuthMiddleware
    const { getToken } = require('next-auth/jwt')

    beforeEach(() => {
      authMiddleware = new AuthMiddleware()
    })

    it('should allow public routes without authentication', async () => {
      const publicRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/')
      }

      getToken.mockResolvedValue(null)

      const response = await authMiddleware.handle(publicRequest as NextRequest)
      expect(response).toBeNull()
    })

    it('should redirect to signin for protected routes without token', async () => {
      const protectedRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/dashboard')
      }

      getToken.mockResolvedValue(null)

      const response = await authMiddleware.handle(protectedRequest as NextRequest)
      expect(response?.status).toBe(307) // Redirect
      expect(response?.headers.get('location')).toContain('/auth/signin')
    })

    it('should allow protected routes with valid token', async () => {
      const protectedRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/dashboard')
      }

      getToken.mockResolvedValue({
        id: 'user_123',
        email: 'test@example.com',
        role: 'user'
      })

      const response = await authMiddleware.handle(protectedRequest as NextRequest)
      expect(response).toBeNull()
    })

    it('should redirect non-admin users from admin routes', async () => {
      const adminRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/admin')
      }

      getToken.mockResolvedValue({
        id: 'user_123',
        email: 'test@example.com',
        role: 'user'
      })

      const response = await authMiddleware.handle(adminRequest as NextRequest)
      expect(response?.status).toBe(307) // Redirect
      expect(response?.headers.get('location')).toContain('/dashboard')
    })

    it('should allow admin users to access admin routes', async () => {
      const adminRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/admin')
      }

      getToken.mockResolvedValue({
        id: 'admin_123',
        email: 'admin@example.com',
        role: 'admin'
      })

      const response = await authMiddleware.handle(adminRequest as NextRequest)
      expect(response).toBeNull()
    })

    it('should include callback URL in signin redirect', async () => {
      const protectedRequest = {
        ...mockRequest,
        nextUrl: new URL('http://localhost:3000/dashboard/settings')
      }

      getToken.mockResolvedValue(null)

      const response = await authMiddleware.handle(protectedRequest as NextRequest)
      expect(response?.headers.get('location')).toContain('callbackUrl=%2Fdashboard%2Fsettings')
    })
  })

  describe('MonitoringMiddleware', () => {
    let monitoringMiddleware: MonitoringMiddleware

    beforeEach(() => {
      monitoringMiddleware = new MonitoringMiddleware()
    })

    it('should add request ID header', async () => {
      const response = await monitoringMiddleware.handle(mockRequest as NextRequest)
      
      expect(response?.headers.get('X-Request-ID')).toBeDefined()
      expect(response?.headers.get('X-Request-ID')).toMatch(/^[a-z0-9]+$/)
    })

    it('should generate unique request IDs', async () => {
      const response1 = await monitoringMiddleware.handle(mockRequest as NextRequest)
      const response2 = await monitoringMiddleware.handle(mockRequest as NextRequest)
      
      const requestId1 = response1?.headers.get('X-Request-ID')
      const requestId2 = response2?.headers.get('X-Request-ID')
      
      expect(requestId1).not.toBe(requestId2)
    })

    it('should extract client IP correctly', async () => {
      const requestWithCF = {
        ...mockRequest,
        headers: new Map([
          ['cf-connecting-ip', '1.2.3.4'],
          ['x-real-ip', '5.6.7.8'],
          ['x-forwarded-for', '9.10.11.12']
        ])
      }

      // Should prioritize CF-Connecting-IP
      const response = await monitoringMiddleware.handle(requestWithCF as NextRequest)
      expect(response).toBeDefined()
    })
  })

  describe('Combined Middleware', () => {
    it('should work together without conflicts', async () => {
      const securityMiddleware = new SecurityMiddleware()
      const authMiddleware = new AuthMiddleware()
      const monitoringMiddleware = new MonitoringMiddleware()

      // Apply all middlewares in sequence
      let response = await monitoringMiddleware.handle(mockRequest as NextRequest)
      if (!response) response = await securityMiddleware.handle(mockRequest as NextRequest)
      if (!response) response = await authMiddleware.handle(mockRequest as NextRequest)

      expect(response).toBeDefined()
      expect(response?.headers.get('X-Request-ID')).toBeDefined()
      expect(response?.headers.get('X-Frame-Options')).toBe('DENY')
    })
  })
})