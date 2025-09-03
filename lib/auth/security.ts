import { prisma } from '@/lib/database'
import { AuthenticationError, AuthErrorType, logAuthError } from './errors'

interface LoginAttempt {
  userId?: string
  email: string
  ipAddress: string
  userAgent: string
  success: boolean
  timestamp: Date
}

interface SecurityCheck {
  allowed: boolean
  reason?: string
  retryAfter?: number
}

export class AuthSecurityService {
  private static readonly MAX_LOGIN_ATTEMPTS = 5
  private static readonly LOCKOUT_DURATION = 15 * 60 * 1000 // 15 minutes
  private static readonly IP_RATE_LIMIT = 10 // per 5 minutes
  private static readonly IP_RATE_WINDOW = 5 * 60 * 1000 // 5 minutes

  /**
   * Check if a login attempt should be allowed
   */
  static async checkLoginAttempt(
    email: string,
    ipAddress: string,
    userAgent: string
  ): Promise<SecurityCheck> {
    try {
      // Check account lockout
      const accountCheck = await this.checkAccountLockout(email)
      if (!accountCheck.allowed) {
        return accountCheck
      }

      // Check IP rate limiting
      const ipCheck = await this.checkIpRateLimit(ipAddress)
      if (!ipCheck.allowed) {
        return ipCheck
      }

      // Check for suspicious patterns
      const suspiciousCheck = await this.checkSuspiciousActivity(email, ipAddress, userAgent)
      if (!suspiciousCheck.allowed) {
        return suspiciousCheck
      }

      return { allowed: true }
    } catch (error) {
      console.error('Security check failed:', error)
      // Fail secure - deny access if security check fails
      return { 
        allowed: false, 
        reason: 'Security check failed' 
      }
    }
  }

  /**
   * Record a login attempt
   */
  static async recordLoginAttempt(attempt: LoginAttempt): Promise<void> {
    try {
      // Store in audit log only if userId is available
      if (attempt.userId) {
        await prisma.auditLog.create({
          data: {
            userId: attempt.userId,
            action: attempt.success ? 'LOGIN_SUCCESS' : 'LOGIN_FAILED',
            metadata: {
              email: attempt.email,
              success: attempt.success,
              timestamp: attempt.timestamp
            },
            ipAddress: attempt.ipAddress,
            userAgent: attempt.userAgent
          }
        })
      }

      // Update rate limiting counters
      await this.updateRateLimitCounters(attempt.email, attempt.ipAddress, attempt.success)

      // Check if account should be locked
      if (!attempt.success) {
        await this.checkAndLockAccount(attempt.email)
      }

      // Detect and flag suspicious activity
      await this.detectSuspiciousActivity(attempt)
    } catch (error) {
      console.error('Failed to record login attempt:', error)
    }
  }

  /**
   * Check if account is locked due to failed attempts
   */
  private static async checkAccountLockout(email: string): Promise<SecurityCheck> {
    const lockoutKey = `account_lockout:${email}`
    
    const lockout = await prisma.rateLimit.findUnique({
      where: { key: lockoutKey }
    })

    if (lockout && lockout.resetTime > new Date()) {
      const retryAfter = Math.ceil((lockout.resetTime.getTime() - Date.now()) / 1000)
      return {
        allowed: false,
        reason: 'Account temporarily locked',
        retryAfter
      }
    }

    return { allowed: true }
  }

  /**
   * Check IP-based rate limiting
   */
  private static async checkIpRateLimit(ipAddress: string): Promise<SecurityCheck> {
    const rateLimitKey = `ip_rate_limit:${ipAddress}`
    
    const rateLimit = await prisma.rateLimit.findUnique({
      where: { key: rateLimitKey }
    })

    if (rateLimit) {
      if (rateLimit.resetTime > new Date()) {
        if (rateLimit.count >= this.IP_RATE_LIMIT) {
          const retryAfter = Math.ceil((rateLimit.resetTime.getTime() - Date.now()) / 1000)
          return {
            allowed: false,
            reason: 'Too many requests from this IP',
            retryAfter
          }
        }
      } else {
        // Reset expired rate limit
        await prisma.rateLimit.update({
          where: { key: rateLimitKey },
          data: {
            count: 0,
            resetTime: new Date(Date.now() + this.IP_RATE_WINDOW)
          }
        })
      }
    }

    return { allowed: true }
  }

  /**
   * Check for suspicious activity patterns
   */
  private static async checkSuspiciousActivity(
    email: string,
    ipAddress: string,
    userAgent: string
  ): Promise<SecurityCheck> {
    // In development mode, be less restrictive to avoid false positives
    if (process.env.NODE_ENV === 'development') {
      return { allowed: true }
    }

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)

    // Check for rapid login attempts from different IPs
    const recentAttempts = await prisma.auditLog.count({
      where: {
        action: { in: ['LOGIN_SUCCESS', 'LOGIN_FAILED'] },
        metadata: {
          path: ['email'],
          equals: email
        },
        createdAt: { gte: oneHourAgo },
        ipAddress: { not: ipAddress }
      }
    })

    // Increase threshold for production to reduce false positives
    if (recentAttempts > 10) {
      return {
        allowed: false,
        reason: 'SuspiciousActivity'
      }
    }

    // Check for unusual user agent patterns
    const recentUserAgents = await prisma.auditLog.findMany({
      where: {
        action: { in: ['LOGIN_SUCCESS', 'LOGIN_FAILED'] },
        metadata: {
          path: ['email'],
          equals: email
        },
        createdAt: { gte: oneHourAgo }
      },
      select: { userAgent: true },
      distinct: ['userAgent']
    })

    // Increase threshold for user agents to reduce false positives
    if (recentUserAgents && recentUserAgents.length > 10) {
      return {
        allowed: false,
        reason: 'SuspiciousActivity'
      }
    }

    return { allowed: true }
  }

  /**
   * Update rate limiting counters
   */
  private static async updateRateLimitCounters(
    email: string,
    ipAddress: string,
    success: boolean
  ): Promise<void> {
    const now = new Date()

    // Update IP rate limit
    const ipKey = `ip_rate_limit:${ipAddress}`
    await prisma.rateLimit.upsert({
      where: { key: ipKey },
      update: {
        count: { increment: 1 },
        updatedAt: now
      },
      create: {
        key: ipKey,
        count: 1,
        resetTime: new Date(now.getTime() + this.IP_RATE_WINDOW)
      }
    })

    // Update account attempt counter if failed
    if (!success) {
      const accountKey = `login_attempts:${email}`
      await prisma.rateLimit.upsert({
        where: { key: accountKey },
        update: {
          count: { increment: 1 },
          updatedAt: now
        },
        create: {
          key: accountKey,
          count: 1,
          resetTime: new Date(now.getTime() + this.LOCKOUT_DURATION)
        }
      })
    }
  }

  /**
   * Check if account should be locked and lock it
   */
  private static async checkAndLockAccount(email: string): Promise<void> {
    const accountKey = `login_attempts:${email}`
    
    const attempts = await prisma.rateLimit.findUnique({
      where: { key: accountKey }
    })

    if (attempts && attempts.count >= this.MAX_LOGIN_ATTEMPTS) {
      const lockoutKey = `account_lockout:${email}`
      const lockoutUntil = new Date(Date.now() + this.LOCKOUT_DURATION)

      await prisma.rateLimit.upsert({
        where: { key: lockoutKey },
        update: {
          count: 1,
          resetTime: lockoutUntil,
          updatedAt: new Date()
        },
        create: {
          key: lockoutKey,
          count: 1,
          resetTime: lockoutUntil
        }
      })

      // Note: Account lockout logged without userId since it's system-generated
    }
  }

  /**
   * Detect and flag suspicious activity
   */
  private static async detectSuspiciousActivity(attempt: LoginAttempt): Promise<void> {
    const patterns = await this.analyzeSuspiciousPatterns(attempt)
    
    if (patterns.length > 0) {
      // Log suspicious activity only if userId is available
      if (attempt.userId) {
        await prisma.auditLog.create({
          data: {
            userId: attempt.userId,
            action: 'SUSPICIOUS_ACTIVITY',
            metadata: {
              email: attempt.email,
              patterns,
              severity: this.calculateSeverity(patterns),
              requiresVerification: true
            },
            ipAddress: attempt.ipAddress,
            userAgent: attempt.userAgent
          }
        })
      }

      // If high severity, create an alert
      if (this.calculateSeverity(patterns) >= 8) {
        await this.createSecurityAlert(attempt, patterns)
      }
    }
  }

  /**
   * Analyze patterns for suspicious activity
   */
  private static async analyzeSuspiciousPatterns(attempt: LoginAttempt): Promise<string[]> {
    const patterns: string[] = []
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)

    // Check for brute force patterns
    const recentFailures = await prisma.auditLog.count({
      where: {
        action: 'LOGIN_FAILED',
        metadata: {
          path: ['email'],
          equals: attempt.email
        },
        createdAt: { gte: oneHourAgo }
      }
    })

    if (recentFailures > 10) {
      patterns.push('brute_force_attempt')
    }

    // Check for credential stuffing (same IP, different emails)
    const ipAttempts = await prisma.auditLog.count({
      where: {
        action: 'LOGIN_FAILED',
        ipAddress: attempt.ipAddress,
        createdAt: { gte: oneHourAgo }
      }
    })

    if (ipAttempts > 20) {
      patterns.push('credential_stuffing')
    }

    // Check for unusual timing patterns
    const recentAttempts = await prisma.auditLog.findMany({
      where: {
        action: { in: ['LOGIN_SUCCESS', 'LOGIN_FAILED'] },
        metadata: {
          path: ['email'],
          equals: attempt.email
        },
        createdAt: { gte: oneHourAgo }
      },
      orderBy: { createdAt: 'desc' },
      take: 10
    })

    if (recentAttempts && recentAttempts.length >= 5) {
      const intervals = []
      for (let i = 1; i < recentAttempts.length; i++) {
        const interval = recentAttempts[i-1].createdAt.getTime() - recentAttempts[i].createdAt.getTime()
        intervals.push(interval)
      }

      // Check for automated patterns (very regular intervals)
      if (intervals.length > 0) {
        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length
        const variance = intervals.reduce((sum, interval) => sum + Math.pow(interval - avgInterval, 2), 0) / intervals.length
        
        if (variance < 1000) { // Very low variance suggests automation
          patterns.push('automated_attempts')
        }
      }
    }

    return patterns
  }

  /**
   * Calculate severity score for suspicious patterns
   */
  private static calculateSeverity(patterns: string[]): number {
    const severityMap: Record<string, number> = {
      'brute_force_attempt': 7,
      'credential_stuffing': 8,
      'automated_attempts': 6,
      'multiple_ips': 5,
      'multiple_user_agents': 4
    }

    return patterns.reduce((total, pattern) => total + (severityMap[pattern] || 3), 0)
  }

  /**
   * Create security alert for high-severity incidents
   */
  private static async createSecurityAlert(
    attempt: LoginAttempt,
    patterns: string[]
  ): Promise<void> {
    // Log security alert only if userId is available
    if (attempt.userId) {
      await prisma.auditLog.create({
        data: {
          userId: attempt.userId,
          action: 'SECURITY_ALERT',
          metadata: {
            type: 'high_severity_auth_incident',
            email: attempt.email,
            patterns,
            severity: this.calculateSeverity(patterns),
            requiresInvestigation: true
          },
          ipAddress: attempt.ipAddress,
          userAgent: attempt.userAgent
        }
      })
    }
  }

  /**
   * Clear account lockout (for password reset or admin action)
   */
  static async clearAccountLockout(email: string): Promise<void> {
    const lockoutKey = `account_lockout:${email}`
    const attemptsKey = `login_attempts:${email}`

    await Promise.all([
      prisma.rateLimit.deleteMany({ where: { key: lockoutKey } }),
      prisma.rateLimit.deleteMany({ where: { key: attemptsKey } })
    ])

    // Note: Account unlock logged without userId since it's system-generated
  }

  /**
   * Get security status for an account
   */
  static async getAccountSecurityStatus(email: string): Promise<{
    locked: boolean
    lockoutExpires?: Date
    failedAttempts: number
    suspiciousActivity: boolean
    requiresVerification?: boolean
  }> {
    const lockoutKey = `account_lockout:${email}`
    const attemptsKey = `login_attempts:${email}`

    const [lockout, attempts] = await Promise.all([
      prisma.rateLimit.findUnique({ where: { key: lockoutKey } }),
      prisma.rateLimit.findUnique({ where: { key: attemptsKey } })
    ])

    const locked = lockout && lockout.resetTime > new Date()
    
    // Check for recent suspicious activity
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
    const suspiciousActivity = await prisma.auditLog.count({
      where: {
        action: 'SUSPICIOUS_ACTIVITY',
        metadata: {
          path: ['email'],
          equals: email
        },
        createdAt: { gte: oneHourAgo }
      }
    }) > 0

    // Check if verification is required
    const recentSuspiciousActivity = await prisma.auditLog.findFirst({
      where: {
        action: 'SUSPICIOUS_ACTIVITY',
        metadata: {
          path: ['email'],
          equals: email
        },
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
      },
      orderBy: { createdAt: 'desc' }
    })

    const requiresVerification = recentSuspiciousActivity && 
      (recentSuspiciousActivity.metadata as any)?.requiresVerification === true

    return {
      locked: !!locked,
      lockoutExpires: locked ? lockout!.resetTime : undefined,
      failedAttempts: attempts?.count || 0,
      suspiciousActivity,
      requiresVerification
    }
  }
}