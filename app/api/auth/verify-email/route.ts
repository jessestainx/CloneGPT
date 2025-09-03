import { NextRequest, NextResponse } from 'next/server'
import { AccountRecoveryService } from '@/lib/auth/recovery'
import { AuthenticationError, getAuthErrorResponse, logAuthError } from '@/lib/auth/errors'
import { z } from 'zod'

const verifyRequestSchema = z.object({
  email: z.string().email('Invalid email address')
})

const verifyEmailSchema = z.object({
  email: z.string().email('Invalid email address'),
  token: z.string().min(1, 'Verification token is required')
})

export async function POST(request: NextRequest) {
  const ipAddress = request.ip || request.headers.get('x-forwarded-for') || 'unknown'
  const userAgent = request.headers.get('user-agent') || 'unknown'

  try {
    const body = await request.json()
    const { action } = body

    if (action === 'request') {
      // Request email verification
      const { email } = verifyRequestSchema.parse(body)

      const result = await AccountRecoveryService.initiateEmailVerification(
        email,
        ipAddress,
        userAgent
      )

      return NextResponse.json(result)
    } else if (action === 'verify') {
      // Verify email with token
      const { email, token } = verifyEmailSchema.parse(body)

      const result = await AccountRecoveryService.verifyEmail(
        email,
        token,
        ipAddress,
        userAgent
      )

      return NextResponse.json(result)
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Use "request" or "verify".' },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error('Email verification error:', error)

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
      error: 'Email verification failed. Please try again.'
    }, { status: 500 })
  }
}