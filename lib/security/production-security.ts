// Production-Ready Security Configuration for CloneGPT
// Implements comprehensive security measures for production deployment

import { NextRequest, NextResponse } from 'next/server';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import { z } from 'zod';
import crypto from 'crypto';
import { logger } from '../monitoring/advanced-logger';

// Security configuration interface
export interface SecurityConfig {
  rateLimit: {
    windowMs: number;
    maxRequests: number;
    skipSuccessfulRequests?: boolean;
  };
  cors: {
    origins: string[];
    methods: string[];
    allowedHeaders: string[];
  };
  headers: {
    contentSecurityPolicy: string;
    hsts: string;
    referrerPolicy: string;
  };
  validation: {
    maxRequestSize: number;
    allowedFileTypes: string[];
    maxFileSize: number;
  };
}

// Default production security configuration
const defaultSecurityConfig: SecurityConfig = {
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100,
    skipSuccessfulRequests: false
  },
  cors: {
    origins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
  },
  headers: {
    contentSecurityPolicy: `
      default-src 'self';
      script-src 'self' 'unsafe-eval' 'unsafe-inline' https://js.stripe.com https://vercel.live;
      style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
      font-src 'self' https://fonts.gstatic.com;
      img-src 'self' data: blob: https:;
      connect-src 'self' https://api.openai.com https://api.stripe.com https://vitals.vercel-insights.com;
      frame-src https://js.stripe.com https://hooks.stripe.com;
      object-src 'none';
      base-uri 'self';
      form-action 'self';
      frame-ancestors 'none';
      upgrade-insecure-requests;
    `.replace(/\s+/g, ' ').trim(),
    hsts: 'max-age=31536000; includeSubDomains; preload',
    referrerPolicy: 'strict-origin-when-cross-origin'
  },
  validation: {
    maxRequestSize: 10 * 1024 * 1024, // 10MB
    allowedFileTypes: ['.txt', '.json', '.csv', '.png', '.jpg', '.jpeg', '.gif', '.pdf'],
    maxFileSize: 5 * 1024 * 1024 // 5MB
  }
};

// Rate limiter instances
const rateLimiters = {
  general: new RateLimiterMemory({
    keyGenerator: (req: NextRequest) => getClientIdentifier(req),
    points: defaultSecurityConfig.rateLimit.maxRequests,
    duration: defaultSecurityConfig.rateLimit.windowMs / 1000
  }),
  auth: new RateLimiterMemory({
    keyGenerator: (req: NextRequest) => getClientIdentifier(req),
    points: 10, // More restrictive for auth endpoints
    duration: 60 // 1 minute
  }),
  api: new RateLimiterMemory({
    keyGenerator: (req: NextRequest) => getClientIdentifier(req),
    points: 50,
    duration: 60
  })
};

// Generate client identifier for rate limiting
function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0] : req.ip || 'unknown';
  const userAgent = req.headers.get('user-agent') || 'unknown';
  return crypto.createHash('sha256').update(`${ip}:${userAgent}`).digest('hex').substring(0, 16);
}

// Input validation schemas
export const securitySchemas = {
  // API request validation
  apiRequest: z.object({
    method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']),
    headers: z.record(z.string()).optional(),
    body: z.any().optional()
  }),

  // User input validation
  userInput: z.object({
    text: z.string().max(10000).regex(/^[\\p{L}\\p{N}\\p{P}\\p{Z}\\s]*$/u, 'Invalid characters detected'),
    email: z.string().email().max(255),
    url: z.string().url().max(2048),
    filename: z.string().max(255).regex(/^[a-zA-Z0-9._-]+$/, 'Invalid filename')
  }),

  // File upload validation
  fileUpload: z.object({
    filename: z.string().max(255),
    mimetype: z.string(),
    size: z.number().max(defaultSecurityConfig.validation.maxFileSize),
    content: z.any()
  })
};

// Security middleware class
export class SecurityMiddleware {
  private config: SecurityConfig;

  constructor(config: Partial<SecurityConfig> = {}) {
    this.config = { ...defaultSecurityConfig, ...config };
  }

  // Main security middleware
  async middleware(request: NextRequest): Promise<NextResponse | null> {
    try {
      // 1. Rate limiting
      const rateLimitResult = await this.applyRateLimit(request);
      if (rateLimitResult) return rateLimitResult;

      // 2. CORS headers
      const corsResult = this.applyCORS(request);
      if (corsResult) return corsResult;

      // 3. Security headers
      const response = NextResponse.next();
      this.applySecurityHeaders(response);

      // 4. Request validation
      const validationResult = await this.validateRequest(request);
      if (validationResult) return validationResult;

      // 5. Log security events
      await this.logSecurityEvent(request, 'REQUEST_PROCESSED');

      return response;

    } catch (error) {
      await logger.error('Security middleware error', error as Error, {
        url: request.url,
        method: request.method,
        userAgent: request.headers.get('user-agent'),
        ip: getClientIdentifier(request)
      });

      return new NextResponse('Security Error', { status: 500 });
    }
  }

  // Rate limiting
  private async applyRateLimit(request: NextRequest): Promise<NextResponse | null> {
    const path = new URL(request.url).pathname;
    
    // Determine which rate limiter to use
    let limiter = rateLimiters.general;
    if (path.startsWith('/api/auth/')) {
      limiter = rateLimiters.auth;
    } else if (path.startsWith('/api/')) {
      limiter = rateLimiters.api;
    }

    try {
      await limiter.consume(request);
      return null; // No rate limit exceeded
    } catch (rateLimiterRes) {
      await this.logSecurityEvent(request, 'RATE_LIMIT_EXCEEDED');
      
      return new NextResponse('Rate limit exceeded', {
        status: 429,
        headers: {
          'Retry-After': String(Math.round(rateLimiterRes.msBeforeNext / 1000)),
          'X-RateLimit-Limit': String(limiter.points),
          'X-RateLimit-Remaining': String(rateLimiterRes.remainingPoints || 0),
          'X-RateLimit-Reset': String(new Date(Date.now() + rateLimiterRes.msBeforeNext))
        }
      });
    }
  }

  // CORS handling
  private applyCORS(request: NextRequest): NextResponse | null {
    const origin = request.headers.get('origin');
    const method = request.method;

    // Handle preflight requests
    if (method === 'OPTIONS') {
      return new NextResponse(null, {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': this.isAllowedOrigin(origin) ? origin! : '',
          'Access-Control-Allow-Methods': this.config.cors.methods.join(', '),
          'Access-Control-Allow-Headers': this.config.cors.allowedHeaders.join(', '),
          'Access-Control-Max-Age': '86400'
        }
      });
    }

    return null;
  }

  // Security headers
  private applySecurityHeaders(response: NextResponse): void {
    // Security headers
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    response.headers.set('Referrer-Policy', this.config.headers.referrerPolicy);
    response.headers.set('Content-Security-Policy', this.config.headers.contentSecurityPolicy);
    
    // HSTS (only in production with HTTPS)
    if (process.env.NODE_ENV === 'production') {
      response.headers.set('Strict-Transport-Security', this.config.headers.hsts);
    }

    // Additional security headers
    response.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
    response.headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  }

  // Request validation
  private async validateRequest(request: NextRequest): Promise<NextResponse | null> {
    const contentLength = request.headers.get('content-length');
    
    // Check request size
    if (contentLength && parseInt(contentLength) > this.config.validation.maxRequestSize) {
      await this.logSecurityEvent(request, 'REQUEST_TOO_LARGE');
      return new NextResponse('Request too large', { status: 413 });
    }

    // Validate content type for POST/PUT requests
    if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
      const contentType = request.headers.get('content-type');
      if (contentType && !this.isAllowedContentType(contentType)) {
        await this.logSecurityEvent(request, 'INVALID_CONTENT_TYPE');
        return new NextResponse('Invalid content type', { status: 415 });
      }
    }

    return null;
  }

  // Helper methods
  private isAllowedOrigin(origin: string | null): boolean {
    if (!origin) return false;
    return this.config.cors.origins.includes(origin) || this.config.cors.origins.includes('*');
  }

  private isAllowedContentType(contentType: string): boolean {
    const allowedTypes = [
      'application/json',
      'application/x-www-form-urlencoded',
      'multipart/form-data',
      'text/plain'
    ];
    
    return allowedTypes.some(type => contentType.includes(type));
  }

  // Security event logging
  private async logSecurityEvent(request: NextRequest, event: string): Promise<void> {
    await logger.warn(`Security event: ${event}`, {
      event,
      url: request.url,
      method: request.method,
      userAgent: request.headers.get('user-agent'),
      ip: getClientIdentifier(request),
      timestamp: new Date().toISOString()
    });
  }
}

// Input sanitization utilities
export class InputSanitizer {
  // Sanitize HTML input
  static sanitizeHtml(input: string): string {
    return input
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\\//g, '&#x2F;');
  }

  // Sanitize SQL input (basic)
  static sanitizeSql(input: string): string {
    return input
      .replace(/[';\\--]/g, '')
      .replace(/\b(DROP|DELETE|INSERT|UPDATE|CREATE|ALTER|EXEC|EXECUTE)\b/gi, '');
  }

  // Sanitize file paths
  static sanitizeFilePath(path: string): string {
    return path
      .replace(/\.\./g, '')
      .replace(/[<>:"|?*]/g, '')
      .replace(/^\/+/, '')
      .substring(0, 255);
  }

  // Validate and sanitize URL
  static sanitizeUrl(url: string): string | null {
    try {
      const parsedUrl = new URL(url);
      // Only allow HTTP(S) protocols
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return null;
      }
      return parsedUrl.toString();
    } catch {
      return null;
    }
  }
}

// Encryption utilities for sensitive data
export class EncryptionUtils {
  private static algorithm = 'aes-256-gcm';
  private static secretKey = process.env.ENCRYPTION_SECRET || 'default-secret-key-change-in-production';

  static encrypt(text: string): { encrypted: string; iv: string; tag: string } {
    const key = crypto.scryptSync(this.secretKey, 'salt', 32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipher(this.algorithm, key);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      tag: cipher.getAuthTag().toString('hex')
    };
  }

  static decrypt(encryptedData: { encrypted: string; iv: string; tag: string }): string {
    const key = crypto.scryptSync(this.secretKey, 'salt', 32);
    const decipher = crypto.createDecipher(this.algorithm, key);
    
    decipher.setAuthTag(Buffer.from(encryptedData.tag, 'hex'));
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
}

// Export configured middleware instance
export const securityMiddleware = new SecurityMiddleware();

export default {
  SecurityMiddleware,
  InputSanitizer,
  EncryptionUtils,
  securitySchemas,
  securityMiddleware
};