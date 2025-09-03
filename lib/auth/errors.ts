import { prisma } from '@/lib/database'

export enum AuthErrorType {
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  ACCOUNT_SUSPENDED = 'ACCOUNT_SUSPENDED',
  EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED',
  PASSWORD_EXPIRED = 'PASSWORD_EXPIRED',
  TOO_MANY_ATTEMPTS = 'TOO_MANY_ATTEMPTS',
  OAUTH_ERROR = 'OAUTH_ERROR',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  ACCOUNT_NOT_FOUND = 'ACCOUNT_NOT_FOUND',
  WEAK_PASSWORD = 'WEAK_PASSWORD',
  PASSWORD_REUSE = 'PASSWORD_REUSE',
  SUSPICIOUS_ACTIVITY = 'SUSPICIOUS_ACTIVITY'
}

export interface AuthError {
  type: AuthErrorType
  message: string
  code: string
  userMessage: string
  recoverable: boolean
  retryAfter?: number
  context?: Record<string, any>
}

export const AUTH_ERROR_MESSAGES: Record<AuthErrorType, AuthError> = {
  [AuthErrorType.INVALID_CREDENTIALS]: {
    type: AuthErrorType.INVALID_CREDENTIALS,
    message: 'Invalid email or password provided',
    code: 'AUTH_001',
    userMessage: 'The email or password you entered is incorrect. Please try again.',
    recoverable: true
  },
  [AuthErrorType.ACCOUNT_LOCKED]: {
    type: AuthErrorType.ACCOUNT_LOCKED,
    message: 'Account has been temporarily locked due to multiple failed login attempts',
    code: 'AUTH_002',
    userMessage: 'Your account has been temporarily locked for security reasons. Please try again later or reset your password.',
    recoverable: true,
    retryAfter: 900 // 15 minutes
  },
  [AuthErrorType.ACCOUNT_SUSPENDED]: {
    type: AuthErrorType.ACCOUNT_SUSPENDED,
    message: 'Account has been suspended',
    code: 'AUTH_003',
    userMessage: 'Your account has been suspended. Please contact support for assistance.',
    recoverable: false
  },
  [AuthErrorType.EMAIL_NOT_VERIFIED]: {
    type: AuthErrorType.EMAIL_NOT_VERIFIED,
    message: 'Email address has not been verified',
    code: 'AUTH_004',
    userMessage: 'Please verify your email address before signing in. Check your inbox for a verification link.',
    recoverable: true
  },
  [AuthErrorType.PASSWORD_EXPIRED]: {
    type: AuthErrorType.PASSWORD_EXPIRED,
    message: 'Password has expired and must be reset',
    code: 'AUTH_005',
    userMessage: 'Your password has expired. Please reset your password to continue.',
    recoverable: true
  },
  [AuthErrorType.TOO_MANY_ATTEMPTS]: {
    type: AuthErrorType.TOO_MANY_ATTEMPTS,
    message: 'Too many login attempts from this IP address',
    code: 'AUTH_006',
    userMessage: 'Too many login attempts. Please wait before trying again.',
    recoverable: true,
    retryAfter: 300 // 5 minutes
  },
  [AuthErrorType.OAUTH_ERROR]: {
    type: AuthErrorType.OAUTH_ERROR,
    message: 'OAuth authentication failed',
    code: 'AUTH_007',
    userMessage: 'Authentication with the external provider failed. Please try again or use a different sign-in method.',
    recoverable: true
  },
  [AuthErrorType.SESSION_EXPIRED]: {
    type: AuthErrorType.SESSION_EXPIRED,
    message: 'User session has expired',
    code: 'AUTH_008',
    userMessage: 'Your session has expired. Please sign in again.',
    recoverable: true
  },
  [AuthErrorType.INSUFFICIENT_PERMISSIONS]: {
    type: AuthErrorType.INSUFFICIENT_PERMISSIONS,
    message: 'User does not have sufficient permissions',
    code: 'AUTH_009',
    userMessage: 'You do not have permission to access this resource.',
    recoverable: false
  },
  [AuthErrorType.ACCOUNT_NOT_FOUND]: {
    type: AuthErrorType.ACCOUNT_NOT_FOUND,
    message: 'No account found with the provided email address',
    code: 'AUTH_010',
    userMessage: 'No account found with this email address. Please check your email or create a new account.',
    recoverable: true
  },
  [AuthErrorType.WEAK_PASSWORD]: {
    type: AuthErrorType.WEAK_PASSWORD,
    message: 'Password does not meet security requirements',
    code: 'AUTH_011',
    userMessage: 'Your password must be at least 8 characters long and include uppercase, lowercase, numbers, and special characters.',
    recoverable: true
  },
  [AuthErrorType.PASSWORD_REUSE]: {
    type: AuthErrorType.PASSWORD_REUSE,
    message: 'Password has been used recently and cannot be reused',
    code: 'AUTH_012',
    userMessage: 'You cannot reuse a recent password. Please choose a different password.',
    recoverable: true
  },
  [AuthErrorType.SUSPICIOUS_ACTIVITY]: {
    type: AuthErrorType.SUSPICIOUS_ACTIVITY,
    message: 'Suspicious activity detected on account',
    code: 'AUTH_013',
    userMessage: 'Unusual activity detected on your account. For security, please verify your identity.',
    recoverable: true
  }
}

export class AuthenticationError extends Error {
  public readonly authError: AuthError
  public readonly context?: Record<string, any>

  constructor(type: AuthErrorType, context?: Record<string, any>) {
    const authError = AUTH_ERROR_MESSAGES[type]
    super(authError.message)
    
    this.name = 'AuthenticationError'
    this.authError = { ...authError, context }
    this.context = context
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      type: this.authError.type,
      code: this.authError.code,
      userMessage: this.authError.userMessage,
      recoverable: this.authError.recoverable,
      retryAfter: this.authError.retryAfter,
      context: this.context
    }
  }
}

export async function logAuthError(
  userId: string | null,
  error: AuthenticationError,
  ipAddress?: string,
  userAgent?: string
) {
  try {
    await prisma.errorLog.create({
      data: {
        level: 'error',
        message: `Authentication error: ${error.authError.type}`,
        stack: error.stack,
        context: {
          authErrorType: error.authError.type,
          authErrorCode: error.authError.code,
          recoverable: error.authError.recoverable,
          ...error.context
        },
        userId,
        userAgent,
        ipAddress
      }
    })

    // Also log to audit log if user is known
    if (userId) {
      await prisma.auditLog.create({
        data: {
          userId,
          action: 'AUTH_ERROR',
          metadata: {
            errorType: error.authError.type,
            errorCode: error.authError.code,
            recoverable: error.authError.recoverable
          },
          ipAddress,
          userAgent
        }
      })
    }
  } catch (logError) {
    console.error('Failed to log authentication error:', logError)
  }
}

export function getAuthErrorResponse(error: AuthenticationError) {
  return {
    error: true,
    type: error.authError.type,
    code: error.authError.code,
    message: error.authError.userMessage,
    recoverable: error.authError.recoverable,
    retryAfter: error.authError.retryAfter
  }
}