import { AuthenticationError, AuthErrorType, AUTH_ERROR_MESSAGES } from '@/lib/auth/errors'
import { AuthSecurityService } from '@/lib/auth/security'
import { AccountRecoveryService } from '@/lib/auth/recovery'
import { prisma } from '@/lib/database'

// Mock Prisma
jest.mock('@/lib/database', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    rateLimit: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    errorLog: {
      create: jest.fn(),
    },
    verificationToken: {
      create: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}))

describe('Authentication Error Handling', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('AuthenticationError', () => {
    it('should create error with correct properties', () => {
      const error = new AuthenticationError(AuthErrorType.INVALID_CREDENTIALS, {
        email: 'test@example.com'
      })

      expect(error.name).toBe('AuthenticationError')
      expect(error.authError.type).toBe(AuthErrorType.INVALID_CREDENTIALS)
      expect(error.authError.code).toBe('AUTH_001')
      expect(error.authError.recoverable).toBe(true)
      expect(error.context).toEqual({ email: 'test@example.com' })
    })

    it('should serialize to JSON correctly', () => {
      const error = new AuthenticationError(AuthErrorType.ACCOUNT_LOCKED)
      const json = error.toJSON()

      expect(json).toMatchObject({
        name: 'AuthenticationError',
        type: AuthErrorType.ACCOUNT_LOCKED,
        code: 'AUTH_002',
        recoverable: true,
        retryAfter: 900
      })
    })
  })

  describe('AuthSecurityService', () => {
    describe('checkLoginAttempt', () => {
      it('should allow login when no security issues', async () => {
        ;(prisma.rateLimit.findUnique as jest.Mock).mockResolvedValue(null)
        ;(prisma.auditLog.count as jest.Mock).mockResolvedValue(0)
        ;(prisma.auditLog.findMany as jest.Mock).mockResolvedValue([])

        const result = await AuthSecurityService.checkLoginAttempt(
          'test@example.com',
          '192.168.1.1',
          'Mozilla/5.0'
        )

        expect(result.allowed).toBe(true)
      })

      it('should deny login when account is locked', async () => {
        const lockoutTime = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes from now
        ;(prisma.rateLimit.findUnique as jest.Mock).mockResolvedValue({
          key: 'account_lockout:test@example.com',
          resetTime: lockoutTime,
          count: 1
        })

        const result = await AuthSecurityService.checkLoginAttempt(
          'test@example.com',
          '192.168.1.1',
          'Mozilla/5.0'
        )

        expect(result.allowed).toBe(false)
        expect(result.reason).toBe('Account temporarily locked')
        expect(result.retryAfter).toBeGreaterThan(0)
      })

      it('should deny login when IP rate limit exceeded', async () => {
        ;(prisma.rateLimit.findUnique as jest.Mock)
          .mockResolvedValueOnce(null) // No account lockout
          .mockResolvedValueOnce({
            key: 'ip_rate_limit:192.168.1.1',
            resetTime: new Date(Date.now() + 5 * 60 * 1000),
            count: 15 // Exceeds limit of 10
          })

        const result = await AuthSecurityService.checkLoginAttempt(
          'test@example.com',
          '192.168.1.1',
          'Mozilla/5.0'
        )

        expect(result.allowed).toBe(false)
        expect(result.reason).toBe('Too many requests from this IP')
      })
    })

    describe('recordLoginAttempt', () => {
      it('should record successful login attempt', async () => {
        ;(prisma.auditLog.create as jest.Mock).mockResolvedValue({})
        ;(prisma.rateLimit.upsert as jest.Mock).mockResolvedValue({})
        ;(prisma.auditLog.count as jest.Mock).mockResolvedValue(0)
        ;(prisma.auditLog.findMany as jest.Mock).mockResolvedValue([])

        await AuthSecurityService.recordLoginAttempt({
          userId: 'user123',
          email: 'test@example.com',
          ipAddress: '192.168.1.1',
          userAgent: 'Mozilla/5.0',
          success: true,
          timestamp: new Date()
        })

        expect(prisma.auditLog.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            action: 'LOGIN_SUCCESS',
            userId: 'user123'
          })
        })
      })

      it('should record failed login attempt and check for lockout', async () => {
        ;(prisma.auditLog.create as jest.Mock).mockResolvedValue({})
        ;(prisma.rateLimit.upsert as jest.Mock).mockResolvedValue({})
        ;(prisma.rateLimit.findUnique as jest.Mock).mockResolvedValue({
          count: 5 // At lockout threshold
        })
        ;(prisma.auditLog.count as jest.Mock).mockResolvedValue(0)
        ;(prisma.auditLog.findMany as jest.Mock).mockResolvedValue([])

        await AuthSecurityService.recordLoginAttempt({
          userId: 'user123',
          email: 'test@example.com',
          ipAddress: '192.168.1.1',
          userAgent: 'Mozilla/5.0',
          success: false,
          timestamp: new Date()
        })

        expect(prisma.auditLog.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            action: 'LOGIN_FAILED'
          })
        })
      })
    })

    describe('getAccountSecurityStatus', () => {
      it('should return correct security status', async () => {
        ;(prisma.rateLimit.findUnique as jest.Mock)
          .mockResolvedValueOnce({
            resetTime: new Date(Date.now() + 10 * 60 * 1000),
            count: 1
          }) // lockout
          .mockResolvedValueOnce({
            count: 3
          }) // attempts

        ;(prisma.auditLog.count as jest.Mock).mockResolvedValue(1) // suspicious activity

        const status = await AuthSecurityService.getAccountSecurityStatus('test@example.com')

        expect(status).toMatchObject({
          locked: true,
          failedAttempts: 3,
          suspiciousActivity: true
        })
      })
    })
  })

  describe('AccountRecoveryService', () => {
    describe('initiatePasswordReset', () => {
      it('should initiate password reset for existing user', async () => {
        ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
          id: 'user123',
          email: 'test@example.com'
        })
        ;(prisma.auditLog.count as jest.Mock).mockResolvedValue(0) // No recent requests
        ;(prisma.verificationToken.create as jest.Mock).mockResolvedValue({})
        ;(prisma.auditLog.create as jest.Mock).mockResolvedValue({})
        ;(prisma.rateLimit.upsert as jest.Mock).mockResolvedValue({})

        const result = await AccountRecoveryService.initiatePasswordReset({
          email: 'test@example.com',
          ipAddress: '192.168.1.1',
          userAgent: 'Mozilla/5.0'
        })

        expect(result.success).toBe(true)
        expect(result.message).toContain('Password reset link has been sent')
        expect(prisma.verificationToken.create).toHaveBeenCalled()
      })

      it('should return success even for non-existent user (prevent enumeration)', async () => {
        ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)
        ;(prisma.auditLog.create as jest.Mock).mockResolvedValue({})

        const result = await AccountRecoveryService.initiatePasswordReset({
          email: 'nonexistent@example.com',
          ipAddress: '192.168.1.1',
          userAgent: 'Mozilla/5.0'
        })

        expect(result.success).toBe(true)
        expect(result.message).toContain('If an account with this email exists')
        expect(prisma.verificationToken.create).not.toHaveBeenCalled()
      })

      it('should reject when rate limit exceeded', async () => {
        ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
          id: 'user123',
          email: 'test@example.com'
        })
        ;(prisma.auditLog.count as jest.Mock).mockResolvedValue(5) // Exceeds limit

        await expect(
          AccountRecoveryService.initiatePasswordReset({
            email: 'test@example.com',
            ipAddress: '192.168.1.1',
            userAgent: 'Mozilla/5.0'
          })
        ).rejects.toThrow(AuthenticationError)
      })
    })

    describe('validateResetToken', () => {
      it('should validate correct token', async () => {
        const bcrypt = require('bcryptjs')
        const hashedToken = await bcrypt.hash('valid-token', 12)

        ;(prisma.verificationToken.findFirst as jest.Mock).mockResolvedValue({
          token: hashedToken,
          expires: new Date(Date.now() + 60 * 60 * 1000) // 1 hour from now
        })

        const result = await AccountRecoveryService.validateResetToken(
          'test@example.com',
          'valid-token'
        )

        expect(result.valid).toBe(true)
        expect(result.expired).toBe(false)
      })

      it('should reject expired token', async () => {
        ;(prisma.verificationToken.findFirst as jest.Mock).mockResolvedValue(null)

        const result = await AccountRecoveryService.validateResetToken(
          'test@example.com',
          'expired-token'
        )

        expect(result.valid).toBe(false)
        expect(result.expired).toBe(true)
      })
    })

    describe('resetPassword', () => {
      it('should reset password with valid token', async () => {
        const bcrypt = require('bcryptjs')
        const hashedToken = await bcrypt.hash('valid-token', 12)

        ;(prisma.verificationToken.findFirst as jest.Mock).mockResolvedValue({
          token: hashedToken,
          expires: new Date(Date.now() + 60 * 60 * 1000)
        })
        ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
          id: 'user123',
          email: 'test@example.com',
          password: await bcrypt.hash('old-password', 12)
        })
        ;(prisma.user.update as jest.Mock).mockResolvedValue({})
        ;(prisma.verificationToken.deleteMany as jest.Mock).mockResolvedValue({})
        ;(prisma.auditLog.create as jest.Mock).mockResolvedValue({})

        const result = await AccountRecoveryService.resetPassword(
          'test@example.com',
          'valid-token',
          'NewPassword123!',
          '192.168.1.1',
          'Mozilla/5.0'
        )

        expect(result.success).toBe(true)
        expect(prisma.user.update).toHaveBeenCalled()
        expect(prisma.verificationToken.deleteMany).toHaveBeenCalled()
      })

      it('should reject weak password', async () => {
        const bcrypt = require('bcryptjs')
        const hashedToken = await bcrypt.hash('valid-token', 12)

        ;(prisma.verificationToken.findFirst as jest.Mock).mockResolvedValue({
          token: hashedToken,
          expires: new Date(Date.now() + 60 * 60 * 1000)
        })

        await expect(
          AccountRecoveryService.resetPassword(
            'test@example.com',
            'valid-token',
            'weak', // Weak password
            '192.168.1.1',
            'Mozilla/5.0'
          )
        ).rejects.toThrow(AuthenticationError)
      })

      it('should reject password reuse', async () => {
        const bcrypt = require('bcryptjs')
        const password = 'SamePassword123!'
        const hashedToken = await bcrypt.hash('valid-token', 12)
        const hashedPassword = await bcrypt.hash(password, 12)

        ;(prisma.verificationToken.findFirst as jest.Mock).mockResolvedValue({
          token: hashedToken,
          expires: new Date(Date.now() + 60 * 60 * 1000)
        })
        ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
          id: 'user123',
          email: 'test@example.com',
          password: hashedPassword
        })

        await expect(
          AccountRecoveryService.resetPassword(
            'test@example.com',
            'valid-token',
            password, // Same password
            '192.168.1.1',
            'Mozilla/5.0'
          )
        ).rejects.toThrow(AuthenticationError)
      })
    })
  })

  describe('Error Messages', () => {
    it('should have all required error types defined', () => {
      const requiredTypes = [
        AuthErrorType.INVALID_CREDENTIALS,
        AuthErrorType.ACCOUNT_LOCKED,
        AuthErrorType.ACCOUNT_SUSPENDED,
        AuthErrorType.EMAIL_NOT_VERIFIED,
        AuthErrorType.TOO_MANY_ATTEMPTS,
        AuthErrorType.OAUTH_ERROR,
        AuthErrorType.SESSION_EXPIRED,
        AuthErrorType.WEAK_PASSWORD,
        AuthErrorType.SUSPICIOUS_ACTIVITY
      ]

      requiredTypes.forEach(type => {
        expect(AUTH_ERROR_MESSAGES[type]).toBeDefined()
        expect(AUTH_ERROR_MESSAGES[type].userMessage).toBeTruthy()
        expect(AUTH_ERROR_MESSAGES[type].code).toBeTruthy()
      })
    })

    it('should have user-friendly messages', () => {
      Object.values(AUTH_ERROR_MESSAGES).forEach(error => {
        expect(error.userMessage).not.toContain('Error')
        expect(error.userMessage.length).toBeGreaterThan(10)
        expect(error.userMessage).toMatch(/^[A-Z]/) // Should start with capital letter
      })
    })
  })
})