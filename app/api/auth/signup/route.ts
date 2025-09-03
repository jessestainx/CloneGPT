import { NextRequest, NextResponse } from 'next/server'
import { createUserWithPassword } from '@/lib/auth'
import { AuthSecurityService } from '@/lib/auth/security'
import { AuthenticationError, AuthErrorType, getAuthErrorResponse, logAuthError } from '@/lib/auth/errors'
import { z } from 'zod'

const signupSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().optional()
})

export async function POST(request: NextRequest) {
  const ipAddress = request.ip || request.headers.get('x-forwarded-for') || 'unknown'
  const userAgent = request.headers.get('user-agent') || 'unknown'
  let body: any = {}

  try {
    body = await request.json()
    
    // Validate input
    const { email, password, name } = signupSchema.parse(body)

    // Check IP rate limiting for signup attempts
    const securityCheck = await AuthSecurityService.checkLoginAttempt(email, ipAddress, userAgent)
    if (!securityCheck.allowed) {
      const errorType = securityCheck.reason?.includes('IP') 
        ? AuthErrorType.TOO_MANY_ATTEMPTS 
        : AuthErrorType.SUSPICIOUS_ACTIVITY

      throw new AuthenticationError(errorType, {
        operation: 'signup',
        reason: securityCheck.reason,
        retryAfter: securityCheck.retryAfter
      })
    }

    // Validate password strength
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/
    if (!passwordRegex.test(password)) {
      throw new AuthenticationError(AuthErrorType.WEAK_PASSWORD, {
        operation: 'signup',
        requirements: [
          'At least 8 characters long',
          'At least one lowercase letter',
          'At least one uppercase letter', 
          'At least one number',
          'At least one special character'
        ]
      })
    }

    // Create user
    const user = await createUserWithPassword(email, password, name)

    // Record successful signup
    await AuthSecurityService.recordLoginAttempt({
      userId: user.id,
      email,
      ipAddress,
      userAgent,
      success: true,
      timestamp: new Date()
    })

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      }
    })
  } catch (error) {
    console.error('Signup error:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation error',
        details: error.issues
      }, { status: 400 })
    }

    if (error instanceof AuthenticationError) {
      await logAuthError(null, error, ipAddress, userAgent)
      return NextResponse.json(getAuthErrorResponse(error), { status: 400 })
    }

    if (error instanceof Error) {
      if (error.message === 'User already exists') {
        const authError = new AuthenticationError(AuthErrorType.ACCOUNT_NOT_FOUND, {
          operation: 'signup',
          reason: 'Account already exists'
        })
        await logAuthError(null, authError, ipAddress, userAgent)
        return NextResponse.json({
          error: 'An account with this email already exists. Please sign in instead.'
        }, { status: 409 })
      }
    }

    // Record failed signup attempt
    await AuthSecurityService.recordLoginAttempt({
      email: body?.email || 'unknown',
      ipAddress,
      userAgent,
      success: false,
      timestamp: new Date()
    })

    return NextResponse.json({
      error: 'Failed to create account. Please try again.'
    }, { status: 500 })
  }
}