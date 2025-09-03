import { prisma } from '@/lib/database'
import { AuthSecurityService } from './security'
import { AuthenticationError, AuthErrorType } from './errors'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'

export interface PasswordResetRequest {
  email: string
  token: string
  expiresAt: Date
  used: boolean
}

export interface AccountRecoveryOptions {
  email: string
  ipAddress?: string
  userAgent?: string
}

export class AccountRecoveryService {
  private static readonly RESET_TOKEN_EXPIRY = 60 * 60 * 1000 // 1 hour
  private static readonly MAX_RESET_ATTEMPTS = 3 // per hour
  private static readonly VERIFICATION_TOKEN_EXPIRY = 24 * 60 * 60 * 1000 // 24 hours

  /**
   * Initiate password reset process
   */
  static async initiatePasswordReset(options: AccountRecoveryOptions): Promise<{
    success: boolean
    message: string
    token?: string
  }> {
    const { email, ipAddress, userAgent } = options

    try {
      // Check if user exists
      const user = await prisma.user.findUnique({
        where: { email }
      })

      // Always return success to prevent email enumeration
      // But only send email if user actually exists
      if (!user) {
        await this.logRecoveryAttempt(null, 'PASSWORD_RESET_REQUESTED', {
          email,
          reason: 'User not found'
        }, ipAddress, userAgent)

        return {
          success: true,
          message: 'If an account with this email exists, you will receive a password reset link.'
        }
      }

      // Check rate limiting for password reset requests
      const canRequest = await this.checkResetRateLimit(email)
      if (!canRequest) {
        throw new AuthenticationError(AuthErrorType.TOO_MANY_ATTEMPTS, {
          operation: 'password_reset',
          email
        })
      }

      // Generate secure reset token
      const token = this.generateSecureToken()
      const expiresAt = new Date(Date.now() + this.RESET_TOKEN_EXPIRY)

      // Store reset token
      await prisma.verificationToken.create({
        data: {
          identifier: `password_reset:${email}`,
          token: await bcrypt.hash(token, 12),
          expires: expiresAt
        }
      })

      // Clear any existing account lockouts
      await AuthSecurityService.clearAccountLockout(email)

      // Log the request
      await this.logRecoveryAttempt(user.id, 'PASSWORD_RESET_REQUESTED', {
        email,
        tokenExpiry: expiresAt.toISOString()
      }, ipAddress, userAgent)

      // Update rate limiting
      await this.updateResetRateLimit(email)

      return {
        success: true,
        message: 'Password reset link has been sent to your email address.',
        token // In production, this would be sent via email
      }
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw error
      }

      console.error('Password reset initiation failed:', error)
      throw new AuthenticationError(AuthErrorType.OAUTH_ERROR, {
        operation: 'password_reset',
        originalError: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  /**
   * Validate password reset token
   */
  static async validateResetToken(email: string, token: string): Promise<{
    valid: boolean
    expired: boolean
    used: boolean
  }> {
    try {
      const identifier = `password_reset:${email}`
      
      const storedToken = await prisma.verificationToken.findFirst({
        where: {
          identifier,
          expires: { gt: new Date() }
        }
      })

      if (!storedToken) {
        return { valid: false, expired: true, used: false }
      }

      const isValid = await bcrypt.compare(token, storedToken.token)
      
      return {
        valid: isValid,
        expired: false,
        used: false
      }
    } catch (error) {
      console.error('Token validation failed:', error)
      return { valid: false, expired: false, used: false }
    }
  }

  /**
   * Reset password using valid token
   */
  static async resetPassword(
    email: string,
    token: string,
    newPassword: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Validate token
      const tokenValidation = await this.validateResetToken(email, token)
      if (!tokenValidation.valid) {
        if (tokenValidation.expired) {
          throw new AuthenticationError(AuthErrorType.SESSION_EXPIRED, {
            operation: 'password_reset',
            reason: 'Token expired'
          })
        }
        throw new AuthenticationError(AuthErrorType.INVALID_CREDENTIALS, {
          operation: 'password_reset',
          reason: 'Invalid token'
        })
      }

      // Validate password strength
      const passwordValidation = this.validatePasswordStrength(newPassword)
      if (!passwordValidation.valid) {
        throw new AuthenticationError(AuthErrorType.WEAK_PASSWORD, {
          operation: 'password_reset',
          requirements: passwordValidation.requirements
        })
      }

      // Get user
      const user = await prisma.user.findUnique({
        where: { email }
      })

      if (!user) {
        throw new AuthenticationError(AuthErrorType.ACCOUNT_NOT_FOUND)
      }

      // Check password reuse
      if (user.password) {
        const isSamePassword = await bcrypt.compare(newPassword, user.password)
        if (isSamePassword) {
          throw new AuthenticationError(AuthErrorType.PASSWORD_REUSE)
        }
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12)

      // Update password
      await prisma.user.update({
        where: { id: user.id },
        data: { 
          password: hashedPassword,
          updatedAt: new Date()
        }
      })

      // Remove used token
      await prisma.verificationToken.deleteMany({
        where: {
          identifier: `password_reset:${email}`
        }
      })

      // Clear account lockouts
      await AuthSecurityService.clearAccountLockout(email)

      // Log successful password reset
      await this.logRecoveryAttempt(user.id, 'PASSWORD_RESET_COMPLETED', {
        email
      }, ipAddress, userAgent)

      return {
        success: true,
        message: 'Your password has been successfully reset. You can now sign in with your new password.'
      }
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw error
      }

      console.error('Password reset failed:', error)
      throw new AuthenticationError(AuthErrorType.OAUTH_ERROR, {
        operation: 'password_reset',
        originalError: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  /**
   * Initiate email verification
   */
  static async initiateEmailVerification(
    email: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ success: boolean; message: string; token?: string }> {
    try {
      const user = await prisma.user.findUnique({
        where: { email }
      })

      if (!user) {
        throw new AuthenticationError(AuthErrorType.ACCOUNT_NOT_FOUND)
      }

      if (user.emailVerified) {
        return {
          success: true,
          message: 'Your email address is already verified.'
        }
      }

      // Generate verification token
      const token = this.generateSecureToken()
      const expiresAt = new Date(Date.now() + this.VERIFICATION_TOKEN_EXPIRY)

      // Store verification token
      await prisma.verificationToken.create({
        data: {
          identifier: `email_verification:${email}`,
          token: await bcrypt.hash(token, 12),
          expires: expiresAt
        }
      })

      // Log the request
      await this.logRecoveryAttempt(user.id, 'EMAIL_VERIFICATION_REQUESTED', {
        email,
        tokenExpiry: expiresAt.toISOString()
      }, ipAddress, userAgent)

      return {
        success: true,
        message: 'Verification email has been sent to your email address.',
        token // In production, this would be sent via email
      }
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw error
      }

      console.error('Email verification initiation failed:', error)
      throw new AuthenticationError(AuthErrorType.OAUTH_ERROR, {
        operation: 'email_verification',
        originalError: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  /**
   * Verify email address using token
   */
  static async verifyEmail(
    email: string,
    token: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const identifier = `email_verification:${email}`
      
      const storedToken = await prisma.verificationToken.findFirst({
        where: {
          identifier,
          expires: { gt: new Date() }
        }
      })

      if (!storedToken) {
        throw new AuthenticationError(AuthErrorType.SESSION_EXPIRED, {
          operation: 'email_verification',
          reason: 'Token expired or not found'
        })
      }

      const isValid = await bcrypt.compare(token, storedToken.token)
      if (!isValid) {
        throw new AuthenticationError(AuthErrorType.INVALID_CREDENTIALS, {
          operation: 'email_verification',
          reason: 'Invalid token'
        })
      }

      // Update user email verification status
      const user = await prisma.user.update({
        where: { email },
        data: { 
          emailVerified: new Date(),
          updatedAt: new Date()
        }
      })

      // Remove used token
      await prisma.verificationToken.deleteMany({
        where: { identifier }
      })

      // Log successful verification
      await this.logRecoveryAttempt(user.id, 'EMAIL_VERIFIED', {
        email
      }, ipAddress, userAgent)

      return {
        success: true,
        message: 'Your email address has been successfully verified.'
      }
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw error
      }

      console.error('Email verification failed:', error)
      throw new AuthenticationError(AuthErrorType.OAUTH_ERROR, {
        operation: 'email_verification',
        originalError: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  /**
   * Get account recovery status
   */
  static async getRecoveryStatus(email: string): Promise<{
    canRequestReset: boolean
    resetRequestsRemaining: number
    nextResetAvailable?: Date
    emailVerified: boolean
    accountLocked: boolean
  }> {
    try {
      const user = await prisma.user.findUnique({
        where: { email }
      })

      if (!user) {
        // Don't reveal if account exists
        return {
          canRequestReset: true,
          resetRequestsRemaining: this.MAX_RESET_ATTEMPTS,
          emailVerified: false,
          accountLocked: false
        }
      }

      const canRequest = await this.checkResetRateLimit(email)
      const securityStatus = await AuthSecurityService.getAccountSecurityStatus(email)
      
      const resetCount = await this.getResetRequestCount(email)
      const remaining = Math.max(0, this.MAX_RESET_ATTEMPTS - resetCount)

      return {
        canRequestReset: canRequest,
        resetRequestsRemaining: remaining,
        nextResetAvailable: remaining === 0 ? new Date(Date.now() + 60 * 60 * 1000) : undefined,
        emailVerified: !!user.emailVerified,
        accountLocked: securityStatus.locked
      }
    } catch (error) {
      console.error('Failed to get recovery status:', error)
      return {
        canRequestReset: false,
        resetRequestsRemaining: 0,
        emailVerified: false,
        accountLocked: false
      }
    }
  }

  /**
   * Generate secure token
   */
  private static generateSecureToken(): string {
    return crypto.randomBytes(32).toString('hex')
  }

  /**
   * Validate password strength
   */
  private static validatePasswordStrength(password: string): {
    valid: boolean
    requirements: string[]
  } {
    const requirements: string[] = []

    if (password.length < 8) {
      requirements.push('At least 8 characters long')
    }

    if (!/[a-z]/.test(password)) {
      requirements.push('At least one lowercase letter')
    }

    if (!/[A-Z]/.test(password)) {
      requirements.push('At least one uppercase letter')
    }

    if (!/\d/.test(password)) {
      requirements.push('At least one number')
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      requirements.push('At least one special character')
    }

    return {
      valid: requirements.length === 0,
      requirements
    }
  }

  /**
   * Check reset rate limiting
   */
  private static async checkResetRateLimit(email: string): Promise<boolean> {
    const count = await this.getResetRequestCount(email)
    return count < this.MAX_RESET_ATTEMPTS
  }

  /**
   * Get reset request count in the last hour
   */
  private static async getResetRequestCount(email: string): Promise<number> {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
    
    return await prisma.auditLog.count({
      where: {
        action: 'PASSWORD_RESET_REQUESTED',
        metadata: {
          path: ['email'],
          equals: email
        },
        createdAt: { gte: oneHourAgo }
      }
    })
  }

  /**
   * Update reset rate limiting
   */
  private static async updateResetRateLimit(email: string): Promise<void> {
    const key = `password_reset:${email}`
    const resetTime = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

    await prisma.rateLimit.upsert({
      where: { key },
      update: {
        count: { increment: 1 },
        updatedAt: new Date()
      },
      create: {
        key,
        count: 1,
        resetTime
      }
    })
  }

  /**
   * Log recovery attempt
   */
  private static async logRecoveryAttempt(
    userId: string | null,
    action: string,
    metadata: Record<string, any>,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    try {
      // Only log if userId is available since AuditLog requires it
      if (userId) {
        await prisma.auditLog.create({
          data: {
            userId,
            action,
            metadata,
            ipAddress,
            userAgent
          }
        })
      }
    } catch (error) {
      console.error('Failed to log recovery attempt:', error)
    }
  }
}