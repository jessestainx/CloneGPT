import { NextRequest, NextResponse } from 'next/server'
import { AuthSecurityService } from '@/lib/auth/security'
import { AccountRecoveryService } from '@/lib/auth/recovery'
import { z } from 'zod'

const securityStatusSchema = z.object({
  email: z.string().email('Invalid email address')
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email } = securityStatusSchema.parse(body)

    const [securityStatus, recoveryStatus] = await Promise.all([
      AuthSecurityService.getAccountSecurityStatus(email),
      AccountRecoveryService.getRecoveryStatus(email)
    ])

    return NextResponse.json({
      security: {
        locked: securityStatus.locked,
        lockoutExpires: securityStatus.lockoutExpires,
        failedAttempts: securityStatus.failedAttempts,
        suspiciousActivity: securityStatus.suspiciousActivity
      },
      recovery: {
        canRequestReset: recoveryStatus.canRequestReset,
        resetRequestsRemaining: recoveryStatus.resetRequestsRemaining,
        nextResetAvailable: recoveryStatus.nextResetAvailable,
        emailVerified: recoveryStatus.emailVerified
      }
    })
  } catch (error) {
    console.error('Security status error:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation error',
        details: error.issues
      }, { status: 400 })
    }

    return NextResponse.json({
      error: 'Failed to get security status'
    }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const email = searchParams.get('email')
    const action = searchParams.get('action')

    if (!email) {
      return NextResponse.json({
        error: 'Email is required'
      }, { status: 400 })
    }

    if (action === 'unlock') {
      await AuthSecurityService.clearAccountLockout(email)
      return NextResponse.json({
        success: true,
        message: 'Account lockout cleared'
      })
    }

    return NextResponse.json({
      error: 'Invalid action'
    }, { status: 400 })
  } catch (error) {
    console.error('Security action error:', error)
    return NextResponse.json({
      error: 'Security action failed'
    }, { status: 500 })
  }
}