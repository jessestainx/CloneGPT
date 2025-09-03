import { NextRequest, NextResponse } from 'next/server'
import { AccountRecoveryService } from '@/lib/auth/recovery'
import { AuthenticationError, getAuthErrorResponse, logAuthError } from '@/lib/auth/errors'
import { z } from 'zod'

const resetRequestSchema = z.object({
  email: z.string().email('Invalid email address')
})

const resetPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters')
})

export async function POST(request: NextRequest) {
  const ipAddress = request.ip || request.headers.get('x-forwarded-for') || 'unknown'
  const userAgent = request.headers.get('user-agent') || 'unknown'

  try {
    const body = await request.json()
    const { action } = body

    if (action === 'request') {
      // Request password reset
      const { email } = resetRequestSchema.parse(body)

      const result = await AccountRecoveryService.initiatePasswordReset({
        email,
        ipAddress,
        userAgent
      })

      return NextResponse.json(result)
    } else if (action === 'reset') {
      // Reset password with token
      const { email, token, password } = resetPasswordSchema.parse(body)

      const result = await AccountRecoveryService.resetPassword(
        email,
        token,
        password,
        ipAddress,
        userAgent
      )

      return NextResponse.json(result)
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Use "request" or "reset".' },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error('Password reset error:', error)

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

    return NextResponse.json({
      error: 'Password reset failed. Please try again.'
    }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const email = searchParams.get('email')
    const token = searchParams.get('token')

    if (!email || !token) {
      return NextResponse.json({
        error: 'Email and token are required'
      }, { status: 400 })
    }

    const validation = await AccountRecoveryService.validateResetToken(email, token)
    
    return NextResponse.json({
      valid: validation.valid,
      expired: validation.expired,
      used: validation.used
    })
  } catch (error) {
    console.error('Token validation error:', error)
    return NextResponse.json({
      error: 'Token validation failed'
    }, { status: 500 })
  }
}