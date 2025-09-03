// Security utilities for CloneGPT
// Note: This file is not compatible with Edge Runtime due to Node.js crypto module

import { NextRequest } from 'next/server'

// Rate limiting configuration
export const RATE_LIMIT_CONFIG = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
}

// IP blocking configuration
export const IP_BLOCK_CONFIG = {
  blockedIPs: new Set<string>(),
  suspiciousPatterns: [
    /^192\.168\./, // Local network
    /^10\./, // Private network
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./, // Private network
  ],
}

// Security headers configuration
export const SECURITY_HEADERS = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
}

// Input validation
export function validateInput(input: string, maxLength: number = 1000): boolean {
  if (!input || typeof input !== 'string') return false
  if (input.length > maxLength) return false
  
  // Check for common injection patterns
  const dangerousPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi,
    /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
  ]
  
  return !dangerousPatterns.some(pattern => pattern.test(input))
}

// URL validation
export function validateURL(url: string): boolean {
  try {
    const parsed = new URL(url)
    return ['http:', 'https:'].includes(parsed.protocol)
  } catch {
    return false
  }
}

// Rate limiting check (simplified for demo)
export function checkRateLimit(ip: string): boolean {
  // In production, this would use Redis or similar
  // For demo purposes, always return true
  return true
}

// IP blocking check
export function isIPBlocked(ip: string): boolean {
  if (IP_BLOCK_CONFIG.blockedIPs.has(ip)) return true
  
  return IP_BLOCK_CONFIG.suspiciousPatterns.some(pattern => 
    pattern.test(ip)
  )
}

// Security middleware
export function applySecurityHeaders(headers: Headers): void {
  Object.entries(SECURITY_HEADERS).forEach(([key, value]) => {
    headers.set(key, value)
  })
}

// Request validation
export function validateRequest(request: NextRequest): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []
  
  // Check IP
  const ip = request.ip || request.headers.get('x-forwarded-for') || 'unknown'
  if (isIPBlocked(ip)) {
    errors.push('IP address is blocked')
  }
  
  // Check rate limit
  if (!checkRateLimit(ip)) {
    errors.push('Rate limit exceeded')
  }
  
  // Check content type for POST requests
  if (request.method === 'POST') {
    const contentType = request.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      errors.push('Invalid content type')
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  }
}

// Sanitize user input
export function sanitizeInput(input: string): string {
  return input
    .replace(/[<>]/g, '') // Remove < and >
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+\s*=/gi, '') // Remove event handlers
    .trim()
}

// Generate secure random string
export function generateSecureToken(length: number = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  
  // Note: In production, use crypto.randomBytes() or similar
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  
  return result
}